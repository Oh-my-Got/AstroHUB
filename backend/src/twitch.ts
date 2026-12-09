import type {StreamData,StreamFeed} from './streams-model.ts';

export const twitchLoginPattern=/^[a-z0-9_]{1,25}$/;
export function twitchLogin(feed:StreamFeed) {
 const login=feed.embedRef?.toLowerCase();
 return feed.provider==='Twitch'&&feed.type==='video'&&login&&twitchLoginPattern.test(login)?login:null;
}

const batchSize=20;
const responseLimit=256*1024;
type Credentials={clientId:string|undefined;clientSecret:string|undefined};
type Row=Record<string,unknown>;
type Waiter={resolve:(value:StreamData)=>void;reject:(reason:Error)=>void};
class RequestError extends Error {
 readonly status:number;
 constructor(status:number){super('Twitch request unavailable');this.status=status;}
}

async function body(response:Response):Promise<unknown> {
 const reader=response.body?.getReader();
 if(!reader)throw new Error('Empty Twitch response');
 const decoder=new TextDecoder();
 let size=0,text='';
 try {
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>responseLimit)throw new Error('Twitch response exceeds limit');
   text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }catch(error){void reader.cancel().catch(()=>undefined);throw error;}
 finally{reader.releaseLock();}
}

function rows(value:unknown,logins:string[],field:string):Map<string,Row> {
 const result=new Map<string,Row>();
 if(!value||typeof value!=='object'||!('data' in value)||!Array.isArray(value.data))throw new Error('Invalid Twitch response');
 for(const item of value.data){
  const login=item?.[field];
  if(typeof login!=='string'||!logins.includes(login)||result.has(login))throw new Error('Invalid Twitch channel identity');
  result.set(login,item);
 }
 return result;
}

function metadata(value:unknown,limit:number) {
 return typeof value==='string'?value.trim().slice(0,limit):'';
}

export function createTwitchProvider(request:typeof fetch=fetch,clock=Date.now,credentials:()=>Credentials=()=>({
 clientId:process.env.TWITCH_CLIENT_ID,clientSecret:process.env.TWITCH_CLIENT_SECRET,
})) {
 let blockedUntil=0,windowStart=0,calls=0;
 let token:{value:string;renewAt:number}|undefined;
 let issuing:Promise<string>|undefined;
 const queued=new Map<string,Waiter[]>();
 let timer:ReturnType<typeof setTimeout>|undefined;

 async function send(url:URL,options:RequestInit){
  const now=clock();
  if(now-windowStart>=60_000){windowStart=now;calls=0;}
  if(now<blockedUntil||calls>=30)throw new Error('Twitch backoff');
  calls++;
  try {
   const response=await request(url,{...options,redirect:'error'});
   const reset=Number(response.headers.get('ratelimit-reset'))*1000;
   if(response.status===429||response.headers.get('ratelimit-remaining')==='0'){
    const next=Number.isFinite(reset)&&reset>now?reset:now+60_000;
    blockedUntil=Math.max(blockedUntil,next);
   }
   if(!response.ok){
    void response.body?.cancel().catch(()=>undefined);
    throw new RequestError(response.status);
   }
   return await body(response);
  }catch(error){
   if(!(error instanceof RequestError)||error.status!==401)blockedUntil=Math.max(blockedUntil,now+60_000);
   throw error;
  }
 }

 async function issue(clientId:string,clientSecret:string,signal:AbortSignal){
  const value=await send(new URL('https://id.twitch.tv/oauth2/token'),{
   method:'POST',signal,body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,grant_type:'client_credentials'}),
  }) as {access_token?:unknown;expires_in?:unknown;token_type?:unknown}|null;
  if(!value||typeof value.access_token!=='string'||!/^[A-Za-z0-9_-]+$/.test(value.access_token)||
    typeof value.expires_in!=='number'||!Number.isSafeInteger(value.expires_in)||value.expires_in<=0||value.token_type!=='bearer')
   throw new Error('Invalid Twitch token response');
  token={value:value.access_token,renewAt:clock()+Math.max(1,value.expires_in-60)*1000};
  return token.value;
 }

 function access(clientId:string,clientSecret:string,signal:AbortSignal) {
  if(token&&clock()<token.renewAt)return Promise.resolve(token.value);
  issuing??=issue(clientId,clientSecret,signal).finally(()=>{issuing=undefined;});
  return issuing;
 }

 async function lookup(logins:string[]){
  const {clientId,clientSecret}=credentials();
  if(!clientId||!clientSecret)throw new Error('Twitch not configured');
  const signal=AbortSignal.timeout(18000);
  const query=async (bearer:string)=>{
   const get=(resource:string,key:string)=>{
    const url=new URL('https://api.twitch.tv/helix/'+resource);
    for(const login of logins)url.searchParams.append(key,login);
    if(resource==='streams')url.searchParams.set('first','100');
    return send(url,{signal,headers:{'Client-Id':clientId,Authorization:'Bearer '+bearer}});
   };
   const [users,streams]=await Promise.allSettled([get('users','login'),get('streams','user_login')]);
   for(const result of [users,streams])if(result.status==='rejected'&&result.reason instanceof RequestError&&result.reason.status===401)throw result.reason;
   if(users.status==='rejected')throw users.reason;
   if(streams.status==='rejected')throw streams.reason;
   const live=rows(streams.value,logins,'user_login');
   if(live.size<logins.length&&(streams.value as {pagination?:{cursor?:unknown}}|null)?.pagination?.cursor)
    throw new Error('Incomplete Twitch stream result');
   return {users:rows(users.value,logins,'login'),streams:live};
  };
  const bearer=await access(clientId,clientSecret,signal);
  try {return await query(bearer);}
  catch(error){
   if(!(error instanceof RequestError)||error.status!==401)throw error;
   if(token?.value===bearer)token=undefined;
   const renewed=await access(clientId,clientSecret,signal);
   try{return await query(renewed);}
   catch(retry){
    if(retry instanceof RequestError&&retry.status===401){
     if(token?.value===renewed)token=undefined;
     blockedUntil=Math.max(blockedUntil,clock()+60_000);
    }
    throw retry;
   }
  }
 }

 async function resolveBatch(batch:Array<[string,Waiter[]]>) {
  try {
   const {users,streams}=await lookup(batch.map(([login])=>login));
   for(const [login,waiters] of batch){
    const user=users.get(login),stream=streams.get(login);
    if((user&&(typeof user.id!=='string'||!/^\d+$/.test(user.id)))||
      (stream&&(stream.type!=='live'||!user||stream.user_id!==user.id))){
     for(const waiter of waiters)waiter.reject(new Error('Invalid Twitch stream identity'));
     continue;
    }
    const preview=stream?.thumbnail_url==='https://static-cdn.jtvnw.net/previews-ttv/live_user_'+login+'-{width}x{height}.jpg'
     ? 'https://static-cdn.jtvnw.net/previews-ttv/live_user_'+login+'-640x360.jpg':undefined;
    const data:StreamData={
     status:stream?'live':user?'offline':'unknown',embeddable:null,
     twitch:{login,displayName:metadata(user?.display_name,80),title:metadata(stream?.title,200),...(preview?{preview}:{})},
    };
    for(const waiter of waiters)waiter.resolve(data);
   }
  }catch{
   for(const [,waiters] of batch)for(const waiter of waiters)waiter.reject(new Error('Twitch provider unavailable'));
  }
 }

 return (feed:StreamFeed):Promise<StreamData>=>{
  const login=twitchLogin(feed);
  if(!login)return Promise.reject(new Error('Invalid Twitch feed'));
  return new Promise((resolve,reject)=>{
   const waiters=queued.get(login)??[];
   waiters.push({resolve,reject});queued.set(login,waiters);
   timer??=setTimeout(()=>{
    timer=undefined;
    const batch=[...queued];queued.clear();
    for(let i=0;i<batch.length;i+=batchSize)void resolveBatch(batch.slice(i,i+batchSize));
   },20);
  });
 };
}
export const fetchTwitch=createTwitchProvider();

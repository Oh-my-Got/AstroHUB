import type {StreamData,StreamFeed} from './streams-model.ts';
export const supportedStream=(feed:StreamFeed)=>feed.provider==='YouTube'&&feed.type==='video'&&!!feed.embedRef&&/^[A-Za-z0-9_-]{11}$/.test(feed.embedRef);
export function parseYouTube(value:unknown,id:string):StreamData {
 if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items))throw new Error('Invalid provider data');
 const rows=value.items as Array<{id?:unknown;snippet?:{liveBroadcastContent?:unknown};status?:{embeddable?:unknown}}>;
 if(!rows.length)return {status:'unknown',embeddable:null};
 if(rows.length!==1||rows[0].id!==id)throw new Error('Invalid provider identity');
 const item=rows[0],status=item.snippet?.liveBroadcastContent;
 if(!['live','none','upcoming'].includes(String(status))||typeof item.status?.embeddable!=='boolean')throw new Error('Invalid provider status');
 return {status:status==='live'?'live':status==='upcoming'?'scheduled':'offline',embeddable:item.status.embeddable};
}
export function createYouTubeProvider(request:typeof fetch=fetch,clock=Date.now,key=()=>process.env.YOUTUBE_API_KEY) {
 let blockedUntil=0,minute=0,minuteCalls=0,day='',calls=0;
 return async (feed:StreamFeed):Promise<StreamData>=>{
  if(!supportedStream(feed)||!key())throw new Error('Provider not configured');
  const now=clock(),today=new Date(now).toISOString().slice(0,10);
  if(today!==day){day=today;calls=0;}
  if(now-minute>=60_000){minute=now;minuteCalls=0;}
  if(now<blockedUntil||calls>=4000||minuteCalls>=30)throw new Error('Provider backoff');
  minuteCalls++;calls++;
  const url=new URL('https://www.googleapis.com/youtube/v3/videos');
  url.search=new URLSearchParams({part:'snippet,status',id:feed.embedRef!,fields:'items(id,snippet/liveBroadcastContent,status/embeddable)',key:key()!}).toString();
  try {
   const response=await request(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
   if(!response.ok){blockedUntil=now+(response.status===403?24*60*60_000:5*60_000);throw new Error('Provider unavailable');}
   const text=await response.text();if(text.length>65536)throw new Error('Provider response too large');
   return parseYouTube(JSON.parse(text),feed.embedRef!);
  } catch {blockedUntil=Math.max(blockedUntil,now+60_000);throw new Error('Stream provider unavailable');}
 };
}
export const fetchYouTube=createYouTubeProvider();

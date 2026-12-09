import {formatDateTime} from './date-time.ts';
interface TwitchMetadata {login:string;displayName:string;title:string;preview?:string;}
export interface StreamState {feedId:number;observatoryId?:number;state:'success'|'stale'|'unknown'|'unavailable';data:{status:'live'|'offline'|'scheduled'|'unknown';embeddable:boolean|null;videoId?:string|null;twitch?:TwitchMetadata}|null;checkedAt:string|null;expiresAt:string|null;}
function normalizeTwitch(value:unknown):TwitchMetadata {
 if(!value||typeof value!=='object')throw new Error('Invalid Twitch metadata');
 const {login,displayName,title,preview}=value as TwitchMetadata;
 if(typeof login!=='string'||!/^[a-z0-9_]{1,25}$/.test(login)||typeof displayName!=='string'||displayName.length>80||
   typeof title!=='string'||title.length>200||
   (preview!==undefined&&preview!=='https://static-cdn.jtvnw.net/previews-ttv/live_user_'+login+'-640x360.jpg'))
  throw new Error('Invalid Twitch metadata');
 return {login,displayName,title,...(preview?{preview}:{})};
}
export function normalizeStreams(value:unknown):StreamState[] {
 if(!Array.isArray(value))throw new Error('Invalid stream batch');
 const result:StreamState[]=[];
 for(const item of value){
  if(!item||!Number.isSafeInteger(item.feedId)||item.feedId<1||!['success','stale','unknown','unavailable'].includes(item.state))throw new Error('Invalid stream state');
  if(item.observatoryId!==undefined&&(!Number.isSafeInteger(item.observatoryId)||item.observatoryId<1))throw new Error('Invalid observatory');
  let data=null,checkedAt=null,expiresAt=null,state=item.state;
  if(item.data){
   if(!['live','offline','scheduled','unknown'].includes(item.data.status)||(item.data.embeddable!==null&&typeof item.data.embeddable!=='boolean'))throw new Error('Invalid stream data');
   const checked=Date.parse(item.checkedAt),expires=Date.parse(item.expiresAt);
   if(!Number.isFinite(checked)||!Number.isFinite(expires)||checked>Date.now()+5000||expires!==checked+15*60_000)throw new Error('Invalid stream timestamp');
   if(item.data.videoId!==undefined&&item.data.videoId!==null&&(typeof item.data.videoId!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(item.data.videoId)))throw new Error('Invalid resolved video');
   if(Date.now()-checked<24*60*60_000){data={status:item.data.status,embeddable:item.data.embeddable,...(item.data.videoId!==undefined?{videoId:item.data.videoId}:{}),...(item.data.twitch!==undefined?{twitch:normalizeTwitch(item.data.twitch)}:{})};checkedAt=new Date(checked).toISOString();expiresAt=new Date(expires).toISOString();state=expires<=Date.now()?'stale':state;}
   else state='unknown';
  } else if(state==='success'||state==='stale')throw new Error('Missing stream data');
  result.push({feedId:item.feedId,...(item.observatoryId!==undefined?{observatoryId:item.observatoryId}:{}),state,data,checkedAt,expiresAt});
 }
 if(new Set(result.map(x=>x.feedId)).size!==result.length)throw new Error('Duplicate feed');
 return result;
}
export function streamText(row:StreamState) {
 if(row.checkedAt&&Date.now()-Date.parse(row.checkedAt)>=24*60*60_000)return 'Status unknown.';
 if(!row.data)return row.state==='unavailable'?'Status unavailable.':'Status unknown.';
 const label={live:'Live',offline:'Not live',scheduled:'Scheduled',unknown:'Unknown'}[row.data.status];
 const stale=row.state==='stale'||Date.parse(row.expiresAt!)<=Date.now();
 const provider=row.data.twitch?'Twitch':'YouTube';
 return `${stale?'Stale ':''}${provider} status: ${label}. Checked ${formatDateTime(row.checkedAt)}.${row.data.embeddable===false?' Embedding is restricted; use the source link.':''}`;
}

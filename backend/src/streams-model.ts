export const STREAM_TTL_MS=15*60_000;
export const STREAM_MAX_STALE_MS=24*60*60_000;
export type LiveValue='live'|'offline'|'scheduled'|'unknown';
export interface TwitchMetadata {login:string;displayName:string;title:string;preview?:string;}
export interface StreamData {status:LiveValue;embeddable:boolean|null;videoId?:string|null;twitch?:TwitchMetadata;}
export interface StreamState {state:'success'|'stale'|'unknown'|'unavailable';data:StreamData|null;checkedAt:string|null;expiresAt:string|null;}
export interface StreamFeed {id:number;provider:string;embedRef:string|null;type:string;}
export interface StreamEntry {feedId:number;reference:string;data:StreamData|null;checkedAt:Date|null;expiresAt:Date|null;retryAt:Date|null;failures:number;}
export const streamReference=(feed:StreamFeed)=>JSON.stringify([feed.provider,feed.type,feed.embedRef]);
export const emptyStream=(state:StreamState['state']='unknown'):StreamState=>({state,data:null,checkedAt:null,expiresAt:null});
export function validTwitchMetadata(value:unknown):value is TwitchMetadata {
 if(!value||typeof value!=='object')return false;
 const {login,displayName,title,preview}=value as TwitchMetadata;
 return typeof login==='string'&&/^[a-z0-9_]{1,25}$/.test(login)&&
  typeof displayName==='string'&&displayName.length<=80&&typeof title==='string'&&title.length<=200&&
  (preview===undefined||preview==='https://static-cdn.jtvnw.net/previews-ttv/live_user_'+login+'-640x360.jpg');
}
export function validStreamData(value:unknown):value is StreamData {
 if(!value||typeof value!=='object')return false;
 const row=value as StreamData;
 return ['live','offline','scheduled','unknown'].includes(row.status)&&(row.embeddable===null||typeof row.embeddable==='boolean')&&
  (row.twitch===undefined||validTwitchMetadata(row.twitch))&&
  (row.videoId===undefined||row.videoId===null||(typeof row.videoId==='string'&&/^[A-Za-z0-9_-]{11}$/.test(row.videoId)));
}
export function cachedStream(entry:StreamEntry|null,feed:StreamFeed,now=Date.now()):StreamState {
 if(!entry||entry.reference!==streamReference(feed))return emptyStream();
 if(!validStreamData(entry.data)||!entry.checkedAt||!entry.expiresAt||!Number.isFinite(+entry.checkedAt)||!Number.isFinite(+entry.expiresAt)||+entry.checkedAt>now||+entry.expiresAt!==+entry.checkedAt+STREAM_TTL_MS||now-+entry.checkedAt>STREAM_MAX_STALE_MS)
  return emptyStream(entry.failures?'unavailable':'unknown');
 const fresh=+entry.expiresAt>now;
 const twitch=entry.data.twitch;
 return {state:fresh?'success':'stale',data:{status:entry.data.status,embeddable:entry.data.embeddable,
  ...(twitch?{twitch:{login:twitch.login,displayName:twitch.displayName,title:fresh?twitch.title:'',
   ...(fresh&&entry.data.status==='live'&&twitch.preview?{preview:twitch.preview}:{})}}:{}),
  ...(entry.data.videoId!==undefined?{videoId:+entry.expiresAt>now&&entry.data.status==='live'&&entry.data.embeddable===true?entry.data.videoId:null}:{})},checkedAt:entry.checkedAt.toISOString(),expiresAt:entry.expiresAt.toISOString()};
}

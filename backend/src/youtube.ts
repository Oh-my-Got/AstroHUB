import type {StreamData,StreamFeed} from './streams-model.ts';
import {recurringSource} from './recurring-sources.ts';
export const supportedStream=(feed:StreamFeed)=>!!recurringSource(feed)||(feed.provider==='YouTube'&&feed.type==='video'&&!!feed.embedRef&&/^[A-Za-z0-9_-]{11}$/.test(feed.embedRef));

// Documented Data API endpoints only; credentials never leave the backend.
class YouTubeRequestError extends Error {readonly status:number;constructor(status:number){super('YouTube request unavailable');this.status=status;}}
export function createYouTubeRequest(request:typeof fetch=fetch,key=()=>process.env.YOUTUBE_API_KEY) {
 return async (resource:'search'|'videos',params:Record<string,string>):Promise<unknown>=>{
  if(!key())throw new Error('Provider not configured');
  const url=new URL(`https://www.googleapis.com/youtube/v3/${resource}`);
  url.search=new URLSearchParams({...params,key:key()!}).toString();
  try {
   const response=await request(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
   if(!response.ok)throw new YouTubeRequestError(response.status);
   const text=await response.text();if(text.length>262144)throw new Error();
   return JSON.parse(text);
  }catch(error){if(error instanceof YouTubeRequestError)throw error;throw new Error('YouTube request unavailable');}
 };
}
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
 const api=createYouTubeRequest(request,key);
 return async (feed:StreamFeed):Promise<StreamData>=>{
  if(recurringSource(feed)||!supportedStream(feed)||!key())throw new Error('Provider not configured');
  const now=clock(),today=new Date(now).toISOString().slice(0,10);
  if(today!==day){day=today;calls=0;}
  if(now-minute>=60_000){minute=now;minuteCalls=0;}
  if(now<blockedUntil||calls>=4000||minuteCalls>=30)throw new Error('Provider backoff');
  minuteCalls++;calls++;
  try {
   return parseYouTube(await api('videos',{part:'snippet,status',id:feed.embedRef!,fields:'items(id,snippet/liveBroadcastContent,status/embeddable)'}),feed.embedRef!);
  } catch(error) {blockedUntil=Math.max(blockedUntil,now+(error instanceof YouTubeRequestError?(error.status===403?24*60*60_000:5*60_000):60_000));throw new Error('Stream provider unavailable');}
 };
}
export const fetchYouTube=createYouTubeProvider();

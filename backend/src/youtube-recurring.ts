import {cachedStream,emptyStream,streamReference,STREAM_TTL_MS,type StreamData,type StreamEntry,type StreamFeed} from './streams-model.ts';
import {matchesProgramme,recurringSource,recurringSources} from './recurring-sources.ts';

export const DISCOVERY_TTL_MS=30*60_000;
type Discovery={channelId:string;searchedAt:number;ids:string[]};
type StoredData=StreamData & {discovery?:Discovery};
export type RecurringRow={feed:StreamFeed;entry:StreamEntry|null};
export interface RecurringStore {read():Promise<RecurringRow[]>;write(entries:StreamEntry[]):Promise<void>;}
type Request=(resource:'search'|'videos',params:Record<string,string>)=>Promise<unknown>;
const videoId=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{11}$/.test(value);
function items(value:unknown):any[] {
 if(!value||typeof value!=='object'||!('items' in value)||!Array.isArray(value.items)||value.items.length>50)throw new Error('Invalid YouTube batch');
 if('nextPageToken' in value&&value.nextPageToken)throw new Error('Channel result exceeds bounded discovery; cannot infer absence');
 return value.items;
}
function validDiscovery(value:unknown,channelId:string,now:number):value is Discovery {
 const d=value as Discovery|undefined;
 return !!d&&d.channelId===channelId&&Number.isFinite(d.searchedAt)&&d.searchedAt<=now&&now-d.searchedAt<DISCOVERY_TTL_MS&&
  Array.isArray(d.ids)&&d.ids.length<=50&&d.ids.every(videoId)&&new Set(d.ids).size===d.ids.length;
}
export async function discoverBroadcasts(request:Request,channelId:string,now:number):Promise<Discovery> {
 const rows=items(await request('search',{part:'snippet',channelId,type:'video',eventType:'live',maxResults:'50',
  fields:'nextPageToken,items(id/videoId,snippet(channelId,title))'}));
 const ids:string[]=[];
 for(const row of rows){
  if(!videoId(row.id?.videoId)||row.snippet?.channelId!==channelId||typeof row.snippet?.title!=='string')throw new Error('Invalid discovery identity');
  if(recurringSources.some(s=>s.channelId===channelId&&matchesProgramme(s.programme,row.snippet.title)))ids.push(row.id.videoId);
 }
 if(new Set(ids).size!==ids.length)throw new Error('Duplicate discovery identity');
 return {channelId,searchedAt:now,ids};
}
export async function verifyBroadcasts(request:Request,discovery:Discovery) {
 if(!discovery.ids.length)return [];
 const rows=items(await request('videos',{part:'snippet,status,liveStreamingDetails',id:discovery.ids.join(','),
  fields:'items(id,snippet(channelId,title,liveBroadcastContent),status(embeddable,privacyStatus),liveStreamingDetails(actualStartTime,actualEndTime))'}));
 const seen=new Set<string>();
 for(const row of rows){
  if(!videoId(row.id)||!discovery.ids.includes(row.id)||seen.has(row.id)||row.snippet?.channelId!==discovery.channelId||
    typeof row.snippet?.title!=='string'||!['live','none','upcoming'].includes(row.snippet?.liveBroadcastContent)||
    typeof row.status?.embeddable!=='boolean'||!['public','unlisted','private'].includes(row.status?.privacyStatus))throw new Error('Invalid verified identity');
  seen.add(row.id);
 }
 // Missing candidates may have become private/deleted; absence is not verified offline.
 if(seen.size!==discovery.ids.length)throw new Error('Candidate verification incomplete');
 return rows;
}
export function resolveBroadcast(programme:string,rows:any[]):StreamData {
 const matches=rows.filter(row=>matchesProgramme(programme,row.snippet.title));
 const active=matches.filter(row=>row.snippet.liveBroadcastContent==='live'&&!row.liveStreamingDetails?.actualEndTime);
 if(active.length>1)return {status:'unknown',embeddable:null,videoId:null}; // Never choose by recency alone.
 if(active.length===1){const row=active[0];const allowed=row.status.embeddable&&row.status.privacyStatus==='public'&&
   Number.isFinite(Date.parse(row.liveStreamingDetails?.actualStartTime));
  return {status:'live',embeddable:!!allowed,videoId:allowed?row.id:null};}
 return {status:matches.some(row=>row.snippet.liveBroadcastContent==='upcoming')?'scheduled':'offline',embeddable:null,videoId:null};
}

// Reuses StreamCache rows/TTL/backoff. Both physical feeds share discovery and verification.
// One backend process coalesces work; persisted discovery survives ordinary restarts.
export function createRecurringService(store:RecurringStore,request:Request,clock=Date.now){
 const pending=new Map<string,Promise<RecurringRow[]>>();
 let failureUntil=0; // Cache-store outages must not cause provider calls per visitor.
 async function refresh(channelId:string):Promise<RecurringRow[]>{
  const rows=(await store.read()).filter(row=>recurringSource(row.feed)?.channelId===channelId);
  const now=clock();
  if(!rows.length)return rows;
  if(rows.every(row=>cachedStream(row.entry,row.feed,now).state==='success'))return rows;
  if(now<failureUntil||rows.some(row=>row.entry?.retryAt&&+row.entry.retryAt>now))return rows;
  let discovery:Discovery|undefined=rows.map(row=>(row.entry?.data as StoredData|null)?.discovery)
   .filter((d):d is Discovery=>validDiscovery(d,channelId,now)).sort((a,b)=>b.searchedAt-a.searchedAt)[0];
  try {
   if(!discovery)discovery=await discoverBroadcasts(request,channelId,now);
   const verified=await verifyBroadcasts(request,discovery);
   const next=rows.map(({feed})=>({feedId:feed.id,reference:streamReference(feed),
    data:{...resolveBroadcast(recurringSource(feed)!.programme,verified),discovery},
    checkedAt:new Date(now),expiresAt:new Date(now+STREAM_TTL_MS),retryAt:null,failures:0}));
   await store.write(next);
   return rows.map(row=>({...row,entry:next.find(e=>e.feedId===row.feed.id)!}));
  }catch{
   const failures=Math.min(Math.max(...rows.map(r=>r.entry?.failures??0))+1,5);
   const retryAt=new Date(now+Math.min(5*60_000*2**(failures-1),60*60_000));
   failureUntil=+retryAt;
   const next=rows.map(({feed,entry})=>({feedId:feed.id,reference:streamReference(feed),
    data:entry?.reference===streamReference(feed)?{...entry.data,discovery} as StoredData:null,
    checkedAt:entry?.checkedAt??null,expiresAt:entry?.expiresAt??null,retryAt,failures}));
   try{await store.write(next);}catch{/* Keep local backoff even when PostgreSQL cannot persist it. */}
   return rows.map(row=>({...row,entry:next.find(e=>e.feedId===row.feed.id)!}));
  }
 }
 return {async get(feed:StreamFeed){
  const source=recurringSource(feed);if(!source)return emptyStream();
  let task=pending.get(source.channelId);
  if(!task){task=refresh(source.channelId).finally(()=>pending.delete(source.channelId));pending.set(source.channelId,task);}
  try{const rows=await task;const entry=rows.find(r=>r.feed.id===feed.id)?.entry??null;
   return cachedStream(entry,feed,clock());}catch{return emptyStream('unavailable');}
 }};
}

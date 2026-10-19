import {cachedStream,emptyStream,streamReference,validStreamData,STREAM_TTL_MS,type StreamData,type StreamFeed,type StreamEntry,type StreamState} from './streams-model.ts';
export interface StreamStore {read(id:number):Promise<StreamEntry|null>;write(entry:StreamEntry):Promise<void>;}
// One backend process: deduplicate detail requests and the bounded refresh cycle.
export function createStreamService(store:StreamStore,provider:(feed:StreamFeed)=>Promise<StreamData>,clock=Date.now) {
 const pending=new Map<number,{reference:string;task:Promise<StreamState>}>();
 async function load(feed:StreamFeed):Promise<StreamState> {
  const entry=await store.read(feed.id),reference=streamReference(feed),cached=cachedStream(entry,feed,clock());
  if(cached.state==='success')return cached;
  if(entry?.reference===reference&&entry.retryAt&&+entry.retryAt>clock())return cached;
  try {
   const data=await provider(feed);
   if(!validStreamData(data))throw new Error('Invalid stream result');
   const checkedAt=new Date(clock());
   const next={feedId:feed.id,reference,data,checkedAt,expiresAt:new Date(+checkedAt+STREAM_TTL_MS),retryAt:null,failures:0};
   await store.write(next);return cachedStream(next,feed,clock());
  } catch {
   const failures=Math.min((entry?.reference===reference?entry.failures:0)+1,5);
   const next={feedId:feed.id,reference,data:cached.data,checkedAt:cached.checkedAt?new Date(cached.checkedAt):null,expiresAt:cached.expiresAt?new Date(cached.expiresAt):null,retryAt:new Date(clock()+Math.min(5*60_000*2**(failures-1),60*60_000)),failures};
   try {await store.write(next);}catch{/* Cache outage cannot fabricate a successful refresh. */}
   return cached.data?cached:emptyStream('unavailable');
  }
 }
 function get(feed:StreamFeed):Promise<StreamState> {
  const reference=streamReference(feed),active=pending.get(feed.id);
  if(active)return active.reference===reference?active.task:active.task.catch(()=>undefined).then(()=>get(feed));
  const task=load(feed).finally(()=>pending.delete(feed.id));pending.set(feed.id,{reference,task});return task;
 }
 return {get};
}

import {database} from './database.ts';
import {Prisma} from './generated/prisma/client.ts';
import {createStreamService} from './streams-service.ts';
import {cachedStream,emptyStream,streamReference,validStreamData,STREAM_MAX_STALE_MS,type StreamEntry} from './streams-model.ts';
import {fetchYouTube,supportedStream} from './youtube.ts';
const project=(row:{feedId:number;reference:string;data:unknown;checkedAt:Date|null;expiresAt:Date|null;retryAt:Date|null;failures:number}):StreamEntry=>({...row,data:validStreamData(row.data)?row.data:null});
export const streamService=createStreamService({
 async read(feedId){const row=await database.streamCache.findUnique({where:{feedId}});return row?project(row):null;},
 async write(entry){
  await database.$transaction(async tx=>{
   const feed=await tx.feed.findUnique({where:{id:entry.feedId}});
   if(!feed?.enabled||streamReference(feed)!==entry.reference)return;
   const data={...entry,data:entry.data?entry.data as unknown as Prisma.InputJsonValue:Prisma.DbNull};
   await tx.streamCache.upsert({where:{feedId:entry.feedId},create:data,update:data});
  });
 }
},fetchYouTube);
export async function readStreamCache(){
 const feeds=await database.feed.findMany({where:{enabled:true},include:{stream:true},orderBy:{id:'asc'}});
 return feeds.map(feed=>({feedId:feed.id,observatoryId:feed.observatoryId,...cachedStream(feed.stream?project(feed.stream):null,feed)}));
}
export async function detailStreams(slug:string){
 const site=await database.observatory.findUnique({where:{slug},select:{feeds:{where:{enabled:true},orderBy:{id:'asc'}}}});
 if(!site)return null;
 const result=await Promise.all(site.feeds.map(async feed=>{
  let state=emptyStream();
  if(supportedStream(feed))try{state=await streamService.get(feed);}catch{state=emptyStream('unavailable');}
  return {feedId:feed.id,...state};
 }));
 return result;
}
export function startStreamRefresh(){
 let cursor=0,stopped=false,pending:Promise<void>|undefined;
 async function run(){
  await database.streamCache.deleteMany({where:{checkedAt:{lt:new Date(Date.now()-STREAM_MAX_STALE_MS)}}});
  if(!process.env.YOUTUBE_API_KEY)return;
  let feeds=await database.feed.findMany({where:{enabled:true,provider:'YouTube',type:'video',id:{gt:cursor}},orderBy:{id:'asc'},take:20});
  if(!feeds.length){cursor=0;feeds=await database.feed.findMany({where:{enabled:true,provider:'YouTube',type:'video'},orderBy:{id:'asc'},take:20});}
  for(const feed of feeds){if(stopped)break;cursor=feed.id;if(supportedStream(feed)){await streamService.get(feed);await new Promise(r=>setTimeout(r,1100));}}
 }
 const tick=()=>{if(!stopped&&!pending)pending=run().catch(()=>console.error('Stream refresh unavailable.')).finally(()=>{pending=undefined;});};
 tick();const timer=setInterval(tick,15*60_000);timer.unref();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}

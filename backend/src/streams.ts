import {database} from './database.ts';
import {Prisma} from './generated/prisma/client.ts';
import {createStreamService} from './streams-service.ts';
import {cachedStream,emptyStream,streamReference,validStreamData,STREAM_MAX_STALE_MS,type StreamEntry} from './streams-model.ts';
import {createYouTubeRequest,fetchYouTube,supportedStream as supportedYouTube} from './youtube.ts';
import {fetchTwitch,twitchLogin} from './twitch.ts';
import {recurringSource,recurringSources,recurringReference} from './recurring-sources.ts';
import {createRecurringService} from './youtube-recurring.ts';
const supportedStream=(feed:Parameters<typeof supportedYouTube>[0])=>supportedYouTube(feed)||!!twitchLogin(feed);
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
},feed=>twitchLogin(feed)?fetchTwitch(feed):fetchYouTube(feed));
export const recurringService=createRecurringService({
 async read(){
  const feeds=await database.feed.findMany({where:{enabled:true,provider:'YouTube',type:'video',
   embedRef:{in:recurringSources.map(s=>recurringReference(s.slug))}},include:{stream:true}});
  return feeds.map(feed=>({feed,entry:feed.stream?project(feed.stream):null}));
 },
 async write(entries){await database.$transaction(async tx=>{
  for(const entry of entries){
   const feed=await tx.feed.findUnique({where:{id:entry.feedId}});
   if(!feed?.enabled||streamReference(feed)!==entry.reference)throw new Error('Recurring source changed');
   const data={...entry,data:entry.data?entry.data as unknown as Prisma.InputJsonValue:Prisma.DbNull};
   await tx.streamCache.upsert({where:{feedId:entry.feedId},create:data,update:data});
  }
 });}
},createYouTubeRequest());
const getStream=(feed:Parameters<typeof streamService.get>[0])=>recurringSource(feed)?recurringService.get(feed):streamService.get(feed);
export async function readStreamCache(){
 const feeds=await database.feed.findMany({where:{enabled:true},include:{stream:true},orderBy:{id:'asc'}});
 return feeds.filter(supportedStream).map(feed=>({feedId:feed.id,observatoryId:feed.observatoryId,...cachedStream(feed.stream?project(feed.stream):null,feed)}));
}
export async function detailStreams(slug:string){
 const site=await database.observatory.findUnique({where:{slug},select:{feeds:{where:{enabled:true},orderBy:{id:'asc'}}}});
 if(!site)return null;
 const result=await Promise.all(site.feeds.map(async feed=>{
  let state=emptyStream();
  if(supportedStream(feed))try{state=await getStream(feed);}catch{state=emptyStream('unavailable');}
  return {feedId:feed.id,...state};
 }));
 return result;
}
export function startStreamRefresh(){
 let cursor=0,twitchCursor=0,stopped=false,pending:Promise<void>|undefined;
 async function refreshTwitch(){
  if(!process.env.TWITCH_CLIENT_ID||!process.env.TWITCH_CLIENT_SECRET)return;
  const where={enabled:true,provider:'Twitch',type:'video'} satisfies Prisma.FeedWhereInput;
  let feeds=await database.feed.findMany({where:{...where,id:{gt:twitchCursor}},orderBy:{id:'asc'},take:20});
  if(!feeds.length){twitchCursor=0;feeds=await database.feed.findMany({where,orderBy:{id:'asc'},take:20});}
  if(stopped||!feeds.length)return;
  twitchCursor=feeds.at(-1)!.id;
  await Promise.allSettled(feeds.filter(supportedStream).map(getStream));
 }
 async function refreshYouTube(){
  if(!process.env.YOUTUBE_API_KEY)return;
  let feeds=await database.feed.findMany({where:{enabled:true,provider:'YouTube',type:'video',id:{gt:cursor}},orderBy:{id:'asc'},take:20});
  if(!feeds.length){cursor=0;feeds=await database.feed.findMany({where:{enabled:true,provider:'YouTube',type:'video'},orderBy:{id:'asc'},take:20});}
  for(const feed of feeds){if(stopped)break;cursor=feed.id;if(supportedStream(feed)){await getStream(feed);await new Promise(r=>setTimeout(r,1100));}}
 }
 async function run(){
  await database.streamCache.deleteMany({where:{checkedAt:{lt:new Date(Date.now()-STREAM_MAX_STALE_MS)}}});
  const results=await Promise.allSettled([refreshYouTube(),refreshTwitch()]);
  if(results.some(result=>result.status==='rejected'))throw new Error('Stream refresh unavailable');
 }
 const tick=()=>{if(!stopped&&!pending)pending=run().catch(()=>console.error('Stream refresh unavailable.')).finally(()=>{pending=undefined;});};
 // Check for newly imported/expired feeds promptly; get() retains the 15-minute
 // provider cache and backoff, so this does not poll YouTube every minute.
 tick();const timer=setInterval(tick,60_000);timer.unref();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseYouTube,createYouTubeProvider,supportedStream} from '../src/youtube.ts';
import {createStreamService} from '../src/streams-service.ts';
import {cachedStream,streamReference,STREAM_TTL_MS,STREAM_MAX_STALE_MS} from '../src/streams-model.ts';
const feed={id:1,provider:'YouTube',type:'video',embedRef:'pIqjCQRaLf0'};
const payload=status=>({items:[{id:feed.embedRef,snippet:{liveBroadcastContent:status},status:{embeddable:true}}]});
test('YouTube validates identities and explicit live/scheduled/not-live; missing is unknown',()=>{
 for(const [value,expected] of [['live','live'],['none','offline'],['upcoming','scheduled']])assert.equal(parseYouTube(payload(value),feed.embedRef).status,expected);
 assert.equal(parseYouTube({items:[]},feed.embedRef).status,'unknown');
 for(const value of [{},payload('bad'),{items:[{id:'wrong'}]}, {items:[...payload('live').items,...payload('live').items]}])assert.throws(()=>parseYouTube(value,feed.embedRef));
 assert.equal(supportedStream({...feed,embedRef:'https://evil.test'}),false);
});
test('provider request uses known IDs, limited fields, secret only upstream and quota backoff',async()=>{
 let now=Date.UTC(2026,9,13),calls=0;
 const provider=createYouTubeProvider(async(url,options)=>{calls++;assert.equal(url.origin,'https://www.googleapis.com');assert.equal(url.searchParams.get('id'),feed.embedRef);assert.equal(url.searchParams.get('key'),'test-key');assert.equal(options.redirect,'error');return new Response(JSON.stringify(payload('live')));},()=>now,()=> 'test-key');
 assert.equal((await provider(feed)).status,'live');assert.equal(calls,1);
 let failures=0;const limited=createYouTubeProvider(async()=>{failures++;return new Response('{}',{status:403});},()=>now,()=> 'test-key');
 await assert.rejects(limited(feed));now+=60*60_000;await assert.rejects(limited(feed));assert.equal(failures,1);
 const absent=createYouTubeProvider(async()=>{throw new Error('must not fetch');},()=>now,()=>undefined);await assert.rejects(absent(feed));
});
test('cache deduplicates parallel reads; preserves timestamps on failure and expires stale data',async()=>{
 let now=Date.UTC(2026,9,13),entry=null,calls=0,fail=false;
 const store={async read(){return entry;},async write(value){entry=value;}};
 const service=createStreamService(store,async()=>{calls++;if(fail)throw new Error();return {status:'live',embeddable:true};},()=>now);
 const results=await Promise.all(Array.from({length:10},()=>service.get(feed)));assert.equal(calls,1);assert.ok(results.every(r=>r.state==='success'));
 const checked=entry.checkedAt;await service.get(feed);assert.equal(calls,1);
 now+=STREAM_TTL_MS+1;fail=true;assert.equal((await service.get(feed)).state,'stale');assert.equal(+entry.checkedAt,+checked);assert.equal(calls,2);
 await service.get(feed);assert.equal(calls,2);
 now+=STREAM_MAX_STALE_MS;assert.equal((await service.get(feed)).state,'unavailable');assert.equal(entry.data,null);
 const changed={...feed,embedRef:'aaaaaaaaaaa'};assert.equal(cachedStream(entry,changed,now).state,'unknown');
 assert.equal(cachedStream({...entry,reference:streamReference(feed),data:{status:'offline',embeddable:true},checkedAt:new Date(now+1000),expiresAt:new Date(now+1000+STREAM_TTL_MS)},feed,now).state,'unavailable');
});
test('failed provider without previous data never claims offline',async()=>{
 let entry=null;const service=createStreamService({async read(){return entry;},async write(e){entry=e;}},async()=>{throw new Error();});
 const result=await service.get(feed);assert.equal(result.state,'unavailable');assert.equal(result.data,null);
});

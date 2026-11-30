import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRecurringService,resolveBroadcast,DISCOVERY_TTL_MS} from '../src/youtube-recurring.ts';
import {recurringSources,recurringReference,matchesProgramme} from '../src/recurring-sources.ts';
import {STREAM_TTL_MS} from '../src/streams-model.ts';
import {validateCatalogue} from '../src/catalogue-import.ts';
import {catalogueRecurring} from '../src/catalogue-recurring.ts';
const channelId=recurringSources[0].channelId;
const everest='WEBCAM NEPAL LIVE - HOTEL EVEREST VIEW - ALLSKY';
const harrow='ALL-SKY LIVE | HARROW, LONDON, UK | NIGHT SKY & ASTRONOMY | 2026-11-29';
const video=(id,title,state='live',embeddable=true)=>({id,snippet:{channelId,title,liveBroadcastContent:state},status:{embeddable,privacyStatus:'public'},liveStreamingDetails:{actualStartTime:'2026-01-01T00:00:00Z',...(state==='none'?{actualEndTime:'2026-01-02T00:00:00Z'}:{})}});
function fixture(){
 let now=Date.parse('2026-11-29T15:00:00Z'),videos=[video('abcdefghijk',everest),video('12345678901',harrow)],fail=false,failWrite=false;
 const rows=recurringSources.map((s,i)=>({feed:{id:i+1,provider:'YouTube',type:'video',embedRef:recurringReference(s.slug)},entry:null}));
 const calls=[];
 const store={async read(){return structuredClone(rows);},async write(entries){if(failWrite)throw new Error();for(const e of entries)rows.find(r=>r.feed.id===e.feedId).entry=structuredClone(e);}};
 const request=async(resource,params)=>{calls.push({resource,params});if(fail)throw new Error();return {items:resource==='search'?videos.filter(v=>v.snippet.liveBroadcastContent==='live').map(v=>({id:{videoId:v.id},snippet:v.snippet})):videos.filter(v=>params.id.split(',').includes(v.id))};};
 const make=()=>createRecurringService(store,request,()=>now);
 return {rows,calls,make,advance(ms){now+=ms;},set videos(v){videos=v;},set fail(v){fail=v;},set failWrite(v){failWrite=v;}};
}
test('strict source matching separates NIGHT, DAY, other installations and publishers',()=>{
 assert.ok(matchesProgramme('everest',everest));assert.ok(matchesProgramme('harrow-night',harrow));
 assert.ok(matchesProgramme('harrow-night','Harrow All-Sky NIGHT - 2026-10-31'));
 for(const title of ['Harrow All-Sky DAY','Harrow allsky NIGHT aircraft','Harrow NIGHT wildlife','Harrow skyline night','Pokhara ALLSKY NIGHT',everest])assert.equal(matchesProgramme('harrow-night',title),false);
 for(const title of ['Hotel Everest View panorama','Hotel Everest View ALLSKY panoramic','Everest ALLSKY',harrow])assert.equal(matchesProgramme('everest',title),false);
});
test('shared discovery, cache hits, ID changes and persisted restart keep stable feed identities',async()=>{
 const f=fixture(),service=f.make();
 const result=await Promise.all(f.rows.map(r=>service.get(r.feed)));
 assert.deepEqual(result.map(r=>r.data.videoId),['abcdefghijk','12345678901']);
 assert.equal(f.calls.filter(c=>c.resource==='search').length,1);assert.equal(f.calls.length,2);
 await f.make().get(f.rows[1].feed);assert.equal(f.calls.length,2,'fresh persisted cache after restart');
 f.advance(STREAM_TTL_MS+1);await f.make().get(f.rows[0].feed);
 assert.equal(f.calls.filter(c=>c.resource==='search').length,1,'reuse persisted channel discovery');
 f.advance(DISCOVERY_TTL_MS);f.videos=[video('zyxwvutsrqp',everest),video('10987654321',harrow)];
 const changed=await f.make().get(f.rows[0].feed);assert.equal(changed.data.videoId,'zyxwvutsrqp');
 assert.deepEqual(f.rows.map(r=>r.feed.id),[1,2]);assert.ok(f.rows.every(r=>r.feed.embedRef.startsWith('recurring:')));
});
test('no active broadcast, ended videos, restricted embedding and ambiguity never yield a player',async()=>{
 const f=fixture();f.videos=[];const result=await f.make().get(f.rows[0].feed);
 assert.equal(result.data.status,'offline');assert.equal(result.data.videoId,null);
 assert.equal(f.calls.length,1);await f.make().get(f.rows[1].feed);assert.equal(f.calls.length,1);
 assert.equal(resolveBroadcast('everest',[video('abcdefghijk',everest,'none')]).videoId,null);
 assert.equal(resolveBroadcast('everest',[video('abcdefghijk',everest,'live',false)]).embeddable,false);
 assert.equal(resolveBroadcast('everest',[video('abcdefghijk',everest),video('12345678901',everest)]).status,'unknown');
 assert.equal(resolveBroadcast('harrow-night',[video('abcdefghijk',harrow,'upcoming')]).status,'scheduled');
});
test('temporary errors preserve stale metadata, suppress playback and back off across restart',async()=>{
 const f=fixture();await f.make().get(f.rows[0].feed);f.advance(DISCOVERY_TTL_MS+1);f.fail=true;
 const result=await f.make().get(f.rows[0].feed);assert.equal(result.state,'stale');assert.equal(result.data.videoId,null);
 const count=f.calls.length;await f.make().get(f.rows[1].feed);assert.equal(f.calls.length,count);
 f.advance(5*60_000+1);f.fail=false;assert.equal((await f.make().get(f.rows[0].feed)).data.videoId,'abcdefghijk');
});
test('cache write failure fails closed and bounds repeated visitor lookups',async()=>{
 const f=fixture();f.failWrite=true;const service=f.make();
 assert.notEqual((await service.get(f.rows[0].feed)).state,'success');
 const count=f.calls.length;await service.get(f.rows[1].feed);assert.equal(f.calls.length,count);
});
test('foreign channel or incomplete candidate metadata cannot become an offline or live result',async()=>{
 const f=fixture();f.videos=[{...video('abcdefghijk',everest),snippet:{channelId:'wrong',title:everest,liveBroadcastContent:'live'}}];
 assert.equal((await f.make().get(f.rows[0].feed)).state,'unavailable');
 const g=fixture();await g.make().get(g.rows[0].feed);g.advance(STREAM_TTL_MS+1);g.videos=[];
 assert.equal((await g.make().get(g.rows[0].feed)).state,'stale');
});
test('recurring importer accepts only configured source/channel pairs',()=>{
 validateCatalogue(catalogueRecurring);
 for(const change of [r=>r.slug='unapproved',r=>r.feeds[0].embedRef='recurring:other',r=>r.feeds[0].sourceUrl='https://www.youtube.com/channel/wrong/streams']){
  const rows=structuredClone(catalogueRecurring);change(rows[0]);assert.throws(()=>validateCatalogue(rows));
 }
});

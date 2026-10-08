import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeOpenMeteo,fetchOpenMeteo} from '../src/open-meteo.ts';
import {createConditionsService,cachedConditions} from '../src/conditions-service.ts';
import {createRefreshCycle} from '../src/conditions-refresh.ts';
import {WEATHER_TTL_MS} from '../src/conditions-model.ts';
const start=Date.parse('2026-10-07T10:00:00Z');
const data={source:'Open-Meteo',observedAt:new Date(start).toISOString(),temperatureC:4,humidityPercent:65,cloudCoverPercent:20,windSpeedKmh:12};
const site={id:1,latitude:-24,longitude:-70};
const raw={utc_offset_seconds:0,current:{time:'2026-10-07T10:00',temperature_2m:4,relative_humidity_2m:65,cloud_cover:20,wind_speed_10m:12},current_units:{temperature_2m:'°C',relative_humidity_2m:'%',cloud_cover:'%',wind_speed_10m:'km/h'}};
function setup(){
 let now=start,calls=0,fail=false;const entries=new Map();
 const service=createConditionsService({async read(id){return entries.get(id)??null;},async write(row){entries.set(row.id,row);}},async()=>{calls++;await new Promise(r=>setTimeout(r,5));if(fail)throw new Error('controlled outage');return {...data,observedAt:new Date(now).toISOString()};},()=>now);
 return {service,entries,calls:()=>calls,advance(ms){now+=ms;},outage(){fail=true;},recover(){fail=false;}};
}
test('adapter validates units, UTC model time, values, missing fields and normalizes without fake zeroes',()=>{
 assert.deepEqual(normalizeOpenMeteo(raw,start),data);
 assert.equal(normalizeOpenMeteo({...raw,current:{...raw.current,cloud_cover:null}},start).cloudCoverPercent,null);
 assert.equal(normalizeOpenMeteo({...raw,current:{time:raw.current.time,temperature_2m:4}},start).humidityPercent,null);
 for(const value of [null,{}, {...raw,utc_offset_seconds:3600},{...raw,current:{...raw.current,time:'2026-10-07T12:00'}},{...raw,current:{...raw.current,cloud_cover:101}},{...raw,current:{...raw.current,wind_speed_10m:'12'}},{...raw,current_units:{...raw.current_units,temperature_2m:'°F'}},{...raw,current:{time:raw.current.time}}])assert.throws(()=>normalizeOpenMeteo(value,start));
});
test('concurrent initial/detail/timer reads share one provider call; fresh hit preserves timestamps',async()=>{
 const s=setup();const results=await Promise.all(Array.from({length:25},()=>s.service.get(site)));assert.equal(s.calls(),1);assert.ok(results.every(row=>row.state==='success'));assert.deepEqual(await s.service.get(site),results[0]);assert.equal(s.calls(),1);
 s.advance(WEATHER_TTL_MS);const refreshed=await s.service.get(site);assert.equal(s.calls(),2);assert.notEqual(refreshed.fetchedAt,results[0].fetchedAt);
});
test('expired failures retain original data/timestamps with bounded persistent backoff; missing cache is unavailable',async()=>{
 const s=setup();const first=await s.service.get(site);s.advance(WEATHER_TTL_MS);s.outage();const stale=await s.service.get(site);assert.equal(stale.state,'stale');assert.deepEqual(stale.data,first.data);assert.equal(stale.fetchedAt,first.fetchedAt);assert.equal(stale.expiresAt,first.expiresAt);
 for(let i=0;i<10;i++)await s.service.get(site);assert.equal(s.calls(),2);assert.equal(s.entries.get(1).failures,1);
 s.advance(5*60_000);await s.service.get(site);assert.equal(s.calls(),3);assert.equal(s.entries.get(1).failures,2);
 s.advance(10*60_000);s.recover();assert.equal((await s.service.get(site)).state,'success');assert.equal(s.entries.get(1).failures,0);
 const missing=setup();missing.outage();assert.equal((await missing.service.get(site)).state,'unavailable');await missing.service.get(site);assert.equal(missing.calls(),1);
});
test('cache-only projection never calls provider, marks expiration, and coordinate changes discard old data',async()=>{
 const s=setup();assert.equal(cachedConditions(null,site,start).state,'unknown');await s.service.get(site);
 assert.equal(cachedConditions(s.entries.get(1),site,start+WEATHER_TTL_MS).state,'stale');assert.equal(s.calls(),1);
 assert.equal(cachedConditions(s.entries.get(1),{...site,latitude:2},start).state,'unknown');
 await s.service.get({...site,latitude:2});assert.equal(s.calls(),2);
 assert.equal((await s.service.get({...site,id:2,latitude:999})).state,'unavailable');assert.equal(s.calls(),2);
});
test('malformed normalized provider result cannot enter cache',async()=>{
 let stored;const service=createConditionsService({async read(){return null;},async write(row){stored=row;}},async()=>({...data,cloudCoverPercent:NaN}),()=>start);
 assert.equal((await service.get(site)).state,'unavailable');assert.equal(stored.data,null);assert.equal(stored.fetchedAt,null);
});
test('refresh batches are bounded, sequential, non-overlapping and fair; one failure does not stop later sites',async()=>{
 const rows=Array.from({length:45},(_,i)=>({...site,id:i+1}));let active=0,maxActive=0;const seen=[];
 const cycle=createRefreshCycle(async(after,limit)=>rows.filter(row=>row.id>after).slice(0,limit),async site=>{active++;maxActive=Math.max(active,maxActive);seen.push(site.id);await new Promise(r=>setTimeout(r,1));active--;if(site.id===3)throw new Error('one failed');});
 await Promise.all([cycle.tick(),cycle.tick(),cycle.tick()]);assert.equal(seen.length,20);assert.equal(maxActive,1);
 await cycle.tick();assert.equal(seen.length,40);await cycle.tick();assert.equal(seen.length,45);await cycle.tick();assert.deepEqual(seen.slice(45),rows.slice(0,20).map(row=>row.id));cycle.stop();await cycle.tick();assert.equal(seen.length,65);
});
test('adapter uses only bounded backend fetch with requested units; HTTP errors do not normalize as data',async()=>{
 const original=globalThis.fetch;let options;
 try{globalThis.fetch=async(url,opts)=>{options=opts;assert.equal(url.origin,'https://api.open-meteo.com');assert.equal(url.searchParams.get('timezone'),'GMT');assert.equal(url.searchParams.get('current').split(',').length,4);return new Response('{}',{status:429});};await assert.rejects(fetchOpenMeteo(1,2));assert.equal(options.redirect,'error');assert.ok(options.signal);}
 finally{globalThis.fetch=original;}
});
// Coordinate edits during an active refresh must queue a new read, not share old-location weather.
test('single-flight serializes coordinate edits instead of returning the previous location result',async()=>{
 const entries=new Map();let calls=0,release;
 const service=createConditionsService({async read(id){return entries.get(id)??null;},async write(row){entries.set(row.id,row);}},async(latitude)=>{calls++;if(calls===1)await new Promise(r=>release=r);return {...data,temperatureC:latitude};},()=>start);
 const first=service.get(site);await new Promise(r=>setTimeout(r,10));const changed=service.get({...site,latitude:3});release();await first;assert.equal((await changed).data.temperatureC,3);assert.equal(calls,2);assert.equal(entries.get(1).latitude,3);
});
test('cache projection and provider persistence expose only normalized public weather fields',async()=>{
 let entry;const service=createConditionsService({async read(){return null;},async write(row){entry=row;}},async()=>({...data,privateSession:'must-not-leak'}),()=>start);
 const result=await service.get(site);assert.equal(result.data.privateSession,undefined);assert.equal(entry.data.privateSession,undefined);
 const projected=cachedConditions({...entry,data:{...data,privateSession:'must-not-leak'}},site,start);assert.equal(projected.data.privateSession,undefined);
});

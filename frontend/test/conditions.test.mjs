import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeConditions,effectiveConditions,conditionsText} from '../src/lib/conditions.ts';
const stamp='2026-10-07T10:00:00.000Z';const value={state:'success',data:{source:'Open-Meteo',observedAt:stamp,temperatureC:5,humidityPercent:null,cloudCoverPercent:25,windSpeedKmh:10},fetchedAt:stamp,expiresAt:'2026-10-07T10:15:00.000Z'};
test('normalized public conditions validate all fields, preserve null and exclude extra private data',()=>{
 assert.deepEqual(normalizeConditions({...value,session:'private'}),value);assert.equal(normalizeConditions(value).data.humidityPercent,null);
 for(const data of [null,{}, {...value,state:'online'}, {...value,data:{...value.data,cloudCoverPercent:'0'}},{...value,data:{...value.data,windSpeedKmh:-1}},{...value,fetchedAt:'bad'},{...value,expiresAt:stamp},{...value,data:{...value.data,temperatureC:null,cloudCoverPercent:null,windSpeedKmh:null}}])assert.equal(normalizeConditions(data),null);
 assert.deepEqual(normalizeConditions({state:'unknown',data:null,fetchedAt:null,expiresAt:null}),{state:'unknown',data:null,fetchedAt:null,expiresAt:null});
});
test('expired snapshots display stale using backend expiry, with model/retrieval timestamps preserved',()=>{
 assert.equal(effectiveConditions(value).state,'stale');assert.equal(effectiveConditions(value).data.observedAt,stamp);assert.match(conditionsText(value,true),/last known/);assert.match(conditionsText(null),/No cached/);
});

test('simultaneous gallery consumers share one read; failed reads retry only through explicit intent',async()=>{
 const {createGalleryCacheReader}=await import('../src/lib/gallery-cache.ts');let calls=0,fail=true;
 const reader=createGalleryCacheReader(async()=>{calls++;await new Promise(r=>setTimeout(r,5));if(fail)throw new Error('controlled');return {};});
 await Promise.allSettled([reader.load(),reader.load(),reader.load()]);assert.equal(calls,1);await assert.rejects(reader.load());assert.equal(calls,1);
 fail=false;await Promise.all([reader.load(true),reader.load(true)]);assert.equal(calls,2);await reader.load();assert.equal(calls,2);
});

test('shared refresh publishes once per read, isolates consumers and releases subscriptions',async()=>{
 const {createGalleryCacheReader}=await import('../src/lib/gallery-cache.ts');
 let calls=0,fail=false;const seen=[];
 const reader=createGalleryCacheReader(async()=>{calls++;if(fail)throw Error('fixture');return {conditions:{},streams:[]};});
 reader.subscribe(()=>{throw Error('broken consumer');});
 const stop=reader.subscribe(update=>seen.push(update.ok));
 await Promise.all([reader.load(),reader.load(true)]);assert.equal(calls,1);assert.deepEqual(seen,[true]);
 await reader.load();assert.deepEqual(seen,[true]);
 fail=true;await assert.rejects(reader.load(true));assert.deepEqual(seen,[true,false]);
 stop();fail=false;await reader.load(true);assert.deepEqual(seen,[true,false]);assert.equal(calls,3);
});

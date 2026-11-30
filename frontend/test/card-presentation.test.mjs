import assert from 'node:assert/strict';
import {test} from 'node:test';
import {cloudLabel,weatherFreshness,cardStreamStatus,countryFlag,sourceDescription,cardIdentity} from '../src/lib/card-presentation.ts';
const now=Date.now();
const stream=(status,state='success')=>({state,data:{status,embeddable:true},checkedAt:new Date(now-60000).toISOString(),expiresAt:new Date(now+60000).toISOString()});
test('cloud band boundaries and missing values',()=>{
 for(const [n,label] of [[0,'Clear sky'],[20,'Clear sky'],[21,'Mostly clear'],[40,'Mostly clear'],[41,'Partly obscured'],[70,'Partly obscured'],[71,'Overcast'],[100,'Overcast'],[null,'Cloud cover unknown']])assert.equal(cloudLabel(n),label);
});
test('freshness uses retrieval age, never fabricates missing data',()=>{
 const value={state:'success',data:{},fetchedAt:new Date(now-5*60000).toISOString(),expiresAt:new Date(now+60000).toISOString()};
 assert.equal(weatherFreshness(value,now),'Updated 5 min ago');
 assert.equal(weatherFreshness({...value,state:'stale',fetchedAt:new Date(now-16*60000).toISOString()},now),'Cached data · 16 min ago');
 assert.equal(weatherFreshness(null,now),'Weather unavailable');
});
test('one badge: live precedence; stale and incomplete results never claim offline or current live',()=>{
 assert.equal(cardStreamStatus([stream('offline'),stream('live')],now),'live');
 assert.equal(cardStreamStatus([stream('scheduled'),stream('unknown')],now),'scheduled');
 assert.equal(cardStreamStatus([stream('offline'),stream('offline')],now),'offline');
 for(const rows of [[],[stream('live','stale')],[stream('offline'),stream('unknown')],[stream('live','unavailable')],[{...stream('live'),expiresAt:new Date(now-1).toISOString()}]])assert.equal(cardStreamStatus(rows,now),'unknown');
});
test('source descriptions deduplicate title-derived types without claiming a current broadcast',()=>{
 assert.equal(sourceDescription([{type:'video',title:'Embleton meteor camera'},{type:'external',title:'Camera information'}]),'Meteor camera');
 assert.equal(sourceDescription([{type:'video',title:'Aurora camera'},{type:'video',title:'Northern lights camera'}]),'Aurora camera');
 assert.equal(sourceDescription([{type:'external',title:'Official information'}]),'Observatory sources');
 assert.equal(countryFlag('United Kingdom'),'gb');assert.equal(countryFlag('Unknown'),'');
});

test('camera suffix and explicit location move out of the compact heading',()=>{assert.deepEqual(cardIdentity('Northumberland Astro Meteor Camera, Embleton'),{name:'Northumberland Astro',location:'Embleton'});assert.deepEqual(cardIdentity('ALMA Observatory'),{name:'ALMA Observatory',location:''});});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeCatalogue, serializeCatalogue} from '../src/lib/catalogue.ts';
const core={id:1,slug:'test',name:'A </script><script>alert(1)</script> & \u2028 observatory',country:'Chile',latitude:1,longitude:2,knownFeedTypes:['external','external'],privateSession:'secret',feeds:[{sourceUrl:'https://private.example'}]};
test('public snapshot validates identity, strips private fields and safely embeds JSON',()=>{
 const rows=normalizeCatalogue([core]);
 assert.deepEqual(rows[0].knownFeedTypes,['external']);
 assert.equal(rows[0].preview,null);assert.equal(rows[0].enrichment,null);
 assert.equal(rows[0].privateSession,undefined);assert.equal(rows[0].feeds,undefined);
 const serialized=serializeCatalogue(rows);assert.doesNotMatch(serialized,/[<>&\u2028\u2029]/);assert.deepEqual(JSON.parse(serialized),rows);
});
test('missing/invalid coordinates retain observatories without false markers; empty catalogue is valid',()=>{
 for(const patch of [{latitude:null},{longitude:999},{latitude:NaN},{longitude:undefined}]) {
  const row=normalizeCatalogue([{...core,...patch}])[0];assert.equal(row.latitude,null);assert.equal(row.longitude,null);assert.equal(row.slug,'test');
 }
 assert.deepEqual(normalizeCatalogue([]),[]);
});
test('malformed stable data or duplicate identities fail explicitly',()=>{
 for(const data of [null,{},[null],[{...core,id:0}],[{...core,slug:'../escape'}],[{...core,name:' '}],[{...core,knownFeedTypes:['live']}],[{...core,knownFeedTypes:undefined}],[core,core]]) assert.throws(()=>normalizeCatalogue(data));
});

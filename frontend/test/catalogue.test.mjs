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
test('curated previews retain attribution and reject unsafe URLs', () => {
 const preview = {
  src: 'https://images.example/alma.jpg', alt: 'ALMA radio dishes', credit: 'ESO',
  sourceUrl: 'https://images.example/alma', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
 };
 const [row] = normalizeCatalogue([{ ...core, cameraLabel: 'Observatory site webcam', preview }]);
 assert.equal(row.cameraLabel, 'Observatory site webcam');
 assert.deepEqual(row.preview, preview);
 assert.equal(normalizeCatalogue([{ ...core, preview: { ...preview, sourceUrl: 'javascript:alert(1)' } }])[0].preview, null);
});
test('malformed stable data or duplicate identities fail explicitly',()=>{
 for(const data of [null,{},[null],[{...core,id:0}],[{...core,slug:'../escape'}],[{...core,name:' '}],[{...core,knownFeedTypes:['live']}],[{...core,knownFeedTypes:undefined}],[core,core]]) assert.throws(()=>normalizeCatalogue(data));
});
test('preview credit is optional, but supplied links and presentation values stay validated',()=>{
 const preview={src:'https://images.example/site.jpg',alt:'Site photograph',sourceUrl:'https://images.example/site'};
 assert.deepEqual(normalizeCatalogue([{...core,preview}])[0].preview,preview);
 for(const extra of [{credit:''},{licenseUrl:'javascript:alert(1)'},{fit:'arbitrary-css'}])
  assert.equal(normalizeCatalogue([{...core,preview:{...preview,...extra}}])[0].preview,null);
});

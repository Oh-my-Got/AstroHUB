import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mapSitesFromSnapshot,groupMapSites} from '../src/lib/map-data.ts';
const row={id:1,slug:'test',name:'Observatory <script> text',latitude:0,longitude:0};
test('map projects only public identity/valid coordinates; zero is valid, missing/invalid coordinates stay out of markers',()=>{
 assert.deepEqual(mapSitesFromSnapshot(JSON.stringify([{...row,session:'private',enrichment:{}},{...row,id:2,latitude:null},{...row,id:3,longitude:999}])),[row]);
 assert.deepEqual(mapSitesFromSnapshot('[]'),[]);for(const value of ['{}','broken',JSON.stringify([{...row,slug:'../escape'}]),JSON.stringify([row,row])])assert.throws(()=>mapSitesFromSnapshot(value));
});
test('nearby points share a selectable group, while separated points retain their identity',()=>{
 const sites=[row,{...row,id:2,longitude:.1},{...row,id:3,longitude:5}];
 const groups=groupMapSites(sites,site=>({x:site.longitude*100,y:0}));assert.deepEqual(groups.map(g=>g.map(s=>s.id)),[[1,2],[3]]);assert.equal(groups.flat().length,3);
});

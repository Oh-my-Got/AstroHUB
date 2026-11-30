import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import {catalogueExpansion, expansionSources} from '../src/catalogue-expansion.ts';
import {validateCatalogue} from '../src/catalogue-import.ts';
import {importExpansion,importTargetedCatalogue} from '../src/catalogue-expansion-import.ts';
import {catalogueRecurring} from '../src/catalogue-recurring.ts';
import {createEditorialRegistry, resolveEditorial} from '../../frontend/src/lib/editorial.ts';

test('ten approved sources have valid provenance and exact editorial slug resolution', () => {
  validateCatalogue(catalogueExpansion);
  assert.equal(catalogueExpansion.length, 10);
  assert.equal(new Set(catalogueExpansion.map(r=>r.slug)).size, 10);
  assert.ok(!catalogueExpansion.some(r=>['harrow-all-sky','hotel-everest-view-all-sky'].includes(r.slug)));
  const twitch=catalogueExpansion.flatMap(r=>r.feeds).filter(f=>f.provider==='Twitch');
  assert.equal(twitch.length,1); assert.equal(twitch[0].embedRef,'lightsoverlapland');
  const dir=new URL('../../frontend/src/content/observatories/',import.meta.url);
  const registry=createEditorialRegistry(readdirSync(dir).map(f=>[f,readFileSync(new URL(f,dir),'utf8')]));
  assert.equal(registry.size,21);
  for(const entry of catalogueExpansion) {
    assert.ok(registry.has(entry.slug));
    assert.equal(resolveEditorial(entry,registry).description,registry.get(entry.slug).description);
    assert.ok(entry.provenance.coordinateNote.length>60);
  }
  assert.equal(expansionSources.filter(r=>r.channelId==='UCiN7OwV8g8dMm_E0xphBVig').length,3,
    'a shared publisher does not merge physical sources');
});

function fixture(initial=[]) {
  const rows=structuredClone(initial); let writes=0;
  const tx={
    observatory:{
      async findMany(){return rows;},
      async findUnique({where}){return rows.find(r=>r.slug===where.slug)??null;},
      async upsert({where,create,update}){assert.deepEqual(update,{});let row=rows.find(r=>r.slug===where.slug);
        if(!row){row={...create,id:100+rows.length,listed:true,feeds:[]};rows.push(row);writes++;}return row;},
    },
    feed:{
      async findUnique({where}){const k=where.observatoryId_sourceUrl;return rows.find(r=>r.id===k.observatoryId)?.feeds.find(f=>f.sourceUrl===k.sourceUrl)??null;},
      async upsert({create,update}){assert.deepEqual(update,{});const row=rows.find(r=>r.id===create.observatoryId);let feed=row.feeds.find(f=>f.sourceUrl===create.sourceUrl);
        if(!feed){feed={...create,id:1000+rows.flatMap(r=>r.feeds).length,enabled:true};row.feeds.push(feed);writes++;}return feed;},
    },
  };return {tx,rows,get writes(){return writes;}};
}

test('targeted import is dry by default and repeatable, preserving unrelated hidden records',async()=>{
  const unrelated={id:1,slug:'unrelated',name:'Unrelated',listed:false,feeds:[{id:1,type:'external',enabled:false,sourceUrl:'https://example.org/'}]};
  const f=fixture([unrelated]);
  const dry=await importExpansion(f.tx);assert.equal(dry.observatoriesToCreate,10);assert.equal(dry.feedsToCreate,19);assert.equal(f.writes,0);
  await importExpansion(f.tx,true);const before=structuredClone(f.rows);const writes=f.writes;
  const again=await importExpansion(f.tx,true);
  assert.equal(again.observatoriesToCreate,0);assert.equal(again.feedsToCreate,0);
  assert.equal(f.writes,writes);assert.deepEqual(f.rows,before);assert.deepEqual(f.rows[0],unrelated);
});

test('existing aliases, changed coordinates, disabled feeds and unexpected replacements fail before any write',async()=>{
  const entry=catalogueExpansion[0];
  for(const change of [r=>r.slug='old-canonical-slug',r=>r.latitude+=1,r=>r.listed=false,
    r=>r.feeds[0].enabled=false,r=>r.feeds[0].embedRef='wrongcamera']) {
    const row={...structuredClone(entry),id:1,listed:true,feeds:entry.feeds.map(f=>({...f,id:1,enabled:true}))};change(row);
    const f=fixture([row]);await assert.rejects(importExpansion(f.tx,true));assert.equal(f.writes,0);
  }
});

test('recurring programmes sharing a channel directory keep separate stable IDs on repeated imports',async()=>{
 const f=fixture();
 await importTargetedCatalogue(f.tx,catalogueRecurring,true);
 const before=structuredClone(f.rows);
 const repeated=await importTargetedCatalogue(f.tx,catalogueRecurring,true);
 assert.equal(repeated.observatoriesToCreate,0);assert.equal(repeated.feedsToCreate,0);
 assert.equal(f.rows.length,2);assert.notEqual(f.rows[0].feeds[0].embedRef,f.rows[1].feeds[0].embedRef);
 assert.deepEqual(f.rows,before);
});

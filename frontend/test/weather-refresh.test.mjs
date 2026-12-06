import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {chromium} from 'playwright';

const start=Date.parse('2026-12-01T10:00:00.000Z');
const weather=cloud=>({state:'success',data:{source:'Open-Meteo',observedAt:new Date(start).toISOString(),temperatureC:7,humidityPercent:null,cloudCoverPercent:cloud,windSpeedKmh:12},fetchedAt:new Date(start).toISOString(),expiresAt:new Date(start+900000).toISOString()});
const streams=status=>[{feedId:1,observatoryId:1,state:'success',data:{status,embeddable:true},checkedAt:new Date(start).toISOString(),expiresAt:new Date(start+900000).toISOString()}];
const summary=card=>`<div class="conditions-summary" ${card?'data-card-weather':''}><p data-condition-status></p><span data-cloud-label></span><span data-cloud-percentage></span><span data-condition-field="cloudCoverPercent"></span><span data-condition-field="temperatureC"></span><span data-condition-field="humidityPercent"></span><span data-condition-field="windSpeedKmh"></span><div data-weather-times><time data-condition-time="observedAt"></time><time data-condition-time="fetchedAt"></time><time data-condition-time="expiresAt"></time></div><span data-sky-visibility></span></div>`;
async function wait(read,expected){for(let i=0;i<200;i++){if(await read()===expected)return;await new Promise(r=>setTimeout(r,10));}assert.equal(await read(),expected);}

// Serve the real TypeScript controllers with the project's existing compiler.
// Only fixture HTTP and local source modules are used: no Astro/backend/database/provider.
async function fixture(html,respond){
 const server=createServer((req,res)=>{
  if(req.url.startsWith('/api/')){respond(req,res);return;}
  if(req.url.startsWith('/lib/')){
   const name=req.url.slice(5).replace(/\.ts$/,'');
   if(!/^[a-z-]+$/.test(name)){res.writeHead(404).end();return;}
   const source=readFileSync(new URL('../src/lib/'+name+'.ts',import.meta.url),'utf8');
   res.setHeader('content-type','text/javascript');res.end(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);return;
  }
  res.setHeader('content-type','text/html');res.end(html);
 });server.listen(0,'127.0.0.1');await once(server,'listening');
 const browser=await chromium.launch({headless:true,channel:process.env.TEST_BROWSER_CHANNEL||undefined});
 const page=await browser.newPage();
 await page.clock.install({time:new Date(start-1000)});await page.clock.pauseAt(new Date(start));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.evaluate(()=>{
  delete window.IntersectionObserver;
  window.liveTimers=new Set();
  for(const name of ['setTimeout','setInterval']){const original=window[name].bind(window);window[name]=(fn,delay,...args)=>{let id;id=original(()=>{if(name==='setTimeout')window.liveTimers.delete(id);fn(...args);},delay);window.liveTimers.add(id);return id;};}
  for(const name of ['clearTimeout','clearInterval']){const original=window[name].bind(window);window[name]=id=>{window.liveTimers.delete(id);original(id);};}
 });
 return {page,close:async()=>{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}};
}

test('aggregate refresh distributes weather and streams without extra requests',{timeout:60000},async()=>{
 let calls=0,mode={conditions:{1:weather(10)},streams:streams('live')};
 const html=`<section id="gallery"><p data-gallery-notice></p><button data-gallery-retry hidden>Retry weather</button><p data-stream-cache-notice></p><button data-stream-cache-retry hidden>Retry streams</button>${[1,2].map(id=>`<article data-observatory-id="${id}"><button data-personal>Saved</button><span class="stream-badge"></span>${summary(true)}</article>`).join('')}</section>`;
 const f=await fixture(html,(req,res)=>{assert.equal(req.url,'/api/catalogue/cache/');calls++;res.setHeader('content-type','application/json');if(mode===null)res.writeHead(503).end('{}');else res.end(JSON.stringify(mode));});
 const {page}=f,cloud=async()=>(await page.locator('[data-observatory-id="1"] [data-condition-field="cloudCoverPercent"]').textContent()).replace(/\s/g,' '),badge=()=>page.locator('[data-observatory-id="1"] .stream-badge').getAttribute('data-status');
 try{
  await page.evaluate(async()=>{const c=await import('/lib/conditions-controller'),s=await import('/lib/streams-controller');const root=document.querySelector('#gallery');window.stopWeather=c.mountGalleryConditions(root);window.stopStreams=s.mountGalleryStreams(root);window.card=root.querySelector('article');window.personal=window.card.querySelector('button');window.personal.focus();});
  await wait(cloud,'10 %');assert.equal(calls,1);await wait(badge,'live');
  await page.clock.runFor(30000);assert.equal(calls,1);
  mode={conditions:{1:weather(20)},streams:streams('live')};await page.clock.runFor(30000);await wait(()=>calls,2);
  if(process.env.PHASE_D_BASELINE==='1'){await new Promise(r=>setTimeout(r,50));assert.equal(await cloud(),'10 %');return;}
  await wait(cloud,'20 %');assert.equal(await badge(),'live');
  assert.ok(await page.evaluate(()=>window.card===document.querySelector('article')&&window.personal===document.activeElement));
  mode={conditions:null,streams:streams('offline')};await page.clock.runFor(60000);await wait(badge,'offline');assert.equal(calls,3);assert.equal(await cloud(),'20 %');
  mode={conditions:{1:weather(30)},streams:streams('live')};await page.locator('[data-gallery-retry]').click();await wait(cloud,'30 %');await wait(badge,'live');assert.equal(calls,4);
  mode={conditions:{1:weather(40),2:{bad:true}},streams:null};await page.clock.runFor(60000);await wait(cloud,'40 %');assert.equal(calls,5);assert.equal(await badge(),'live');
  await page.clock.runFor(60000);assert.equal(calls,5,'Existing stream-error backoff remains 120 seconds');
  mode=null;await page.clock.runFor(60000);await wait(()=>calls,6);await wait(()=>page.locator('[data-gallery-retry]').isVisible(),true);assert.equal(await cloud(),'40 %');
  await page.clock.runFor(180000);assert.equal(calls,6,'Failure backoff remains bounded, with no weather polling');
  mode={conditions:{1:weather(50)},streams:streams('offline')};await page.clock.runFor(60000);await wait(cloud,'50 %');assert.equal(calls,7);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));await page.clock.runFor(60000);assert.equal(calls,7);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await wait(()=>calls,8);await wait(badge,'offline');
  await page.evaluate(()=>{window.stopWeather();window.stopStreams();});assert.equal(await page.evaluate(()=>window.liveTimers.size),0);
  await page.evaluate(()=>{document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));document.querySelector('[data-gallery-retry]').click();});
  await page.clock.runFor(900000);assert.equal(calls,8,'Disposed timers, listeners and retry controls cannot fetch');
 }finally{await f.close();}
});

test('detail freshness expires locally and resumes safely without polling',{timeout:60000},async()=>{
 let calls=0,mode={...weather(10),expiresAt:new Date(start+5000).toISOString()},held;
 const f=await fixture(`<section id="detail">${summary(false)}<button data-detail-refresh hidden>Refresh</button><p data-conditions-notice></p></section>`,(req,res)=>{
  assert.equal(req.url,'/api/observatories/test/conditions/');calls++;res.setHeader('content-type','application/json');
  if(mode==='hold'){held=res;return;}if(mode===null)res.writeHead(503).end('{}');else res.end(JSON.stringify(mode));
 });
 const {page}=f,state=()=>page.locator('.conditions-summary').getAttribute('data-conditions-state');
 try{
  await page.evaluate(async()=>{window.stopDetail=(await import('/lib/conditions-controller')).mountDetailConditions(document.querySelector('#detail'),'test');});
  await wait(state,'success');assert.equal(calls,1);
  await page.clock.runFor(4999);assert.equal(await state(),'success');await page.clock.runFor(1);
  if(process.env.PHASE_D_DETAIL_BASELINE==='1'){assert.equal(await state(),'success');return;}
  assert.equal(await state(),'stale');assert.equal(await page.locator('[data-condition-status]').textContent(),'Stale cached conditions.');assert.equal(calls,1);assert.equal(await page.locator('[data-condition-field="cloudCoverPercent"]').textContent(),'10%');
  mode={...weather(20),expiresAt:new Date(start+20000).toISOString()};await page.locator('button').click();await wait(state,'success');assert.equal(calls,2);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  assert.equal(await page.evaluate(()=>window.liveTimers.size),0);
  await page.clock.setSystemTime(new Date(start+30000));
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  assert.equal(await state(),'stale');assert.equal(calls,2);
  mode={...weather(30),expiresAt:new Date(start+40000).toISOString()};await page.locator('button').click();await wait(state,'success');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await page.evaluate(()=>window.liveTimers.size),0);
  await page.clock.setSystemTime(new Date(start+45000));await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await state(),'stale');assert.equal(calls,3);
  mode={...weather(40),expiresAt:new Date(start+60000).toISOString()};await page.locator('button').click();await wait(state,'success');
  mode=null;await page.locator('button').click();await wait(state,'stale');assert.equal(calls,5);
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));assert.equal(await state(),'stale');assert.equal(await page.locator('[data-conditions-notice]').textContent(),'Unable to update weather.');
  mode='hold';await page.locator('button').click();await wait(()=>calls,6);await page.evaluate(()=>document.querySelector('button').click());assert.equal(calls,6,'Manual refresh remains single-flight');
  await page.evaluate(()=>window.stopDetail());assert.equal(await page.evaluate(()=>window.liveTimers.size),0);
  held.end(JSON.stringify({...weather(90),expiresAt:new Date(start+90000).toISOString()}));await new Promise(r=>setTimeout(r,50));
  assert.equal(await page.locator('[data-condition-field="cloudCoverPercent"]').textContent(),'40%','Disposed late response cannot patch');
  await page.evaluate(()=>{document.querySelector('button').click();document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
  await page.clock.runFor(900000);assert.equal(calls,6);assert.equal(await page.evaluate(()=>window.liveTimers.size),0);
 }finally{held?.end();await f.close();}
});

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
async function wait(read,expected){for(let i=0;i<200;i++){if(await read()===expected)return;await new Promise(r=>setTimeout(r,25));}assert.equal(await read(),expected);}

test('atlas follows current tile availability across failures and recoveries',{timeout:120000},async()=>{
 const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const origin=`http://127.0.0.1:${port}`;
 const child=spawn(process.execPath,['node_modules/astro/bin/astro.mjs','dev','--host','127.0.0.1','--port',String(port)],{env:{...process.env,BACKEND_URL:'http://127.0.0.1:1',SITE_URL:origin,ASTRO_TELEMETRY_DISABLED:'1'},windowsHide:true,stdio:['ignore','pipe','pipe']});
 let log='',browser;child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 try{
  let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+'/test-fixtures/map/')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(ready,log);
  browser=await chromium.launch({headless:true,channel:process.env.TEST_BROWSER_CHANNEL||undefined});
  const page=await browser.newPage({viewport:{width:1280,height:1000}});page.setDefaultTimeout(10000);
  let mode='good',requests=0,failures=0,pending=0,successes=0;const held=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin===origin)return route.continue();
   if(url.hostname!=='tile.openstreetmap.org')return route.abort();
   requests++;pending++;
   try{if(mode==='held'){await new Promise(resolve=>held.push(async()=>{await route.fulfill({contentType:'image/png',body:png});resolve();}));}
   else if(mode==='bad'||(mode==='partial'&&failures===0)||(mode==='sparse'&&successes>0)){failures++;await route.abort();}else {successes++;await route.fulfill({contentType:'image/png',body:png});}}finally{pending--;}
  });
  const atlas=async()=>await page.locator('.leaflet-overlay-pane path').count()>0;
  const warning=()=>page.locator('.map-status').textContent();
  async function settled(){await wait(()=>pending,0);await page.waitForTimeout(150);}
  async function zoom(next){mode=next;failures=0;successes=0;const before=requests;await page.getByRole('button',{name:'Zoom map in'}).click();await wait(()=>requests>before,true);await settled();}
  await page.goto(origin+'/test-fixtures/map/');await page.locator('[data-map-state=ready]').waitFor();await wait(()=>requests>0,true);await settled();await wait(atlas,false);
  await zoom('bad');
  if(process.env.PHASE_E_MAP_BASELINE==='1'){assert.equal(await atlas(),false,'Defect: later failures never restore atlas');return;}
  await wait(atlas,true);assert.match(await warning(),/Map tiles unavailable/);
  assert.ok(await page.locator('.observatory-marker').count());assert.equal(await page.locator('.location-navigation a').count(),5);
  await zoom('good');await wait(atlas,false);await wait(warning,'');
  await zoom('partial');assert.equal(failures,1);assert.equal(await atlas(),false,'One failed tile must not switch the whole map');assert.equal(await warning(),'');
  await zoom('sparse');assert.equal(successes,1);assert.ok(failures>=2);await wait(atlas,true);await zoom('good');await wait(atlas,false);
  for(let i=0;i<2;i++){await zoom('bad');await wait(atlas,true);await zoom('good');await wait(atlas,false);await wait(warning,'');}
  // Initial failure is independent of previously loaded/cached tiles.
  mode='bad';await page.reload();await page.locator('[data-map-state=ready]').waitFor();await settled();await wait(atlas,true);
  await zoom('good');await wait(atlas,false);await wait(warning,'');
  const marker=page.locator('.observatory-marker').first();assert.ok(await marker.getAttribute('aria-label'));await marker.focus();await page.keyboard.press('Space');
  await page.locator('.leaflet-popup-content a').first().waitFor();assert.match(await page.locator('.leaflet-popup-content a').first().getAttribute('href'),/^\/observatories\//);
  await page.getByRole('button',{name:'Unlock map'}).click();await page.locator('.map-surface').focus();await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Unlock map'}).getAttribute('aria-pressed'),'false');
  await page.clock.install();await page.clock.pauseAt(new Date());
  mode='held';const before=requests;await page.getByRole('button',{name:'Zoom map in'}).click();await wait(()=>requests>before,true);
  await page.clock.runFor(8001);await wait(atlas,true);assert.match(await warning(),/Map tiles unavailable/);
  for(const release of held)await release();await wait(()=>pending,0);await wait(atlas,false);await wait(warning,'');
  assert.deepEqual(errors,[]);console.log('PASS initial/later/partial tile failures, recovery, repeated cycles, markers, keyboard, navigation; tile requests mocked.');
 }finally{await browser?.close();child.kill();await once(child,'close');}
});

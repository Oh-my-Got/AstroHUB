// Explicit local integration check; no catalogue mutations. Provider frames are mocked.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {readFileSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://localhost:${port}`;
const child=spawn(process.execPath,['--env-file-if-exists=.env','dist/server/entry.mjs'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',BACKEND_URL:'http://127.0.0.1:3001'},windowsHide:true,stdio:'ignore'});
let browser;const evidence={providerFramesMocked:true,pages:[],transitions:[]};
try {
 let ready=false;for(let i=0;i<80;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}assert.ok(ready);
 browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage({viewport:{width:1440,height:1000}});
 await page.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:'window.YT={Player:class{constructor(f,o){o.events.onReady()}destroy(){}}};window.onYouTubeIframeAPIReady?.();'}));
 await page.route('https://www.youtube-nocookie.com/**',r=>r.fulfill({contentType:'text/html',body:'<p>Test player</p>'}));
 await page.goto(origin);assert.equal(await page.locator('.observatory-card').count(),24);assert.equal(await page.locator('iframe').count(),0);
 await page.locator('.map-surface').scrollIntoViewIfNeeded();await page.waitForSelector('[data-map-state="ready"]');
 for(const [slug,id] of [['hotel-everest-view-all-sky',98],['harrow-all-sky',99]]){
  const editorial=JSON.parse(readFileSync(`src/content/observatories/${slug}.json`,'utf8'));
  await page.locator('.map-picker select').selectOption(String(id));assert.equal(await page.locator('.map-selection h3').textContent(),editorial.displayName);
 }
 for(const slug of ['hotel-everest-view-all-sky','harrow-all-sky']){
  const response=await page.goto(`${origin}/observatories/${slug}/`);assert.equal(response.status(),200);
  const editorial=JSON.parse(readFileSync(`src/content/observatories/${slug}.json`,'utf8'));assert.equal(await page.locator('h1').textContent(),editorial.displayName);
  await page.waitForFunction(()=>document.querySelector('[data-recurring="true"]')?.streamResolution);
  const row=await page.locator('[data-recurring="true"]').evaluate(el=>el.streamResolution);
  if(row.state==='success'&&row.data?.videoId){await page.waitForSelector(`[data-media] iframe[src*="${row.data.videoId}"]`);}else assert.equal(await page.locator('[data-media] iframe').count(),0);
  evidence.pages.push({slug,row});
 }
 const set=async(status,id,ttl=60000)=>page.locator('[data-recurring="true"]').evaluate((el,{status,id,ttl})=>{el.streamResolution={feedId:Number(el.dataset.feedId),state:'success',checkedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+ttl).toISOString(),data:{status,embeddable:true,videoId:id}};el.dispatchEvent(new Event('stream-resolution'));},{status,id,ttl});
 await set('live','abcdefghijk');await page.waitForSelector('iframe[src*="abcdefghijk"]');
 await set('live','zyxwvutsrqp');await page.waitForSelector('iframe[src*="zyxwvutsrqp"]');assert.equal(await page.locator('[data-media] iframe').count(),1);
 await set('offline',null);assert.equal(await page.locator('[data-media] iframe').count(),0);assert.match(await page.locator('[data-media-stage]').textContent(),/No active broadcast/);
 await set('live','abcdefghijk',500);await page.waitForSelector('iframe[src*="abcdefghijk"]');await page.waitForFunction(()=>!document.querySelector('[data-media] iframe'));
 assert.match(await page.locator('.media-source a').getAttribute('href'),/\/channel\/.*\/streams$/);
 evidence.transitions=['new ID replaces old frame','offline removes frame','expiry removes frame and restores directory'];
 console.log(JSON.stringify(evidence));
}finally{writeFileSync('../test-results/recurring-browser.json',JSON.stringify(evidence,null,2));await browser?.close();if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}}

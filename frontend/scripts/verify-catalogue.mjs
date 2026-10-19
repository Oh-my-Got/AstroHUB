import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {catalogueV012} from '../../backend/src/catalogue-v012.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.CATALOGUE_TEST_URL||'http://127.0.0.1:4321';
const api=process.env.BACKEND_URL||'http://127.0.0.1:3001';
const expected=catalogueV012.map(row=>row.slug).sort();
const live=await (await fetch(api+'/api/observatories')).json();
const rows=Array.isArray(live)?live:live.observatories;
assert.deepEqual(rows.map(row=>row.slug).sort(),expected);
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const nojs=await browser.newContext({javaScriptEnabled:false});
 const page=await nojs.newPage();
 await page.goto(base+'/');
 const data=JSON.parse(await page.locator('#observatory-catalogue').textContent());
 assert.deepEqual(data.map(row=>row.slug).sort(),expected);
 assert.equal(await page.locator('.observatory-card').count(),12);
 assert.equal(await page.locator('.location-list a').count(),12);
 for(const row of catalogueV012){
  assert.equal((await page.goto(base+'/observatories/'+row.slug+'/')).status(),200);
  assert.equal(await page.locator('h1').textContent(),row.name);
  assert.equal(await page.locator('[data-feed-id] a').count(),row.feeds.length);
  assert.equal(await page.locator('iframe,video').count(),0);
 }
 assert.equal((await page.goto(base+'/observatories/paranal/')).status(),200);
 await nojs.close();
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const p=await context.newPage();p.setDefaultTimeout(15000);
 const media=[];p.on('request',r=>{if(/youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname))media.push(r.url());});
 await p.route('**/api/catalogue/cache/',r=>r.fulfill({status:503,body:'{}'}));
 await p.route('**/conditions/',r=>r.fulfill({status:503,body:'{}'}));
 await p.route('**/streams/',r=>r.fulfill({status:503,body:'{}'}));
 await p.goto(base+'/#explore');
 await p.locator('[data-map-state=ready]').waitFor();
 assert.ok(await p.locator('.observatory-marker').count()>0);
 assert.equal(await p.locator('.location-list a').count(),12);
 mkdirSync('test-results',{recursive:true});
 await p.screenshot({path:'test-results/v012-map.png'});
 await p.goto(base+'/#observatories');
 await p.locator('.observatory-card').last().scrollIntoViewIfNeeded();
 assert.equal(await p.locator('.observatory-card').count(),12);
 for(const size of [{width:1280,height:800},{width:320,height:568}]){
  await p.setViewportSize(size);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('.observatory-card').first().scrollIntoViewIfNeeded();
  await p.screenshot({path:'test-results/v012-gallery-'+size.width+'.png'});
 }
 await p.goto(base+'/observatories/cfht/');
 assert.equal(await p.locator('h1').textContent(),'Canada-France-Hawaii Telescope');
 await p.locator('[data-play-video]').waitFor({state:'visible'});
 assert.equal(await p.locator('iframe,video').count(),0);
 assert.equal(media.length,0);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.screenshot({path:'test-results/v012-cfht-mobile.png'});
 console.log('PASS: 12 API/static cards/map destinations; all 12 no-JS detail/source pages; retained Paranal; map hydration; 320/1280 layout; optional failures; no preactivation media.');
 await context.close();
} finally {await browser.close();}

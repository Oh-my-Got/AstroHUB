import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const base=process.env.HOME_TEST_URL||'http://127.0.0.1:4321';
const production=process.env.HOME_PRODUCTION_URL||'http://127.0.0.1:4322';
const results=[];mkdirSync('test-results',{recursive:true});
try {
 const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
 await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 for(const [width,height] of [[1280,800],[375,812],[320,568],[800,800],[1024,400]]) {
  await page.setViewportSize({width,height});const requests=[];page.on('request',r=>requests.push(r.url()));
  const response=await page.goto(base+'/');assert.equal(response.status(),200);
  assert.equal(await page.locator('h1').count(),1);
  const dataset=JSON.parse(await page.locator('#observatory-catalogue').textContent());
  assert.ok(dataset.length>0);assert.equal(await page.locator('.observatory-card').count(),dataset.length);
  assert.equal(await page.locator('.location-navigation a').count(),dataset.length);
  assert.equal(await page.locator('iframe,video').count(),0);
  assert.equal(await page.locator('.hero-art').getAttribute('loading'),'eager');assert.equal(await page.locator('.hero-art').getAttribute('fetchpriority'),'high');
  for(const item of dataset){assert.ok(item.enrichment===null||['unknown','unavailable','success','stale'].includes(item.enrichment.state));if(item.preview){assert.match(item.preview.src,/^https:\/\//);assert.equal(typeof item.preview.alt,'string');assert.ok(item.preview.alt.length>0);}assert.equal(item.session,undefined);assert.equal(item.userId,undefined);assert.equal(item.favorites,undefined);assert.equal(await page.locator(`.observatory-card a[href="/observatories/${item.slug}/"]`).count(),1);}
  await page.getByRole('link',{name:'Observatories',exact:true}).click();await new Promise(r=>setTimeout(r,200));
  const geometry=await page.evaluate(()=>{
   const main=document.querySelector('main'),target=document.querySelector('#observatories'),root=document.scrollingElement;
   const m=main.getBoundingClientRect(),t=target.getBoundingClientRect();
   return {width:innerWidth,docWidth:root.scrollWidth,docHeight:root.scrollHeight,height:innerHeight,overflow:getComputedStyle(main).overflowY,mainHeight:m.height,mainScroll:main.scrollTop,targetTop:t.top,targetBottom:t.bottom,mainTop:m.top,mainBottom:m.bottom,snap:getComputedStyle(main).scrollSnapType};
  });
  assert.ok(geometry.docWidth<=width+1);assert.ok(geometry.targetTop>=Math.max(0,geometry.mainTop)-2&&geometry.targetTop<height);
  if(height>576){assert.ok(geometry.docHeight<=height+1);assert.ok(['y','y proximity'].includes(geometry.snap));assert.equal(geometry.overflow,'auto');}else{assert.equal(geometry.overflow,'visible');assert.equal(geometry.snap,'none');}
  assert.ok(!requests.some(url=>/\/api\/|tile\.openstreetmap|iframe_api|googlevideo|\/embed\//.test(url)),'No runtime data/player requests');
  await page.getByRole('link',{name:'Explore',exact:true}).click();await page.goBack();assert.ok(page.url().endsWith('/#observatories'));
  const disclosure=page.locator('.location-navigation details');assert.equal(await disclosure.getAttribute('open'),null);await disclosure.locator('summary').click();assert.equal(await disclosure.getAttribute('open'),'');assert.ok(await disclosure.locator('a').first().isVisible());await disclosure.locator('summary').click();assert.equal(await disclosure.getAttribute('open'),null);
  await page.goto(base+'/test-fixtures/catalogue/');
  assert.equal(await page.locator('.observatory-card').count(),40);assert.ok(await page.getByText('Observatory sources',{exact:true}).count());assert.ok(await page.getByText('No public observatories are listed yet. Please check back later.',{exact:true}).count());
  const images=await page.locator('.card-preview img').evaluateAll(imgs=>imgs.map(i=>({lazy:i.loading,w:i.width,h:i.height})));assert.ok(images.every(i=>i.lazy==='lazy'&&i.w>0&&i.h>0));
  await page.evaluate(()=>{const s=document.createElement('style');s.textContent='html{font-size:200%}p,h1,h2,h3,li,dd,dt{line-height:1.5;letter-spacing:.12em;word-spacing:.16em}p{margin-bottom:2em}';document.head.append(s);});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const lastObservatoryLink=page.locator('.observatory-card').last().getByRole('link',{name:'Fixture observatory 40',exact:true});
  await lastObservatoryLink.focus();
  await new Promise(r=>setTimeout(r,150));
  assert.ok(await lastObservatoryLink.evaluate(a=>{const r=a.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),'Last long-gallery link reachable');
  results.push({width,height,...geometry,fixtureCards:40});
  if(width===375){await page.goto(base+'/#observatories');await page.screenshot({path:'test-results/home-narrow.png'});}
  if(width===1280){await page.goto(base+'/');await page.screenshot({path:'test-results/home-wide.png'});}
 }
 await context.close();
 const reduced=await browser.newContext({javaScriptEnabled:false,reducedMotion:'reduce'});await reduced.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());const reducedPage=await reduced.newPage();await reducedPage.goto(base+'/');assert.equal(await reducedPage.locator('main').evaluate(m=>getComputedStyle(m).scrollSnapType),'none');await reduced.close();
 const prod=await browser.newContext({javaScriptEnabled:false});const pp=await prod.newPage();
 await prod.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const redirect=await prod.request.get(production+'/observatories/',{maxRedirects:0});assert.equal(redirect.status(),301);assert.equal(redirect.headers().location,'/#observatories');
 await pp.goto(production+'/observatories/');assert.ok(pp.url().endsWith('/#observatories'));assert.ok(await pp.locator('.observatory-card').count());
 assert.equal((await prod.request.get(production+'/test-fixtures/catalogue/')).status(),404);
 await prod.close();
 mkdirSync('test-results',{recursive:true});writeFileSync('test-results/home.json',JSON.stringify(results,null,2));
 console.log('PASS home: 5 no-JS viewport/scroll-root cases, 40-card long/missing-media/empty-feed fixture, text zoom/spacing, reduced motion, anchors/history, production redirect and excluded fixture.');
} finally {await browser.close();}

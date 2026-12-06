import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:4322';
const dev=process.env.MAP_DEV_URL||'http://127.0.0.1:4321';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const mapResource=url=>/\/(?:ObservatoryMap|leaflet-map|client\.|react\.|map-data\.)/.test(url)||url.includes('tile.openstreetmap.org');
const results=[];mkdirSync('test-results',{recursive:true});
async function context(options={}){const c=await browser.newContext(options);await c.route('https://tile.openstreetmap.org/**',r=>r.fulfill({contentType:'image/png',body:png}));return c;}
try {
 const c=await context({viewport:{width:1280,height:800}});const p=await c.newPage();const requests=[];p.on('request',r=>requests.push(r.url()));
 await p.goto(base+'/');await p.waitForTimeout(400);assert.equal(requests.filter(mapResource).length,0,'Hero must not load React/map/library/styles/tiles');assert.equal(await p.locator('style[data-leaflet-styles]').count(),0);
 await p.getByRole('link',{name:'Explore',exact:true}).click();await p.locator('[data-map-state=ready]').waitFor();assert.ok(requests.some(url=>url.includes('leaflet-map')));assert.ok(requests.some(url=>url.includes('tile.openstreetmap.org')));assert.equal(await p.locator('style[data-leaflet-styles]').count(),1);assert.equal(await p.locator('.observatory-marker').first().evaluate(e=>getComputedStyle(e).display),'grid','Deferred Leaflet CSS must preserve centered marker labels');
 assert.ok(!requests.some(url=>new URL(url).pathname==='/api/observatories'),'Map never refetches coordinates');
 assert.equal(await p.getByRole('button',{name:'Unlock map'}).getAttribute('aria-pressed'),'false');
 const selectedBefore=await p.locator('.map-picker select').inputValue();
 const hoverMarker=p.locator('.observatory-marker:not(.is-selected)').last();
 await hoverMarker.hover();await hoverMarker.focus();
 assert.ok(await hoverMarker.getAttribute('aria-label'));
 assert.equal(await hoverMarker.getAttribute('title'),null);
 assert.equal(await p.locator('.leaflet-tooltip').count(),0);
 assert.equal(await p.locator('.map-picker select').inputValue(),selectedBefore);
 const mapBox=await p.locator('.map-surface').boundingBox(),panelBox=await p.locator('.map-selection').boundingBox();
 assert.equal(panelBox.y,mapBox.y);
 assert.equal(panelBox.height,mapBox.height);
 const choices=await p.locator('.map-picker option').evaluateAll(options=>options.map(option=>option.value));
 await p.locator('.map-picker select').selectOption(choices.at(-1));assert.equal(await p.locator('.observatory-marker.is-selected').count(),1);assert.equal(await p.locator('.observatory-marker.is-selected').getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('.observatory-marker:not(.is-cluster) > span').first().evaluate(e=>Math.round(e.getBoundingClientRect().width)),34);
 assert.equal(await p.locator('.observatory-marker').first().evaluate(e=>Math.round(e.getBoundingClientRect().width)),44);
 await p.getByRole('button',{name:'World view',exact:true}).click();
 assert.equal(await p.locator('.country-group').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await p.locator('.location-navigation').evaluate(e=>{const sample=document.createElement('span');sample.style.backgroundColor='var(--color-editorial-surface)';e.append(sample);const expected=getComputedStyle(sample).backgroundColor;sample.remove();return getComputedStyle(e).backgroundColor===expected&&expected!=='rgba(0, 0, 0, 0)';}),true,'Country index uses the shared editorial surface');
 const marker=p.locator('.observatory-marker').first();await marker.focus();await p.keyboard.press('Space');await p.locator('.leaflet-popup-content a').first().waitFor();assert.ok(await p.locator('.leaflet-popup-content a').count());
 await p.locator('.leaflet-popup-content a').first().click();assert.ok(/\/observatories\/[^/]+\/$/.test(p.url()));assert.equal(await p.locator('main h1').count(),1);
 await p.goto(base+'/#explore');await p.locator('[data-map-state=ready]').waitFor();await p.getByRole('button',{name:'Unlock map'}).click();assert.equal(await p.getByRole('button',{name:'Lock map'}).getAttribute('aria-pressed'),'true');await p.locator('.map-surface').focus();await p.keyboard.press('ArrowRight');assert.equal(await p.locator('.leaflet-pan-anim').count(),0,'Keyboard pan is immediate');await p.keyboard.press('Escape');assert.equal(await p.getByRole('button',{name:'Unlock map'}).getAttribute('aria-pressed'),'false');
 await p.locator('.map-surface').focus();await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement!==document.querySelector('.map-surface')),'Tab leaves map');
 const before=await p.locator('main').evaluate(m=>m.scrollTop);await p.locator('.map-surface').hover();await p.mouse.wheel(0,300);await p.waitForTimeout(150);assert.ok(await p.locator('main').evaluate((m,b)=>m.scrollTop>b,before),'Wheel scrolls page over map');
 await p.goto(base+'/#explore');await p.locator('[data-map-state=ready]').waitFor();await p.screenshot({path:'test-results/map-wide.png'});results.push({case:'deferred/keyboard/wheel',mapRequests:requests.filter(mapResource).length});await c.close();
 for(const [width,height] of [[375,812],[320,568],[800,800]]){
  const c=await context({viewport:{width,height},hasTouch:true,isMobile:width<600,reducedMotion:'reduce'});const p=await c.newPage();await p.goto(base+'/#explore');await p.locator('[data-map-state=ready]').waitFor();assert.ok(await p.locator('.location-navigation').isVisible());assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.equal(await p.locator('.map-surface').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
  await p.getByRole('button',{name:'Unlock map'}).tap();assert.equal(await p.locator('.map-surface').evaluate(e=>getComputedStyle(e).touchAction),'none');await p.getByRole('button',{name:'Lock map'}).tap();assert.equal(await p.locator('.map-surface').evaluate(e=>getComputedStyle(e).touchAction),'pan-y');
  await p.getByRole('button',{name:'Zoom map in'}).tap();assert.ok(await p.locator('.observatory-marker').count());
  if(width===375){
   await p.screenshot({path:'test-results/map-narrow.png'});
   const box=await p.locator('.map-surface').boundingBox(),x=box.x+box.width/2,y=Math.min(box.y+box.height-30,height-100);
   const scroll=()=>p.evaluate(()=>document.querySelector('main').scrollTop+document.scrollingElement.scrollTop);
   const before=await scroll(),session=await c.newCDPSession(p);
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   for(let offset=20;offset<=140;offset+=20){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-offset}]});await p.waitForTimeout(20);}
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(200);
   assert.ok(await scroll()>before,'Native touch swipe over passive map scrolls page');await session.detach();
  }results.push({case:'touch/reduced motion',width,height});await c.close();
 }
 const fixture=await context({viewport:{width:1280,height:800}});const fp=await fixture.newPage();await fp.goto(dev+'/test-fixtures/map/');await fp.locator('[data-map-state=ready]').waitFor();assert.equal(await fp.locator('.observatory-marker').count(),2,'3 valid sites => nearby group + separate marker');assert.equal(await fp.locator('.location-navigation a').count(),5);assert.equal(await fp.locator('.observatory-card').count(),5);
 await fp.locator('.observatory-marker').filter({hasText:'2'}).click();assert.equal(await fp.locator('.leaflet-popup-content a').count(),2);assert.equal(await fp.evaluate(()=>window.mapInjected),undefined);await fp.getByRole('button',{name:'Zoom to these locations'}).click();assert.equal(await fp.locator('.observatory-marker').count(),3);
 await fp.goto(dev+'/test-fixtures/map/?empty');await fp.locator('[data-map-state=empty]').waitFor();assert.equal(await fp.locator('.observatory-marker').count(),0);assert.equal(await fp.locator('.location-navigation a').count(),5);await fixture.close();
 for(const failure of ['tiles','library','hydration']){
  const c=await context();if(failure==='tiles'){await c.unroute('https://tile.openstreetmap.org/**');await c.route('https://tile.openstreetmap.org/**',r=>r.abort());}else await c.route(failure==='library'?'**/leaflet-map*.js':'**/ObservatoryMap*.js',r=>r.abort());
  const p=await c.newPage();await p.goto(base+'/#explore');if(failure==='tiles')await p.getByText(/Map tiles unavailable/).waitFor();else if(failure==='library')await p.locator('[data-map-state=error]').waitFor();else await p.waitForTimeout(500);
  assert.ok(await p.locator('.location-navigation').isVisible());assert.ok(await p.locator('.observatory-card').count());await p.locator('.location-navigation summary').click();await p.locator('.location-navigation a').first().click();assert.ok(/\/observatories\/[^/]+\/$/.test(p.url()));results.push({case:failure+' failure'});await c.close();
 }
 const nojs=await context({javaScriptEnabled:false,viewport:{width:1280,height:800}});const np=await nojs.newPage();await np.goto(base+'/#explore');await np.locator('.location-navigation summary').click();assert.notEqual(await np.locator('.location-navigation details').getAttribute('open'),null);await np.setViewportSize({width:375,height:812});assert.ok(await np.locator('.country-groups').isVisible());assert.equal(await np.locator('.map-controls').isVisible(),false);assert.ok(await np.locator('.location-navigation a').count());await nojs.close();
 assert.equal((await (await browser.newContext()).request.get(base+'/test-fixtures/map/')).status(),404);
 writeFileSync('test-results/map.json',JSON.stringify(results,null,2));console.log('PASS map: deferred bundles/styles/tiles, direct Explore, shared dataset, keyboard/Space/detail links, wheel/touch interaction, reduced motion, missing coordinates, safe grouped popups, failure isolation and no-JS responsive fallback.');
}finally{await browser.close();}

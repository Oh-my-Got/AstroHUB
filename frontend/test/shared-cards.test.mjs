import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,existsSync} from 'node:fs';
import {database} from '../../backend/src/database.ts';
import {createSession} from '../../backend/src/auth-sessions.ts';
import {randomToken} from '../../backend/src/auth-crypto.ts';
import {listFavorites} from '../../backend/src/favorites.ts';
import {cloudLabel,sourceDescription} from '../src/lib/card-presentation.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.CATALOGUE_TEST_URL||'http://127.0.0.1:4321';
const rows=await (await fetch((process.env.BACKEND_URL||'http://127.0.0.1:3001')+'/api/observatories')).json();
const now=Date.now(),checked=new Date(now).toISOString(),expires=new Date(now+900000).toISOString();
const covers=[0,20,21,40,41,70,71,100,null,50,80,10];
const conditions=Object.fromEntries(rows.map((row,i)=>[row.id,i===10?{state:'unavailable',data:null,fetchedAt:null,expiresAt:null}:{state:i===11?'stale':'success',data:{source:'Open-Meteo',observedAt:checked,temperatureC:4.2,humidityPercent:85,windSpeedKmh:6.1,cloudCoverPercent:covers[i% covers.length]},fetchedAt:checked,expiresAt:expires}]));
const statuses=['live','scheduled','offline','unknown'];
const streams=rows.map((row,i)=>({feedId:10000+i,observatoryId:row.id,state:'success',data:{status:statuses[i%4],embeddable:true},checkedAt:checked,expiresAt:expires}));
let user,browser;
try{
 user=await database.user.create({data:{email:'cards-'+randomToken().slice(0,12).toLowerCase()+'@example.test',googleSub:randomToken()}});
 await database.favorite.createMany({data:rows.map(row=>({userId:user.id,observatoryId:row.id}))});
 const session=await database.$transaction(tx=>createSession(tx,user.id));
 const favorites=await listFavorites(session.token);
 for(const row of favorites.observatories)assert.ok(row.sourceSummaries.length>0);
 browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.addCookies([{name:'astro_session',value:session.token,url:base}]);
 const p=await context.newPage();p.setDefaultTimeout(15000);
 await p.route('**/api/catalogue/cache/',route=>route.fulfill({json:{conditions,streams}}));
 let media=0;p.on('request',r=>{if(r.resourceType()!=='image'&&/youtube|googlevideo|ytimg/.test(new URL(r.url()).hostname))media++;});
 mkdirSync('test-results',{recursive:true});
 for(const route of ['/#observatories','/account/#favorites']){
  await p.goto(base+route,{waitUntil:'domcontentloaded'});
  await p.locator('.observatory-card').first().scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>document.querySelector('.stream-badge[data-status="live"]')&&[...document.querySelectorAll('[data-card-weather] [data-condition-status]')].every(el=>!el.textContent.includes('Updating')));
  assert.equal(await p.locator('.observatory-card').count(),rows.length);
  for(const [i,row] of rows.entries()){
   const card=p.locator(`.observatory-card[data-observatory-id="${row.id}"]`);
   await card.scrollIntoViewIfNeeded();
   await card.locator('.country-flag').evaluate(image=>image.decode());
   assert.equal(await card.locator('.country-flag').evaluate(image=>image.naturalWidth>0),true);
   assert.equal(await card.locator('.stream-badge').getAttribute('data-status'),statuses[i%4]);
   const path=new URL('../src/content/observatories/'+row.slug+'.json',import.meta.url);
   const editorial=existsSync(path)?JSON.parse(readFileSync(path,'utf8')):{};
   assert.equal(await card.locator('.source-types').textContent(),editorial.cameraLabel ?? row.cameraLabel ?? sourceDescription(row.sourceSummaries));
   if(i!==10||route.startsWith('/account'))assert.equal(await card.locator('[data-cloud-label]').textContent(),cloudLabel(i===10?null:covers[i% covers.length]));
   else assert.match(await card.locator('[data-condition-status]').textContent(),/Cached data|Weather unavailable/);
   assert.equal(await card.locator('[data-card-weather]').count(),1);
   assert.equal(await card.locator('[data-favorite-control]').count(),1);
   await card.locator('.weather-details > summary').click();
   assert.equal(await card.locator('.data-freshness').isVisible(),true);
   assert.equal(await card.locator('[data-condition-time]').count(),3);
  }
  for(const width of [1440,768,390,320]){
   await p.setViewportSize({width,height:1000});
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,route+' '+width);
  }
  await p.setViewportSize({width:1440,height:1000});
  const sample=p.locator(`.observatory-card[data-observatory-id="${rows[0].id}"]`);await sample.scrollIntoViewIfNeeded();
  await sample.screenshot({path:'test-results/card-'+(route.startsWith('/account')?'favorites':'home')+'.png'});
 }
 assert.equal(media,0);
 console.log(`PASS: all ${rows.length} cards on home AND favorites: flags, source labels, four stream states, cloud bands, missing/stale weather, native disclosure, 320–1440 widths; no players.`);
 await context.close();
}finally{if(browser)await browser.close();if(user)await database.user.delete({where:{id:user.id}});await database.$disconnect();}

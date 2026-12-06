import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {createWriteStream,writeFileSync} from 'node:fs';
import {chromium} from './source/frontend/node_modules/playwright/index.mjs';
const h=fileURLToPath(new URL('.',import.meta.url));
async function port(){const s=createServer().listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
const bp=await port(),fp=await port(),base=`http://127.0.0.1:${fp}`;
const headers={'x-forwarded-proto':'https','x-forwarded-host':'observatory.example'};
const env={...process.env,DATABASE_URL:'postgresql://phase_e@127.0.0.1:55440/phase_hr',HOST:'127.0.0.1',FRONTEND_ORIGIN:'https://observatory.example',SITE_URL:'https://observatory.example',BACKEND_URL:`http://127.0.0.1:${bp}`,CONDITIONS_REFRESH:'disabled',STREAM_REFRESH:'disabled',GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:'',YOUTUBE_API_KEY:'',PLAYWRIGHT_BROWSERS_PATH:h+'browsers',NODE_OPTIONS:'--import='+new URL('offline-fetch.mjs',import.meta.url).href};
const children=[],evidence={fixtureTiles:true,externalBrowserRequestsBlocked:true,proxy:'simulated',viewports:[],detailRoutes:[],checks:[]};let browser;
function launch(name,dir,p){const log=createWriteStream(h+name+'.log');const c=spawn(process.execPath,['scripts/start.mjs'],{cwd:h+'source/'+dir,env:{...env,PORT:String(p)},stdio:['ignore','pipe','pipe'],windowsHide:true});c.stdout.pipe(log);c.stderr.pipe(log);children.push(c);return c;}
async function ready(url,c){for(let i=0;i<200;i++){if(c.exitCode!==null)throw Error('Startup failed');try{if((await fetch(url,{headers})).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Startup timeout');}
try{
 const api=launch('public-backend','backend',bp);await ready(env.BACKEND_URL+'/health',api);const app=launch('public-frontend','frontend',fp);await ready(base+'/',app);
 browser=await chromium.launch({headless:true});
 async function context(js,viewport){const c=await browser.newContext({javaScriptEnabled:js,viewport,extraHTTPHeaders:headers,reducedMotion:'reduce'});await c.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());return c;}
 const c=await context(false,{width:1440,height:1000}),p=await c.newPage();
 for(const [width,height] of [[1440,1000],[768,1024],[375,812],[320,568]]){
  await p.setViewportSize({width,height});assert.equal((await p.goto(base+'/')).status(),200);
  assert.equal(await p.locator('h1').count(),1);assert.equal(await p.locator('.observatory-card').count(),21);assert.equal(await p.locator('.location-navigation a').count(),21);assert.equal(await p.locator('iframe,video').count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.keyboard.press('Tab');assert.equal(await p.locator(':focus').getAttribute('class'),'skip-link');await p.keyboard.press('Enter');assert.equal(await p.locator(':focus').getAttribute('id'),'main');
  await p.locator('.location-navigation summary').click();assert.ok(await p.locator('.location-navigation a').first().isVisible());
  evidence.viewports.push({width,height,noJavaScript:true,passed:true});
  if(width===1440||width===375){await p.goto(base+'/#observatories');await p.screenshot({path:h+`public-${width}.png`});}
 }
 const rows=JSON.parse(await p.locator('#observatory-catalogue').textContent());
 for(const row of rows){const route=`/observatories/${row.slug}/`;const r=await fetch(base+route,{headers});assert.equal(r.status,200,route);const text=await r.text();assert.match(text,/<main/);assert.match(text,/<h1/);evidence.detailRoutes.push({route,status:200});}
 await p.goto(base+'/observatories/cfht/');assert.ok(await p.getByRole('link',{name:/Open source:/}).count());assert.equal(await p.locator('iframe,video').count(),0);await c.close();
 const js=await context(true,{width:1440,height:1000}),page=await js.newPage();
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
 await js.route('https://tile.openstreetmap.org/**',r=>r.fulfill({contentType:'image/png',body:png}));
 await page.goto(base+'/#explore');await page.locator('[data-map-state="ready"]').waitFor();
 assert.ok(await page.locator('.observatory-marker').count());const marker=page.locator('.observatory-marker').first();await marker.focus();await page.keyboard.press('Space');await page.locator('.leaflet-popup-content a').first().waitFor();await page.locator('.leaflet-popup-content a').first().click();assert.match(new URL(page.url()).pathname,/^\/observatories\/[a-z0-9-]+\/$/);assert.equal(await page.locator('main h1').count(),1);
 await page.goto(base+'/#explore');await page.locator('[data-map-state="ready"]').waitFor();await page.getByRole('button',{name:'Unlock map'}).click();await page.locator('.map-surface').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Unlock map'}).getAttribute('aria-pressed'),'false');await page.keyboard.press('Tab');assert.notEqual(await page.locator(':focus').getAttribute('class'),'map-surface');
 await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal((await fetch(base+'/observatories/not-a-real-observatory/',{headers})).status,404);
 evidence.checks=['21 current detail destinations render','no-JS source links','keyboard skip link and country disclosure','marker keyboard activation and detail navigation','map unlock/pan/Escape/Tab','mobile no document overflow','unknown detail 404'];
 writeFileSync(h+'public-acceptance.json',JSON.stringify({...evidence,passed:true},null,2));console.log('PASS current catalogue, 21 detail routes, four no-JS viewports, keyboard and integrated map navigation');
}catch(e){writeFileSync(h+'public-acceptance.json',JSON.stringify({...evidence,passed:false,error:e.message},null,2));throw e;}
finally{await browser?.close();for(const child of children.reverse())if(child.exitCode===null&&!child.signalCode)try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{}}

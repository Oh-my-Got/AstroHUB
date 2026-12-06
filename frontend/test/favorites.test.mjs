import {createServer as createHttpServer} from 'node:http';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
import {database} from '../../backend/src/database.ts';
import {randomToken} from '../../backend/src/auth-crypto.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const children=[],users=[];
const prefix='browser-v10-'+randomToken().slice(0,8).toLowerCase();
async function port(){const s=createServer().listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function start(cwd,args,env,url) {
 const child=spawn(process.execPath,args,{cwd:new URL(cwd,import.meta.url),env:{...process.env,...env},stdio:'ignore',windowsHide:true});
 children.push(child);
 for(let i=0;i<100;i++){if(child.exitCode!==null)throw new Error('Test service exited');try{if((await fetch(url)).status<500)return;}catch{}await new Promise(r=>setTimeout(r,100));}
 throw new Error('Test service startup timed out');
}
const bp=await port(),fp=await port();
const origin='http://127.0.0.1:'+fp,backend='http://127.0.0.1:'+bp;
let browser,stub;
try {
 await start('../../backend/',['dist/server.js'],{PORT:String(bp),FRONTEND_ORIGIN:origin,NODE_ENV:'test',CONDITIONS_REFRESH:'disabled'},backend+'/health');
 await start('../',['dist/server/entry.mjs'],{PORT:String(fp),HOST:'127.0.0.1',BACKEND_URL:backend},origin+'/');
 browser=await chromium.launch({channel:'chrome',headless:true});
 const sites=await database.observatory.findMany({where:{listed:true},orderBy:{id:'asc'},take:2});assert.equal(sites.length,2);
 const c=await browser.newContext({javaScriptEnabled:false}),p=await c.newPage();p.setDefaultTimeout(15000);
 await c.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await p.goto(origin+'/#observatories');
 await p.locator(`[data-favorite-control][data-id="${sites[0].id}"] a`).click();
 const email=prefix+'@example.test',password='favorite browser password';
 await p.locator('#register-email').fill(email);await p.locator('#register-password').fill(password);await p.locator('#register-confirm').fill(password);
 await p.getByRole('button',{name:'Create account',exact:true}).click();await p.waitForURL('**/#observatories');
 const user=await database.user.findUniqueOrThrow({where:{email}});users.push(user.id);
 assert.equal(await database.favorite.count({where:{userId:user.id,observatoryId:sites[0].id}}),1);
 assert.equal((await database.sessionLineage.findFirst({where:{userId:user.id}})).pendingFavoriteId,null);
 await p.goto(origin+'/account/#favorites');assert.equal(await p.locator('.observatory-card').count(),1);
 await p.getByRole('button',{name:`Remove ${sites[0].name} from favorites`,exact:true}).click();await p.waitForURL('**/account/#favorites');
 assert.equal(await p.locator('.observatory-card').count(),0);assert.match(await p.locator('#favorites').textContent(),/No saved/);
 // Signed-in no-JS add uses an explicit POST on account.
 await p.goto(origin+'/observatories/'+sites[0].slug+'/');await p.locator('[data-favorite-link]').click();
 await p.getByRole('button',{name:'Save this observatory',exact:true}).click();await p.waitForURL('**/account/#favorites');
 assert.equal(await p.locator('.observatory-card').count(),1);
 console.log('No-JS registration intent, add, remove and empty state passed');
 const state=await c.storageState();const js=await browser.newContext({storageState:state,viewport:{width:1280,height:800}});const page=await js.newPage();page.setDefaultTimeout(15000);
 await js.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto(origin+'/?view=all#observatories');
 const heart=id=>page.locator(`[data-favorite-control][data-id="${id}"] button`);
 await heart(sites[1].id).waitFor({state:'visible'});await heart(sites[1].id).click();
 await page.waitForFunction(id=>document.querySelector(`[data-favorite-control][data-id="${id}"] button`).textContent.includes('Saved')&&!document.querySelector(`[data-favorite-control][data-id="${id}"] button`).disabled,sites[1].id);
 assert.equal(await database.favorite.count({where:{userId:user.id}}),2);
 await page.goto(origin+'/observatories/'+sites[1].slug+'/');await page.waitForSelector('button[aria-pressed="true"]');
 await page.goto(origin+'/account/#favorites');assert.equal(await page.locator('.observatory-card').count(),2);
 const order=await page.locator('.observatory-card').evaluateAll(els=>els.map(e=>e.dataset.observatoryId));
 // Failure after optimistic removal restores exact position and keyboard focus.
 await page.route('**/api/favorites/',async route=>{if(route.request().method()==='POST')await route.fulfill({status:503,contentType:'application/json',body:'{"error":"service_unavailable"}'});else await route.continue();});
 await heart(sites[1].id).focus();await heart(sites[1].id).press('Enter');
 await page.getByText('Could not save this change.',{exact:false}).waitFor();
 assert.deepEqual(await page.locator('.observatory-card:not([hidden])').evaluateAll(els=>els.map(e=>e.dataset.observatoryId)),order);
 assert.equal(await page.evaluate(()=>document.activeElement.closest('[data-favorite-control]')?.dataset.id),String(sites[1].id));
 await page.unroute('**/api/favorites/');
 // CSRF rejection and network loss also restore, including independent failures.
 for(const status of [403,0]) {
  await page.route('**/api/favorites/',route=>status?route.fulfill({status,contentType:'application/json',body:'{}'}):route.abort());
  await heart(sites[1].id).click();
  await page.waitForFunction(id=>!document.querySelector(`[data-favorite-control][data-id="${id}"] button`).disabled,sites[1].id);
  assert.deepEqual(await page.locator('.observatory-card:not([hidden])').evaluateAll(els=>els.map(e=>e.dataset.observatoryId)),order);
  await page.unroute('**/api/favorites/');
 }
 // Independent parallel removals including the final card.
 // Dispatch both actions in one browser task so grid reflow cannot move the second pointer target.
 await page.evaluate(ids=>{for(const id of ids)document.querySelector(`[data-favorite-control][data-id="${id}"] button`).click();},sites.map(site=>site.id));
 await page.waitForFunction(()=>document.querySelectorAll('.observatory-card').length===0);
 assert.equal(await database.favorite.count({where:{userId:user.id}}),0);
 assert.equal(await page.locator('[data-favorites-empty]').isVisible(),true);
 console.log('Shared state, optimistic rollback/focus, concurrent and last removal passed');
 // Refill via backend fixture to exercise layouts, not external user data.
 await database.favorite.createMany({data:sites.map(s=>({userId:user.id,observatoryId:s.id}))});await page.reload();
 for(const size of [{width:1280,height:800},{width:375,height:812},{width:320,height:568}]) {
  await page.setViewportSize(size);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/favorites-mobile.png',fullPage:true});
 await page.setViewportSize({width:1280,height:800});await page.screenshot({path:'test-results/favorites-desktop.png',fullPage:true});
 // Another tab logs out: next mutation must hide private cards and land on anonymous SSR.
 const other=await js.newPage();await other.goto(origin+'/account/');await other.getByRole('button',{name:'Log out',exact:true}).click();
 await heart(sites[0].id).click();await page.waitForSelector('#login-email');assert.equal(await page.locator('.observatory-card').count(),0);
 // Anonymous enhancement captures query/hash, not a server-inferred fragment.
 await page.goto(origin+'/?view=all#observatories');await page.locator(`[data-favorite-control][data-id="${sites[0].id}"] a`).click();
 assert.equal(new URL(page.url()).searchParams.get('returnTo'),'/?view=all#observatories');
 console.log('Viewport checks, cross-tab revocation and explicit return context passed');
 // SSR isolates a favorites dependency error from the already verified account.
 stub=createHttpServer((req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url==='/api/auth/session')res.end(JSON.stringify({user:{id:1,email:'fixture@example.test',hasPassword:true,hasGoogle:false},recent:true,csrf:'fixture',googleAvailable:false}));
  else {res.statusCode=503;res.end(JSON.stringify({error:'service_unavailable'}));}
 });
 stub.listen(0,'127.0.0.1');await once(stub,'listening');
 const failPort=await port(),failOrigin='http://127.0.0.1:'+failPort;
 await start('../',['dist/server/entry.mjs'],{PORT:String(failPort),HOST:'127.0.0.1',BACKEND_URL:'http://127.0.0.1:'+stub.address().port},failOrigin+'/');
 const failure=await js.newPage();await failure.goto(failOrigin+'/account/');
 assert.match(await failure.locator('#account').textContent(),/fixture@example.test/);
 assert.match(await failure.locator('#favorites').textContent(),/Favorites could not be loaded/);
 assert.equal(await failure.locator('.empty-catalogue').textContent(),'Your saved list is temporarily unavailable.');
 assert.equal(await failure.locator('[data-favorites-empty]').isVisible(),false);
 console.log('Favorites-only SSR failure preserves account and never renders false empty state');
 await js.close();await c.close();
} finally {
 if(browser)await browser.close();
 if(stub)await new Promise(r=>stub.close(r));
 // The namespace belongs only to this test, including registration failures before ID capture.
 await database.user.deleteMany({where:{email:{startsWith:prefix}}});await database.$disconnect();
 for(const child of children)child.kill();
}

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {chromium} from 'playwright';

const dbUrl=new URL(process.env.DATABASE_URL??'http://invalid');
assert.ok(process.env.PHASE_C_DISPOSABLE==='1' && dbUrl.hostname==='127.0.0.1' && dbUrl.pathname==='/phase_c','Use only the explicitly provisioned disposable phase_c database');
const {database}=await import('../../backend/src/database.ts');
const {hashPassword}=await import('../../backend/src/auth-crypto.ts');
async function port(){const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function bounded(promise,label){
 let timer;
 try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} did not complete`)),10000);})]);}
 finally{clearTimeout(timer);}
}

test('real two-tab account transitions, stale responses, expiry and no-JavaScript favourites',{timeout:240000},async()=>{
 const children=[],users=[],sites=[],contexts=[],releases=[];let browser;
 const bp=await port(),fp=await port(),origin=`http://127.0.0.1:${fp}`,backend=`http://127.0.0.1:${bp}`;
 const env={...process.env,NODE_ENV:'test',FRONTEND_ORIGIN:origin,BACKEND_URL:backend,SITE_URL:origin,HOST:'127.0.0.1',STREAM_REFRESH:'disabled',CONDITIONS_REFRESH:'disabled',GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:'',YOUTUBE_API_KEY:''};
 const run=(cwd,args,extra={})=>{
  const child=spawn(process.execPath,args,{cwd,env:{...env,...extra},windowsHide:true,stdio:['ignore','pipe','pipe']});children.push(child);
  let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);return {child,log:()=>log};
 };
 const ready=async(url,process)=>{for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}if(process.child.exitCode!==null)break;await new Promise(r=>setTimeout(r,100));}throw Error(process.log());};
 const password='phase c fixture password';
 const count=user=>database.favorite.count({where:{userId:user.id}});
 try{
  const stamp=Date.now();const passwordHash=await hashPassword(password);
  for(let i=0;i<2;i++)users.push(await database.user.create({data:{email:`phase-c-${stamp}-${i}@example.test`,passwordHash}}));
  for(let i=0;i<2;i++)sites.push(await database.observatory.create({data:{slug:`phase-c-${stamp}-${i}`,name:`Identity fixture ${i}`,country:'Test',latitude:1,longitude:2,description:'Fixture',officialUrl:'https://example.test'}}));
  for(const user of users)await database.favorite.create({data:{userId:user.id,observatoryId:sites[0].id}});
  const api=run('../backend',['dist/server.js'],{PORT:String(bp)});await ready(backend+'/health',api);
  const build=run('.',['node_modules/astro/bin/astro.mjs','build','--outDir','test-results/identity']);assert.equal((await once(build.child,'close'))[0],0,build.log());
  const app=run('.',['test-results/identity/server/entry.mjs'],{PORT:String(fp)});await ready(origin,app);
  browser=await chromium.launch({headless:true,channel:process.env.TEST_BROWSER_CHANNEL||undefined});
  const context=async javaScriptEnabled=>{
   const c=await browser.newContext({javaScriptEnabled});contexts.push(c);
   await c.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());return c;
  };
  const login=async(page,user)=>{
   await page.goto(origin+'/account/');await page.locator('#login-email').fill(user.email);await page.locator('#login-password').fill(password);
   await page.getByRole('button',{name:'Log in',exact:true}).click();await page.locator(`[data-favorites-owner][data-user-id="${user.id}"]`).waitFor();
   await page.waitForLoadState('load');
  };
  const switchTo=async(page,user)=>{
   await page.goto(origin+'/account/');await page.getByRole('button',{name:'Log out',exact:true}).click();await page.locator('#login-email').waitFor();await login(page,user);
  };
  // The new owner is visible in SSR HTML before its module installs listeners.
  // Wait for that document's initialization before testing a return-to-tab event.
  const focus=async page=>{await page.waitForLoadState('load');await page.bringToFront();await page.evaluate(()=>window.dispatchEvent(new Event('focus'))).catch(error=>{if(!/Execution context was destroyed/.test(error.message))throw error;});};
  const heart=(page,id=sites[0].id)=>page.locator(`[data-favorite-control][data-id="${id}"] button`);

  // Real cookie sharing, real logout/password login, and an untouched stale HTML form.
  const nojs=await context(false),a=await nojs.newPage(),b=await nojs.newPage();
  await login(a,users[0]);await switchTo(b,users[1]);
  assert.equal(await a.locator('[data-favorites-owner]').getAttribute('data-user-id'),String(users[0].id));
  await heart(a).click();await a.waitForURL('**/account/**');
  if(process.env.PHASE_C_EXPECT_VULNERABLE==='1'){
   assert.equal(await count(users[1]),0);console.log('Baseline confirmed: stale A HTML removed B favourite after real logout/login.');return;
  }
  await a.getByText('Your account changed in another tab.',{exact:false}).waitFor();assert.equal(await count(users[1]),1);
  // Current-owner no-JS add/remove and pending-add authentication flow remain functional.
  await a.goto(origin+`/account/?observatoryId=${sites[1].id}`);await a.getByRole('button',{name:'Save this observatory',exact:true}).click();
  await a.waitForURL('**/account/#favorites');assert.equal(await count(users[1]),2);
  await heart(a,sites[1].id).click();await a.waitForURL('**/account/#favorites');assert.equal(await count(users[1]),1);
  await a.getByRole('button',{name:'Log out',exact:true}).click();
  await a.goto(origin+`/account/?observatoryId=${sites[1].id}&returnTo=%2Faccount%23favorites`);
  await a.locator('#login-email').fill(users[1].email);await a.locator('#login-password').fill(password);await a.getByRole('button',{name:'Log in',exact:true}).click();
  await a.waitForURL('**/account/#favorites');assert.equal(await count(users[1]),2);
  await database.sessionLineage.updateMany({where:{userId:users[1].id},data:{expiresAt:new Date(0)}});
  await heart(a).click();await a.locator('#login-email').waitFor();assert.equal(await count(users[1]),2);
  await nojs.close();

  const js=await context(true),p=await js.newPage(),q=await js.newPage();
  await login(p,users[0]);await heart(p).click();
  await p.getByText('Removed from favorites.',{exact:true}).waitFor();assert.equal(await count(users[0]),0);
  await p.goto(origin+'/?view=all#observatories');await heart(p).waitFor({state:'visible'});await heart(p).click();
  await p.waitForFunction(id=>{const b=document.querySelector(`[data-favorite-control][data-id="${id}"] button`);return b?.getAttribute('aria-pressed')==='true'&&!b.disabled;},sites[0].id);
  assert.equal(await count(users[0]),1);
  await database.favorite.create({data:{userId:users[0].id,observatoryId:sites[1].id}});
  await p.goto(origin+'/account/');
  const order=await p.locator('.observatory-card').evaluateAll(cards=>cards.map(c=>c.dataset.observatoryId));
  await p.route('**/api/favorites/',route=>route.request().method()==='POST'?route.fulfill({status:503,contentType:'application/json',body:'{}'}):route.continue());
  await heart(p).click();await p.getByText('Could not save this change.',{exact:false}).waitFor();
  assert.deepEqual(await p.locator('.observatory-card:not([hidden])').evaluateAll(cards=>cards.map(c=>c.dataset.observatoryId)),order);
  await p.unroute('**/api/favorites/');
  await p.evaluate(()=>document.querySelectorAll('[data-favorite-control] form').forEach(form=>form.requestSubmit()));
  await p.waitForFunction(()=>document.querySelectorAll('.observatory-card').length===0);assert.equal(await count(users[0]),0);
  await database.favorite.create({data:{userId:users[0].id,observatoryId:sites[0].id}});await p.reload();
  // Hold a successful old-account mutation response until the tab has revalidated B.
  let release,seen;const held=new Promise(r=>release=r),received=new Promise(r=>seen=r);
  releases.push(release);
  await p.route('**/api/favorites/',async route=>{
   if(route.request().method()!=='POST'){await route.continue();return;}
   const response=await route.fetch();seen();await held;await route.fulfill({response}).catch(()=>{});
  });
  await heart(p).click();await bounded(received,'Held mutation response');await switchTo(q,users[1]);
  await focus(p);
  await p.locator(`[data-favorites-owner][data-user-id="${users[1].id}"]`).waitFor();release();await p.unroute('**/api/favorites/');
  assert.equal(await count(users[1]),2);assert.equal(await p.locator('.observatory-card').count(),2);
  // Hold an old identity GET across another account transition; newest read wins.
  let releaseRead,readSeen,first=true;const readHeld=new Promise(r=>releaseRead=r),reading=new Promise(r=>readSeen=r);
  releases.push(releaseRead);
  await p.route('**/api/favorites/',async route=>{
   if(!first||route.request().method()!=='GET'){await route.continue();return;}first=false;
   const response=await route.fetch();readSeen();await readHeld;await route.fulfill({response}).catch(()=>{});
  });
  await focus(p);await bounded(reading,'Held identity response');
  await switchTo(q,users[0]);await focus(p);
  await p.locator(`[data-favorites-owner][data-user-id="${users[0].id}"]`).waitFor();releaseRead();await p.unroute('**/api/favorites/');
  assert.equal(await p.locator('.observatory-card').count(),0);
  // Logout and expiry revalidation remove the previous personal view.
  await q.getByRole('button',{name:'Log out',exact:true}).click();await q.locator('#login-email').waitFor();
  await focus(p);await p.locator('#login-email').waitFor();
  await login(q,users[0]);await p.reload();
  await database.sessionLineage.updateMany({where:{userId:users[0].id},data:{expiresAt:new Date(0)}});
  await focus(p);await p.locator('#login-email').waitFor();
  assert.equal(await p.locator('.observatory-card').count(),0);
 }finally{
  releases.forEach(release=>release());
  try{if(browser)await bounded(browser.close(),'Browser shutdown');}
  finally{
   for(const child of children.reverse())if(child.exitCode===null&&!child.signalCode){
    const closed=once(child,'close');
    if(process.platform==='win32')execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});
    else child.kill();
    await bounded(closed,'Child process shutdown');
   }
   try{
    await database.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
    await database.observatory.deleteMany({where:{id:{in:sites.map(s=>s.id)}}});
   }finally{await database.$disconnect();}
  }
 }
});

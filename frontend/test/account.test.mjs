import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdirSync,existsSync} from 'node:fs';
import {database} from '../../backend/src/database.ts';
import {randomToken} from '../../backend/src/auth-crypto.ts';
import {createSession} from '../../backend/src/auth-sessions.ts';
import {startGoogleFlow,consumeGoogleFlow,finishGoogleFlow} from '../../backend/src/auth-service.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const children=[],users=[];
const prefix='browser-v09-'+randomToken().slice(0,8).toLowerCase();
async function port(){const s=createServer().listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function start(cwd,args,env,url) {
 const child=spawn(process.execPath,args,{cwd:new URL(cwd,import.meta.url),env:{...process.env,...env},stdio:'ignore',windowsHide:true});
 children.push(child);
 for(let i=0;i<100;i++){if(child.exitCode!==null)throw new Error('Test service exited');try{if((await fetch(url)).status<500)return;}catch{}await new Promise(r=>setTimeout(r,100));}
 throw new Error('Test service startup timed out');
}
const bp=await port(),fp=await port(),badp=await port();
const origin='http://127.0.0.1:'+fp,backend='http://127.0.0.1:'+bp;
let browser;
try {
 await start('../../backend/',['dist/server.js'],{PORT:String(bp),FRONTEND_ORIGIN:origin,NODE_ENV:'test',CONDITIONS_REFRESH:'disabled'},backend+'/health');
 await start('../',['dist/server/entry.mjs'],{PORT:String(fp),HOST:'127.0.0.1',BACKEND_URL:backend},origin+'/');
 browser=await chromium.launch({channel:'chrome',headless:true});
 console.log('Browser ready');
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:1280,height:800}}),p=await c.newPage();
 p.setDefaultTimeout(15000);p.setDefaultNavigationTimeout(15000);
 await p.goto(origin+'/');
 const navigation=p.waitForResponse(res=>res.url().includes('/account/'));
 await p.getByRole('link',{name:'Favorites',exact:true}).click();
 let r=await navigation;console.log('Favorites navigation ready');
 assert.equal(r.status(),200);assert.equal(r.headers()['cache-control'],'private, no-store');
 assert.equal(await p.locator('#account').count(),1);assert.equal(await p.locator('#favorites').count(),1);
 assert.equal(await p.locator('[data-account-state=guest]').count(),1);
 const email=prefix+'@example.test',password='a browser test password';
 await p.locator('#register-email').fill(email);await p.locator('#register-password').fill(password);await p.locator('#register-confirm').fill(password);
 const post=p.waitForResponse(res=>res.request().method()==='POST');
 await p.getByRole('button',{name:'Create account',exact:true}).click();
 assert.equal((await post).status(),303);console.log('Registered',new URL(p.url()).pathname,new URL(p.url()).hash);await p.waitForURL('**/account/#favorites');
 users.push((await database.user.findUniqueOrThrow({where:{email}})).id);
 assert.equal(await p.locator('[data-account-state=authenticated]').count(),1);
 assert.ok((await p.locator('#account').textContent()).includes(email));
 await p.reload();assert.ok((await p.locator('#account').textContent()).includes(email));
 await database.sessionLineage.updateMany({where:{userId:users[0]},data:{authenticatedAt:new Date(0)}});
 await p.reload();await p.locator('#reauth-password').fill(password);
 await p.getByRole('button',{name:'Confirm with password',exact:true}).click();
 await p.waitForSelector('#reauth-password',{state:'detached'});console.log('Reauthentication passed');
 let cookies=await c.cookies();assert.ok(cookies.find(x=>x.name==='astro_session').httpOnly);
 assert.ok(!await p.content().then(s=>s.includes(cookies.find(x=>x.name==='astro_session').value)));
 const csrf=await p.locator('input[name=csrf]').first().inputValue();
 console.log('Checking CSRF');
 const forbidden=await c.request.post(origin+'/account/',{headers:{Origin:origin},form:{operation:'logout',csrf:'bad'}});
 assert.equal(forbidden.status(),403);
 await p.reload();assert.equal(await p.locator('[data-account-state=authenticated]').count(),1);
 const rejected=await c.request.post(backend+'/api/auth/logout',{headers:{Origin:'https://evil.test'},form:{csrf}});
 assert.equal(rejected.status(),403);
 console.log('Checking viewports');
 for(const size of [{width:1280,height:800},{width:375,height:812},{width:320,height:568},{width:800,height:800}]) {
  await p.setViewportSize(size);await p.goto(origin+'/account/#favorites');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }
 console.log('Checking text size');
 await p.evaluate(()=>{const style=document.createElement('style');style.textContent=':root {font-size:200%} p {letter-spacing:.12em;word-spacing:.16em;line-height:1.5}';document.head.append(style);});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 console.log('Checking keyboard');
 await p.reload();await p.keyboard.press('Tab');
 assert.equal(await p.evaluate(()=>document.activeElement.className),'skip-link');
 await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'main');
 console.log('Taking authenticated screenshot');
 mkdirSync('test-results',{recursive:true});await p.screenshot({path:'test-results/account-authenticated.png',fullPage:true});
 console.log('Logging out');
 await p.getByRole('button',{name:'Log out',exact:true}).click();await p.waitForSelector('#login-email');
 assert.equal(await p.locator('[data-account-state=guest]').count(),1);
 await p.locator('#login-email').fill(email);await p.locator('#login-password').fill('wrong-password');
 await p.getByRole('button',{name:'Log in',exact:true}).click();
 assert.match(await p.locator('#auth-error').textContent(),/Incorrect email/);
 assert.equal(await p.locator('#login-password').inputValue(),'');
 await p.locator('#login-password').fill(password);await p.getByRole('button',{name:'Log in',exact:true}).click();
 await p.waitForSelector('[data-account-state=authenticated]');
 const other=await c.newPage();await other.goto(origin+'/account/');await other.getByRole('button',{name:'Log out',exact:true}).click();
 await p.reload();assert.equal(await p.locator('[data-account-state=guest]').count(),1);
 await p.setViewportSize({width:375,height:812});await p.screenshot({path:'test-results/account-anonymous.png',fullPage:true});
 // Google-only UI and conditional first password use a server-created test session.
 const gu=await database.user.create({data:{email:prefix+'-google@example.test',googleSub:prefix}});users.push(gu.id);
 const gs=await database.$transaction(tx=>createSession(tx,gu.id,null,new Date(),new Date(0)));
 await c.addCookies([{name:'astro_session',value:gs.token,url:origin,httpOnly:true,sameSite:'Lax'}]);
 await p.goto(origin+'/account/');assert.equal(await p.locator('#new-password').count(),0);
 assert.equal(await p.getByRole('button',{name:'Confirm with Google',exact:true}).count(),1);
 const binding=randomToken(),started=await startGoogleFlow('reauth',{},binding,gs.token);
 const checked=await consumeGoogleFlow(started.state,binding);
 const confirmed=await finishGoogleFlow(checked,{sub:gu.googleSub,emailVerified:true},gs.token);
 await c.addCookies([{name:'astro_session',value:confirmed.token,url:origin,httpOnly:true,sameSite:'Lax'}]);
 await p.reload();assert.equal(await p.locator('#new-password').count(),1);
 await p.locator('#new-password').fill(password);await p.locator('#new-confirm').fill(password);
 await p.getByRole('button',{name:'Set password',exact:true}).click();await p.waitForSelector('text=Password: available');
 assert.equal(await p.locator('#new-password').count(),0);
 // Stale session cannot retain personal HTML.
 await database.sessionLineage.updateMany({where:{userId:gu.id},data:{revokedAt:new Date()}});
 await p.reload();assert.equal(await p.locator('[data-account-state=guest]').count(),1);
 assert.ok(!(await p.content()).includes(gu.email));
 await c.close();console.log('No-JS checks passed');
 const jc=await browser.newContext({reducedMotion:'reduce'}),jp=await jc.newPage();
 jp.setDefaultNavigationTimeout(15000);
 const js=await database.$transaction(tx=>createSession(tx,gu.id));
 await jc.addCookies([{name:'astro_session',value:js.token,url:origin,httpOnly:true,sameSite:'Lax'}]);
 await jp.goto(origin+'/account/');await database.sessionLineage.updateMany({where:{userId:gu.id},data:{revokedAt:new Date()}});
 const refreshed=jp.waitForNavigation();await jp.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await refreshed;
 assert.equal(await jp.locator('[data-account-state=guest]').count(),1);await jc.close();
 // Independent failed store returns 503, including logout, without a false success cookie.
 const badUrl=new URL(process.env.DATABASE_URL);badUrl.port='1';
 await start('../../backend/',['dist/server.js'],{PORT:String(badp),FRONTEND_ORIGIN:origin,NODE_ENV:'test',DATABASE_URL:badUrl.href},'http://127.0.0.1:'+badp+'/health');
 const failed=await fetch('http://127.0.0.1:'+badp+'/api/auth/session');
 assert.equal(failed.status,503);
 const out=await fetch('http://127.0.0.1:'+badp+'/api/auth/logout',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookies.filter(x=>x.name==='astro_browser'||x.name==='astro_session').map(x=>x.name+'='+x.value).join('; ')},body:new URLSearchParams({csrf})});
 assert.equal(out.status,503);assert.equal(out.headers.get('set-cookie'),null);
 assert.equal(existsSync('dist/client/account/index.html'),false);
 console.log('Account browser checks passed: no-JS register/login/reload/logout, first password, SSR privacy, CSRF, expired state, viewports, store failure.');
} catch(error) { console.error('Account test failed:',error.message);throw error; } finally {
 console.log('Cleaning up test');
 await browser?.close();
 await database.authFlow.deleteMany({where:{targetUserId:{in:users}}});await database.user.deleteMany({where:{id:{in:users}}});await database.$disconnect();
 await Promise.all(children.map(child=>new Promise(r=>{if(child.exitCode!==null)return r();child.once('exit',r);child.kill();})));
}


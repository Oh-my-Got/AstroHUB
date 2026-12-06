import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {database} from '../../backend/src/database.ts';
import {randomToken} from '../../backend/src/auth-crypto.ts';
const {chromium}=createRequire(import.meta.url)('playwright');
const children=[];
const prefix='browser-v11-'+randomToken().slice(0,8).toLowerCase().replace(/[^a-z0-9]/g,'a');
async function port(){const s=createServer().listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function start(cwd,args,env,url) {
 const child=spawn(process.execPath,args,{cwd:new URL(cwd,import.meta.url),env:{...process.env,...env},stdio:'ignore',windowsHide:true});
 children.push(child);
 for(let i=0;i<100;i++){if(child.exitCode!==null)throw new Error('Test service exited');try{if((await fetch(url)).status<500)return;}catch{}await new Promise(r=>setTimeout(r,100));}
 throw new Error('Test service startup timed out');
}
const bp=await port(),fp=await port();
const origin='http://127.0.0.1:'+fp,backend='http://127.0.0.1:'+bp;
let browser,site;
try {
 site=await database.observatory.create({data:{slug:prefix,name:'Stream test observatory',country:'Test',latitude:1,longitude:2,description:'Disposable player verification fixture.',officialUrl:'https://example.test',feeds:{create:[{title:'First source',provider:'YouTube',type:'video',sourceUrl:'https://www.youtube.com/watch?v=pIqjCQRaLf0',embedRef:'pIqjCQRaLf0'},{title:'Second source',provider:'YouTube',type:'video',sourceUrl:'https://www.youtube.com/watch?v=aaaaaaaaaaa',embedRef:'aaaaaaaaaaa'}]}}});
 await start('../../backend/',['dist/server.js'],{PORT:String(bp),FRONTEND_ORIGIN:origin,NODE_ENV:'test',YOUTUBE_API_KEY:'',CONDITIONS_REFRESH:'disabled',STREAM_REFRESH:'disabled'},backend+'/health');
 await start('../',['dist/server/entry.mjs'],{PORT:String(fp),HOST:'127.0.0.1',BACKEND_URL:backend},origin+'/');
 browser=await chromium.launch({channel:'chrome',headless:true});
 const c=await browser.newContext(),p=await c.newPage();p.setDefaultTimeout(15000);
 const third=[];p.on('request',r=>{if(/youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname))third.push(r.url());});
 await p.route('**/conditions/',route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));
 await p.route('**/streams/',route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));
 await p.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>Controlled player frame</p>'}));
 await p.route('https://www.youtube.com/iframe_api',route=>route.abort());
 const url=origin+'/observatories/'+site.slug+'/';let r=await p.goto(url);assert.equal(r.status(),200);
 await p.getByText('Status could not be updated.',{exact:false}).waitFor();
 // Automatic initialization failure remains local without stealing focus.
 await p.getByText('YouTube is taking longer to respond.',{exact:false}).waitFor();
 assert.equal(await p.locator('[data-media] iframe').count(),1);
 assert.ok(third.some(url=>url.includes('/iframe_api')));
 assert.equal(await p.locator('[data-media]').evaluate(el=>el.contains(document.activeElement)),false);
 assert.equal(await p.locator('h1').textContent(),'Stream test observatory');assert.equal(await p.getByRole('link',{name:'Open source:',exact:false}).count(),2);
 await p.unroute('https://www.youtube.com/iframe_api');
 // Controlled SDK exercises lifecycle/error boundaries without requesting media.
 await p.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'application/javascript',body:`window.__players=[];window.YT={Player:class {constructor(frame,options){this.frame=frame;window.__players.push(options.events);setTimeout(()=>options.events.onReady(),0);}destroy(){this.frame.remove();}}};window.onYouTubeIframeAPIReady();`}));
 await p.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>Controlled player frame</p>'}));
 await p.reload();await p.waitForFunction(()=>window.__players?.length===1);
 assert.equal(await p.locator('[data-play-video],[data-close-player]').count(),0);
 assert.equal(await p.locator('[data-player-notice]').textContent(),'');
 assert.equal(await p.locator('iframe').count(),1);assert.match(await p.locator('iframe').getAttribute('src'),/autoplay=0/);
 await p.evaluate(()=>window.__players[0].onError());await p.getByText('YouTube could not open this video.',{exact:false}).waitFor();assert.equal(await p.locator('iframe').count(),0);
 await p.reload();await p.waitForFunction(()=>window.__players?.length===1);
 await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
 await p.locator('[data-media] iframe').waitFor();
 console.log('Automatic player, no obsolete controls or ready text, SDK failure, provider error and history restoration passed');
 const nojs=await browser.newContext({javaScriptEnabled:false}),np=await nojs.newPage();await np.goto(url);assert.equal(await np.getByRole('link',{name:'Open source:',exact:false}).count(),2);assert.equal(await np.locator('iframe,video').count(),0);assert.equal(await np.locator('[data-play-video]:visible').count(),0);
 // Public home uses one aggregate cache transport; never creates a player.
 // A fresh database has no provider observations. Supply one deterministic state
 // through the real aggregate response instead of depending on a live cache warmup.
 await p.route('**/api/catalogue/cache/',async route=>{
  const response=await route.fetch();assert.equal(response.status(),200);
  const payload=await response.json();assert.ok(payload.streams.length>0);
  const now=Date.now();payload.streams[0]={...payload.streams[0],state:'success',data:{status:'offline',embeddable:true},checkedAt:new Date(now).toISOString(),expiresAt:new Date(now+900000).toISOString()};
  await route.fulfill({response,json:payload});
 });
 const cacheCalls=[];p.on('request',r=>{if(r.url().includes('/api/catalogue/cache/'))cacheCalls.push(r.url());});
 await p.bringToFront();await p.clock.install();
 const cacheResponse=p.waitForResponse(r=>r.url().includes('/api/catalogue/cache/'));await p.goto(origin+'/#observatories');await p.locator('#observatories').scrollIntoViewIfNeeded();await cacheResponse;assert.equal(cacheCalls.length,1);assert.equal(await p.locator('iframe,video').count(),0);
 await p.locator('.stream-badge[data-status=live],.stream-badge[data-status=offline],.stream-badge[data-status=scheduled]' ).first().waitFor({state:'attached'});
 const restoredPage=p.waitForEvent('domcontentloaded');
 const restoredCache=p.waitForResponse(r=>r.url().includes('/api/catalogue/cache/'));
 await p.evaluate(()=>{dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});
 await restoredPage;await p.locator('.observatory-card').first().scrollIntoViewIfNeeded();
 await restoredCache;assert.ok(cacheCalls.length>=2);
 await p.locator('.stream-badge[data-status=live],.stream-badge[data-status=offline],.stream-badge[data-status=scheduled]' ).first().waitFor({state:'attached'});
 await p.bringToFront();const beforePoll=cacheCalls.length;const polledCache=p.waitForResponse(r=>r.url().includes('/api/catalogue/cache/'));
 await p.clock.fastForward(61000);await polledCache;assert.equal(cacheCalls.length,beforePoll+1);
 console.log('No-JS sources, aggregate cache, history restoration and bounded status polling passed');
 await nojs.close();await c.close();
}finally{
 if(browser)await browser.close();if(site)await database.observatory.delete({where:{id:site.id}});await database.$disconnect();for(const child of children)child.kill();
}

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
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
 const url=origin+'/observatories/'+site.slug+'/';let r=await p.goto(url);assert.equal(r.status(),200);
 await p.getByText('Status could not be updated.',{exact:false}).waitFor();
 await p.locator('[data-media]').scrollIntoViewIfNeeded();await p.locator('[data-play-video]').first().hover();
 assert.equal(await p.locator('iframe,video').count(),0);assert.equal(third.length,0);
 // SDK failure remains local and offers an explicit retry.
 await p.route('https://www.youtube.com/iframe_api',route=>route.abort());
 await p.locator('[data-play-video]').first().click();await p.getByText('YouTube could not open this video.',{exact:false}).waitFor();
 assert.equal(await p.locator('h1').textContent(),'Stream test observatory');assert.equal(await p.getByRole('link',{name:'Open source:',exact:false}).count(),2);
 await p.unroute('https://www.youtube.com/iframe_api');
 // Controlled SDK exercises lifecycle/error boundaries without requesting media.
 await p.route('https://www.youtube.com/iframe_api',route=>route.fulfill({contentType:'application/javascript',body:`window.__players=[];window.YT={Player:class {constructor(frame,options){this.frame=frame;window.__players.push(options.events);setTimeout(()=>options.events.onReady(),0);}destroy(){this.frame.remove();}}};window.onYouTubeIframeAPIReady();`}));
 await p.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<p>Controlled player frame</p>'}));
 await p.locator('[data-play-video]').first().click();await p.getByText('Player ready.',{exact:false}).waitFor();
 assert.equal(await p.locator('iframe').count(),1);assert.match(await p.locator('iframe').getAttribute('src'),/autoplay=0/);assert.equal(await p.locator('iframe').getAttribute('referrerpolicy'),'strict-origin-when-cross-origin');
 await p.locator('[data-play-video]').nth(1).click();await p.getByText('Player ready.',{exact:false}).waitFor();assert.equal(await p.locator('iframe').count(),1);
 await p.evaluate(()=>window.__players[0].onError());assert.equal(await p.locator('iframe').count(),1);
 await p.evaluate(()=>window.__players[1].onError());await p.getByText('YouTube could not open this video.',{exact:false}).waitFor();assert.equal(await p.locator('iframe').count(),0);
 for(const size of [{width:1280,height:800},{width:320,height:568},{width:1024,height:360}]){await p.setViewportSize(size);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,JSON.stringify(await p.evaluate(()=>({width:innerWidth,overflow:[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>[e.tagName,e.className,e.getBoundingClientRect().width])}))));}
 mkdirSync('test-results',{recursive:true});await p.screenshot({path:'test-results/stream-failure-mobile.png',fullPage:true});
 await p.setViewportSize({width:1280,height:800});await p.locator('[data-play-video]').first().click();await p.getByText('Player ready.',{exact:false}).waitFor();await p.screenshot({path:'test-results/stream-player.png',fullPage:true});
 await p.getByRole('button',{name:'Close player',exact:true}).click();assert.equal(await p.locator('iframe').count(),0);
 console.log('No preactivation media; SDK failure, retry, switching, stale callbacks, player errors, close and layouts passed');
 const nojs=await browser.newContext({javaScriptEnabled:false}),np=await nojs.newPage();await np.goto(url);assert.equal(await np.getByRole('link',{name:'Watch on YouTube:',exact:false}).count(),2);assert.equal(await np.locator('iframe,video').count(),0);assert.equal(await np.locator('[data-play-video]:visible').count(),0);
 // Public home uses one aggregate cache transport; never creates a player.
 const cacheCalls=[];p.on('request',r=>{if(r.url().includes('/api/catalogue/cache/'))cacheCalls.push(r.url());});
 const cacheResponse=p.waitForResponse(r=>r.url().includes('/api/catalogue/cache/'));await p.goto(origin+'/#observatories');await p.locator('#observatories').scrollIntoViewIfNeeded();await cacheResponse;assert.equal(cacheCalls.length,1);assert.equal(await p.locator('iframe,video').count(),0);
 console.log('No-JS sources and single aggregate catalogue cache passed');
 await nojs.close();await c.close();
}finally{
 if(browser)await browser.close();if(site)await database.observatory.delete({where:{id:site.id}});await database.$disconnect();for(const child of children)child.kill();
}

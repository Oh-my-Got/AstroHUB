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
if(process.env.LIVE_STREAM_CHECK!=='1')throw new Error('Set LIVE_STREAM_CHECK=1 for the explicitly requested live check');
try {
 site=await database.observatory.create({data:{slug:prefix,name:'Subaru-Asahi video verification',country:'Temporary test fixture',latitude:0,longitude:0,description:'Temporary verification of the public Subaru-Asahi video; not a catalogue entry.',officialUrl:'https://www.naoj.org/Observing/',feeds:{create:{title:'Subaru-Asahi Star Camera',provider:'YouTube',type:'video',sourceUrl:'https://www.youtube.com/watch?v=pIqjCQRaLf0',embedRef:'pIqjCQRaLf0'}}}});
 await start('../../backend/',['dist/server.js'],{PORT:String(bp),FRONTEND_ORIGIN:origin,NODE_ENV:'test',CONDITIONS_REFRESH:'disabled',STREAM_REFRESH:'disabled'},backend+'/health');
 await start('../',['dist/server/entry.mjs'],{PORT:String(fp),HOST:'127.0.0.1',BACKEND_URL:backend},origin+'/');
 const first=await fetch(backend+'/api/observatories/'+site.slug+'/streams').then(r=>r.json());assert.equal(first[0].state,'success');
 const second=await fetch(backend+'/api/observatories/'+site.slug+'/streams').then(r=>r.json());assert.equal(first[0].checkedAt,second[0].checkedAt);
 console.log('Real API and persisted cache:',JSON.stringify(first));
 browser=await chromium.launch({channel:'chrome',headless:true});const c=await browser.newContext({viewport:{width:1280,height:900}}),p=await c.newPage();
 let third=0;p.on('request',r=>{if(/youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname))third++;});
 await p.route('**/conditions/',route=>route.fulfill({status:503,json:{error:'disabled for stream check'}}));
 await p.goto(origin+'/observatories/'+site.slug+'/');await p.locator('[data-play-video]').waitFor({state:'visible'});assert.equal(third,0);
 await p.locator('[data-play-video]').click();await p.waitForFunction(()=>/Player ready|could not open/.test(document.querySelector('[data-player-notice]').textContent),null,{timeout:30000});
 const result=await p.locator('[data-player-notice]').textContent();console.log('Real player:',result);
 mkdirSync('test-results',{recursive:true});await p.screenshot({path:'test-results/stream-live-provider.png',fullPage:true});
 assert.match(result,/Player ready/);assert.equal(await p.locator('iframe').count(),1);assert.ok(third>0);
 await c.close();
}finally{
 if(browser)await browser.close();if(site)await database.observatory.delete({where:{id:site.id}});await database.$disconnect();for(const child of children)child.kill();
}

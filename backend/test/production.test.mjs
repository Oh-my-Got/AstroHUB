import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';

const baseEnv={...process.env,DATABASE_URL:'postgresql://fixture:unused@127.0.0.1:1/fixture',
 HOST:'127.0.0.1',STREAM_REFRESH:'disabled',CONDITIONS_REFRESH:'disabled',
 GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:'',NODE_TLS_REJECT_UNAUTHORIZED:'1'};
function launch(entry,env){
 const child=spawn(process.execPath,['--import','./test/fixtures/no-database.mjs',entry],{env:{...baseEnv,...env},windowsHide:true,stdio:['ignore','pipe','pipe']});
 let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 return {child,log:()=>log};
}
test('production entry rejects HTTP, missing origin and disabled certificate verification',{timeout:15000},async()=>{
 for(const [env,message] of [
  [{FRONTEND_ORIGIN:'http://127.0.0.1:4321'},/requires HTTPS/],
  [{FRONTEND_ORIGIN:''},/requires HTTPS/],
  [{FRONTEND_ORIGIN:'https://user:fixture@observatory.example'},/requires HTTPS/],
  [{FRONTEND_ORIGIN:'https://observatory.example',NODE_TLS_REJECT_UNAUTHORIZED:'0'},/requires TLS certificate verification/],
 ]){
  const {child,log}=launch('scripts/start.mjs',{NODE_ENV:'development',...env});
  assert.notEqual((await once(child,'close'))[0],0);assert.match(log(),message);
  assert.doesNotMatch(log(),/user:fixture/);
 }
});
for(const production of [false,true])test(`${production?'production':'development'} cookies, origin protection and diagnostics`,{timeout:15000},async()=>{
 const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');
 const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const origin=production?'https://observatory.example':'http://127.0.0.1:4321';
 // Deliberately pass development to prove npm's entry establishes production itself.
 const {child,log}=launch(production?'scripts/start.mjs':'dist/server.js',{PORT:String(port),FRONTEND_ORIGIN:origin,NODE_ENV:'development'});
 const base=`http://127.0.0.1:${port}`;
 try{
  let ready=false;
  for(let i=0;i<80;i++){
   try{if((await fetch(base+'/health')).status===200){ready=true;break;}}catch{}
   if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,50));
  }
  assert.ok(ready,log());
  assert.equal((await fetch(base+'/health/database')).status,production?404:503);
  const prefix=production?'__Host-':'';
  const response=await fetch(base+'/api/auth/session',{headers:{cookie:`${prefix}astro_session=${'x'.repeat(43)}`}});
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
  const cookies=response.headers.getSetCookie();assert.equal(cookies.length,2);
  for(const name of ['astro_session','astro_browser']){
   const cookie=cookies.find(c=>c.startsWith(prefix+name+'='));assert.ok(cookie);
   assert.match(cookie,/; Path=\//);assert.match(cookie,/; HttpOnly/);assert.match(cookie,/; SameSite=Lax/);
   assert.doesNotMatch(cookie,/; Domain=/i);assert.equal(cookie.includes('; Secure'),production);
  }
  const badOrigin=await fetch(base+'/api/auth/login',{method:'POST',headers:{origin:'https://untrusted.example','content-type':'application/x-www-form-urlencoded'},body:'operation=login'});
  assert.equal(badOrigin.status,403);
 }finally{if(child.exitCode===null){child.kill();await once(child,'close');}}
});

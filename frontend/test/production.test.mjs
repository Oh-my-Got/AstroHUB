import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('production entry rejects insecure configuration before listening',{timeout:15000},async()=>{
 const base={...process.env,NODE_ENV:'development',SITE_URL:'https://observatory.example',BACKEND_URL:'http://127.0.0.1:3001',NODE_TLS_REJECT_UNAUTHORIZED:'1'};
 for(const [env,message] of [
  [{SITE_URL:''},/SITE_URL must be/],
  [{SITE_URL:'http://observatory.example'},/requires HTTPS SITE_URL/],
  [{SITE_URL:'https://observatory.example/path'},/SITE_URL must be/],
  [{BACKEND_URL:''},/BACKEND_URL must be/],
  [{BACKEND_URL:'http://backend.example'},/BACKEND_URL requires HTTPS/],
  [{BACKEND_URL:'https://user:fixture@backend.example'},/BACKEND_URL must be/],
  [{NODE_TLS_REJECT_UNAUTHORIZED:'0'},/requires TLS certificate verification/],
 ]){
  const child=spawn(process.execPath,['scripts/start.mjs'],{env:{...base,...env},windowsHide:true,stdio:['ignore','pipe','pipe']});
  let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
  assert.notEqual((await once(child,'close'))[0],0);assert.match(log,message);
  assert.doesNotMatch(log,/user:fixture/,'Configuration errors must not echo credentials');
 }
});

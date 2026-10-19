import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {handleAuth} from '../src/auth-http.ts';
import {startGoogleFlow} from '../src/auth-service.ts';
import {tokenHash} from '../src/auth-crypto.ts';
import {database} from '../src/database.ts';

test('HTTP cancellation consumes browser-bound state, creates no cookie, and rejects replay',async()=>{
 const server=createServer(async(req,res)=>{if(!await handleAuth(req,res,new URL(req.url,'http://localhost').pathname))res.writeHead(404).end();});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 let hash;
 try {
  const session=await fetch(base+'/api/auth/session');
  assert.equal(session.status,200);assert.equal(session.headers.get('cache-control'),'private, no-store');
  const cookie=session.headers.getSetCookie().find(v=>v.includes('astro_browser=')).split(';')[0];
  const browser=cookie.slice(cookie.indexOf('=')+1);
  const flow=await startGoogleFlow('login',{},browser);hash=tokenHash(flow.state);
  const callback=base+'/api/auth/google/callback?state='+flow.state+'&error=access_denied';
  const cancelled=await fetch(callback,{headers:{Cookie:cookie}});
  assert.equal(cancelled.status,400);assert.deepEqual(await cancelled.json(),{error:'google_cancelled'});
  assert.equal(cancelled.headers.get('set-cookie'),null);
  const row=await database.authFlow.findUniqueOrThrow({where:{stateHash:hash}});
  assert.ok(row.consumedAt);assert.equal(row.verifier,'');assert.equal(row.nonce,'');
  const replay=await fetch(callback,{headers:{Cookie:cookie}});
  assert.equal(replay.status,400);assert.deepEqual(await replay.json(),{error:'invalid_flow'});
  assert.equal(replay.headers.get('set-cookie'),null);
 } finally {
  if(hash)await database.authFlow.deleteMany({where:{stateHash:hash}});
  await database.$disconnect();await new Promise(resolve=>server.close(resolve));
 }
});


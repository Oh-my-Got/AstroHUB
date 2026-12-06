import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';

const url=new URL(process.env.DATABASE_URL??'http://invalid');
assert.ok(process.env.PHASE_C_DISPOSABLE==='1' && url.hostname==='127.0.0.1' && url.pathname==='/phase_c', 'Use only the explicitly provisioned disposable phase_c database');
const {database}=await import('../src/database.ts');
const {createSession,revokeSession}=await import('../src/auth-sessions.ts');
const {handleAuth}=await import('../src/auth-http.ts');
const {randomToken}=await import('../src/auth-crypto.ts');

test('favourite expected identity is checked under the session lock, with CSRF and expiry preserved',async()=>{
 const tag='identity-'+randomToken().slice(0,8).replace(/[^a-z0-9]/gi,'a').toLowerCase(),users=[];
 let site;
 const server=createServer(async(req,res)=>{if(!await handleAuth(req,res,new URL(req.url,'http://localhost').pathname))res.writeHead(404).end();});
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{
  for(let i=0;i<2;i++)users.push(await database.user.create({data:{email:`${tag}${i}@example.test`,googleSub:tag+i}}));
  site=await database.observatory.create({data:{slug:tag,name:tag,country:'Test',latitude:1,longitude:2,description:'Fixture',officialUrl:'https://example.test'}});
  const [a,b]=await Promise.all(users.map(u=>database.$transaction(tx=>createSession(tx,u.id))));
  const bootstrap=await fetch(base+'/api/auth/favorites',{headers:{cookie:'astro_session='+a.token}});
  const snapshot=await bootstrap.json(),browser=bootstrap.headers.getSetCookie().find(c=>c.startsWith('astro_browser=')).split(';')[0];
  assert.equal(snapshot.userId,users[0].id);
  const post=(token,fields={},origin=process.env.FRONTEND_ORIGIN)=>{
   const body=new URLSearchParams({csrf:snapshot.csrf,action:'add',observatoryId:String(site.id),expectedUserId:String(snapshot.userId),...fields});
   if(fields.expectedUserId===null)body.delete('expectedUserId');
   return fetch(base+'/api/auth/favorites',{method:'POST',headers:{origin,cookie:`astro_session=${token}; ${browser}`},body});
  };
  await revokeSession(a.token); // Tab B logs out A, then uses its newly authenticated B session.
  const stale=await post(b.token);
  if(process.env.PHASE_C_EXPECT_VULNERABLE==='1'){
   assert.equal(stale.status,200);assert.equal(await database.favorite.count({where:{userId:users[1].id}}),1);
   return;
  }
  assert.equal(stale.status,409);assert.deepEqual(await stale.json(),{error:'account_changed'});
  assert.equal(await database.favorite.count({where:{userId:users[1].id}}),0);
  for(const action of ['remove','pending'])assert.equal((await post(b.token,{action})).status,409);
  for(const expectedUserId of [null,'','0','bad'])assert.equal((await post(b.token,{expectedUserId})).status,400);
  assert.equal((await post(b.token,{csrf:'bad',expectedUserId:String(users[1].id)})).status,403);
  assert.equal((await post(b.token,{expectedUserId:String(users[1].id)},'https://untrusted.example')).status,403);
  const current={expectedUserId:String(users[1].id)};
  const adds=await Promise.all([post(b.token,current),post(b.token,current)]);
  for(const response of adds){assert.equal(response.status,200);assert.equal((await response.json()).userId,users[1].id);}
  assert.equal(await database.favorite.count({where:{userId:users[1].id}}),1);
  const removes=await Promise.all([post(b.token,{...current,action:'remove'}),post(b.token,{...current,action:'remove'})]);
  for(const response of removes)assert.equal(response.status,200);
  // Hold the actual lineage lock: a concurrent mutation must wait and then see revocation.
  let release,locked;const held=new Promise(r=>release=r),ready=new Promise(r=>locked=r);
  const transaction=database.$transaction(async tx=>{
   const lineage=await tx.sessionLineage.findFirstOrThrow({where:{userId:users[1].id}});
   await tx.$queryRaw`SELECT id FROM session_lineages WHERE id=${lineage.id}::uuid FOR UPDATE`;
   locked();await held;await tx.sessionLineage.update({where:{id:lineage.id},data:{revokedAt:new Date()}});
  });
  await ready;let completed=false;const racing=post(b.token,current).then(r=>{completed=true;return r;});
  await new Promise(r=>setTimeout(r,100));const completedWhileLocked=completed;release();await transaction;assert.equal(completedWhileLocked,false);
  assert.equal((await racing).status,401);assert.equal(await database.favorite.count({where:{userId:users[1].id}}),0);
  const expired=await database.$transaction(tx=>createSession(tx,users[1].id));
  await database.sessionLineage.updateMany({where:{userId:users[1].id},data:{expiresAt:new Date(0)}});
  assert.equal((await post(expired.token,current)).status,401);
 }finally{
  await database.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
  if(site)await database.observatory.delete({where:{id:site.id}});
  server.closeAllConnections();await new Promise(r=>server.close(r));await database.$disconnect();
 }
});

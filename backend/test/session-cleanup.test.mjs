import assert from 'node:assert/strict';
import {test,after} from 'node:test';
// Refuse any application database before importing the database client.
assert.equal(process.env.PHASE_E_DISPOSABLE,'1');
assert.equal(process.env.DATABASE_URL,'postgresql://phase_e@127.0.0.1:55440/phase_e');
const {database}=await import('../src/database.ts');
const {cleanupSessions,startSessionCleanup}=await import('../src/session-cleanup.ts');
const {createSession,readSession,revokeSession}=await import('../src/auth-sessions.ts');
const {tokenHash}=await import('../src/auth-crypto.ts');
const {ROTATION_GRACE_MS,ROTATION_INTERVAL_MS}=await import('../src/auth-config.ts');
const now=new Date(),cutoff=new Date(+now-ROTATION_GRACE_MS);
const user=await database.user.create({data:{email:'phase-e-cleanup@example.test',googleSub:'phase-e-cleanup'}});
after(async()=>{await database.user.delete({where:{id:user.id}});await database.$disconnect();});
async function session(data={}){
 const s=await database.$transaction(tx=>createSession(tx,user.id,null,now));
 const row=await database.sessionToken.findUniqueOrThrow({where:{tokenHash:tokenHash(s.token)}});
 await database.sessionLineage.update({where:{id:row.lineageId},data});return {...s,id:row.lineageId};
}
const exists=s=>database.sessionLineage.count({where:{id:s.id}});

test('bounded cleanup deletes eligible lineages and cascading tokens; repeated passes are idempotent',async()=>{
 const obsolete=[];for(let i=0;i<101;i++)obsolete.push(await session(i%2?{expiresAt:cutoff}:{revokedAt:cutoff}));
 const active=await session(),recent=await session({revokedAt:new Date(+cutoff+1)}),expiredRecently=await session({expiresAt:new Date(+cutoff+1)});
 assert.equal(await database.sessionLineage.count({where:{id:{in:obsolete.map(s=>s.id)}}}),101);
 assert.equal(await cleanupSessions(now),100);assert.equal(await cleanupSessions(now),1);assert.equal(await cleanupSessions(now),0);
 assert.equal(await database.sessionToken.count({where:{lineageId:{in:obsolete.map(s=>s.id)}}}),0);
 for(const s of [active,recent,expiredRecently])assert.equal(await exists(s),1);
 assert.equal(await readSession(obsolete[0].token,now),null);await revokeSession(obsolete[0].token);
});

test('parallel rotation, grace and old-cookie revocation survive cleanup',async()=>{
 const s=await session();await database.sessionToken.update({where:{tokenHash:tokenHash(s.token)},data:{createdAt:new Date(+now-ROTATION_INTERVAL_MS-1)}});
 const results=await Promise.all([cleanupSessions(now),...Array.from({length:8},()=>readSession(s.token,now))]);
 const successors=results.slice(1).filter(r=>r?.replacement);assert.equal(successors.length,1);
 assert.ok(await readSession(s.token,new Date(+now+ROTATION_GRACE_MS-1)));
 assert.equal(await readSession(s.token,new Date(+now+ROTATION_GRACE_MS)),null);
 await cleanupSessions(new Date(+now+ROTATION_GRACE_MS+1));
 assert.ok(await readSession(successors[0].replacement.token,new Date(+now+ROTATION_GRACE_MS+1)));
 // Retired predecessor still identifies the active lineage for logout.
 await Promise.all([revokeSession(s.token),cleanupSessions(now)]);
 assert.equal(await readSession(successors[0].replacement.token),null);
 assert.equal(await exists(s),1,'Newly revoked lineage remains through retention window');
 await cleanupSessions(new Date(Date.now()+ROTATION_GRACE_MS+1));assert.equal(await exists(s),0);
});

test('cleanup skips a locked obsolete lineage, preserves active locks and supports concurrent passes',async()=>{
 const obsolete=await session({expiresAt:cutoff}),active=await session();let release,locked;
 const ready=new Promise(r=>locked=r),gate=new Promise(r=>release=r);
 const transaction=database.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM session_lineages WHERE id IN (${obsolete.id}::uuid, ${active.id}::uuid) FOR UPDATE`;
  locked();await gate;
 },{timeout:10000});
 await ready;
 try{await Promise.all([cleanupSessions(now),cleanupSessions(now)]);assert.equal(await exists(obsolete),1);assert.equal(await exists(active),1);}
 finally{release();await transaction;}
 await Promise.all([cleanupSessions(now),readSession(active.token,now)]);assert.equal(await exists(obsolete),0);assert.ok(await readSession(active.token,now));
});

test('maintenance failure is isolated, retries next interval, avoids overlap and drains on stop',async t=>{
 const active=await session();t.mock.timers.enable({apis:['setInterval']});
 const errors=[];const original=console.error;console.error=message=>{if(String(message).includes('ExperimentalWarning: The MockTimers API'))original(message);else errors.push(message);};
 let calls=0,release;const held=new Promise(r=>release=r);
 const stop=startSessionCleanup(async()=>{calls++;if(calls===1)throw new Error('injected failure must not be logged');await held;});
 const settle=()=>new Promise(r=>setImmediate(r));
 try{
  await settle();assert.equal(calls,1);assert.deepEqual(errors,['Session cleanup unavailable.']);assert.ok(await readSession(active.token,now));
  t.mock.timers.tick(900000);await settle();assert.equal(calls,2);t.mock.timers.tick(900000);await settle();assert.equal(calls,2);
  let stopped=false;const stopping=stop().then(()=>stopped=true);await settle();assert.equal(stopped,false);release();await stopping;
  t.mock.timers.tick(900000);await settle();assert.equal(calls,2);
 }finally{release();await stop();console.error=original;t.mock.timers.reset();}
});

test('backend startup and authenticated HTTP reads survive cleanup failure',{timeout:15000},async()=>{
 const {createServer}=await import('node:net');const {once}=await import('node:events');const {spawn}=await import('node:child_process');
 const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const active=await session();
 const code="import {database} from './src/database.ts'; database.$executeRaw=async()=>{throw new Error('injected cleanup failure');}; await import('./src/server.ts');";
 const child=spawn(process.execPath,['--input-type=module','-e',code],{env:{...process.env,NODE_ENV:'development',HOST:'127.0.0.1',PORT:String(port),CONDITIONS_REFRESH:'disabled',STREAM_REFRESH:'disabled'},windowsHide:true,stdio:['ignore','pipe','pipe']});
 let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);
 try{
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(`http://127.0.0.1:${port}/health`)).ok;if(ready&&log.includes('Session cleanup unavailable.'))break;}catch{}await new Promise(r=>setTimeout(r,50));}
  assert.ok(ready);assert.ok(log.includes('Session cleanup unavailable.'));assert.ok(!log.includes('injected cleanup failure'));
  const response=await fetch(`http://127.0.0.1:${port}/api/auth/session`,{headers:{cookie:'astro_session='+active.token}});
  assert.equal(response.status,200);assert.equal((await response.json()).user.id,user.id);
 }finally{child.kill();await once(child,'close');}
});

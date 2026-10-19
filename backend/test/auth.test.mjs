import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {database} from '../src/database.ts';
import {randomToken,tokenHash,hashPassword,verifyPassword,normalizeEmail} from '../src/auth-crypto.ts';
import {createSession,readSession,revokeSession,AuthError} from '../src/auth-sessions.ts';
import {passwordAuth,setFirstPassword,startGoogleFlow,consumeGoogleFlow,finishGoogleFlow} from '../src/auth-service.ts';
import {ROTATION_INTERVAL_MS,RECENT_AUTH_MS,SESSION_TTL_MS} from '../src/auth-config.ts';
const prefix='v09-'+randomToken().slice(0,10).toLowerCase();
const ids=[];
async function user(name,google=true) {
 const u=await database.user.create({data:{email:prefix+'-'+name+'@example.test',googleSub:google?prefix+'-'+name:null,passwordHash:google?null:await hashPassword('a correct horse battery')}});
 ids.push(u.id);return u;
}
const session=u=>database.$transaction(tx=>createSession(tx,u.id));
const reject=(fn,code)=>assert.rejects(fn,e=>e instanceof AuthError&&e.code===code);
after(async()=>{await database.authFlow.deleteMany({where:{targetUserId:{in:ids}}});await database.user.deleteMany({where:{id:{in:ids}}});await database.$disconnect();});

test('password policy and identity normalization preserve provider-specific dots and suffixes',async()=>{
 assert.equal(normalizeEmail(' A.B+tag@Example.COM '),'a.b+tag@example.com');
 assert.equal(normalizeEmail('bad address'),null);
 const hash=await hashPassword('a correct horse battery');
 assert.ok(hash.startsWith('$argon2id$'));assert.equal(await verifyPassword(hash,'a correct horse battery'),true);
 assert.equal(await verifyPassword(null,'a correct horse battery'),false);
 assert.equal(await verifyPassword(hash,'incorrect'),false);
});
test('registration, neutral failures, fixed expiry, reload and idempotent logout',async()=>{
 const email=prefix+'-register@example.test',password='a correct horse battery';
 const result=await passwordAuth('register',{email,password,confirm:password,returnTo:'/account#favorites',observatoryId:'7'},undefined);
 const u=await database.user.findUniqueOrThrow({where:{email}});ids.push(u.id);
 assert.equal(result.returnTo,'/account#favorites');
 assert.ok(Math.abs(result.expiresAt.getTime()-Date.now()-SESSION_TTL_MS)<5000);
 const current=await readSession(result.token);assert.equal(current.user.email,email);assert.equal(current.pendingFavoriteId,7);
 assert.equal((await database.sessionToken.findUnique({where:{tokenHash:tokenHash(result.token)}})).tokenHash===result.token,false);
 await reject(()=>passwordAuth('register',{email,password,confirm:password},undefined),'registration_unavailable');
 await reject(()=>passwordAuth('login',{email,password:'wrong'},undefined),'invalid_credentials');
 await reject(()=>passwordAuth('login',{email:prefix+'-missing@example.test',password:'wrong'},undefined),'invalid_credentials');
 const google=await user('google-only');await reject(()=>passwordAuth('login',{email:google.email,password},undefined),'invalid_credentials');
 await revokeSession(result.token);await revokeSession(result.token);assert.equal(await readSession(result.token),null);
 const login=await passwordAuth('login',{email,password,returnTo:'//evil.test'},undefined);
 assert.equal(login.returnTo,'/account');assert.notEqual(login.token,result.token);
});
test('parallel rotation has one successor, keeps expiry and lineage revocation defeats late cookies',async()=>{
 const u=await user('rotate'),s=await session(u);
 await database.sessionToken.update({where:{tokenHash:tokenHash(s.token)},data:{createdAt:new Date(Date.now()-ROTATION_INTERVAL_MS-1000)}});
 const results=await Promise.all(Array.from({length:12},()=>readSession(s.token)));
 const rotated=results.filter(x=>x?.replacement);
 assert.equal(rotated.length,1);
 const replacement=rotated[0].replacement;
 assert.equal(replacement.expiresAt.getTime(),s.expiresAt.getTime());
 await revokeSession(s.token);
 assert.equal(await readSession(replacement.token),null);
 assert.equal(await readSession(s.token),null);
});
test('malformed, expired, removed-user and retired tokens cannot authorize',async()=>{
 assert.equal(await readSession('bad'),null);
 const u=await user('expiry'),s=await session(u);
 await database.sessionLineage.updateMany({where:{userId:u.id},data:{expiresAt:new Date(0)}});
 assert.equal(await readSession(s.token),null);
 const removed=await user('removed'),r=await session(removed);await database.user.delete({where:{id:removed.id}});
 assert.equal(await readSession(r.token),null);
});
test('first password uses recent auth, conditional write and sensitive rotation',async()=>{
 const u=await user('first-password'),s=await session(u),other=await session(u);
 const input={password:'new correct horse battery',confirm:'new correct horse battery'};
 const attempts=await Promise.allSettled([setFirstPassword(input,s.token),setFirstPassword(input,other.token)]);
 assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(attempts.filter(x=>x.status==='rejected'&&x.reason.code==='password_already_set').length,1);
 const winner=attempts.find(x=>x.status==='fulfilled').value;
 assert.equal((await readSession(winner.token)).user.hasPassword,true);
 const old=await user('old-auth'),o=await session(old);
 await database.sessionLineage.updateMany({where:{userId:old.id},data:{authenticatedAt:new Date(Date.now()-RECENT_AUTH_MS-1000)}});
 await reject(()=>setFirstPassword(input,o.token),'recent_auth_required');
 assert.equal((await database.user.findUnique({where:{id:old.id}})).passwordHash,null);
});
test('Google single-use state is bound to browser and rejects expiry and replay',async()=>{
 const browser=randomToken(),flow=await startGoogleFlow('login',{},browser);
 await reject(()=>consumeGoogleFlow(flow.state,randomToken()),'invalid_flow');
 const consumed=await consumeGoogleFlow(flow.state,browser);
 await reject(()=>consumeGoogleFlow(flow.state,browser),'invalid_flow');
 await database.authFlow.delete({where:{stateHash:consumed.stateHash}});
 const exp=await startGoogleFlow('login',{},browser);
 await database.authFlow.update({where:{stateHash:tokenHash(exp.state)},data:{expiresAt:new Date(0)}});
 await reject(()=>consumeGoogleFlow(exp.state,browser),'invalid_flow');
 await database.authFlow.delete({where:{stateHash:tokenHash(exp.state)}});
});
async function flow(intent,token,returnTo='/account') {
 const browser=randomToken(),started=await startGoogleFlow(intent,{returnTo,password:'a correct horse battery'},browser,token);
 const consumed=await consumeGoogleFlow(started.state,browser);
 // Delete only this test flow after consumption; service receives the checked server record.
 await database.authFlow.delete({where:{stateHash:consumed.stateHash}});
 return consumed;
}
test('Google known sub preserves email; same-email unknown sub never auto-links',async()=>{
 const local=await user('local',false),known=await user('known');
 const f=await flow('login');
 await reject(()=>finishGoogleFlow(f,{sub:prefix+'-unknown',email:local.email,emailVerified:true}),'google_email_conflict');
 assert.equal((await database.user.findUnique({where:{id:local.id}})).googleSub,null);
 const result=await finishGoogleFlow(await flow('login'),{sub:known.googleSub,email:'changed@example.test',emailVerified:true});
 assert.equal((await readSession(result.token)).user.email,known.email);
 const email=prefix+'-new@example.test';
 const created=await finishGoogleFlow(await flow('login'),{sub:prefix+'-new',email,emailVerified:true});
 const u=await database.user.findUniqueOrThrow({where:{email}});ids.push(u.id);
 assert.equal(u.passwordHash,null);assert.equal((await readSession(created.token)).user.id,u.id);
 await reject(async()=>finishGoogleFlow(await flow('login'),{sub:prefix+'-unverified',email:prefix+'-unverified@example.test',emailVerified:false}),'invalid_google_response');
});
test('explicit link supports different emails and rejects another owner or changed session',async()=>{
 const local=await user('link',false),s=await session(local),other=await user('other');
 await reject(async()=>finishGoogleFlow(await flow('link',s.token),{sub:other.googleSub,email:local.email,emailVerified:true},s.token),'google_conflict');
 const pending=await flow('link',s.token);await revokeSession(s.token);
 await reject(()=>finishGoogleFlow(pending,{sub:prefix+'-link',email:'other@example.test',emailVerified:true},s.token),'account_changed');
 const fresh=await session(local);
 const linked=await finishGoogleFlow(await flow('link',fresh.token),{sub:prefix+'-linked',email:'different@example.test',emailVerified:true},fresh.token);
 assert.equal((await readSession(linked.token)).user.email,local.email);
 assert.equal(await readSession(fresh.token),null);
 const activeOther=await session(other);
 await reject(async()=>finishGoogleFlow(await flow('login'),{sub:prefix+'-linked',email:local.email,emailVerified:true},activeOther.token),'already_signed_in');
});
test('Google confirmation requires the linked sub',async()=>{
 const u=await user('reauth'),s=await session(u);
 await database.sessionLineage.updateMany({where:{userId:u.id},data:{authenticatedAt:new Date(0)}});
 await reject(async()=>finishGoogleFlow(await flow('reauth',s.token),{sub:prefix+'-wrong',emailVerified:true,authTime:Math.floor(Date.now()/1000)},s.token),'reauth_failed');
 const result=await finishGoogleFlow(await flow('reauth',s.token),{sub:u.googleSub,emailVerified:true,authTime:Math.floor(Date.now()/1000)},s.token);
 assert.equal((await readSession(result.token)).recent,true);
});


test('concurrent Google creation resolves the same sub to one user without merging emails',async()=>{
 const email=prefix+'-race@example.test',sub=prefix+'-race';
 const [a,b]=await Promise.all([flow('login'),flow('login')]);
 const results=await Promise.all([finishGoogleFlow(a,{sub,email,emailVerified:true}),finishGoogleFlow(b,{sub,email,emailVerified:true})]);
 const u=await database.user.findUniqueOrThrow({where:{googleSub:sub}});ids.push(u.id);
 assert.equal(await database.user.count({where:{email}}),1);
 assert.equal((await readSession(results[0].token)).user.id,u.id);assert.equal((await readSession(results[1].token)).user.id,u.id);
});
test('concurrent different Google links cannot overwrite the winning identity',async()=>{
 const u=await user('race-link',false),[a,b]=await Promise.all([session(u),session(u)]);
 const [fa,fb]=await Promise.all([flow('link',a.token),flow('link',b.token)]);
 const results=await Promise.allSettled([
  finishGoogleFlow(fa,{sub:prefix+'-race-a',emailVerified:true},a.token),
  finishGoogleFlow(fb,{sub:prefix+'-race-b',emailVerified:true},b.token),
 ]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(results.filter(x=>x.status==='rejected'&&x.reason.code==='google_conflict').length,1);
});


test('only explicit same-sub Google confirmation authorizes first password, without auth_time',async()=>{
 const u=await user('explicit-confirmation');
 const identity={sub:u.googleSub,emailVerified:true};
 const login=await finishGoogleFlow(await flow('login'),identity);
 assert.equal((await readSession(login.token)).recent,false);
 const input={password:'a new correct horse battery',confirm:'a new correct horse battery'};
 await reject(()=>setFirstPassword(input,login.token),'recent_auth_required');
 const repeat=await finishGoogleFlow(await flow('login',login.token),{...identity,authTime:Math.floor(Date.now()/1000)},login.token);
 assert.equal((await readSession(repeat.token)).recent,false);
 await reject(async()=>finishGoogleFlow(await flow('reauth',repeat.token),{sub:'wrong-sub',emailVerified:true},repeat.token),'reauth_failed');
 const confirmed=await finishGoogleFlow(await flow('reauth',repeat.token),identity,repeat.token);
 assert.equal(await readSession(repeat.token),null);
 assert.equal((await readSession(confirmed.token)).recent,true);
 const created=await setFirstPassword(input,confirmed.token);
 assert.equal(await readSession(confirmed.token),null);
 assert.equal((await readSession(created.token)).user.hasPassword,true);
});
test('Google linking always requires the current password, including a recent session',async()=>{
 const u=await user('link-password',false),s=await session(u);
 for(const password of ['', 'incorrect']) {
  await reject(()=>startGoogleFlow('link',{password},randomToken(),s.token),'invalid_credentials');
 }
 assert.equal(await database.authFlow.count({where:{targetUserId:u.id}}),0);
 const linked=await finishGoogleFlow(await flow('link',s.token),{sub:prefix+'-password-checked',emailVerified:true},s.token);
 assert.equal(await readSession(s.token),null);
 assert.equal((await readSession(linked.token)).user.hasGoogle,true);
});

test('explicit Google confirmation rejects revoked or switched sessions',async()=>{
 const u=await user('confirmation-owner'),other=await user('confirmation-other');
 const s=await session(u),o=await session(other),pending=await flow('reauth',s.token);
 await reject(()=>finishGoogleFlow(pending,{sub:u.googleSub,emailVerified:true},o.token),'account_changed');
 await revokeSession(s.token);
 await reject(()=>finishGoogleFlow(pending,{sub:u.googleSub,emailVerified:true},s.token),'account_changed');
 assert.equal((await database.user.findUniqueOrThrow({where:{id:u.id}})).passwordHash,null);
});

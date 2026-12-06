import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {database} from '../src/database.ts';
import {createSession,revokeSession} from '../src/auth-sessions.ts';
import {changeFavorite,listFavorites} from '../src/favorites.ts';
import {randomToken} from '../src/auth-crypto.ts';
import {handleAuth} from '../src/auth-http.ts';

test('favorites: ownership, idempotence, concurrent writes, pending intent, HTTP protection and cascades',async()=>{
 const tag='favorite-'+randomToken().slice(0,10).toLowerCase().replace(/[^a-z0-9]/g,'a'), users=[],sites=[];
 const server=createServer(async(req,res)=>{if(!await handleAuth(req,res,new URL(req.url,'http://local').pathname))res.writeHead(404).end();});
 server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try {
  for(let i=0;i<2;i++)users.push(await database.user.create({data:{email:tag+i+'@example.test',googleSub:tag+i}}));
  for(let i=0;i<2;i++)sites.push(await database.observatory.create({data:{slug:tag+i,name:'Test '+i,country:'Test',latitude:1,longitude:2,description:'Test',officialUrl:'https://example.test'}}));
  const sessions=await Promise.all(users.map(u=>database.$transaction(tx=>createSession(tx,u.id))));
  const [a,b]=sessions.map(s=>s.token),id=String(sites[0].id);
  const changeForA=(action,value)=>changeFavorite(a,action,value,String(users[0].id));
  const changeForB=(action,value)=>changeFavorite(b,action,value,String(users[1].id));
  await Promise.all(Array.from({length:8},()=>changeForA('add',id)));
  assert.deepEqual((await listFavorites(a)).ids,[sites[0].id]);assert.deepEqual((await listFavorites(b)).ids,[]);
  await changeForB('remove',id);assert.deepEqual((await listFavorites(a)).ids,[sites[0].id]);
  await changeForA('add',String(sites[1].id));
  const list=await listFavorites(a);assert.equal(list.observatories.length,2);assert.equal(list.observatories[0].name,'Test 1');
  await Promise.all([changeForA('remove',id),changeForA('remove',id)]);
  assert.deepEqual((await listFavorites(a)).ids,[sites[1].id]);
  const pending=await database.$transaction(tx=>createSession(tx,users[0].id,sites[1].id));
  await changeFavorite(pending.token,'pending',undefined,String(users[0].id));await changeFavorite(pending.token,'pending',undefined,String(users[0].id));
  assert.equal((await listFavorites(pending.token)).ids.length,1);
  const missing=await database.$transaction(tx=>createSession(tx,users[0].id,2147483647));
  assert.equal((await changeFavorite(missing.token,'pending',undefined,String(users[0].id))).missing,true);
  assert.equal((await changeFavorite(missing.token,'pending',undefined,String(users[0].id))).missing,false);
  await assert.rejects(changeForA('add','2147483647'),e=>e.status===404);
  for(const value of ['0','-1','1.2','1 OR 1=1','2147483648'])await assert.rejects(changeForA('add',value),e=>e.status===422);
  const bootstrap=await fetch(base+'/api/auth/favorites',{headers:{Cookie:'astro_session='+a}});
  assert.equal(bootstrap.status,200);assert.equal(bootstrap.headers.get('cache-control'),'private, no-store');
  const data=await bootstrap.json(),browser=bootstrap.headers.getSetCookie().find(v=>v.startsWith('astro_browser=')).split(';')[0];
  const post=(fields,origin=process.env.FRONTEND_ORIGIN)=>fetch(base+'/api/auth/favorites',{method:'POST',headers:{Origin:origin,Cookie:'astro_session='+a+'; '+browser},body:new URLSearchParams({expectedUserId:String(users[0].id),...fields})});
  assert.equal((await post({csrf:'bad',action:'add',observatoryId:id})).status,403);
  assert.equal((await post({csrf:data.csrf,action:'add',observatoryId:id},'https://evil.test')).status,403);
  assert.equal((await post({csrf:data.csrf,action:'add',observatoryId:id,userId:String(users[1].id)})).status,200);
  assert.equal((await listFavorites(b)).ids.length,0);
  await revokeSession(a);assert.equal((await post({csrf:data.csrf,action:'remove',observatoryId:id})).status,401);
  assert.equal((await fetch(base+'/api/auth/favorites')).status,401);
  await database.observatory.delete({where:{id:sites[1].id}});
  assert.ok(!(await listFavorites(pending.token)).ids.includes(sites[1].id));
 } finally {
  await database.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
  await database.observatory.deleteMany({where:{id:{in:sites.map(o=>o.id)}}});
  await database.$disconnect();await new Promise(r=>server.close(r));
 }
});

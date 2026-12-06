import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
assert.equal(process.env.REDIRECT_DISPOSABLE,'1');
assert.equal(process.env.DATABASE_URL,'postgresql://redirect_test@127.0.0.1:55441/redirect_regression');
const {database}=await import('../../backend/src/database.ts');
const {tokenHash}=await import('../../backend/src/auth-crypto.ts');
after(()=>database.$disconnect());
async function port(){const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}
for(const production of [false,true])test(`${production?'production SSR':'development SSR'}: authentication redirects render canonical destinations`,{timeout:480000},async()=>{
 const frontendPort=await port(),backendPort=await port(),origin=`http://127.0.0.1:${frontendPort}`,publicOrigin=production?'https://observatory.example':origin;
 const tag='redirect-'+(production?'prod':'dev')+'-'+Date.now();const password='a correct horse battery';
 const site=await database.observatory.create({data:{slug:tag,name:'Redirect fixture',country:'Test',latitude:0,longitude:0,description:'Redirect regression fixture',officialUrl:'https://example.test'}});
 const children=[],flowHashes=[];let log='';
 function launch(args,cwd,extra={}){const child=spawn(process.execPath,args,{cwd,env:{...process.env,BACKEND_URL:`http://127.0.0.1:${backendPort}`,FRONTEND_ORIGIN:publicOrigin,SITE_URL:publicOrigin,HOST:'127.0.0.1',PORT:String(frontendPort),ASTRO_TELEMETRY_DISABLED:'1',NODE_TLS_REJECT_UNAUTHORIZED:'1',...extra},windowsHide:true,stdio:['ignore','pipe','pipe']});children.push(child);child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);return child;}
 async function ready(url){for(let i=0;i<600;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,200));}assert.fail('Server did not start: '+log);}
 const jar=new Map();let html='';
 async function request(path,form,extra={}){
  const headers={cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...(production?{'x-forwarded-proto':'https','x-forwarded-host':'observatory.example'}:{}),...extra};
  if(form){headers.origin??=publicOrigin;headers['content-type']='application/x-www-form-urlencoded';}
  const response=await fetch(origin+path,{method:form?'POST':'GET',headers,body:form?new URLSearchParams(form):undefined,redirect:'manual'});
  for(const cookie of response.headers.getSetCookie()){const [pair]=cookie.split(';'),index=pair.indexOf('='),name=pair.slice(0,index),value=pair.slice(index+1);if(!value||/Max-Age=0(?:;|$)/i.test(cookie))jar.delete(name);else jar.set(name,value);}
  return response;
 }
 async function follow(response,expected,authenticated){
  assert.equal(response.status,303);const target=response.headers.get('location');assert.equal(target,expected);
  const destination=new URL(target,publicOrigin);assert.equal(destination.origin,publicOrigin);
  const final=await request(destination.pathname+destination.search);html=await final.text();
  assert.equal(final.status,200,'Redirect must finish on a rendered page');assert.match(html,/<main\b/);
  if(destination.pathname==='/account/')assert.match(html,authenticated?/Log out/:/id="login-title"/);
  return final;
 }
 async function account(){const response=await request('/account/');assert.equal(response.status,200);html=await response.text();}
 function csrf(){const value=/name="csrf" value="([^"]+)"/.exec(html)?.[1];assert.ok(value,'Rendered form provides CSRF');return value;}
 const post=input=>request('/account/',{csrf:csrf(),...input});
 async function google(intent,code='fixture',legacy=false){
  await account();const started=await post({operation:'google',intent,returnTo:'/account#favorites',...(intent==='link'?{password}:{})});
  assert.equal(started.status,303);const provider=new URL(started.headers.get('location'));assert.equal(provider.origin,'https://provider.example');const state=provider.searchParams.get('state');assert.ok(state);flowHashes.push(tokenHash(state));
  if(legacy)await database.authFlow.update({where:{stateHash:tokenHash(state)},data:{returnTo:'/account?legacy=1#favorites'}});
  return request('/auth/google/callback/?'+new URLSearchParams({state,code}));
 }
 try{
  launch(['--import','./test/fixtures/google-redirect.mjs','src/server.ts'],new URL('../../backend/',import.meta.url),{PORT:String(backendPort),NODE_ENV:'test',REDIRECT_TEST_TAG:tag});
  await ready(`http://127.0.0.1:${backendPort}/health`);
  if(production){const build=launch(['node_modules/astro/bin/astro.mjs','build'],new URL('../',import.meta.url));assert.equal((await once(build,'close'))[0],0,log);launch(['scripts/start.mjs'],new URL('../',import.meta.url));}
  else launch(['node_modules/astro/bin/astro.mjs','dev','--host','127.0.0.1','--port',String(frontendPort)],new URL('../',import.meta.url));
  await ready(origin+'/');await account();
  if(process.env.REDIRECT_BASELINE!=='1')assert.match(html,/href="\/account\/\?returnTo=%2Faccount%2F%23favorites#favorites"/);
  await follow(await post({operation:'register',email:tag+'@example.test',password,confirm:password,returnTo:'/account/'}),'/account/',true);
  const logout=await post({operation:'logout'});
  if(process.env.REDIRECT_BASELINE==='1'){
   assert.equal(logout.status,303);assert.equal(logout.headers.get('location'),'/account');
   const final=await request('/account');console.log('BASELINE '+(production?'production':'development')+': logout Location=/account; destination status='+final.status);
   assert.ok([301,404].includes(final.status));
   if(final.status===301){assert.equal(final.headers.get('location'),'/account/');const page=await request('/account/');assert.equal(page.status,200);assert.match(await page.text(),/id="login-title"/);}
   else assert.doesNotMatch(await final.text(),/id="login-title"/);return;
  }
  await follow(logout,'/account/',false);
  await follow(await post({operation:'login',email:tag+'@example.test',password}),'/account/',true);
  const bad=await request('/account/',{operation:'logout',csrf:'bad'});assert.equal(bad.status,403);assert.match(await bad.text(),/Log out/);
  const cross=await request('/account/',{operation:'logout',csrf:csrf()},{origin:'https://evil.example'});assert.equal(cross.status,403);
  await follow(await post({operation:'reauth',email:tag+'@example.test',password}),'/account/',true);
  await follow(await google('link','link'),'/account/',true);
  const user=await database.user.findUniqueOrThrow({where:{email:tag+'@example.test'}});
  for(const action of ['add','remove'])await follow(await request('/api/favorites/',{csrf:csrf(),expectedUserId:String(user.id),action,observatoryId:String(site.id)}),'/account/#favorites',true);
  await follow(await post({operation:'logout'}),'/account/',false);
  await follow(await post({operation:'register',email:tag+'-second@example.test',password,confirm:password,returnTo:'/account#favorites',observatoryId:String(site.id)}),'/account/#favorites',true);assert.match(html,/Redirect fixture/);
  await follow(await post({operation:'logout'}),'/account/',false);
  await follow(await post({operation:'login',email:tag+'@example.test',password,returnTo:`/observatories/${tag}?view=all#sources`}),`/observatories/${tag}/?view=all#sources`,true);assert.match(html,/Redirect regression fixture/);
  await account();await follow(await post({operation:'logout'}),'/account/',false);
  const favorite=await request('/api/favorites/',{csrf:csrf(),expectedUserId:String(user.id),action:'add',observatoryId:String(site.id)});
  await follow(favorite,'/account/?'+new URLSearchParams({returnTo:'/account/#favorites',observatoryId:String(site.id)})+'#account',false);
  await follow(await google('login','fixture',true),'/account/?legacy=1#favorites',true);
  await follow(await google('reauth'),'/account/',true);assert.match(html,/id="new-password"/);
  await follow(await post({operation:'password',password,confirm:password}),'/account/',true);
  await follow(await post({operation:'logout'}),'/account/',false);
  await follow(await request('/auth/google/callback/?error=access_denied'),'/account/?authError=invalid_flow',false);
  if(production){const direct=await fetch(origin+'/account/');assert.equal(direct.status,400,'Production SSR still rejects untrusted HTTP');}
 }finally{
  for(const child of children.reverse())if(child.exitCode===null){child.kill();await once(child,'close');}
  const users=await database.user.findMany({where:{email:{startsWith:tag}},select:{id:true}});
  await database.authFlow.deleteMany({where:{stateHash:{in:flowHashes}}});
  await database.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});await database.observatory.delete({where:{id:site.id}});
 }
});

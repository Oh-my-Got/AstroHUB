import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {spawn} from 'node:child_process';

for(const production of [false,true])test(`${production?'production entry':'standalone local'}: account and favourite uploads and forms`,{timeout:120000},async()=>{
 const calls=[];
 const backend=createServer(async(req,res)=>{
  res.setHeader('content-type','application/json');
  if(req.url==='/api/observatories'){res.end('[]');return;}
  if(req.url==='/api/conditions/cache'){res.end('{}');return;}
  let body='';for await(const chunk of req)body+=chunk;
  calls.push({path:req.url,body});
  res.end(JSON.stringify(req.url==='/api/auth/favorites'?{observatories:[],csrf:'fixture'}:{redirect:'/account/'}));
 });
 backend.listen(0,'127.0.0.1');await once(backend,'listening');
 const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');
 const port=reservation.address().port;await new Promise(r=>reservation.close(r));
 const origin=`http://127.0.0.1:${port}`;
 const siteOrigin=production?'https://observatory.example':origin;
 const env={...process.env,BACKEND_URL:`http://127.0.0.1:${backend.address().port}`,SITE_URL:siteOrigin,HOST:'127.0.0.1',PORT:String(port),NODE_TLS_REJECT_UNAUTHORIZED:'1'};
 let app,log='';
 const launch=(args,extra={})=>{
  const child=spawn(process.execPath,args,{env:{...env,...extra},windowsHide:true,stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);return child;
 };
 try{
  const output=production?'dist':'test-results/body-limit';
  const build=launch(['node_modules/astro/bin/astro.mjs','build','--outDir',output]);
  assert.equal((await once(build,'close'))[0],0,log);
  app=launch([production?'scripts/start.mjs':output+'/server/entry.mjs'],{NODE_ENV:'development'});
  let ready=false;
  for(let i=0;i<100;i++){
   try{if((await fetch(origin)).ok){ready=true;break;}}catch{}
   if(app.exitCode!==null)break;
   await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(ready,log);
  if(production){
   assert.equal((await fetch(origin+'/account/')).status,400,'Direct HTTP SSR is rejected');
   assert.equal((await fetch(origin+'/account/',{headers:{'x-forwarded-proto':'https','x-forwarded-host':'untrusted.example'}})).status,400,'Unapproved forwarded host is rejected');
  }
  const post=(path,body,{chunked=false,unfinished=false,requestOrigin=siteOrigin}={})=>new Promise((resolve,reject)=>{
   const headers={'content-type':'application/x-www-form-urlencoded',origin:requestOrigin,accept:'application/json'};
   if(production){headers['x-forwarded-proto']='https';headers['x-forwarded-host']='observatory.example';}
   if(!chunked)headers['content-length']=String(Buffer.byteLength(body));
   const req=request(origin+path,{method:'POST',headers},res=>{
    res.resume();res.on('end',()=>{resolve({status:res.statusCode,headers:res.headers});req.destroy();});
   });
   req.setTimeout(5000,()=>req.destroy(new Error('Upload did not reject promptly')));req.on('error',reject);
   if(unfinished){req.write(body);}else req.end(body);
  });
  for(const path of ['/account/','/api/favorites/']){
   for(const chunked of [false,true]){
    // No terminating chunk: the route must respond before the sender finishes.
    const result=await post(path,'x'.repeat(16385),{chunked,unfinished:true});
    assert.equal(result.status,413,`${path}, chunked=${chunked}`);
    assert.equal(result.headers['cache-control'],'private, no-store');
   }
  }
  assert.deepEqual(calls,[],'Rejected requests never contact the auth backend');
  for(const path of ['/account/','/api/favorites/'])assert.equal((await post(path,'operation=login',{requestOrigin:'https://untrusted.example'})).status,403);
  assert.deepEqual(calls,[],'Cross-origin protection remains enabled');
  for(const operation of ['login','register','logout','password','reauth','google']){
   const body=`operation=${operation}&csrf=fixture&returnTo=%2Faccount&email=fixture%40example.invalid`;
   assert.equal((await post('/account/',body)).status,303);
   assert.deepEqual(calls.at(-1),{path:'/api/auth/'+operation,body});
  }
  for(const action of ['add','remove']){
   const body=`action=${action}&observatoryId=1&csrf=fixture&expectedUserId=1`;
   assert.equal((await post('/api/favorites/',body,{chunked:true})).status,200);
   assert.deepEqual(calls.at(-1),{path:'/api/auth/favorites',body});
  }
  assert.doesNotMatch(log,/Unhandled rejection|Could not render|Internal Server Error/);
 }finally{
  if(app && app.exitCode===null){app.kill();await once(app,'close');}
  backend.closeAllConnections();await new Promise(r=>backend.close(r));
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../../deployment/deployment.json',import.meta.url)));
const hostname=config.hostname;
const proxyPort=Number(process.env.DEMO_TEST_PROXY_PORT??8080),frontendPort=Number(process.env.DEMO_TEST_FRONTEND_PORT??4321);
const caddyPath=process.env.DEMO_TEST_CADDY;
if(!caddyPath)throw Error('Provide DEMO_TEST_CADDY; tests use synthetic loopback services only');
test('real Caddy boundary: headers, origins, body limits and timeouts',async()=>{
 const server=http.createServer(async(req,res)=>{
  if(req.url==='/delay')return;
  try{let size=0;for await(const chunk of req)size+=chunk.length;
   res.setHeader('content-type','application/json');res.end(JSON.stringify({headers:req.headers,size}));
  }catch{res.writeHead(413);res.end();}
 });
 server.listen(frontendPort,'127.0.0.1');await once(server,'listening');
 const child=spawn(caddyPath,['run','--config',new URL('../../deployment/Caddyfile',import.meta.url).pathname.replace(/^\/(\w:)/,'$1'),'--adapter','caddyfile'],{
  env:{...process.env,DEMO_HOSTNAME:hostname,DEMO_PROXY_PORT:String(proxyPort),DEMO_FRONTEND_PORT:String(frontendPort)},windowsHide:true,stdio:'ignore'});
 function request({headers={},body='',path='/',chunked=false}={}){return new Promise((resolve,reject)=>{
  const req=http.request({host:'127.0.0.1',port:proxyPort,path,method:'POST',headers:{Host:hostname,...headers,...(chunked?{'Transfer-Encoding':'chunked'}:{'Content-Length':Buffer.byteLength(body)})}},res=>{
   let text='';res.on('data',d=>text+=d);res.on('end',()=>resolve({status:res.statusCode,text}));});req.on('error',reject);req.end(body);
 });}
 try{
  const until=Date.now()+10000;while(true){try{await request();break;}catch{if(Date.now()>until)throw Error('Proxy readiness');await new Promise(r=>setTimeout(r,100));}}
  const result=await request({headers:{'X-Forwarded-Host':'evil.example, '+hostname,'X-Forwarded-Proto':'http,https','X-Forwarded-For':'1.2.3.4','Forwarded':'host=evil.example;proto=http',Origin:'https://evil.example',Cookie:'synthetic=value'},body:'valid'});
  assert.equal(result.status,200);const data=JSON.parse(result.text);
  assert.equal(data.headers.host,hostname);assert.equal(data.headers['x-forwarded-host'],hostname);assert.equal(data.headers['x-forwarded-proto'],'https');
  assert.equal(data.headers.forwarded,undefined);assert.notEqual(data.headers['x-forwarded-for'],'1.2.3.4');
  assert.equal(data.headers.origin,'https://evil.example');assert.equal(data.headers.cookie,'synthetic=value');
  assert.equal((await request({headers:{Host:'evil.example'}})).status,400);
  assert.equal((await request({body:'x'.repeat(16384)})).status,200);
  assert.equal((await request({body:'x'.repeat(16385)})).status,413);
  assert.equal((await request({body:'x'.repeat(16385),chunked:true})).status,413);
  const started=Date.now();
  const incompleteBody=new Promise((resolve,reject)=>{let response='';const s=net.connect(proxyPort,'127.0.0.1',()=>s.write('POST / HTTP/1.1\r\nHost: '+hostname+'\r\nContent-Length: 5\r\nConnection: close\r\n\r\nx'));s.on('data',b=>response+=b);s.on('error',()=>{});s.on('close',()=>resolve({response,elapsed:Date.now()-started}));s.setTimeout(40000,()=>{s.destroy();reject(Error('Unbounded body timeout'));});});
  const [delayed,bodyTimeout]=await Promise.all([request({path:'/delay'}),incompleteBody]);
  assert.equal(delayed.status,504);assert.doesNotMatch(bodyTimeout.response,/HTTP\/1\.1 200/);assert.ok(bodyTimeout.elapsed>=29000&&bodyTimeout.elapsed<40000);assert.ok(Date.now()-started>=29000&&Date.now()-started<40000);
  const slow=Date.now();await new Promise((resolve,reject)=>{const s=net.connect(proxyPort,'127.0.0.1',()=>s.write('POST / HTTP/1.1\r\nHost: '+hostname+'\r\n'));s.on('data',()=>{});s.on('error',()=>{});s.on('close',resolve);s.setTimeout(15000,()=>{s.destroy();reject(Error('Unbounded header timeout'));});});assert.ok(Date.now()-slow<15000);
 }finally{const exited=child.exitCode!==null||child.signalCode?Promise.resolve():once(child,'close');child.kill();server.closeAllConnections();await new Promise(r=>server.close(r));await exited;}
});

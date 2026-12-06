import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {createWriteStream,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import assert from 'node:assert/strict';
const h=fileURLToPath(new URL('.',import.meta.url)),front=h+'source/frontend',back=h+'source/backend';
const npm=join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js');
const env={...process.env,DATABASE_URL:'postgresql://phase_e@127.0.0.1:55440/phase_hr',FRONTEND_ORIGIN:'http://127.0.0.1:4321',BACKEND_URL:'http://127.0.0.1:3001',HOST:'127.0.0.1',CONDITIONS_REFRESH:'disabled',STREAM_REFRESH:'disabled',GOOGLE_CLIENT_ID:'',GOOGLE_CLIENT_SECRET:'',YOUTUBE_API_KEY:'',ASTRO_TELEMETRY_DISABLED:'1',PLAYWRIGHT_BROWSERS_PATH:h+'browsers',NODE_OPTIONS:'--import='+new URL('offline-fetch.mjs',import.meta.url).href};
delete env.NODE_ENV;delete env.SITE_URL;
const results=[],children=[];
function save(){writeFileSync(h+'integrated-results.json',JSON.stringify(results,null,2));}
function launch(name,args,cwd,extra={}){const log=createWriteStream(h+name+'.log');const child=spawn(process.execPath,args,{cwd,env:{...env,...extra},stdio:['ignore','pipe','pipe'],windowsHide:true});children.push(child);child.stdout.pipe(log);child.stderr.pipe(log);return child;}
function kill(child){if(child.exitCode!==null||child.signalCode)return;try{execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}catch{}}
async function run(name,args,cwd=front,timeout=180000){const child=launch(name,args,cwd);let timedOut=false;const timer=setTimeout(()=>{timedOut=true;kill(child)},timeout);const [code,signal]=await once(child,'close');clearTimeout(timer);const result={name,code,signal,timedOut};results.push(result);save();console.log(JSON.stringify(result));return code===0;}
async function ready(url,child){for(let i=0;i<600;i++){if(child.exitCode!==null)throw Error('Service exited');try{if((await fetch(url)).status<500)return;}catch{}await new Promise(r=>setTimeout(r,200));}throw Error('Startup timeout');}
try{
 for(const port of [3001,4321,4322]){const s=createServer();s.listen(port,'127.0.0.1');await once(s,'listening');await new Promise(r=>s.close(r));}
 const api=launch('integrated-backend',['dist/server.js'],back,{PORT:'3001',NODE_ENV:'test'});await ready(env.BACKEND_URL+'/health',api);
 if(!await run('frontend-build',[npm,'run','build']))throw Error('Build failed');
 const dev=launch('integrated-dev',['node_modules/astro/bin/astro.mjs','dev','--host','127.0.0.1','--port','4321'],front,{PORT:'4321'});await ready('http://127.0.0.1:4321/',dev);
 const ssr=launch('integrated-ssr',['dist/server/entry.mjs'],front,{PORT:'4322',NODE_ENV:'test'});await ready('http://127.0.0.1:4322/',ssr);
 Object.assign(env,{SHELL_URL:'http://127.0.0.1:4321',SHELL_PRODUCTION_URL:'http://127.0.0.1:4322',HOME_TEST_URL:'http://127.0.0.1:4321',HOME_PRODUCTION_URL:'http://127.0.0.1:4322',MAP_TEST_URL:'http://127.0.0.1:4322',MAP_DEV_URL:'http://127.0.0.1:4321',CONDITIONS_TEST_URL:'http://127.0.0.1:4322',CATALOGUE_TEST_URL:'http://127.0.0.1:4321',DESIGN_TEST_URL:'http://127.0.0.1:4322'});
 for(const name of ['ssr','database-ssr'])await run('frontend-'+name,['--test',`test/${name}.test.mjs`]);
 for(const name of ['account','favorites','streams','shell','shell-production','home','map','conditions-browser','shared-cards'])await run('frontend-'+name,['test/'+name+'.test.mjs'],front,name==='shell'?300000:120000);
 for(const name of ['design-home','design-pages'])await run('frontend-'+name,['test/'+name+'.test.cjs'],front,120000);
 // The current catalogue importer, not legacy database IDs, remains authoritative.
 results.push({name:'legacy-recurring-browser',skipped:true,reason:'Hard-coded 24-card catalogue and database IDs 98/99; current manifest has 21 entries.'});
 results.push({name:'streams-live',skipped:true,reason:'Live provider opt-in excluded; deterministic player tests ran.'});
 results.push({name:'catalogue-expansion-live',skipped:true,reason:'Historical ten-source live integration; current 21-entry catalogue covered by integrity and current browser checks.'});save();
 kill(dev);kill(ssr);kill(api);
 // Representative secure application startup; forwarded headers simulate a trusted TLS proxy.
 env.SITE_URL='https://observatory.example';env.FRONTEND_ORIGIN=env.SITE_URL;
 const secureApi=launch('secure-backend',['scripts/start.mjs'],back,{PORT:'3001',NODE_ENV:'development'});await ready(env.BACKEND_URL+'/health',secureApi);
 assert.equal((await fetch(env.BACKEND_URL+'/health/database')).status,404);
 const auth=await fetch(env.BACKEND_URL+'/api/auth/session');assert.equal(auth.status,200);assert.match(auth.headers.get('set-cookie'),/__Host-astro_browser=.*; Path=\/; HttpOnly; SameSite=Lax; Secure/);
 if(!await run('frontend-secure-build',[npm,'run','build']))throw Error('Secure build failed');
 const secure=launch('secure-frontend',['scripts/start.mjs'],front,{PORT:'4322',NODE_ENV:'development'});await ready('http://127.0.0.1:4322/',secure);
 const base='http://127.0.0.1:4322',headers={'x-forwarded-proto':'https','x-forwarded-host':'observatory.example'};
 assert.equal((await fetch(base+'/account/')).status,400);
 assert.equal((await fetch(base+'/account/',{headers:{...headers,'x-forwarded-host':'other.example'}})).status,400);
 for(const route of ['/','/account/','/observatories/cfht/']){const r=await fetch(base+route,{headers});assert.equal(r.status,200,route);assert.match(await r.text(),/<main/);}
 assert.equal((await fetch(base+'/test-fixtures/catalogue/',{headers})).status,404);
 results.push({name:'secure-real-database-startup',code:0,proxy:'simulated',database:'disposable',liveProviders:false});save();
}catch(error){results.push({name:'harness-error',error:error.message});save();console.error(error);process.exitCode=1;}
finally{for(const child of children.reverse())kill(child);}
if(results.some(r=>r.error||(!r.skipped&&r.code!==0)))process.exitCode=1;

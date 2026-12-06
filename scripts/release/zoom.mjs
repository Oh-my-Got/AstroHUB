import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const h=fileURLToPath(new URL('.',import.meta.url)),cwd=h+'source/frontend';
const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const env={...process.env,BACKEND_URL:'http://127.0.0.1:1',SITE_URL:'',HOST:'127.0.0.1',ASTRO_TELEMETRY_DISABLED:'1',SHELL_URL:`http://127.0.0.1:${port}`};delete env.NODE_ENV;
const child=spawn(process.execPath,['node_modules/astro/bin/astro.mjs','dev','--port',String(port)],{cwd,env,stdio:'ignore',windowsHide:true});
try{
 let ready=false;for(let i=0;i<600;i++){assert.equal(child.exitCode,null);try{if((await fetch(env.SHELL_URL+'/test-fixtures/shell/')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
 const test=spawn(process.execPath,['scripts/check-page-zoom.mjs'],{cwd,env,stdio:'inherit',windowsHide:true});assert.equal((await once(test,'close'))[0],0);
}finally{if(child.exitCode===null)execFileSync('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}

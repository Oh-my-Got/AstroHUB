// Deployment lifecycle only. Imports the exact production entry used by npm start.
import {readFileSync,existsSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const [kind,root,machineFile,manifestFile,stopFile]=process.argv.slice(2);
try {
 const m=JSON.parse(readFileSync(machineFile,'utf8').replace(/^\uFEFF/,''));
 const d=JSON.parse(readFileSync(manifestFile,'utf8'));
 // Do not leak inherited development/test/provider/tunnel configuration to children.
 for(const key of Object.keys(process.env))if(/^(DATABASE_|PG|GOOGLE_|YOUTUBE_|TWITCH_|NGROK_|NODE_|ASTRO_|SITE_URL$|BACKEND_URL$|PUBLIC_BACKEND_URL$|FRONTEND_ORIGIN$|HOST$|PORT$|STREAM_REFRESH$|CONDITIONS_REFRESH$)/.test(key))delete process.env[key];
 process.env.HOST='127.0.0.1';process.env.NODE_ENV='production';
 process.env.ASTRO_TELEMETRY_DISABLED='1';
 process.env.SITE_URL=process.env.FRONTEND_ORIGIN='https://'+d.hostname;
 process.env.BACKEND_URL='http://127.0.0.1:'+d.backendPort;
 if(kind==='backend'){
  const secrets=parseEnv(readFileSync(m.secretsFile,'utf8'));
  const u=new URL(secrets.DATABASE_URL);
  if(u.protocol!=='postgresql:'||u.hostname!=='127.0.0.1'||u.port!==String(m.databasePort)||u.pathname!=='/'+m.databaseName||u.search)throw Error();
  for(const key of ['DATABASE_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','YOUTUBE_API_KEY','TWITCH_CLIENT_ID','TWITCH_CLIENT_SECRET','CONDITIONS_REFRESH','STREAM_REFRESH'])if(secrets[key]!==undefined)process.env[key]=secrets[key];
 }
 if(!['backend','frontend'].includes(kind))throw Error();
 process.chdir(join(root,kind));
 if(existsSync('.env'))throw Error();
 process.env.PORT=String(d[kind+'Port']);
 if(kind==='frontend')process.env.ASTRO_NODE_AUTOSTART='disabled';
 await import(pathToFileURL(resolve('scripts/start.mjs')));
 let frontend;
 if(kind==='frontend')frontend=(await import(pathToFileURL(resolve('dist/server/entry.mjs')))).startServer();
 let stopping=false;
 const timer=setInterval(()=>{if(existsSync(stopFile))shutdown();},250);
 function shutdown(){
  if(stopping)return;stopping=true;clearInterval(timer);
  if(frontend){frontend.server.server.close();frontend.server.server.closeIdleConnections();}
  else process.emit('SIGTERM'); // Reuses backend's cleanup + database disconnect on Windows.
 }
 if(kind==='frontend'){process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);}
}catch{console.error('Deployment service failed; check configuration and build (values withheld).');process.exitCode=1;}

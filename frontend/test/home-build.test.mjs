import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';

test('build uses one shared public snapshot and fails when stable catalogue is unavailable', {timeout:240000}, async()=>{
 let outage=false,cacheOutage=false;const calls=[];
 const weather={state:'stale',data:{source:'Open-Meteo',observedAt:'2026-10-07T10:00:00.000Z',temperatureC:5,humidityPercent:null,cloudCoverPercent:33,windSpeedKmh:12},fetchedAt:'2026-10-07T10:01:00.000Z',expiresAt:'2026-10-07T10:16:00.000Z'};
 const server=createServer((req,res)=>{
  calls.push(req.url);
  if(req.url==='/api/conditions/cache'){res.setHeader('content-type','application/json');if(cacheOutage)res.writeHead(503).end('{}');else res.end(JSON.stringify({1:weather,2:{state:'invalid'}}));return;}
  if(req.url!=='/api/observatories'){res.writeHead(500).end();return;}
  res.setHeader('content-type','application/json');
  if(outage){res.writeHead(503).end('{}');return;}
  res.end(JSON.stringify([{id:1,slug:'build-fixture',name:'Fixture </script><script>bad()</script> & observatory',country:'Chile',latitude:null,longitude:999,knownFeedTypes:[],session:'PRIVATE_TEST_TOKEN'}]));
 });server.listen(0,'127.0.0.1');await once(server,'listening');
 const build=async output=>{
  const child=spawn(process.execPath,['node_modules/astro/bin/astro.mjs','build','--outDir',output],{env:{...process.env,BACKEND_URL:'http://127.0.0.1:'+server.address().port,SITE_URL:'https://observatory.example'},stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:60000});
  let log='';child.stdout.on('data',data=>log+=data);child.stderr.on('data',data=>log+=data);
  const [code]=await once(child,'close');return {code,log};
 };
 try{
  const output='test-results/build-catalogue';const good=await build(output);assert.equal(good.code,0,good.log);
  assert.deepEqual(calls,['/api/observatories','/api/conditions/cache'],'Home and sitemap share one core and one optional cache read');
  const html=readFileSync(output+'/client/index.html','utf8');
  const raw=/<script[^>]*id="observatory-catalogue"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];assert.ok(raw);
  const rows=JSON.parse(raw);assert.equal(rows.length,1);assert.equal(rows[0].latitude,null);assert.equal(rows[0].longitude,null);assert.deepEqual(rows[0].enrichment,weather);
  // Current compact-card contract: stale state, retrieval age and actual cloud value.
  // Accept typographic spacing without accepting a missing or fabricated measurement.
  assert.match(html,/data-conditions-state="stale"/);
  assert.match(html,/data-condition-status[^>]*>Cached data · \d+ min ago<\/p>/);
  assert.match(html,/data-cloud-percentage[^>]*>\s*· 33\s%<\/span>/u);
  for(const timestamp of [weather.data.observedAt,weather.fetchedAt,weather.expiresAt])
   assert.ok(html.includes(`datetime="${timestamp}"`),'Rendered freshness retains provider/cache timestamps');
  assert.ok(!html.includes('PRIVATE_TEST_TOKEN'));
  assert.ok(!raw.includes('<'), 'Embedded JSON cannot close its script element');
  assert.ok(html.includes('&lt;script&gt;bad()&lt;/script&gt;'), 'Visible names are HTML escaped');
  assert.match(html,/href="\/observatories\/build-fixture\/"/);
  assert.match(html,/class="source-types"[^>]*>Observatory sources<\/p>/);
  assert.deepEqual(rows[0].knownFeedTypes,[]);
  assert.match(html,/data-status="unknown"/);
  assert.doesNotMatch(html,/<(?:iframe|video)\b/);
  assert.match(readFileSync(output+'/client/sitemap.xml','utf8'),/https:\/\/observatory.example\/observatories\/build-fixture\//);
  cacheOutage=true;calls.length=0;const optional=await build('test-results/build-no-cache');assert.equal(optional.code,0,optional.log);assert.deepEqual(calls,['/api/observatories','/api/conditions/cache']);
  const stable=readFileSync('test-results/build-no-cache/client/index.html','utf8');
  assert.match(stable,/href="\/observatories\/build-fixture\/"/);
  assert.match(stable,/data-conditions-state="unknown"/);
  assert.match(stable,/data-condition-status[^>]*>Weather unavailable<\/p>/);
  assert.match(stable,/data-cloud-label[^>]*>Cloud cover unknown<\/span>/);
  assert.match(stable,/data-condition-field="temperatureC"[^>]*>Unknown<\/strong>/);
  const optionalRows=JSON.parse(/<script[^>]*id="observatory-catalogue"[^>]*>([\s\S]*?)<\/script>/.exec(stable)[1]);
  assert.equal(optionalRows.length,1);assert.equal(optionalRows[0].enrichment,null);
  outage=true;calls.length=0;const bad=await build('test-results/build-unavailable');assert.notEqual(bad.code,0);assert.match(bad.log,/Cannot build the public catalogue/);assert.deepEqual(calls,['/api/observatories']);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

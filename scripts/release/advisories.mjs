import {readFileSync,writeFileSync} from 'node:fs';
const results={checkedAt:new Date().toISOString(),node:process.version,undici:process.versions.undici,graphs:{}};
for(const name of ['backend','frontend','runtime']) {
 const graph={};
 if(name==='runtime') graph.undici=[process.versions.undici];
 else for(const [path,pkg] of Object.entries(JSON.parse(readFileSync(new URL(`source/${name}/package-lock.json`,import.meta.url))).packages)) {
  if(!path||!pkg.version)continue;
  const packageName=pkg.name||path.split('node_modules/').at(-1);
  (graph[packageName]??=[]).push(pkg.version);
 }
 for(const key in graph) graph[key]=[...new Set(graph[key])];
 const response=await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(graph),signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error(`Advisory query ${name}: ${response.status}`);
 const advisories=await response.json();
 results.graphs[name]={packageNames:Object.keys(graph).length,advisories};
 writeFileSync(new URL('advisories.json',import.meta.url),JSON.stringify(results,null,2));
 console.log(name, 'advisory packages',Object.keys(advisories).length);
}
const releases=await (await fetch('https://nodejs.org/dist/index.json')).json();
results.latest22=releases.find(r=>r.version.startsWith('v22.'));
writeFileSync(new URL('advisories.json',import.meta.url),JSON.stringify(results,null,2));
console.log('latest22',results.latest22.version);

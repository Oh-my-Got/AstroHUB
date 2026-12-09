import http from 'node:http';
import assert from 'node:assert/strict';
const hostname='unifier-singer-purely.ngrok-free.dev';
assert.equal(process.env.DATABASE_URL,'postgresql://demo_test@127.0.0.1:55450/astrohub_demo_i3a','Run only against the harness-owned disposable application');
const request=(path,headers={},method='GET',body='')=>new Promise((resolve,reject)=>{
 const q=http.request({host:'127.0.0.1',port:8080,path,headers:{Host:hostname,...headers},method},r=>{let text='';r.on('data',b=>text+=b);r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,text}));});q.on('error',reject);q.end(body);
});
assert.equal((await request('/')).status,200);
const account=await request('/account/',{'X-Forwarded-Host':'evil.example','X-Forwarded-Proto':'http','Forwarded':'host=evil.example;proto=http'});
assert.equal(account.status,200);assert.match(account.text,/<html/);
assert.match(account.headers['cache-control'],/no-store/);
assert.match(account.headers['set-cookie'].join(';'),/__Host-astro_browser=/);
assert.match(account.headers['set-cookie'].join(';'),/Secure/);
assert.match(account.headers['set-cookie'].join(';'),/HttpOnly/);
assert.equal((await request('/account/',{Host:'evil.example'})).status,400);
assert.equal((await request('/account/',{Origin:'https://evil.example','Content-Type':'application/x-www-form-urlencoded'},'POST','operation=logout')).status,403);
assert.equal((await fetch('http://127.0.0.1:3001/health/database')).status,404);
assert.equal((await fetch('http://127.0.0.1:4321/account/')).status,400);
const jar=new Map();let html='';
async function page(path='/account/',form){
 const r=await request(path,{Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...(form?{Origin:'https://'+hostname,'Content-Type':'application/x-www-form-urlencoded'}:{})},form?'POST':'GET',form?new URLSearchParams(form).toString():'');
 for(const cookie of r.headers['set-cookie']??[]){const pair=cookie.split(';')[0],i=pair.indexOf('=');if(/Max-Age=0(?:;|$)/i.test(cookie))jar.delete(pair.slice(0,i));else jar.set(pair.slice(0,i),pair.slice(i+1));}
 html=r.text;return r;
}
const csrf=()=>{const token=/name="csrf" value="([^"]+)"/.exec(html)?.[1];assert.ok(token);return token;};
async function follow(r,loggedIn){assert.equal(r.status,303);assert.equal(r.headers.location,'/account/');const final=await page(r.headers.location);assert.equal(final.status,200);assert.match(final.text,loggedIn?/Log out/:/id="login-title"/);}
const email='deployment-'+Date.now()+'@example.test',password='disposable deployment password';
await page();await follow(await page('/account/',{operation:'register',csrf:csrf(),email,password,confirm:password}),true);
assert.ok(jar.has('__Host-astro_session'));
const owner=/data-user-id="(\d+)"/.exec(html)?.[1];assert.ok(owner);
const sites=await (await fetch('http://127.0.0.1:3001/api/observatories')).json();assert.ok(sites.length);
const saved=await page('/api/favorites/',{csrf:csrf(),expectedUserId:owner,observatoryId:String(sites[0].id),action:'add'});
assert.equal(saved.status,303);assert.equal(saved.headers.location,'/account/#favorites');await page();assert.ok(html.includes(sites[0].name));
await follow(await page('/account/',{operation:'logout',csrf:csrf()}),false);
await follow(await page('/account/',{operation:'login',csrf:csrf(),email,password}),true);
assert.ok(html.includes(sites[0].name),'Favourite persists after login');
await follow(await page('/account/',{operation:'logout',csrf:csrf()}),false);
console.log('PASS rendered pages, forwarding, secure cookies, CSRF/origin boundaries, registration/login/logout redirects, favourite persistence and diagnostic restrictions');

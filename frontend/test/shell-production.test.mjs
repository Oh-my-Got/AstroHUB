import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:process.env.SHELL_BROWSER||'chrome',headless:true});
const context=await browser.newContext({javaScriptEnabled:false});
const page=await context.newPage();
const base=process.env.SHELL_PRODUCTION_URL||'http://127.0.0.1:4322';
const results=[];
try{
 for(const [width,height] of [[1280,800],[375,812],[320,568],[800,800]]){
  await page.setViewportSize({width,height});
  for(const [path,status] of [['/',200],['/observatories/',200],['/observatories/cfht/',200],['/observatories/INVALID/',404],['/observatories/paranal/',404],['/account/',200],['/test-fixtures/shell/',404]]){
   const response=await page.goto(base+path);assert.equal(response.status(),status,path);
   if(path.startsWith('/test-fixtures'))continue;
   assert.equal(await page.getByRole('navigation',{name:'Primary navigation',exact:true}).count(),1);
   assert.equal(await page.locator('main').count(),1);
   assert.equal(await page.locator('h1').count(),1);
   const data=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,main:getComputedStyle(document.querySelector('main')).overflowY,targets:[...document.querySelectorAll('.navigation-deck a')].map(a=>({w:a.getBoundingClientRect().width,h:a.getBoundingClientRect().height}))}));
   assert.equal(data.scrollWidth,data.width,path);assert.ok(data.targets.every(a=>a.w>=43.9&&a.h>=44));
   if(path==='/account/')assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow');
   results.push({path,width,height,status,...data});
  }
 }
 await page.goto(base+'/#observatories');
 await page.getByRole('link',{name:'Favorites',exact:true}).click(); await page.locator('#favorites').waitFor();
 assert.ok(page.url().endsWith('/account/?returnTo=%2Faccount%2F%23favorites#favorites'));
 await page.goBack();assert.ok(page.url().endsWith('/#observatories'));
 await page.goto(base+'/observatories/cfht/');
 assert.ok(await page.getByRole('link',{name:/Open source:/}).count());
 assert.equal(await page.locator('iframe,video').count(),0);
 mkdirSync('test-results',{recursive:true});
 await page.screenshot({path:'test-results/production-detail.png'});
 writeFileSync('test-results/production-shell.json',JSON.stringify(results,null,2));
 console.log('PASS production shell: '+results.length+' no-JS page/viewport checks, real HTTP errors, excluded fixtures, feeds, account anchors/history.');
}finally{await browser.close();}

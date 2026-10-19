const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.DESIGN_TEST_URL||'http://127.0.0.1:4324';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();
  fs.mkdirSync('test-results',{recursive:true});
  for(const [width,height] of [[1403,906],[768,1024],[375,812],[320,568],[1024,360]]){
   await page.setViewportSize({width,height});
   for(const [name,route,status] of [['account','/account/',200],['detail','/observatories/cfht/',200],['missing','/observatories/d3-missing-observatory/',404]]){
    const response=await page.goto(base+route);assert.equal(response.status(),status);
    assert.equal(await page.locator('h1').count(),1);
    assert.equal(await page.locator('iframe,video').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' viewport '+width);
    assert.equal(await page.locator('main').evaluate(el=>getComputedStyle(el).scrollSnapType),'none');
    if(name==='account'){
     assert.equal(await page.locator('#account').count(),1);assert.equal(await page.locator('#favorites').count(),1);
     assert.ok(await page.getByRole('form',{name:'Log in',exact:true}).isVisible());
     await page.locator('#register-confirm').focus();assert.equal(await page.locator(':focus').getAttribute('id'),'register-confirm');
    }
    await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' text zoom '+width);
    await page.evaluate(()=>{document.documentElement.style.fontSize='';});
    if(width===375){await page.goto(base+route);await page.screenshot({path:`test-results/d3-${name}-narrow.png`});}
   }
  }
  await context.close();console.log('PASS D3: Account, Detail and 404 at 5 viewports; no-JS, keyboard form access, 200% text, no document overflow, one heading and no inherited scroll snap/player.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

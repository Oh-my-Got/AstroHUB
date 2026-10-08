import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync,mkdtempSync,writeFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
// Isolated test profile; never touch the user's browser preferences.
const dir=mkdtempSync(join(resolve('test-results'),'zoom-profile-'));
mkdirSync(join(dir,'Default'));
writeFileSync(join(dir,'Default','Preferences'),JSON.stringify({partition:{default_zoom_level:{x:Math.log(4)/Math.log(1.2)}}}));
const context=await chromium.launchPersistentContext(dir,{channel:process.env.SHELL_BROWSER||'chrome',headless:true,viewport:null,javaScriptEnabled:false,args:['--window-size=1280,800']});
try {
 const page=await context.newPage();
 await page.goto((process.env.SHELL_URL||'http://127.0.0.1:4321')+(process.env.SHELL_ZOOM_PATH||'/test-fixtures/shell/?account=guest'));
 const cdp=await context.newCDPSession(page);
 const initial=await page.evaluate(()=>({width:innerWidth,outer:outerWidth,dpr:devicePixelRatio}));
 // Correct for window chrome so the unzoomed content width is exactly 1280 CSS px.
 const {windowId}=await cdp.send('Browser.getWindowForTarget');
 await cdp.send('Browser.setWindowBounds',{windowId,bounds:{width:1280+initial.outer-initial.width*4,height:800}});
 await new Promise(resolve=>setTimeout(resolve,200));
 const data=await page.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,outer:outerWidth,font:getComputedStyle(document.documentElement).fontSize,scrollWidth:document.documentElement.scrollWidth,mainOverflow:getComputedStyle(document.querySelector('main')).overflowY,targets:[...document.querySelectorAll('nav a')].map(a=>({w:a.getBoundingClientRect().width,h:a.getBoundingClientRect().height}))}));
 assert.equal(data.width,320,'Actual 400% zoom from 1280px content width');
 assert.equal(data.dpr,4,'Browser zoom really changed pixel ratio');
 assert.equal(data.font,'16px','Page zoom does not masquerade as text zoom');
 assert.equal(data.scrollWidth,data.width);
 assert.equal(data.mainOverflow,'visible');
 assert.ok(data.targets.every(a=>a.w>=44 && a.h>=44));
 await page.screenshot({path:'test-results/actual-page-zoom-400.png'});
 writeFileSync('test-results/page-zoom-400.json',JSON.stringify(data,null,2));
 console.log('PASS actual Chrome 400% page zoom: '+JSON.stringify(data));
} finally { await context.close(); }

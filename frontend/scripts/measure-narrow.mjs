import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
for (const width of [448,416,400,384,360,352,336,320,304]) {
 await page.setViewportSize({width, height:900});
 await page.goto('http://127.0.0.1:4321/test-fixtures/shell/?account=authenticated');
 await page.addStyleTag({content: '.navigation-layout {--deck-font:1rem !important;--deck-padding:.5rem !important;--deck-item-gap:.5rem !important;} .brand-label {display:none !important;} .account-label {display:inline !important;}'});
 const data = await page.evaluate(() => ({query:document.querySelector('.navigation-query').clientWidth, deck:document.querySelector('nav').offsetHeight, links:[...document.querySelectorAll('nav a')].map(a=>({text:a.textContent.trim(),width:a.getBoundingClientRect().width,height:a.getBoundingClientRect().height})), profile:document.querySelector('.account-label').getBoundingClientRect().height}));
 console.log(JSON.stringify({width,...data}));
}
await browser.close();

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.SHELL_URL || 'http://127.0.0.1:4321';
const browser = await chromium.launch({ channel: process.env.SHELL_BROWSER || 'chrome', headless: true });
const context = await browser.newContext({ javaScriptEnabled: false });
const page = await context.newPage();
const records = [];
mkdirSync('test-results', { recursive: true });

async function inspect(label, portrait, checkGeometry = true) {
  const result = await page.evaluate(() => {
    const nav = document.querySelector('.navigation-deck');
    const layout = document.querySelector('.navigation-layout');
    const query = document.querySelector('.navigation-query');
    const main = document.querySelector('main');
    const box = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
    const a = [...nav.querySelectorAll('a')];
    return {
      nav: box(nav), main: box(main), query: box(query), group: box(document.querySelector('.navigation-links')),
      targets: a.map(element => ({ ...box(element), name: element.getAttribute('aria-label') || element.textContent.trim(), href: element.getAttribute('href'), scroll: element.scrollWidth, client: element.clientWidth })),
      font: getComputedStyle(layout).fontSize, brand: getComputedStyle(document.querySelector('.brand-label')).display,
      account: getComputedStyle(document.querySelector('.account-label')).display,
      gap: getComputedStyle(layout).getPropertyValue('--deck-item-gap').trim(), padding: getComputedStyle(layout).getPropertyValue('--deck-padding').trim(),
      viewport: innerWidth, docWidth: document.documentElement.scrollWidth, docHeight: document.documentElement.scrollHeight,
      viewportHeight: innerHeight, overflow: getComputedStyle(main).overflowY, mainScroll: main.scrollTop,
      rootScroll: document.scrollingElement.scrollTop, snap: getComputedStyle(main).scrollSnapType,
    };
  });
  assert.ok(result.docWidth <= result.viewport + 1, label + ': no horizontal document scroll');
  assert.equal(result.targets.length, 5, label + ': one set of destinations');
  assert.equal(result.snap, 'none', label + ': no inherited snap');
  for (const a of result.targets) {
    assert.ok(a.w >= 43.9 && a.h >= 43.9, label + ': target minimum ' + JSON.stringify(a));
    assert.ok(a.name, label + ': accessible name');
    assert.ok(a.x >= result.query.x - .1 && a.right <= result.query.right + .1, label + ': target within safe content');
    assert.ok(a.scroll <= a.client + 1, label + ': no clipped link content');
  }
  for (let i = 0; i < result.targets.length; i++) for (let j = i + 1; j < result.targets.length; j++) {
    const a = result.targets[i], b = result.targets[j];
    const overlap = Math.min(a.right,b.right)-Math.max(a.x,b.x) > .5 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y) > .5;
    assert.ok(!overlap, label + ': targets do not overlap');
  }
  if (portrait) assert.ok(result.nav.y >= result.main.bottom - 1, label + ': bottom placement');
  else assert.ok(result.nav.bottom <= result.main.y + 1, label + ': top placement');
  if (result.overflow === 'auto') {
    assert.ok(result.docHeight <= result.viewportHeight + 1, label + ': document is not second scroll root');
    assert.ok(result.main.h >= 128, label + ': readable scroll region');
  } else assert.equal(result.overflow, 'visible', label + ': document fallback');
  if (checkGeometry) {
    if (portrait) {
      const widths = result.targets.map(a=>a.w);
      assert.ok(Math.max(...widths)-Math.min(...widths) < .1, label + ': equal slots');
    } else {
      assert.ok(Math.abs(result.group.x + result.group.w/2 - result.query.x - result.query.w/2) < .5, label + ': geometric center');
    }
  }
  records.push({ label, ...result });
  if(records.length%50===0) { console.log('Checked '+records.length+' cases: '+label); writeFileSync('test-results/shell-verification.json',JSON.stringify(records,null,2)); }
  return result;
}

try {
  // Thresholds are query-box widths; the normal external inset is 16px per side.
  const thresholds = { wide: [772,748,708,576,440,408], portrait: [1000,984,944,368,304,288] };
  for (const font of ['system-ui', 'Arial, sans-serif']) for (const account of ['guest','authenticated','unknown']) {
    for (const composition of ['wide','portrait']) {
      const widths = new Set([320,375,600,800,1280,...thresholds[composition].flatMap(w=>[w+31,w+32,w+33])]);
      for (const width of widths) {
        const portrait = composition === 'portrait';
        await page.setViewportSize({ width, height: portrait ? Math.max(width+100,900) : Math.min(width,800) });
        await page.goto(base + '/test-fixtures/shell/?account=' + account);
        await page.evaluate(({ content }) => { const style = document.createElement('style'); style.textContent = content; document.head.append(style); }, {content: `html{font-family:${font}} .navigation-deck{font-family:${font}}`});
        const r = await inspect(`${composition}/${width}/${font}/${account}`,portrait);
        const ts = thresholds[composition];
        const q = r.query.w;
        assert.equal(r.font, q < ts[4] ? '14px' : '16px', 'D5 only reduces font');
        assert.equal(r.brand, q < ts[2] ? 'none' : 'block', 'D3 brand icon');
        assert.equal(r.account, q < ts[3] ? 'none' : 'block', 'D4 account icon');
        assert.equal(r.gap,q < ts[0] ? '.5rem' : '.75rem','D1 gaps');
        assert.equal(r.padding,q < ts[1] ? '.5rem' : '.75rem','D2 padding');
      }
    }
  }
  for (const [name,width,height,zoom,spacing] of [
    ['wide',1280,800,1,false],['portrait',375,812,1,false],['square',800,800,1,false],
    ['short-wide',900,240,1,false],['320-reflow',320,568,1,false],['text-200-wide',1280,800,2,false],
    ['text-200-portrait',375,812,2,false],['text-200-short',320,568,2,false],
    ['page-400-equivalent',320,200,1,false],['spacing-wide',1280,800,1,true],['spacing-portrait',320,800,1,true],
    ['height-above',900,577,1,false],['height-at',900,576,1,false],['height-below',900,575,1,false],
  ]) {
    await page.setViewportSize({width,height});
    await page.goto(base+'/test-fixtures/shell/?account=authenticated');
    if (zoom===2) await page.evaluate(({ content }) => { const style = document.createElement('style'); style.textContent = content; document.head.append(style); }, {content:'html{font-size:200%}'});
    if (spacing) await page.evaluate(({ content }) => { const style = document.createElement('style'); style.textContent = content; document.head.append(style); }, {content:'*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important} p{margin-block-end:2em !important}'});
    await inspect(name,width<height,!(spacing && width>=height));
    await page.screenshot({path:'test-results/'+name+'.png'});
  }
  // Actual env() values, including asymmetric safe content centering.
  const cdp=await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:44,bottom:34,left:30,right:20}});
  for(const [width,height] of [[1280,800],[375,812],[320,568]]) {
    await page.setViewportSize({width,height}); await page.goto(base+'/test-fixtures/shell/?account=guest');
    const r=await inspect('safe-areas/'+width,width<height);
    assert.equal(r.query.x,30); assert.equal(r.query.right,width-20);
    const padding=await page.evaluate(()=>({navTop:parseFloat(getComputedStyle(document.querySelector('nav')).paddingTop),navBottom:parseFloat(getComputedStyle(document.querySelector('nav')).paddingBottom),mainTop:parseFloat(getComputedStyle(document.querySelector('main')).paddingTop),mainBottom:parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom)}));
    if(width>=height) assert.deepEqual(padding,{navTop:52,navBottom:8,mainTop:0,mainBottom:34});
    else assert.deepEqual(padding,{navTop:8,navBottom:42,mainTop:44,mainBottom:0});
  }
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}});
  // Keyboard follows a single DOM, skip moves focus to the active scrolling main.
  await page.setViewportSize({width:1280,height:800});
  await page.goto(base+'/test-fixtures/shell/?account=guest');
  await page.keyboard.press('Tab'); assert.equal(await page.locator(':focus').textContent(),'Skip to content');
  await page.keyboard.press('Enter'); assert.equal(await page.locator(':focus').getAttribute('id'),'main');
  await page.keyboard.press('PageDown'); await new Promise(resolve=>setTimeout(resolve,300)); assert.ok(await page.evaluate(()=>document.querySelector('main').scrollTop>100));
  assert.equal(await page.evaluate(()=>document.scrollingElement.scrollTop),0);
  await page.goto(base+'/test-fixtures/shell/?account=guest');
  const names=[];
  for(let i=0;i<7;i++) { await page.keyboard.press('Tab'); names.push(await page.locator(':focus').evaluate(e=>e.getAttribute('aria-label')||e.textContent.trim()||e.id)); }
  assert.deepEqual(names.slice(0,6),['Skip to content','Observatory Live home','Explore','Observatories','Favorites','Log in']);
  // Accessible names remain present when labels disappear.
  await page.setViewportSize({width:320,height:800}); await page.goto(base+'/test-fixtures/shell/?account=authenticated');
  assert.equal(await page.getByRole('link',{name:'Observatory Live home',exact:true}).count(),1);
  assert.equal(await page.getByRole('link',{name:'Profile',exact:true}).count(),1);
  // Direct fragments and native history, both within and across documents, with JS disabled.
  await page.goto(base+'/#observatories'); assert.equal(await page.locator('#observatories').count(),1);
  await page.getByRole('link',{name:'Explore',exact:true}).click(); assert.ok(page.url().endsWith('/#explore'));
  await page.goBack(); assert.ok(page.url().endsWith('/#observatories'));
  await page.getByRole('link',{name:'Favorites',exact:true}).click(); assert.ok(page.url().endsWith('/account/#favorites') || page.url().endsWith('/account#favorites'));
  await page.waitForLoadState('domcontentloaded');
  await page.locator('#favorites').waitFor({state:'attached'});
  assert.equal(await page.locator('#favorites').count(),1);
  await page.goBack(); assert.ok(page.url().endsWith('/#observatories'));
  // Forced colors, reduced motion and shrunken keyboard viewport preserve access.
  await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
  await page.goto(base+'/test-fixtures/shell/?account=authenticated');
  await inspect('forced-colors',true); await page.screenshot({path:'test-results/forced-colors.png'});
  await page.locator('#fixture-input').focus(); await page.setViewportSize({width:320,height:240});
  await inspect('keyboard-resize',false); assert.equal(await page.locator(':focus').getAttribute('id'),'fixture-input');
  // CSS-only readable structural fallback without container-query support.
  await page.setViewportSize({width:320,height:800});
  await page.evaluate(({ content }) => { const style = document.createElement('style'); style.textContent = content; document.head.append(style); }, {content:'.navigation-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important} .navigation-account{grid-column:2 !important;grid-row:1 !important} .navigation-links{grid-column:1/-1 !important;grid-row:2 !important;display:flex !important;flex-wrap:wrap !important;justify-content:center !important}.brand-label,.account-label{display:inline !important}'});
  await inspect('no-container-query-fallback',true,false);
  // There is no client JS or sizing logic in the navigation/layout source.
  const source=readFileSync('src/components/NavigationDeck.astro','utf8')+readFileSync('src/layouts/SiteLayout.astro','utf8');
  assert.doesNotMatch(source,/<script|client:|ResizeObserver|matchMedia|overflow:\s*hidden/);
  writeFileSync('test-results/shell-verification.json',JSON.stringify(records,null,2));
  console.log('PASS shell: '+records.length+' browser cases; no-JS, keyboard, anchors/history, safe areas, zoom/reflow, account names.');
} finally { await browser.close(); }

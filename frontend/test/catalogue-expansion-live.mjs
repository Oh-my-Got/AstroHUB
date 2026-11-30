// Explicit read-only integration check: real catalogue/backend, no account or DB writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {catalogueExpansion} from '../../backend/src/catalogue-expansion.ts';

if(process.env.LIVE_CATALOGUE_CHECK!=='1')throw new Error('Set LIVE_CATALOGUE_CHECK=1 for this real local catalogue check');
const {chromium}=createRequire(import.meta.url)('playwright');
const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://localhost:${port}`;
const child=spawn(process.execPath,['--env-file-if-exists=.env','dist/server/entry.mjs'],{
  env:{...process.env,PORT:String(port),HOST:'127.0.0.1',BACKEND_URL:'http://127.0.0.1:3001'},windowsHide:true,stdio:'ignore'});
let browser;
const evidence={mocked:false,databaseMutations:false,widths:[320,390,768,1024,1440],pages:[],playback:[]};
mkdirSync('test-results/expansion',{recursive:true});
try {
  let ready=false;
  for(let i=0;i<80;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
  assert.ok(ready,'production frontend started');
  const catalogue=await(await fetch('http://127.0.0.1:3001/api/observatories')).json();
  const editorial=slug=>JSON.parse(readFileSync(new URL(`../src/content/observatories/${slug}.json`,import.meta.url),'utf8'));
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  if(!process.env.PLAYBACK_ONLY){
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.observatory-card').count(),catalogue.length);
  assert.equal(await page.locator('iframe').count(),0);
  for(const entry of catalogueExpansion){
    const core=catalogue.find(r=>r.slug===entry.slug);assert.ok(core);
    assert.equal(await page.locator(`.observatory-card[data-observatory-id="${core.id}"] h3`).textContent(),editorial(entry.slug).displayName);
    assert.equal(await page.locator(`.location-navigation a[href="/observatories/${entry.slug}/"]`).count(),1);
  }
  for(const country of new Set(catalogue.map(r=>r.country))){
    assert.equal(await page.locator(`.country-group[aria-label="${country}"] a`).count(),catalogue.filter(r=>r.country===country).length);
  }
  assert.ok(!catalogue.some(r=>['harrow-all-sky','hotel-everest-view-all-sky'].includes(r.slug)));
  await page.locator('.map-surface').scrollIntoViewIfNeeded();await page.waitForSelector('[data-map-state="ready"]');
  for(const slug of ['subaru-telescope','fushoushan-farm-all-sky','lights-over-lapland']){
    const core=catalogue.find(r=>r.slug===slug);
    await page.locator('.map-picker select').selectOption(String(core.id));
    assert.equal(await page.locator('.map-selection h3').textContent(),editorial(slug).displayName);
  }
  for(const width of evidence.widths){
    await page.setViewportSize({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`home width ${width}`);
  }
  await page.screenshot({path:'test-results/expansion/home-map.png'});
  evidence.pages.push('home: cards, country counts, map selection, no players');
  for(const slug of ['northumberland-astro-cresswell','fushoushan-farm-all-sky','lights-over-lapland']){
    await page.setViewportSize({width:1440,height:1000});
    const response=await page.goto(`${origin}/observatories/${slug}/`,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
    const copy=editorial(slug);assert.equal(await page.locator('h1').textContent(),copy.displayName);
    assert.equal(await page.locator('.detail-description').textContent(),copy.description);
    const source=catalogueExpansion.find(r=>r.slug===slug);
    assert.equal(await page.locator('.media-source a').getAttribute('href'),source.feeds[0].sourceUrl);
    assert.equal(await page.locator('[data-favorite-control]').getAttribute('data-id'),String(catalogue.find(r=>r.slug===slug).id));
    for(const width of evidence.widths){
      await page.setViewportSize({width,height:1000});await page.waitForTimeout(100);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${slug} width ${width}`);
      if(slug==='lights-over-lapland'){
        const enough=await page.locator('[data-media-stage]').evaluate(el=>el.clientWidth>=400&&el.clientHeight>=300);
        assert.equal(await page.locator('[data-media] iframe').count(),enough?1:0);
        assert.equal(await page.locator('[data-primary-stream]').getAttribute('data-status'),'unknown');
      }
      if(width===320||width===1440)await page.screenshot({path:`test-results/expansion/${slug}-${width}.png`});
    }
    evidence.pages.push(slug);
  }
  }
  // Real providers: attempt playback, record evidence rather than confusing iframe load with playback.
  for(const [slug,host] of [['lights-over-lapland','player.twitch.tv'],['subaru-telescope','www.youtube-nocookie.com']]){
    if(process.env.PLAYBACK_ONLY && process.env.PLAYBACK_ONLY!==slug)continue;
    await page.goto(`${origin}/observatories/${slug}/`,{waitUntil:'domcontentloaded'});
    const record={slug,playing:false,details:''};
    try {
      const iframe=page.locator('[data-media] iframe');await iframe.waitFor();
      await page.waitForTimeout(5000);
      const frame=page.frames().find(f=>new URL(f.url()||'about:blank').hostname===host);
      assert.ok(frame);
      const button=host==='player.twitch.tv' ? frame.locator('[data-a-target="player-overlay-play-button"]') : frame.getByRole('button',{name:/play/i}).first();
      if(await button.isVisible().catch(()=>false))await button.click({timeout:4000});
      await page.waitForTimeout(8000);
      const sample=()=>frame.locator('video').evaluateAll(v=>v.map(el=>({time:el.currentTime,paused:el.paused,ready:el.readyState,width:el.videoWidth})));
      const before=await sample();await page.waitForTimeout(2500);const after=await sample();
      record.playing=after.some((v,i)=>!v.paused&&v.ready>=2&&v.width>0&&v.time>(before[i]?.time??Infinity));
      record.before=before;record.after=after;
      record.details=(await frame.locator('body').innerText()).slice(0,600);
    }catch(error){record.details=String(error.message).slice(0,500);}
    evidence.playback.push(record);
  }
  evidence.publicCount=catalogue.length;
  console.log(JSON.stringify(evidence));
}finally{
  writeFileSync(`test-results/expansion/${process.env.PLAYBACK_ONLY?'playback':'live'}-results.json`,JSON.stringify(evidence,null,2));
  await browser?.close();if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
}

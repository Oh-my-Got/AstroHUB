import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

// In-memory fixtures only. No database imports, writes, credentials or API tokens.
const channels = ['lightsoverlapland', 'lightsoverlaplandlive'];
const feeds = channels.map((channel, i) => ({ id: i + 1, title: channel, provider: 'Twitch', type: 'video', sourceUrl: `https://www.twitch.tv/${channel}`, embedRef: channel }));
const youtube = { id: 3, title: 'YouTube regression fixture', provider: 'YouTube', type: 'video', sourceUrl: 'https://www.youtube.com/watch?v=BVKRAzTSnB0', embedRef: 'BVKRAzTSnB0' };
const live = process.env.TWITCH_LIVE_CHECK === '1';

test('Twitch shared detail player, source fallback and YouTube regression (no database)', { timeout: 240000 }, async () => {
  let child, browser;
  const requests = [];
  const backend = createServer((req, res) => {
    requests.push(req.method);
    res.setHeader('Content-Type', 'application/json');
    if (req.method !== 'GET') { res.writeHead(405).end('{}'); return; }
    const slug = req.url.split('/')[3];
    if (req.url === '/api/observatories') { res.end('[]'); return; }
    if (/^\/api\/observatories\/[^/]+$/.test(req.url)) {
      const chosen = slug === 'youtube-check' ? [youtube] : slug === channels[1] ? [feeds[1], feeds[0]] : feeds;
      res.end(JSON.stringify({ id: 999, slug, name: 'Temporary Twitch compatibility fixture', country: 'Sweden', latitude: 68.35, longitude: 18.82,
        description: 'In-memory compatibility fixture. Not a catalogue entry.', officialUrl: 'https://auroraskystation.se/en/live-cam/', feeds: chosen })); return;
    }
    res.writeHead(503).end('{}');
  });
  backend.listen(0, '127.0.0.1'); await once(backend, 'listening');
  const probe = createServer().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
  const origin = `http://localhost:${port}`;
  const evidence = [];
  try {
    child = spawn(process.execPath, ['--input-type=module', '-e', `import { dev } from 'astro'; await dev({server:{host:'127.0.0.1',port:${port}}});`], {
      env: { ...process.env, BACKEND_URL: `http://127.0.0.1:${backend.address().port}`, SITE_URL: origin }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let serverLog = ''; child.stdout.on('data', b => serverLog += b); child.stderr.on('data', b => serverLog += b);
    let ready = false;
    for (let i = 0; i < 120; i++) { try { if ((await fetch(origin + '/observatories/' + channels[0] + '/')).ok) { ready = true; break; } } catch {} await new Promise(r => setTimeout(r, 250)); }
    assert.ok(ready, serverLog);
    const { chromium } = createRequire(import.meta.url)('playwright');
    // Default to the browser revision provisioned by the locked Playwright package.
    // An explicit channel remains available for optional real-provider acceptance.
    browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || undefined, headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    if (!live) await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin || url.hostname === '127.0.0.1') return route.continue();
      if (url.hostname === 'player.twitch.tv') return route.fulfill({ contentType: 'text/html', body: '<p>Mock Twitch player shell; not playback evidence.</p>' });
      if (url.pathname === '/iframe_api') return route.fulfill({ contentType: 'application/javascript', body: 'window.YT={Player:class{constructor(f,o){o.events.onReady()}destroy(){}}};window.onYouTubeIframeAPIReady?.();' });
      if (url.hostname === 'www.youtube-nocookie.com') return route.fulfill({ contentType: 'text/html', body: '<p>Mock YouTube player</p>' });
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push({ type: 'pageerror', message: error.message.slice(0, 300) }));
    page.on('console', message => { if (message.type() === 'error') diagnostics.push({ type: 'console', message: message.text().replace(/https?:\/\/\S+/g, '[URL omitted]').slice(0, 300) }); });
    page.on('requestfailed', request => diagnostics.push({ type: 'network', host: new URL(request.url()).hostname, error: request.failure()?.errorText }));
    mkdirSync('test-results/twitch', { recursive: true });
    for (const channel of channels) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(`${origin}/observatories/${channel}/`, { waitUntil: 'domcontentloaded' });
      const iframe = page.locator('[data-media] iframe'); await iframe.waitFor();
      assert.equal(await iframe.count(), 1);
      const url = new URL(await iframe.getAttribute('src'));
      assert.equal(url.searchParams.get('parent'), 'localhost');
      assert.equal(url.searchParams.get('channel'), channel);
      assert.equal(url.searchParams.get('autoplay'), 'false');
      assert.equal(await iframe.getAttribute('allowfullscreen'), '');
      assert.equal(await page.locator('[data-primary-stream]').getAttribute('data-status'), 'unknown');
      assert.equal(await page.locator(`.source-links a[href="https://www.twitch.tv/${channels.find(c => c !== channel)}"]`).count(), 1);
      if (live) {
        await page.waitForTimeout(12000);
        const frame = page.frames().find(frame => frame.url().startsWith('https://player.twitch.tv/'));
        const record = { channel, iframeLoaded: !!frame, before: null, after: null, text: '', fullscreen: false };
        const sample = async () => frame ? frame.locator('video').evaluateAll(videos => videos.map(v => ({ paused: v.paused, currentTime: v.currentTime, readyState: v.readyState, width: v.videoWidth, height: v.videoHeight, decodedFrames: v.getVideoPlaybackQuality?.().totalVideoFrames }))) : [];
        if (frame) {
          await iframe.hover();
          record.buttons = await frame.locator('button').evaluateAll(buttons => buttons.map(button => ({ label: button.getAttribute('aria-label'), title: button.getAttribute('title'), target: button.getAttribute('data-a-target'), text: button.textContent?.slice(0, 60) })));
          console.log(JSON.stringify({ channel, buttons: record.buttons }));
          const play = frame.locator('[data-a-target="player-overlay-play-button"]');
          record.playClicked = false;
          if (await play.isVisible().catch(() => false)) { await play.click(); record.playClicked = true; }
          record.before = await sample();
          await page.waitForTimeout(12000);
          record.after = await sample();
          record.text = (await frame.locator('body').innerText()).slice(0, 1500);
          const fullscreen = frame.getByRole('button', { name: /fullscreen/i }).first();
          if (await fullscreen.isVisible().catch(() => false)) {
            await fullscreen.click().catch(() => {});
            record.fullscreen = await page.evaluate(() => !!document.fullscreenElement);
            await page.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : undefined);
          }
        }
        evidence.push(record);
        writeFileSync('test-results/twitch/live-results.json', JSON.stringify({ evidence, diagnostics, persistentDatabaseAccess: false }, null, 2));
        console.log(JSON.stringify(record));
        await page.screenshot({ path: `test-results/twitch/live-${channel}.png` });
      }
      for (const width of [768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(150);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const available = await page.locator('[data-media-stage]').evaluate(el => el.clientWidth >= 400 && el.clientHeight >= 300);
        assert.equal(await iframe.count(), available ? 1 : 0);
        assert.equal(await page.locator('.media-source a').getAttribute('href'), `https://www.twitch.tv/${channel}`);
      }
      await page.setViewportSize({ width: 1440, height: 1000 }); await iframe.waitFor(); assert.equal(await iframe.count(), 1);
    }
    await page.goto(`${origin}/observatories/youtube-check/`);
    const youtubeFrame = page.locator('[data-media] iframe'); await youtubeFrame.waitFor();
    const youtubeUrl = new URL(await youtubeFrame.getAttribute('src'));
    assert.equal(youtubeUrl.hostname, 'www.youtube-nocookie.com');
    assert.equal(youtubeUrl.pathname, '/embed/BVKRAzTSnB0');
    assert.equal(youtubeUrl.searchParams.get('autoplay'), '0');
    assert.equal(await page.locator('[data-media] iframe').count(), 1);
    await page.goto(`http://127.0.0.1:${port}/observatories/${channels[0]}/`);
    await page.waitForFunction(() => document.querySelector('[data-player-notice]')?.textContent.includes('localhost'));
    assert.equal(await page.locator('[data-media] iframe').count(), 0);
    assert.ok(requests.every(method => method === 'GET'));
    writeFileSync(`test-results/twitch/${live ? 'live' : 'mock'}-results.json`, JSON.stringify({ evidence, diagnostics, persistentDatabaseAccess: false }, null, 2));
    console.log(JSON.stringify({ live, evidence, diagnostics: diagnostics.length }));
  } finally {
    await browser?.close();
    if (child && child.exitCode === null) { const stopped = once(child, 'exit'); child.kill(); await stopped; }
    backend.closeAllConnections(); await new Promise(resolve => backend.close(resolve));
  }
});

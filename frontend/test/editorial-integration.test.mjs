import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// All requests go to this mock; this test never connects to PostgreSQL.
const baseline = process.env.EDITORIAL_BASELINE === '1';
const output = 'test-results/editorial-build';
const directory = new URL('../src/content/observatories/', import.meta.url);
const approved = new Map(readdirSync(directory).map(file => [file.slice(0, -5), JSON.parse(readFileSync(new URL(file, directory), 'utf8'))]));
const almaEditorial = approved.get('alma');
const description = almaEditorial.description;
const alma = { id: 1, slug: 'alma', name: 'ALMA Observatory', country: 'Chile', latitude: -23.02319, longitude: -67.75464,
  description, cameraLabel: almaEditorial.cameraLabel, officialUrl: 'https://example.org/', knownFeedTypes: ['video', 'external'],
  sourceSummaries: [{ title: 'Live from Chajnantor', provider: 'YouTube', type: 'video' }],
  feeds: [{ id: 10, title: 'Live from Chajnantor', provider: 'YouTube', type: 'video', sourceUrl: 'https://www.youtube.com/watch?v=BVKRAzTSnB0', embedRef: 'BVKRAzTSnB0' },
    { id: 11, title: 'Camera information and current link', provider: 'ALMA', type: 'external', sourceUrl: 'https://www.almaobservatory.org/en/live-from-chajnantor/', embedRef: null }] };
const fallback = { ...alma, id: 2, slug: 'runtime-new', name: 'Unreviewed Camera, Somewhere', description: 'Database fallback description.', cameraLabel: 'Existing camera label', feeds: [] };
const databaseAlma = baseline ? alma : { ...alma, name: 'Legacy database ALMA name', description: 'Legacy database prose.', cameraLabel: 'Legacy database label' };

// Synthetic core fixtures deliberately retain legacy prose. No catalogue data is changed.
const otherRows = [...approved].filter(([slug]) => slug !== 'alma').map(([slug], index) => ({
  ...databaseAlma, id: index + 3, slug, name: `Legacy ${slug}`, description: 'Legacy database prose.',
}));
const catalogue = [databaseAlma, fallback, ...otherRows];

test('editorial build, SSR and shared presentation without database writes', { timeout: 240000 }, async () => {
  let mode = 'ok';
  const requests = [];
  const backend = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url });
    res.setHeader('Content-Type', 'application/json');
    if (req.method !== 'GET') { res.writeHead(405).end('{}'); return; }
    if (req.url === '/api/observatories') { res.end(JSON.stringify(catalogue)); return; }
    if (req.url === '/api/conditions/cache') { res.end('{}'); return; }
    if (req.url === '/api/catalogue/cache') { res.end('{"conditions":{},"streams":[]}'); return; }
    if (req.url === '/api/auth/session') { res.end(JSON.stringify({ user: { id: 99, email: 'fixture@example.test', hasPassword: true, hasGoogle: false }, csrf: 'fixture-csrf', recent: true, googleAvailable: false, pendingFavoriteId: null })); return; }
    if (req.url === '/api/auth/favorites') { res.end(JSON.stringify({ userId: 99, observatories: catalogue, ids: catalogue.map(row => row.id), csrf: 'fixture-csrf' })); return; }
    if (req.url.startsWith('/api/observatories/')) {
      if (mode === 'missing') { res.writeHead(404).end('{}'); return; }
      if (mode === 'outage') { res.writeHead(503).end('{}'); return; }
      const row = catalogue.find(row => req.url.endsWith('/' + row.slug));
      if (!row) { res.writeHead(404).end('{}'); return; }
      // Prove the registry overrides stale core prose/name, without changing core identity.
      res.end(JSON.stringify(mode === 'legacy-drift' ? { ...row, name: 'Old database name', description: 'Old database prose.' } : row)); return;
    }
    res.writeHead(404).end('{}');
  });
  backend.listen(0, '127.0.0.1'); await once(backend, 'listening');
  const env = { ...process.env, BACKEND_URL: `http://127.0.0.1:${backend.address().port}`, SITE_URL: 'https://observatory.example' };
  let child, browser;
  try {
    const build = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', output], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; build.stdout.on('data', data => log += data); build.stderr.on('data', data => log += data);
    const [code] = await once(build, 'exit'); assert.equal(code, 0, log + '\nMock requests: ' + JSON.stringify(requests));
    assert.deepEqual(requests.map(r => r.url), ['/api/observatories', '/api/conditions/cache']);
    mkdirSync('test-results/editorial', { recursive: true });
    const html = readFileSync(output + '/client/index.html', 'utf8');
    const embedded = /<script[^>]*id="observatory-catalogue"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];
    const rows = JSON.parse(embedded);
    assert.equal(rows[0].name, databaseAlma.name);
    assert.equal(rows[0].id, alma.id);
    assert.equal(rows[0].cameraLabel, alma.cameraLabel);
    assert.ok(!embedded.includes('reviewedAt'));
    const probe = createServer().listen(0, '127.0.0.1'); await once(probe, 'listening');
    const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
    child = spawn(process.execPath, [output + '/server/entry.mjs'], { env: { ...env, HOST: '127.0.0.1', PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', () => {}); child.stderr.on('data', () => {});
    const origin = `http://127.0.0.1:${port}`;
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(origin)).ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, 'production SSR server starts');
    const { chromium } = createRequire(import.meta.url)('playwright');
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    // No external images, players, tiles or fonts are needed for layout verification.
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    for (const path of ['/', '/account/', ...catalogue.map(row => `/observatories/${row.slug}/`)]) {
      const response = await page.goto(origin + path); assert.equal(response.status(), 200);
      if (path.includes('/observatories/')) {
        const core = catalogue.find(row => path === `/observatories/${row.slug}/`);
        const entry = approved.get(core.slug);
        const row = { ...core, name: entry?.displayName ?? core.name, description: entry?.description ?? core.description };
        if (entry) {
          assert.ok((await page.locator('.detail-heading .eyebrow').textContent()).includes(entry.locationDetail));
          assert.equal(await page.locator('.feeds-panel > p').textContent(), entry.streamDescription);
          assert.equal(await page.locator('[data-favorite-control]').getAttribute('data-name'), entry.displayName);
        }
        assert.equal(await page.locator('h1').textContent(), row.name);
        assert.equal(await page.locator('.detail-description').textContent(), row.description);
        assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), row.description);
        assert.equal(await page.locator('[data-favorite-control]').getAttribute('data-id'), String(row.id));
        if (row.slug === 'alma') {
          assert.match(await page.locator('.detail-heading .eyebrow').textContent(), /Chile · Chajnantor Plateau/);
          assert.equal(await page.locator('.feeds-panel > p').textContent(), almaEditorial.streamDescription);
          assert.equal(await page.locator('[data-primary-stream]').getAttribute('data-primary-stream'), '10');
          assert.equal(await page.locator('.source-links a').getAttribute('href'), alma.feeds[1].sourceUrl);
        } else assert.doesNotMatch(await page.locator('.detail-heading .eyebrow').textContent(), /Chajnantor/);
      } else {
        assert.equal(await page.locator('.observatory-card').count(), catalogue.length);
        for (const core of catalogue) {
          const entry = approved.get(core.slug);
          if (!entry) continue;
          const card = page.locator(`.observatory-card[data-observatory-id="${core.id}"]`);
          assert.equal(await card.locator('h3').textContent(), entry.displayName);
          assert.equal(await card.locator('.source-types').textContent(), entry.cameraLabel);
          assert.ok((await card.locator('.card-eyebrow').textContent()).includes(entry.locationDetail));
        }
        assert.equal(await page.locator('.source-types').first().textContent(), alma.cameraLabel);
        assert.equal(await page.locator('.observatory-card h3').first().textContent(), alma.name);
      }
      for (const width of [1440, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 1000 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path}: no overflow at ${width}`);
        const clipped = await page.locator('.detail-heading h1, .detail-description, .feeds-panel > p, .observatory-card h3, .card-eyebrow, .source-types').evaluateAll(elements => elements.filter(el => el.clientWidth && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)).map(el => el.textContent));
        assert.deepEqual(clipped, [], `${path}: no clipped text at ${width}`);
        if (width === 320 && !path.includes('/observatories/')) await page.locator('.observatory-card').filter({ hasText: approved.get('northumberland-astro').displayName }).screenshot({ path: `test-results/editorial/card-${path.replaceAll('/', '-')}.png` });
        if (width === 320) await page.screenshot({ path: `test-results/editorial/narrow-${path.replaceAll('/', '-')}.png` });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.screenshot({ path: `test-results/editorial/${baseline ? 'before' : 'after'}-${path.replaceAll('/', '-') || 'home'}.png` });
    }
    if (!baseline) {
      mode = 'legacy-drift'; await page.goto(origin + '/observatories/alma/');
      assert.equal(await page.locator('h1').textContent(), alma.name);
      assert.equal(await page.locator('.detail-description').textContent(), description);
    }
    mode = 'ok';
    const interactive = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    await interactive.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.pathname === '/iframe_api') return route.fulfill({ contentType: 'application/javascript', body: 'window.YT={Player:class {constructor(frame,options){options.events.onReady();}destroy(){}}};window.onYouTubeIframeAPIReady?.();' });
      if (url.hostname === 'www.youtube-nocookie.com') return route.fulfill({ contentType: 'text/html', body: '<p>Mock player</p>' });
      return route.abort();
    });
    const livePage = await interactive.newPage();
    await livePage.goto(origin);
    await livePage.locator('.map-surface').scrollIntoViewIfNeeded();
    await livePage.waitForSelector('[data-map-state="ready"]');
    assert.equal(await livePage.locator('.map-selection h3').textContent(), alma.name);
    assert.equal(await livePage.locator('.map-picker option').first().textContent(), alma.name);
    assert.equal(await livePage.locator('.location-navigation a').first().textContent(), alma.name);
    assert.equal(await livePage.locator('iframe').count(), 0, 'catalogue never creates a player');
    for (const core of catalogue.filter(row => approved.has(row.slug))) {
      const entry = approved.get(core.slug);
      assert.equal(await livePage.locator(`.location-navigation a[href="/observatories/${core.slug}/"]`).textContent(), entry.displayName);
      for (const width of [1440, 768, 390, 320]) {
        await livePage.setViewportSize({ width, height: 1000 });
        await livePage.locator('.map-picker select').selectOption(String(core.id));
        assert.equal(await livePage.locator('.map-selection h3').textContent(), entry.displayName);
        assert.ok((await livePage.locator('.map-selection .eyebrow').textContent()).includes(entry.locationDetail));
        assert.equal(await livePage.locator(`.map-picker option[value="${core.id}"]`).textContent(), entry.displayName);
        assert.ok(await livePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await livePage.locator('.map-selection').screenshot({ path: 'test-results/editorial/map-selection-latest.png' });
        assert.deepEqual(await livePage.locator('.map-selection h3, .map-selection .eyebrow').evaluateAll(elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1 || (getComputedStyle(el).overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 1)).map(el => ({ text: el.textContent, width: el.clientWidth, scrollWidth: el.scrollWidth, height: el.clientHeight, scrollHeight: el.scrollHeight }))), [], `${core.slug}: map text at ${width}`);
      }
      if (core.slug === 'northumberland-astro') await livePage.screenshot({ path: 'test-results/editorial/narrow-map.png' });
    }
    await livePage.goto(origin + '/observatories/alma/');
    await livePage.waitForSelector('[data-media] iframe');
    const playerUrl = new URL(await livePage.locator('[data-media] iframe').getAttribute('src'));
    assert.equal(playerUrl.pathname, '/embed/BVKRAzTSnB0');
    assert.equal(playerUrl.searchParams.get('autoplay'), '0');
    assert.equal(await livePage.locator('[data-favorite-control]').getAttribute('data-name'), alma.name);
    // Mock enrichment endpoints fail: core and the player remain usable.
    await livePage.waitForSelector('[data-stream-notice][data-error]');
    assert.equal(await livePage.locator('[data-primary-stream]').getAttribute('data-status'), 'unknown');
    assert.equal(await livePage.locator('.detail-description').textContent(), description);
    await interactive.close();
    for (const [state, status] of [['missing', 404], ['outage', 503]]) {
      mode = state;
      const result = await fetch(origin + '/observatories/alma/');
      assert.equal(result.status, status);
      assert.match(await result.text(), /noindex/);
    }
    assert.ok(requests.every(request => request.method === 'GET'));
    console.log('PASS: mock-only build, all nine approved records, fallback, shared home/favourites cards, metadata, IDs, source links, 404/503 and 320–1440px no-JS layout.');
  } finally {
    await browser?.close();
    if (child && child.exitCode === null) { const stopped = once(child, 'exit'); child.kill(); await stopped; }
    backend.closeAllConnections(); await new Promise(resolve => backend.close(resolve));
  }
});

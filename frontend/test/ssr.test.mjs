import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';

test('production SSR contract', { timeout: 45000 }, async () => {
  const core = { id: 123, slug: 'runtime-new', name: 'Runtime observatory',
    country: 'Chile', latitude: -24, longitude: -70,
    description: 'Created after the frontend build.', officialUrl: 'https://example.org/',
    feeds: [
      { id: 1, title: 'Known video', provider: 'YouTube', type: 'video', sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk', embedRef: 'abcdefghijk' },
      { id: 2, title: 'Known image', provider: 'Example', type: 'image', sourceUrl: 'https://example.org/image.jpg', embedRef: null },
      { id: 3, title: 'Known external source', provider: 'Example', type: 'external', sourceUrl: 'https://example.org/source' },
    ] };
  let mode = 'ok';
  const requests = [];
  const backend = createServer((req, res) => {
    requests.push(req.url);
    // Optional endpoints deliberately never finish: core HTML must not request them.
    if (!req.url.startsWith('/api/observatories/')) return;
    if (mode === 'timeout') return;
    res.setHeader('Content-Type', 'application/json');
    if (mode === 'missing') { res.writeHead(404).end('{}'); return; }
    if (mode === 'outage') { res.writeHead(503).end('{"error":"private diagnostic"}'); return; }
    if (mode === 'malformed') { res.end('{'); return; }
    if (mode === 'invalid') { res.end(JSON.stringify({ ...core, latitude: 999 })); return; }
    if (mode === 'wrong-slug') { res.end(JSON.stringify({ ...core, slug: 'wrong-slug' })); return; }
    if (mode === 'invalid-feed') { res.end(JSON.stringify({ ...core, feeds: [{ ...core.feeds[0], sourceUrl: 'javascript:alert(1)' }] })); return; }
    if (mode === 'missing-feeds') { const { feeds, ...incomplete } = core; res.end(JSON.stringify(incomplete)); return; }
    if (mode === 'bad-feed-type') { res.end(JSON.stringify({ ...core, feeds: [{ ...core.feeds[0], type: 'live' }] })); return; }
    if (mode === 'empty-feeds') { res.end(JSON.stringify({ ...core, feeds: [] })); return; }
    if (mode === 'slow-body') { res.writeHead(200); res.write('{"id":'); return; }
    res.end(JSON.stringify(core));
  });
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const child = spawn(process.execPath, ['dist/server/entry.mjs'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port),
      BACKEND_URL: 'http://127.0.0.1:' + backend.address().port },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const origin = 'http://127.0.0.1:' + port;
  const get = async (path) => {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(12000) });
    return { response, html: await response.text() };
  };
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try { if ((await get('/')).response.ok) { ready = true; break; } } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, 'SSR server starts');
    let page = await get('/observatories/runtime-new/?utm_source=test');
    assert.equal(page.response.status, 200);
    assert.match(page.html, /Runtime observatory/);
    assert.match(page.html, /Created after the frontend build/);
    assert.match(page.html, /Chile/);
    assert.match(page.html, /24\.00° S\s*·\s*70\.00° W/);
    assert.match(page.html, /property="og:title"/);
    assert.equal((page.html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    for (const feed of core.feeds) {
      assert.ok(page.html.includes('href="' + feed.sourceUrl + '"'), 'Feed accessible in HTML without JS');
      assert.ok(page.html.includes(feed.title));
    }
    assert.equal((page.html.match(/data-stream-status[^>]*>Status unknown\.</g) ?? []).length, 1, 'Only the supported video has stream status; image and external links remain accessible');
    assert.doesNotMatch(page.html, /<iframe|<video|rel="preconnect"|rel="preload"/);
    for(const image of page.html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g))assert.match(image[1],/^\//,'Facade images stay first-party');
    mode = 'empty-feeds';
    const empty = await get('/observatories/runtime-new/');
    assert.equal(empty.response.status, 200);
    assert.match(empty.html, /No observation sources have been added yet/);
    mode = 'ok';
    assert.equal(page.response.headers.get('cache-control'), 'no-store');
    const staticHome = readFileSync('dist/client/index.html', 'utf8');
    const site = /<link rel="canonical" href="([^"]+)"/.exec(staticHome)?.[1];
    if (site) {
      assert.ok(page.html.includes('href="' + new URL('/observatories/runtime-new/', site).href + '"'));
      assert.doesNotMatch(page.html, /name="robots" content="noindex/);
    } else assert.match(page.html, /name="robots" content="noindex/);
    assert.doesNotMatch(page.html, /utm_source/);
    core.name = 'Updated immediately';
    assert.match((await get('/observatories/runtime-new/')).html, /Updated immediately/);
    const count = requests.length;
    page = await get('/observatories/INVALID/');
    assert.equal(page.response.status, 404);
    assert.equal(requests.length, count, 'Invalid slug never calls backend');
    assert.match(page.html, /name="robots" content="noindex/);
    assert.doesNotMatch(page.html, /rel="canonical"/);
    for (mode of ['missing', 'outage', 'malformed', 'invalid', 'wrong-slug', 'invalid-feed', 'missing-feeds', 'bad-feed-type', 'timeout', 'slow-body']) {
      console.log("Checking", mode); const before = performance.now();
      page = await get('/observatories/runtime-new/');
      assert.equal(page.response.status, mode === 'missing' ? 404 : 503, mode);
      assert.match(page.html, /name="robots" content="noindex/);
      assert.doesNotMatch(page.html, /rel="canonical"|private diagnostic/);
      assert.equal(page.response.headers.get('cache-control'), 'no-store');
      if (mode === 'timeout' || mode === 'slow-body') assert.ok(performance.now() - before < 11000);
    }
    assert.ok(requests.every(path => path === '/api/observatories/runtime-new'), 'No enrichment in SSR path');
    backend.closeAllConnections();
    await new Promise(resolve => backend.close(resolve));
    assert.equal((await get('/observatories/runtime-new/')).response.status, 503);
    assert.equal((await get('/')).response.status, 200);
    assert.equal((await get('/observatories/')).response.status, 200);
  } finally {
    const stopped = once(child, 'exit');
    child.kill();
    await stopped;
    backend.closeAllConnections();
    if (backend.listening) await new Promise(resolve => backend.close(resolve));
  }
});

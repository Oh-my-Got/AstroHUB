import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { database } from '../dist/database.js';
import { catalogueLive, retiredCatalogueSlugs } from '../src/catalogue-live.ts';

const children = [];

async function startBackend(databaseUrl) {
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const child = spawn(process.execPath, ['dist/server.js'], {
    env: { ...process.env, DATABASE_URL: databaseUrl, PORT: String(port), HOST: '127.0.0.1', NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Backend startup timed out')), 10000);
    child.once('error', () => { clearTimeout(timeout); reject(new Error('Backend failed to start')); });
    child.once('exit', () => { clearTimeout(timeout); reject(new Error('Backend exited before startup')); });
    child.stdout.on('data', data => {
      if (data.toString().includes('backend listening')) {
        clearTimeout(timeout);
        resolve();
      }
    });
  });
  return 'http://127.0.0.1:' + port;
}

let base;
let unavailableBase;
before(async () => {
  assert.ok(process.env.DATABASE_URL, 'DATABASE_URL is required');
  base = await startBackend(process.env.DATABASE_URL);
  const unavailableUrl = new URL(process.env.DATABASE_URL);
  unavailableUrl.hostname = '127.0.0.1';
  unavailableUrl.port = '1';
  unavailableBase = await startBackend(unavailableUrl.href);
});
after(async () => {
  await database.$disconnect();
  await Promise.all(children.map(child => new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', resolve);
    child.kill();
  })));
});

test('database health succeeds and catalogue contains seeded records', async () => {
  const health = await fetch(base + '/health/database');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok', database: 'ok' });
  const response = await fetch(base + '/api/observatories');
  assert.equal(response.status, 200);
  const rows = await response.json();
  assert.deepEqual(rows.map(row => row.slug).sort(), catalogueLive.map(row => row.slug).sort());
  assert.ok(rows.every(row => !retiredCatalogueSlugs.includes(row.slug)));
  assert.equal(new Set(rows.map(row => row.slug)).size, rows.length);
});

test('detail returns public fields from the database', async () => {
  const response = await fetch(base + '/api/observatories/alma');
  assert.equal(response.status, 200);
  const row = await response.json();
  assert.equal(row.slug, 'alma');
  assert.equal(row.country, 'Chile');
  assert.ok(row.feeds.length > 0);
  for (const feed of row.feeds) {
    assert.deepEqual(Object.keys(feed).sort(), ['id', 'title', 'provider', 'type', 'sourceUrl', 'embedRef'].sort());
    assert.ok(['video', 'image', 'external'].includes(feed.type));
    assert.match(feed.sourceUrl, /^https?:\/\//);
  }
  assert.equal(typeof row.latitude, 'number');
  assert.deepEqual(Object.keys(row).sort(), [
    'feeds', 'country', 'description', 'id', 'latitude', 'longitude', 'name', 'officialUrl', 'slug',
  ].sort());
});

test('unknown slug is 404, malformed slug is 400', async () => {
  const missing = await fetch(base + '/api/observatories/not-a-seeded-observatory');
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { error: 'Observatory not found' });
  const invalid = await fetch(base + '/api/observatories/' + encodeURIComponent("' OR 1=1 --"));
  assert.equal(invalid.status, 400);
});

test('read-only routes reject mutations', async () => {
  const response = await fetch(base + '/api/observatories', { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET');
});

test('database failure is safe 503, while process health remains available', async () => {
  for (const path of ['/api/observatories', '/api/observatories/alma', '/health/database']) {
    const response = await fetch(unavailableBase + path, { signal: AbortSignal.timeout(8000) });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Database unavailable' });
  }
  const response = await fetch(unavailableBase + '/health');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('feed persistence, isolation, ordering and runtime edits', async () => {
  const slug = 'v04-test-' + process.pid;
  let fixture;
  try {
    fixture = await database.observatory.create({ data: {
      slug, name: 'V0.4 test', country: 'Test', latitude: 1, longitude: 2,
      description: 'Temporary verification record.', officialUrl: 'https://example.org/',
    } });
    const url = base + '/api/observatories/' + slug;
    assert.deepEqual((await (await fetch(url)).json()).feeds, []);
    const sources = [
      { title: 'Video source', type: 'video', sourceUrl: 'https://example.org/video', embedRef: 'video-ref' },
      { title: 'Image source', type: 'image', sourceUrl: 'https://example.org/image' },
      { title: 'External source', type: 'external', sourceUrl: 'https://example.org/external' },
      { title: 'Disabled source', type: 'external', sourceUrl: 'https://example.org/disabled', enabled: false },
    ];
    for (const source of sources) await database.feed.create({ data: { ...source, provider: 'Test', observatoryId: fixture.id } });
    let row = await (await fetch(url)).json();
    assert.deepEqual(row.feeds.map(feed => feed.title), sources.slice(0, 3).map(feed => feed.title));
    assert.equal(row.feeds[0].embedRef, 'video-ref');
    assert.deepEqual(row.feeds.map(feed => feed.id), row.feeds.map(feed => feed.id).sort((a, b) => a - b));
    await database.observatory.update({ where: { id: fixture.id }, data: { name: 'Changed core' } });
    await database.feed.update({ where: { id: row.feeds[0].id }, data: { title: 'Changed feed' } });
    row = await (await fetch(url)).json();
    assert.equal(row.name, 'Changed core');
    assert.equal(row.feeds[0].title, 'Changed feed');
    assert.ok(!(await (await fetch(base + '/api/observatories/alma')).json()).feeds.some(feed => feed.id === row.feeds[0].id));
    await assert.rejects(database.feed.create({ data: { ...sources[0], provider: 'Test', observatoryId: fixture.id } }), error => error.code === 'P2002');
    await assert.rejects(database.feed.create({ data: { ...sources[1], provider: 'Test', observatoryId: -1 } }), error => error.code === 'P2003');
    await assert.rejects(database.feed.create({ data: { ...sources[1], sourceUrl: 'javascript:alert(1)', provider: 'Test', observatoryId: fixture.id } }));
  } finally {
    if (fixture) {
      await database.observatory.delete({ where: { id: fixture.id } });
      assert.equal(await database.feed.count({ where: { observatoryId: fixture.id } }), 0);
    }
  }
});


test('catalogue exposes deduplicated enabled source types without feed/player payloads', async () => {
  let fixture;
  try {
    fixture = await database.observatory.create({ data: {
      slug: 'v06-test-' + process.pid, name: 'V0.6 catalogue test', country: 'Test', latitude: 1, longitude: 2,
      description: 'Temporary aggregate verification.', officialUrl: 'https://example.org/',
      feeds: { create: [
        { title: 'One', provider: 'Test', type: 'external', sourceUrl: 'https://example.org/one' },
        { title: 'Two', provider: 'Test', type: 'external', sourceUrl: 'https://example.org/two' },
        { title: 'Disabled', provider: 'Test', type: 'video', sourceUrl: 'https://example.org/disabled', enabled: false },
      ] },
    } });
    const rows = await (await fetch(base + '/api/observatories')).json();
    const row = rows.find(row => row.id === fixture.id);
    assert.deepEqual(row.knownFeedTypes, ['external']);
    assert.equal(row.feeds, undefined);
    assert.deepEqual(Object.keys(row).sort(), ['id', 'slug', 'name', 'country', 'latitude', 'longitude', 'description', 'officialUrl', 'knownFeedTypes', 'sourceSummaries', 'cameraLabel', 'preview'].sort());
  } finally {
    if (fixture) await database.observatory.delete({ where: { id: fixture.id } });
  }
});


test('persistent aggregate conditions cache handles fresh, expired, missing and malformed entries without refreshing providers', async () => {
  let fixture;
  try {
    fixture = await database.observatory.create({ data: { slug: 'v07-test-' + process.pid, name: 'V0.7 test', country: 'Test', latitude: 1, longitude: 2, description: 'Temporary cache test.', officialUrl: 'https://example.org/' } });
    const url = base + '/api/observatories/' + fixture.slug + '/conditions';
    const batch = async () => (await (await fetch(base + '/api/conditions/cache')).json())[fixture.id];
    assert.equal((await batch()).state, 'unknown');
    const fetchedAt = new Date(Date.now() - 1000);
    const data = { source: 'Open-Meteo', observedAt: fetchedAt.toISOString(), temperatureC: 5, humidityPercent: null, cloudCoverPercent: 20, windSpeedKmh: 10 };
    await database.conditionsCache.create({ data: { observatoryId: fixture.id, latitude: 1, longitude: 2, data, fetchedAt, expiresAt: new Date(+fetchedAt + 900000) } });
    assert.equal((await batch()).state, 'success');
    const response = await fetch(url); assert.equal(response.status, 200); const fresh = await response.json(); assert.equal(fresh.state, 'success'); assert.equal(fresh.data.humidityPercent, null);
    const old = new Date(Date.now() - 1800000);
    await database.conditionsCache.update({ where: { observatoryId: fixture.id }, data: { data: { ...data, observedAt: new Date(+old - 60000).toISOString() }, fetchedAt: old, expiresAt: new Date(+old + 900000), retryAt: new Date(Date.now() + 1800000), failures: 1 } });
    assert.equal((await batch()).state, 'stale'); assert.equal((await (await fetch(url)).json()).state, 'stale');
    await database.conditionsCache.update({ where: { observatoryId: fixture.id }, data: { data: { cloudCoverPercent: 'malformed' } } });
    assert.equal((await batch()).state, 'unavailable');
    const invalid = await fetch(base + '/api/observatories/INVALID/conditions'); assert.equal(invalid.status, 400);
    const missing = await fetch(base + '/api/observatories/missing-v07/conditions'); assert.equal(missing.status, 404);
    const mutation = await fetch(base + '/api/conditions/cache', { method: 'POST' }); assert.equal(mutation.status, 405);
  } finally { if (fixture) { await database.observatory.delete({ where: { id: fixture.id } }); assert.equal(await database.conditionsCache.count({ where: { observatoryId: fixture.id } }), 0); } }
});

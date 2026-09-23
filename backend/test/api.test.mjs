import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { after, before, test } from 'node:test';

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
  assert.ok(rows.some(row => row.slug === 'paranal'));
  assert.ok(rows.some(row => row.slug === 'la-silla'));
  assert.equal(new Set(rows.map(row => row.slug)).size, rows.length);
});

test('detail returns public fields from the database', async () => {
  const response = await fetch(base + '/api/observatories/paranal');
  assert.equal(response.status, 200);
  const row = await response.json();
  assert.equal(row.slug, 'paranal');
  assert.equal(row.country, 'Chile');
  assert.equal(typeof row.latitude, 'number');
  assert.deepEqual(Object.keys(row).sort(), [
    'country', 'description', 'id', 'latitude', 'longitude', 'name', 'officialUrl', 'slug',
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
  for (const path of ['/api/observatories', '/api/observatories/paranal', '/health/database']) {
    const response = await fetch(unavailableBase + path, { signal: AbortSignal.timeout(8000) });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'Database unavailable' });
  }
  const response = await fetch(unavailableBase + '/health');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

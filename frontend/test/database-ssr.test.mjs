import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { test } from 'node:test';
import { database } from '../../backend/dist/database.js';

async function port() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const value = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return value;
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}
async function ready(url, child) {
  for (let i = 0; i < 100; i++) {
    assert.equal(child.exitCode, null, 'Service remains running');
    try { if ((await fetch(url)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Service startup timeout');
}

test('PostgreSQL -> Node backend -> production Astro HTML stays current without rebuild', { timeout: 30000 }, async () => {
  const backendPort = await port();
  const frontendPort = await port();
  const backendUrl = 'http://127.0.0.1:' + backendPort;
  const frontendUrl = 'http://127.0.0.1:' + frontendPort;
  const backend = spawn(process.execPath, ['../backend/dist/server.js'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(backendPort), FRONTEND_ORIGIN: frontendUrl },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const frontend = spawn(process.execPath, ['dist/server/entry.mjs'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(frontendPort), BACKEND_URL: backendUrl },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let fixture;
  const slug = 'v04-runtime-' + process.pid;
  const get = async () => {
    const response = await fetch(frontendUrl + '/observatories/' + slug + '/');
    return { status: response.status, html: await response.text() };
  };
  try {
    await ready(backendUrl + '/health', backend);
    await ready(frontendUrl + '/', frontend);
    assert.equal((await get()).status, 404);
    // This record is created only after the frontend has already been built and started.
    fixture = await database.observatory.create({ data: {
      slug, name: 'New runtime core', country: 'Test', latitude: 1, longitude: 2,
      description: 'New runtime description.', officialUrl: 'https://example.org/',
    } });
    let page = await get();
    assert.equal(page.status, 200);
    assert.match(page.html, /New runtime core/);
    assert.match(page.html, /No observation sources have been added yet/);
    const feed = await database.feed.create({ data: {
      observatoryId: fixture.id, title: 'New runtime feed', provider: 'Test', type: 'external',
      sourceUrl: 'https://example.org/runtime-feed',
    } });
    await database.observatory.update({ where: { id: fixture.id }, data: {
      name: 'Updated runtime core', description: 'Updated runtime description.',
    } });
    page = await get();
    assert.equal(page.status, 200);
    assert.match(page.html, /<title>Updated runtime core/);
    assert.match(page.html, /name="description" content="Updated runtime description/);
    assert.match(page.html, /href="https:\/\/example.org\/runtime-feed"/);
    assert.match(page.html, /New runtime feed/);
    await database.feed.update({ where: { id: feed.id }, data: { enabled: false } });
    assert.match((await get()).html, /No observation sources have been added yet/);
    await database.observatory.delete({ where: { id: fixture.id } });
    fixture = undefined;
    assert.equal((await get()).status, 404);
    await stop(backend);
    assert.equal((await get()).status, 503);
    assert.equal((await fetch(frontendUrl + '/')).status, 200);
  } finally {
    if (fixture) await database.observatory.delete({ where: { id: fixture.id } });
    await Promise.all([stop(frontend), stop(backend)]);
    await database.$disconnect();
  }
});

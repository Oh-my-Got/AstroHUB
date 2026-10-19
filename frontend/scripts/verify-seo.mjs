import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
const root = 'dist/client';
const site = process.argv[2];
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)]);
}
const pages = files(root).filter(path => path.endsWith('index.html'));
assert.ok(pages.length >= 1, 'Home must be built');
assert.ok(!pages.some(path => /[\\/]account[\\/]/.test(path)), 'Private account must never be prerendered');
const titles = new Set();
const routes = [];
for (const path of pages) {
  const html = readFileSync(path, 'utf8');
  const route = '/' + relative(root, path).split(sep).join('/').replace(/index\.html$/, '');
  if (route !== '/account/') routes.push(route);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  assert.ok(title && !titles.has(title), 'Missing or duplicate title: ' + route);
  titles.add(title);
  assert.match(html, /<meta name="description" content="[^"]+"/, route);
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, route);
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  if (route === '/account/') {
    assert.equal(canonical, undefined, 'Unimplemented account destination is noindex');
    assert.match(html, /name="robots" content="noindex, nofollow"/);
  } else if (site) {
    assert.equal(canonical, new URL(route, site).href, route);
    assert.doesNotMatch(html, /name="robots" content="noindex/);
  } else {
    assert.equal(canonical, undefined, route);
    assert.match(html, /name="robots" content="noindex, nofollow"/);
  }
}
const catalogue = readFileSync(join(root, 'index.html'), 'utf8');
for (const id of ['home', 'explore', 'observatories']) assert.ok(catalogue.includes('id="' + id + '"'));
assert.equal((catalogue.match(/id="observatory-catalogue"/g) ?? []).length, 1);
const detailRoutes = [...catalogue.matchAll(/href="(\/observatories\/[^/"]+\/)"/g)].map(match => match[1]);
assert.ok(detailRoutes.length > 0, 'Catalogue must link to runtime details');
assert.ok(routes.every(route => !/^\/observatories\/[^/]+\/$/.test(route)), 'Details must not be prerendered');
routes.push(...new Set(detailRoutes));
const sitemap = readFileSync(join(root, 'sitemap.xml'), 'utf8');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(locations.sort(), site ? routes.map(route => new URL(route, site).href).sort() : []);
const robots = readFileSync(join(root, 'robots.txt'), 'utf8');
if (site) {
  assert.ok(robots.includes('Sitemap: ' + new URL('/sitemap.xml', site).href));
  assert.ok(robots.includes('Allow: /'));
} else {
  assert.ok(robots.includes('Disallow: /'));
  assert.ok(!robots.includes('Sitemap:'));
}
console.log('PASS SEO output: ' + pages.length + ' pages; ' + (site ? 'configured domain' : 'local unindexed build'));

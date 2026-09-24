import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
const root = 'dist';
const site = process.argv[2];
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)]);
}
const pages = files(root).filter(path => path.endsWith('index.html'));
assert.ok(pages.length >= 2, 'Home and catalogue must be built');
const titles = new Set();
const routes = [];
for (const path of pages) {
  const html = readFileSync(path, 'utf8');
  const route = '/' + relative(root, path).split(sep).join('/').replace(/index\.html$/, '');
  routes.push(route);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  assert.ok(title && !titles.has(title), 'Missing or duplicate title: ' + route);
  titles.add(title);
  assert.match(html, /<meta name="description" content="[^"]+"/, route);
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1, route);
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  if (site) {
    assert.equal(canonical, new URL(route, site).href, route);
    assert.doesNotMatch(html, /name="robots" content="noindex/);
  } else {
    assert.equal(canonical, undefined, route);
    assert.match(html, /name="robots" content="noindex, nofollow"/);
  }
}
const catalogue = readFileSync(join(root, 'observatories/index.html'), 'utf8');
assert.match(readFileSync(join(root, 'index.html'), 'utf8'), /href="\/observatories\/"/);
for (const route of routes.filter(route => /^\/observatories\/[^/]+\/$/.test(route))) {
  assert.ok(catalogue.includes('href="' + route + '"'), 'Missing catalogue link: ' + route);
  assert.ok(readFileSync(join(root, route.slice(1), 'index.html'), 'utf8').includes('href="/observatories/"'));
}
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

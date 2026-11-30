import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { validateEditorial, createEditorialRegistry, resolveEditorial, presentCatalogue } from '../src/lib/editorial.ts';
import { normalizeCatalogue, serializeCatalogue } from '../src/lib/catalogue.ts';
import { mapSitesFromSnapshot } from '../src/lib/map-data.ts';

const core = { id: 7, slug: 'sample-site', name: 'Original database name', description: 'Original description', cameraLabel: 'Original camera label', country: 'Chile', latitude: 0, longitude: 0, knownFeedTypes: ['video'] };
const registry = entry => createEditorialRegistry([['sample-site.json', JSON.stringify(entry)]]);

test('all fields are independently optional, including an empty record', () => {
  assert.deepEqual(validateEditorial('sample-site.json', {}), {});
  for (const field of ['displayName', 'description', 'locationDetail', 'cameraLabel', 'streamDescription']) {
    const resolved = resolveEditorial(core, registry({ [field]: 'Editorial value' }));
    assert.equal(resolved[field], 'Editorial value');
    assert.equal(resolved.name, field === 'displayName' ? 'Editorial value' : core.name);
    assert.equal(resolved.description, field === 'description' ? 'Editorial value' : core.description);
    assert.equal(resolved.cameraLabel, field === 'cameraLabel' ? 'Editorial value' : core.cameraLabel);
  }
});

test('missing records preserve existing fallback values without mutating core', () => {
  const before = structuredClone(core);
  const result = resolveEditorial(core, new Map());
  assert.equal(result.name, core.name);
  assert.equal(result.description, core.description);
  assert.equal(result.cameraLabel, core.cameraLabel);
  assert.equal(result.locationDetail, undefined);
  assert.equal(result.streamDescription, undefined);
  assert.deepEqual(core, before);
  const rows = normalizeCatalogue([core]);
  assert.deepEqual(presentCatalogue(rows, new Map()), rows);
  const withoutLabel = { ...core }; delete withoutLabel.cameraLabel;
  assert.equal(resolveEditorial(withoutLabel, registry({ displayName: 'Name only' })).cameraLabel, undefined);
});

test('malformed filenames, objects, fields and supplied empty strings have actionable errors', () => {
  for (const file of ['ALMA.json', '../alma.json', 'bad_slug.json', 'alma.txt', 'a'.repeat(101) + '.json']) {
    assert.throws(() => validateEditorial(file, {}), /filename/);
  }
  for (const input of [null, [], 'text', { summary: 'Unexpected' }, { description: '' }, { displayName: ' ' }, { cameraLabel: null }, { locationDetail: 1 }, { streamDescription: [] }, { review: null }]) {
    assert.throws(() => validateEditorial('sample-site.json', input), /sample-site\.json: /);
  }
  assert.throws(() => createEditorialRegistry([['sample-site.json', '{']]), /sample-site\.json: invalid JSON/);
  assert.throws(() => createEditorialRegistry([['sample-site.json', '{}'], ['sample-site.json', '{}']]), /duplicate/);
});

const reviewed = { description: 'Reviewed prose', review: { reviewedAt: '2026-11-27', sources: [{ url: 'https://example.org/source', title: 'Source title', supports: ['description'] }] } };
test('optional review metadata validates real dates, safe URLs and references to supplied fields', () => {
  assert.deepEqual(validateEditorial('sample-site.json', reviewed), reviewed);
  for (const date of ['', '2026-02-30', '2026-13-01', '2026-11-27T00:00:00Z']) {
    assert.throws(() => validateEditorial('sample-site.json', { ...reviewed, review: { ...reviewed.review, reviewedAt: date } }), /review.reviewedAt/);
  }
  for (const source of [
    { url: 'javascript:alert(1)' }, { url: 'http://example.org/' }, { url: 'https://user:password@example.org/' },
    { title: '' }, { supports: [] }, { supports: ['history'] }, { supports: ['cameraLabel'] }, { supports: ['description', 'description'] }, { extra: 'unknown' },
  ]) {
    assert.throws(() => validateEditorial('sample-site.json', { ...reviewed, review: { ...reviewed.review, sources: [{ ...reviewed.review.sources[0], ...source }] } }), /review.sources\[0\]/);
  }
  for (const review of [{}, { ...reviewed.review, sources: [] }, { ...reviewed.review, extra: true }]) {
    assert.throws(() => validateEditorial('sample-site.json', { description: 'Text', review }), /review/);
  }
});

test('catalogue projection retains core identity and private provenance never enters public snapshots', () => {
  const name = 'Editorial </script><script>alert(1)</script> & name';
  const entry = { ...reviewed, displayName: name, locationDetail: 'Additional location', cameraLabel: 'Custom label' };
  const rows = normalizeCatalogue([core]);
  const [result] = presentCatalogue(rows, registry(entry));
  assert.equal(result.name, core.name);
  assert.equal(result.displayName, name);
  assert.equal(result.id, core.id); assert.equal(result.slug, core.slug);
  assert.equal(result.cameraLabel, 'Custom label');
  assert.equal(result.locationDetail, entry.locationDetail);
  assert.equal(Object.hasOwn(result, 'review'), false); assert.equal(Object.hasOwn(result, 'description'), false);
  const snapshot = serializeCatalogue([result]);
  assert.doesNotMatch(snapshot, /[<>&]|reviewedAt|supports/);
  assert.equal(JSON.parse(snapshot)[0].displayName, name);
  assert.equal(mapSitesFromSnapshot(snapshot)[0].name, name);
  assert.equal(rows[0].cameraLabel, core.cameraLabel);
});

test('Approved ALMA content has no invented review metadata; detail has no site-specific branches', () => {
  const entry = JSON.parse(readFileSync(new URL('../src/content/observatories/alma.json', import.meta.url)));
  validateEditorial('alma.json', entry);
  assert.equal(entry.review, undefined);
  assert.equal(entry.locationDetail, 'Chajnantor Plateau');
  assert.equal(entry.cameraLabel, 'Day & night sky camera');
  const page = readFileSync(new URL('../src/pages/observatories/[slug].astro', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /alma|Chajnantor|isChajnantorCamera/);
});

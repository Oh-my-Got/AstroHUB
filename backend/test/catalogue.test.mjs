import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { catalogueV012 } from '../src/catalogue-v012.ts';
import { catalogueLive, retiredCatalogueSlugs } from '../src/catalogue-live.ts';
import { validateCatalogue, importCatalogue } from '../src/catalogue-import.ts';
import { database } from '../src/database.ts';
import { importV012 } from '../src/catalogue-v012-import.ts';
import { listObservatories } from '../src/observatories.ts';

test('curated catalogue has final-scale distinct sourced entries and consistent embeds', () => {
  assert.equal(catalogueLive.length, 21);
  validateCatalogue(catalogueLive);
  const liveSites = catalogueLive.filter(row => row.feeds.some(feed => feed.type === 'video'));
  assert.equal(liveSites.length, 21);
  assert.ok(catalogueLive.every(row => !retiredCatalogueSlugs.includes(row.slug)));
});

test('invalid imports are rejected before database work', () => {
  for (const mutate of [
    rows => rows.push(structuredClone(rows[0])),
    rows => rows[0].latitude = NaN,
    rows => rows[0].officialUrl = 'https://user:password@example.org/',
    rows => rows[0].feeds.push(structuredClone(rows[0].feeds[0])),
    rows => rows.find(row => row.slug === 'cfht').feeds[0].embedRef = 'mismatched1',
    rows => rows[0].provenance.coordinateNote = '',
  ]) {
    const rows = structuredClone(catalogueV012); mutate(rows);
    assert.throws(() => validateCatalogue(rows));
  }
});

test('PostgreSQL import is repeatable, preserves edits/disabled feeds/favorites and rolls back atomically', async () => {
  const slug = `catalogue-test-${randomUUID()}`;
  const entry = { ...structuredClone(catalogueV012.find(row => row.slug === 'mcdonald')), slug };
  const rollback = new Error('Deliberate test rollback');
  try {
    await assert.rejects(database.$transaction(async tx => {
      const dry = await importCatalogue(tx, [entry]);
      assert.equal(dry.observatoriesToCreate, 1);
      assert.equal(await tx.observatory.count({ where: { slug } }), 0);
      await importCatalogue(tx, [entry], true);
      const site = await tx.observatory.findUniqueOrThrow({ where: { slug }, include: { feeds: true } });
      await tx.observatory.update({ where: { id: site.id }, data: { name: 'Editorial title' } });
      await tx.feed.update({ where: { id: site.feeds[0].id }, data: { enabled: false } });
      const user = await tx.user.create({ data: { email: `${slug}@example.test`, googleSub: slug } });
      await tx.favorite.create({ data: { userId: user.id, observatoryId: site.id } });
      const again = await importCatalogue(tx, [entry], true);
      assert.equal(again.observatoriesToCreate, 0); assert.equal(again.feedsToCreate, 0);
      assert.deepEqual(again.drift, [{ slug, fields: ['name'] }]);
      const kept = await tx.observatory.findUniqueOrThrow({ where: { slug }, include: { feeds: true, favorites: true } });
      assert.equal(kept.id, site.id); assert.equal(kept.name, 'Editorial title');
      assert.equal(kept.feeds.length, 1); assert.equal(kept.feeds[0].enabled, false);
      assert.equal(kept.favorites.length, 1);
      const withoutFeeds = { ...entry, slug: `${slug}-empty`, feeds: [] };
      await importCatalogue(tx, [withoutFeeds], true);
      assert.equal(await tx.feed.count({ where: { observatory: { slug: withoutFeeds.slug } } }), 0);
      const paranal = await tx.observatory.upsert({where:{slug:'paranal'},create:{...entry,feeds:undefined,provenance:undefined,slug:'paranal'},update:{listed:true}});
      await tx.favorite.create({data:{userId:user.id,observatoryId:paranal.id}});
      const {feeds,provenance,...laSilla} = catalogueV012.find(row=>row.slug==='la-silla');
      await tx.observatory.upsert({where:{slug:'la-silla'},create:{...laSilla,latitude:-29.2667,longitude:-70.7},update:{latitude:-29.2667,longitude:-70.7}});
      const approved = await importV012(tx,true);
      assert.equal(approved.retirements,1); assert.equal(approved.coordinateCorrections,1);
      assert.ok(!(await listObservatories(tx)).some(row=>row.slug==='paranal'));
      assert.equal((await tx.observatory.findUnique({where:{slug:'paranal'}})).id,paranal.id);
      assert.equal(await tx.favorite.count({where:{userId:user.id,observatoryId:paranal.id}}),1);
      const repeated = await importV012(tx,true);
      assert.equal(repeated.retirements,0); assert.equal(repeated.coordinateCorrections,0);
      await tx.observatory.update({where:{slug:'la-silla'},data:{latitude:1}});
      await importV012(tx,true);
      assert.equal((await tx.observatory.findUnique({where:{slug:'la-silla'}})).latitude,1);
      throw rollback;
    }, { timeout: 15000 }), error => error === rollback);
    assert.equal(await database.observatory.count({ where: { slug: { startsWith: slug } } }), 0);
  } finally { await database.$disconnect(); }
});

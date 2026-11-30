import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctStarlapland } from '../src/catalogue-starlapland.ts';

function fixture() {
  const feed = { id: 97, provider: 'YouTube', type: 'video', embedRef: 'ccTVAhJU5lg',
    sourceUrl: 'https://www.youtube.com/watch?v=ccTVAhJU5lg', enabled: false, updatedAt: new Date() };
  const site = { id: 67, feeds: [feed] };
  const calls = [];
  const tx = {
    observatory: { async findUnique(args) { assert.deepEqual(args.where, { slug: 'starlapland' }); return site; } },
    feed: { async updateMany({where, data}) {
      assert.equal(where.id, 97); assert.equal(where.observatoryId, 67);
      assert.equal(where.embedRef, 'ccTVAhJU5lg'); assert.equal(where.updatedAt, feed.updatedAt);
      calls.push('update'); Object.assign(feed, data); return {count: 1};
    } },
    streamCache: { async deleteMany(args) { assert.deepEqual(args, {where:{feedId:97}}); calls.push('cache'); } },
  };
  return {tx, site, feed, calls};
}

test('targeted correction is dry by default, preserves IDs/states and repeats without writes', async () => {
  const {tx, feed, calls} = fixture();
  assert.equal((await correctStarlapland(tx)).status, 'pending');
  assert.deepEqual(calls, []);
  assert.equal((await correctStarlapland(tx, true)).status, 'updated');
  assert.equal(feed.id, 97); assert.equal(feed.enabled, false);
  assert.equal(feed.embedRef, 'dnlQtDad6Dk');
  assert.deepEqual(calls, ['update', 'cache']);
  assert.equal((await correctStarlapland(tx, true)).status, 'unchanged');
  assert.deepEqual(calls, ['update', 'cache']);
});

test('identity conflicts and concurrent edits fail closed', async () => {
  for (const mutate of [
    f => f.site.feeds.push({...f.feed, id: 999}),
    f => f.feed.sourceUrl = 'https://www.youtube.com/watch?v=othercamera',
    f => f.site.feeds.length = 0,
    f => f.tx.feed.updateMany = async () => ({count:0}),
  ]) {
    const f=fixture(); mutate(f);
    await assert.rejects(correctStarlapland(f.tx, true));
    assert.deepEqual(f.calls, []);
  }
});

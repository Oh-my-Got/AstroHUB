import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogueLive } from '../src/catalogue-live.ts';
import { validateCatalogue, importCatalogue } from '../src/catalogue-import.ts';

function twitchEntry() {
  const entry = structuredClone(catalogueLive[0]);
  entry.feeds = [{ title: 'Approved Abisko camera', provider: 'Twitch', type: 'video',
    sourceUrl: 'https://www.twitch.tv/lightsoverlapland', embedRef: 'lightsoverlapland',
    provenanceUrl: 'https://www.twitch.tv/lightsoverlapland', mediaPolicy: 'Official provider embed only.' }];
  return entry;
}

test('Twitch channel imports and existing YouTube catalogue validate', () => {
  validateCatalogue([twitchEntry()]);
  validateCatalogue(catalogueLive);
});

test('malformed, unsafe and mismatched Twitch feeds fail before database access', async () => {
  const mutations = [
    f => f.embedRef = 'bad-channel', f => f.embedRef = 'ABCdef',
    f => f.embedRef = 'abc', f => f.embedRef = 'a'.repeat(26),
    f => f.embedRef = null, f => f.sourceUrl = 'https://www.twitch.tv/anotherchannel',
    f => f.sourceUrl = 'http://www.twitch.tv/lightsoverlapland',
    f => f.sourceUrl = 'https://www.twitch.tv.evil.example/lightsoverlapland',
    f => f.sourceUrl = 'https://user:password@www.twitch.tv/lightsoverlapland',
    f => f.sourceUrl += '?redirect=evil', f => f.sourceUrl += '#fragment',
    f => f.sourceUrl = 'https://www.twitch.tv:444/lightsoverlapland',
    f => f.provider = 'YouTube', f => f.provider = 'Unsupported',
    f => f.type = 'image', f => f.type = 'external', f => f.mediaPolicy = '',
  ];
  for (const mutate of mutations) {
    const entry = twitchEntry(); mutate(entry.feeds[0]);
    await assert.rejects(importCatalogue({}, [entry], true));
  }
});

test('YouTube still rejects mismatched IDs and unsupported providers', () => {
  for (const mutate of [f => f.embedRef = 'lightsoverlapland',
    f => f.sourceUrl = 'https://www.youtube.com/watch?v=abcdefghijk',
    f => f.provider = 'Twitch']) {
    const entry = structuredClone(catalogueLive.find(row => row.feeds.some(f => f.provider === 'YouTube')));
    mutate(entry.feeds.find(f => f.provider === 'YouTube'));
    assert.throws(() => validateCatalogue([entry]));
  }
});

test('repeat Twitch import preserves existing observatory and disabled feed identities (mock)', async () => {
  let site, feed;
  const tx = {
    observatory: {
      async findUnique() { return site ?? null; },
      async upsert({ create }) { return site ??= { ...create, id: 123 }; },
    },
    feed: {
      async findUnique() { return feed ?? null; },
      async upsert({ create, update }) {
        assert.deepEqual(update, {});
        return feed ??= { ...create, id: 456, enabled: false };
      },
    },
  };
  const entry = twitchEntry();
  await importCatalogue(tx, [entry], true);
  const again = await importCatalogue(tx, [entry], true);
  assert.equal(again.observatoriesToCreate, 0);
  assert.equal(again.feedsToCreate, 0);
  assert.equal(site.id, 123);
  assert.equal(feed.id, 456);
  assert.equal(feed.enabled, false);
});

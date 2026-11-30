import assert from 'node:assert/strict';
import { test } from 'node:test';
import { supportedPlayer, twitchPlayerUrl } from '../src/lib/player-source.ts';

test('provider-specific references never become arbitrary embed URLs', () => {
  for (const channel of ['lightsoverlapland', 'lightsoverlaplandlive']) {
    assert.ok(supportedPlayer({ type: 'video', provider: 'Twitch', embedRef: channel }));
    const url = new URL(twitchPlayerUrl(channel, new URL('http://localhost:4321/detail/')));
    assert.equal(url.origin, 'https://player.twitch.tv');
    assert.equal(url.searchParams.get('channel'), channel);
    assert.equal(url.searchParams.get('parent'), 'localhost');
    assert.equal(url.searchParams.get('autoplay'), 'false');
    assert.equal(url.searchParams.get('muted'), 'true');
  }
  assert.ok(supportedPlayer({ type: 'video', provider: 'YouTube', embedRef: 'BVKRAzTSnB0' }));
  for (const channel of ['https://evil.example', 'name&parent=evil.example', '', '../channel']) {
    assert.equal(twitchPlayerUrl(channel, new URL('https://site.example')), null);
    assert.equal(supportedPlayer({ type: 'video', provider: 'Twitch', embedRef: channel }), false);
  }
  assert.equal(supportedPlayer({ type: 'video', provider: 'Other', embedRef: 'BVKRAzTSnB0' }), false);
  assert.equal(supportedPlayer({ type: 'external', provider: 'Twitch', embedRef: 'lightsoverlapland' }), false);
});

test('parent follows actual hostname; insecure non-local pages use the source fallback', () => {
  for (const origin of ['http://127.0.0.1:4321', 'http://site.example', 'file:///test.html']) {
    assert.equal(twitchPlayerUrl('lightsoverlapland', new URL(origin)), null);
  }
  const url = new URL(twitchPlayerUrl('lightsoverlapland', new URL('https://preview.example:8443/?parent=evil.example')));
  assert.equal(url.searchParams.get('parent'), 'preview.example');
});

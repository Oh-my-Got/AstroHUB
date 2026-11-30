import type { Feed } from './observatories';
export const recurringPlayer=(feed:Pick<Feed,'provider'|'type'|'embedRef'>)=>feed.provider==='YouTube'&&feed.type==='video'&&
  /^recurring:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(feed.embedRef??'');

export function supportedPlayer(feed: Feed): boolean {
  return feed.type === 'video' && (
    recurringPlayer(feed) ||
    (feed.provider === 'YouTube' && /^[A-Za-z0-9_-]{11}$/.test(feed.embedRef ?? '')) ||
    (feed.provider === 'Twitch' && /^[a-z0-9_]{4,25}$/.test(feed.embedRef ?? ''))
  );
}

export function twitchPlayerUrl(channel: string, page: URL): string | null {
  if (!/^[a-z0-9_]{4,25}$/.test(channel)) return null;
  // Use the actual containing page, never a request-supplied query parameter.
  if (page.protocol !== 'https:' && !(page.protocol === 'http:' && page.hostname === 'localhost')) return null;
  const url = new URL('https://player.twitch.tv/');
  url.search = new URLSearchParams({ channel, parent: page.hostname, autoplay: 'false', muted: 'true' }).toString();
  return url.href;
}

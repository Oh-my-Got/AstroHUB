export const recurringSources = [
  { slug: 'hotel-everest-view-all-sky', channelId: 'UC9X5f7YQk1zbaWGEoBuGvKQ', programme: 'everest' },
  { slug: 'harrow-all-sky', channelId: 'UC9X5f7YQk1zbaWGEoBuGvKQ', programme: 'harrow-night' },
] as const;
export const recurringReference = (slug: string) => `recurring:${slug}`;
export function recurringSource(feed: { provider: string; type: string; embedRef?: string | null }) {
  return feed.provider === 'YouTube' && feed.type === 'video'
    ? recurringSources.find(source => recurringReference(source.slug) === feed.embedRef) : undefined;
}
export const channelDirectory = (channelId: string) => `https://www.youtube.com/channel/${channelId}/streams`;
export function matchesProgramme(programme: string, title: string) {
  const text = title.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').replace(/\bALL SKY\b/g, 'ALLSKY');
  if (/\b(DAY|DAYTIME|AIRCRAFT|AVIATION|AIRPORT|PLANES?|WILDLIFE|PANORAMA|PANORAMIC|SCENIC)\b/.test(text)) return false;
  return programme === 'everest'
    ? /\bHOTEL EVEREST VIEW\b/.test(text) && /\bALLSKY\b/.test(text) && !/\bHARROW\b/.test(text)
    : programme === 'harrow-night' && /\bHARROW\b/.test(text) && /\bALLSKY\b/.test(text) && /\bNIGHT\b/.test(text) && !/\bEVEREST\b/.test(text);
}

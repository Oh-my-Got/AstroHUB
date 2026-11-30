import { database } from './database.ts';
import type { Prisma } from './generated/prisma/client.ts';

// Keep persistence metadata and future private fields outside the public API.
const publicFields = {
  id: true, slug: true, name: true, country: true,
  latitude: true, longitude: true, description: true, officialUrl: true,
} as const;

export async function listObservatories(client: Prisma.TransactionClient = database) {
  const rows = await client.observatory.findMany({
    where: { listed: true },
    select: {
      ...publicFields, cameraLabel: true, preview: true,
      feeds: { where: { enabled: true }, select: { type: true, title: true, provider: true } },
    },
    orderBy: { slug: 'asc' },
  });
  // Aggregate metadata only: no source/player payloads or provider requests.
  return rows.map(({ feeds, ...observatory }) => ({
    ...observatory, sourceSummaries: feeds, knownFeedTypes: [...new Set(feeds.map(feed => feed.type))].sort(),
  })).sort((a, b) => Number(b.knownFeedTypes.includes('video')) - Number(a.knownFeedTypes.includes('video')));
}

export function findObservatory(slug: string) {
  return database.observatory.findUnique({
    where: { slug },
    select: {
      ...publicFields,
      feeds: {
        where: { enabled: true },
        orderBy: { id: 'asc' },
        select: { id: true, title: true, provider: true, type: true, sourceUrl: true, embedRef: true },
      },
    },
  });
}

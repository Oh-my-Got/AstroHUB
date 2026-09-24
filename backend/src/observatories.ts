import { database } from './database.ts';

// Keep persistence metadata and future private fields outside the public API.
const publicFields = {
  id: true, slug: true, name: true, country: true,
  latitude: true, longitude: true, description: true, officialUrl: true,
} as const;

export function listObservatories() {
  return database.observatory.findMany({
    select: publicFields,
    orderBy: { slug: 'asc' },
  });
}

export function findObservatory(slug: string) {
  return database.observatory.findUnique({
    where: { slug },
    select: publicFields,
  });
}

import { database } from './database.ts';
import { Prisma } from './generated/prisma/client.ts';
import { cachedConditions, createConditionsService, type CacheEntry, type SiteCoordinates } from './conditions-service.ts';
import { validWeather } from './conditions-model.ts';
import { fetchOpenMeteo } from './open-meteo.ts';

function project(row: { observatoryId: number; latitude: number; longitude: number; data: unknown; fetchedAt: Date | null; expiresAt: Date | null; retryAt: Date | null; failures: number }): CacheEntry {
  return { ...row, id: row.observatoryId, data: validWeather(row.data) ? row.data : null, failures: row.data && !validWeather(row.data) ? Math.max(1, row.failures) : row.failures };
}
export const conditionsService = createConditionsService({
  async read(id) { const row = await database.conditionsCache.findUnique({ where: { observatoryId: id } }); return row ? project(row) : null; },
  async write({ id, ...entry }) {
    const data = { ...entry, data: entry.data ? entry.data as unknown as Prisma.InputJsonValue : Prisma.DbNull };
    await database.conditionsCache.upsert({ where: { observatoryId: id }, create: { observatoryId: id, ...data }, update: data });
  },
}, fetchOpenMeteo);

/** One public cache batch. This path must never invoke conditionsService/provider. */
export async function readConditionsCache() {
  const rows = await database.observatory.findMany({ select: { id: true, latitude: true, longitude: true, conditions: true }, orderBy: { id: 'asc' } });
  const now = Date.now();
  return Object.fromEntries(rows.map(site => [site.id, cachedConditions(site.conditions ? project(site.conditions) : null, site, now)]));
}
export async function findConditionsSite(slug: string): Promise<SiteCoordinates | null> {
  return database.observatory.findUnique({ where: { slug }, select: { id: true, latitude: true, longitude: true } });
}

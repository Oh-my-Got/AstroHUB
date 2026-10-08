import { emptyConditions, validWeather, publicWeather, validCoordinates, WEATHER_TTL_MS, type Conditions, type Weather } from './conditions-model.ts';
export interface SiteCoordinates { id: number; latitude: number; longitude: number; }
export interface CacheEntry extends SiteCoordinates {
  data: Weather | null;
  fetchedAt: Date | null;
  expiresAt: Date | null;
  retryAt: Date | null;
  failures: number;
}
export interface ConditionsStore {
  read(id: number): Promise<CacheEntry | null>;
  write(entry: CacheEntry): Promise<void>;
}
export function cachedConditions(entry: CacheEntry | null, site: SiteCoordinates, now: number): Conditions {
  if (!entry || entry.latitude !== site.latitude || entry.longitude !== site.longitude) return emptyConditions();
  if (!validWeather(entry.data) || !entry.fetchedAt || !entry.expiresAt ||
      !Number.isFinite(+entry.fetchedAt) || !Number.isFinite(+entry.expiresAt) || +entry.fetchedAt > now || +entry.expiresAt !== +entry.fetchedAt + WEATHER_TTL_MS || Date.parse(entry.data.observedAt) > +entry.fetchedAt + 300000) {
    return emptyConditions(entry.data !== null || entry.failures > 0 ? 'unavailable' : 'unknown');
  }
  return { state: +entry.expiresAt > now ? 'success' : 'stale', data: publicWeather(entry.data),
    fetchedAt: entry.fetchedAt.toISOString(), expiresAt: entry.expiresAt.toISOString() };
}

export function createConditionsService(store: ConditionsStore, provider: (latitude: number, longitude: number) => Promise<Weather>, clock = Date.now) {
  const pending = new Map<number, { latitude: number; longitude: number; task: Promise<Conditions> }>();
  async function load(site: SiteCoordinates): Promise<Conditions> {
    const now = clock();
    const entry = await store.read(site.id);
    const cached = cachedConditions(entry, site, now);
    if (cached.state === 'success') return cached;
    const sameCoordinates = entry && entry.latitude === site.latitude && entry.longitude === site.longitude;
    if (sameCoordinates && entry.retryAt && +entry.retryAt > now) return cached;
    if (!validCoordinates(site.latitude, site.longitude)) return emptyConditions('unavailable');
    try {
      const incoming = await provider(site.latitude, site.longitude);
      if (!validWeather(incoming)) throw new Error('Invalid normalized weather');
      const data = publicWeather(incoming);
      const fetchedAt = new Date(clock());
      const next = { ...site, data, fetchedAt, expiresAt: new Date(+fetchedAt + WEATHER_TTL_MS), retryAt: null, failures: 0 };
      await store.write(next);
      return cachedConditions(next, site, clock());
    } catch {
      const failures = Math.min((sameCoordinates ? entry.failures : 0) + 1, 4);
      const retryAt = new Date(clock() + Math.min(5 * 60_000 * 2 ** (failures - 1), 30 * 60_000));
      // Only validated old data survives; timestamps never become the time of a failed attempt.
      await store.write({ ...site, data: cached.data, fetchedAt: cached.fetchedAt ? new Date(cached.fetchedAt) : null,
        expiresAt: cached.expiresAt ? new Date(cached.expiresAt) : null, retryAt, failures });
      return cached.data ? cached : emptyConditions('unavailable');
    }
  }
  function get(site: SiteCoordinates): Promise<Conditions> {
      const active = pending.get(site.id);
      if (active) {
        if (active.latitude === site.latitude && active.longitude === site.longitude) return active.task;
        return active.task.catch(() => undefined).then(() => get(site));
      }
      const task = load(site).finally(() => { pending.delete(site.id); });
      pending.set(site.id, { latitude: site.latitude, longitude: site.longitude, task });
      return task;
  }
  return { get };
}

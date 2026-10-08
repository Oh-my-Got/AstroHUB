import { WEATHER_TTL_MS } from './conditions-model.ts';
import type { SiteCoordinates } from './conditions-service.ts';

/** Bounded, sequential and fair: subsequent batches continue after the last ID. */
export function createRefreshCycle(readBatch: (after: number, limit: number) => Promise<SiteCoordinates[]>, refresh: (site: SiteCoordinates) => Promise<unknown>) {
  let cursor = 0;
  let pending: Promise<void> | undefined;
  let stopped = false;
  async function run() {
    let sites = await readBatch(cursor, 20);
    if (!sites.length && cursor) { cursor = 0; sites = await readBatch(0, 20); }
    for (const site of sites) {
      if (stopped) break;
      cursor = site.id;
      try { await refresh(site); } catch { console.error('Conditions refresh unavailable.'); }
    }
  }
  return {
    tick() { if (stopped) return Promise.resolve(); return pending ??= run().finally(() => { pending = undefined; }); },
    stop() { stopped = true; return pending ?? Promise.resolve(); },
  };
}
export function startConditionsRefresh(cycle: ReturnType<typeof createRefreshCycle>) {
  const tick = () => { void cycle.tick().catch(() => console.error('Conditions batch unavailable.')); };
  tick();
  const timer = setInterval(tick, WEATHER_TTL_MS);
  timer.unref();
  return () => { clearInterval(timer); return cycle.stop(); };
}

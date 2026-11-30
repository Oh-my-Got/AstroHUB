import { getSecret } from 'astro:env/server';
import { normalizeConditions } from './conditions';
import { normalizeCatalogue, type CatalogueObservatory } from './catalogue';
import { withCatalogueEditorial } from './observatory-editorial';

let snapshot: Promise<CatalogueObservatory[]> | undefined;
async function load(): Promise<CatalogueObservatory[]> {
  try {
    const base = getSecret('BACKEND_URL');
    if (!base) throw new Error();
    const response = await fetch(new URL('/api/observatories', base), {
      signal: AbortSignal.timeout(8000), redirect: 'error', cache: 'no-store',
    });
    if (!response.ok) throw new Error();
    const rows = withCatalogueEditorial(normalizeCatalogue(await response.json()));
    try {
      const cached = await fetch(new URL('/api/conditions/cache', base), { signal: AbortSignal.timeout(2000), redirect: 'error', cache: 'no-store' });
      if (cached.ok) {
        const batch: unknown = await cached.json();
        if (batch && typeof batch === 'object' && !Array.isArray(batch)) {
          for (const row of rows) row.enrichment = normalizeConditions((batch as Record<string, unknown>)[row.id]);
        }
      }
    } catch { /* Optional cache cannot prevent stable catalogue publication. */ }
    return rows;
  } catch {
    throw new Error('Cannot build the public catalogue. Check BACKEND_URL, the backend and PostgreSQL.');
  }
}

/** Home and sitemap consume the same build snapshot. Dev reads stay current. */
export function getBuildCatalogue(): Promise<CatalogueObservatory[]> {
  if (import.meta.env.DEV) return load();
  return snapshot ??= load();
}

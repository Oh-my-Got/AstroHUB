import type {Conditions} from './conditions';
export type FeedType = 'video' | 'image' | 'external';
export interface CatalogueObservatory {
  id: number;
  slug: string;
  name: string;
  location: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  preview: { src: string; alt: string; width: number; height: number } | null;
  knownFeedTypes: FeedType[];
  // Public normalized weather only; no session or live-provider state.
  enrichment: Conditions | null;
}

/** Keep the build snapshot public and minimal; incomplete coordinates never create a false marker. */
export function normalizeCatalogue(value: unknown): CatalogueObservatory[] {
  if (!Array.isArray(value)) throw new Error('Invalid public catalogue');
  const rows = value.map((value: unknown): CatalogueObservatory => {
    if (!value || typeof value !== 'object') throw new Error('Invalid public catalogue');
    const row = value as Record<string, unknown>;
    if (!Number.isSafeInteger(row.id) || Number(row.id) <= 0 ||
        typeof row.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) ||
        typeof row.name !== 'string' || !row.name.trim() ||
        typeof row.country !== 'string' || !row.country.trim() ||
        !Array.isArray(row.knownFeedTypes) || !row.knownFeedTypes.every(type => ['video', 'image', 'external'].includes(type))) {
      throw new Error('Invalid public catalogue');
    }
    const coordinatesValid = typeof row.latitude === 'number' && Number.isFinite(row.latitude) && Math.abs(row.latitude) <= 90 &&
      typeof row.longitude === 'number' && Number.isFinite(row.longitude) && Math.abs(row.longitude) <= 180;
    return {
      id: Number(row.id), slug: row.slug, name: row.name, location: row.country, country: row.country,
      latitude: coordinatesValid ? row.latitude as number : null,
      longitude: coordinatesValid ? row.longitude as number : null,
      // No curated preview/cache exists in persistence yet; don't invent either.
      preview: null, knownFeedTypes: [...new Set(row.knownFeedTypes)] as FeedType[], enrichment: null,
    };
  });
  if (new Set(rows.map(row => row.id)).size !== rows.length || new Set(rows.map(row => row.slug)).size !== rows.length) {
    throw new Error('Duplicate public observatory');
  }
  return rows;
}

export function serializeCatalogue(rows: CatalogueObservatory[]): string {
  // application/json is still parsed as a script element by HTML parsers.
  return JSON.stringify(rows).replace(/[<>&\u2028\u2029]/g, character =>
    '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'));
}

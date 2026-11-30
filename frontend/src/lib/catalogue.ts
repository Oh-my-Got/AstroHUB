import type {Conditions} from './conditions';
export type FeedType = 'video' | 'image' | 'external';
interface CataloguePreview {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  fit?: 'contain';
  credit?: string;
  sourceUrl?: string;
  licenseUrl?: string;
}

export interface CatalogueObservatory {
  id: number;
  slug: string;
  name: string;
  // Optional frontend presentation overrides; name remains the database identity label.
  displayName?: string;
  locationDetail?: string;
  location: string;
  country: string;
  latitude: number | null;
  longitude: number | null;
  preview: CataloguePreview | null;
  cameraLabel?: string;
  knownFeedTypes: FeedType[];
  sourceSummaries?: Array<{title:string;provider:string;type:FeedType}>;
  // Public normalized weather only; no session or live-provider state.
  enrichment: Conditions | null;
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizePreview(value: unknown): CataloguePreview | null {
  if (!value || typeof value !== 'object') return null;
  const { src, alt, credit, sourceUrl, licenseUrl, fit } = value as Record<string, unknown>;
  if (!isHttpsUrl(src) || !isHttpsUrl(sourceUrl) || (licenseUrl !== undefined && !isHttpsUrl(licenseUrl)) ||
      typeof alt !== 'string' || !alt.trim() || (credit !== undefined && (typeof credit !== 'string' || !credit.trim())) || (fit !== undefined && fit !== 'contain')) return null;
  return { src, alt, ...(credit ? {credit} : {}), sourceUrl, ...(licenseUrl ? {licenseUrl} : {}), ...(fit ? {fit} : {}) };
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
      ...(typeof row.cameraLabel === 'string' && row.cameraLabel.trim() ? { cameraLabel: row.cameraLabel.trim() } : {}),
      sourceSummaries: Array.isArray(row.sourceSummaries)?row.sourceSummaries.flatMap(source=>{
        if(!source||typeof source!=='object'||typeof source.title!=='string'||typeof source.provider!=='string'||!['video','image','external'].includes(source.type))return [];
        return [{title:source.title,provider:source.provider,type:source.type as FeedType}];
      }):[],
      preview: normalizePreview(row.preview), knownFeedTypes: [...new Set(row.knownFeedTypes)] as FeedType[], enrichment: null,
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

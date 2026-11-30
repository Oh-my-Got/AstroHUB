import type { CatalogueObservatory } from './catalogue.ts';

export type ObservatoryEditorial = {
  displayName?: string;
  description?: string;
  locationDetail?: string;
  cameraLabel?: string;
  streamDescription?: string;
  review?: {
    reviewedAt: string;
    sources: Array<{ url: string; title: string; supports: string[] }>;
  };
};

export type EditorialRegistry = ReadonlyMap<string, ObservatoryEditorial>;
const presentationFields = ['displayName', 'description', 'locationDetail', 'cameraLabel', 'streamDescription'] as const;

/** Data-only validation, shared by the build loader and the standalone CLI. */
export function validateEditorial(filename: string, value: unknown): ObservatoryEditorial {
  const fail = (field: string, message: string): never => { throw new Error(`${filename}: ${field}: ${message}`); };
  const object = (input: unknown, field: string): Record<string, unknown> => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(field, 'expected an object');
    return input as Record<string, unknown>;
  };
  const text = (input: unknown, field: string) => {
    if (typeof input !== 'string' || !input.trim()) fail(field, 'expected a non-empty string; omit absent fields');
  };
  const allowed = (input: Record<string, unknown>, fields: readonly string[], path: string) => {
    for (const key of Object.keys(input)) if (!fields.includes(key)) fail(`${path}${key}`, 'unknown field');
  };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(filename) || filename.length > 105) {
    fail('filename', 'use an existing lowercase observatory slug followed by .json (slug maximum 100 characters)');
  }
  const record = object(value, 'record');
  allowed(record, [...presentationFields, 'review'], '');
  for (const field of presentationFields) if (Object.hasOwn(record, field)) text(record[field], field);
  if (Object.hasOwn(record, 'review')) {
    const review = object(record.review, 'review');
    allowed(review, ['reviewedAt', 'sources'], 'review.');
    if (typeof review.reviewedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedAt) ||
        !Number.isFinite(Date.parse(review.reviewedAt)) || new Date(review.reviewedAt).toISOString().slice(0, 10) !== review.reviewedAt) {
      fail('review.reviewedAt', 'expected a real YYYY-MM-DD calendar date');
    }
    if (!Array.isArray(review.sources) || !review.sources.length) fail('review.sources', 'expected a non-empty source array');
    (review.sources as unknown[]).forEach((input, index) => {
      const path = `review.sources[${index}]`;
      const source = object(input, path);
      allowed(source, ['url', 'title', 'supports'], `${path}.`);
      text(source.title, `${path}.title`);
      text(source.url, `${path}.url`);
      try {
        const url = new URL(source.url as string);
        if (source.url !== (source.url as string).trim() || url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) throw new Error();
      } catch { fail(`${path}.url`, 'expected a public HTTPS URL without credentials'); }
      if (!Array.isArray(source.supports) || !source.supports.length) fail(`${path}.supports`, 'expected a non-empty array of supplied presentation field names');
      const supports = source.supports as unknown[];
      for (const field of supports) {
        if (typeof field !== 'string' || !presentationFields.includes(field as typeof presentationFields[number]) || !Object.hasOwn(record, field)) {
          fail(`${path}.supports`, 'each reference must name a supplied presentation field');
        }
      }
      if (new Set(supports).size !== supports.length) fail(`${path}.supports`, 'duplicate field reference');
    });
  }
  return record as ObservatoryEditorial;
}

export function createEditorialRegistry(files: Iterable<readonly [string, string]>): EditorialRegistry {
  const registry = new Map<string, ObservatoryEditorial>();
  for (const [filename, raw] of files) {
    let value: unknown;
    try { value = JSON.parse(raw); } catch { throw new Error(`${filename}: invalid JSON; check quotes, commas and braces`); }
    const entry = validateEditorial(filename, value);
    const slug = filename.slice(0, -5);
    if (registry.has(slug)) throw new Error(`${filename}: duplicate observatory slug`);
    registry.set(slug, entry);
  }
  return registry;
}

/** Presentation only: never changes the core object or carries provenance into the UI. */
export function resolveEditorial(core: { slug: string; name: string; description?: string; cameraLabel?: string }, registry: EditorialRegistry) {
  const entry = registry.get(core.slug);
  return {
    name: entry?.displayName ?? core.name,
    displayName: entry?.displayName,
    description: entry?.description ?? core.description,
    locationDetail: entry?.locationDetail,
    cameraLabel: entry?.cameraLabel ?? core.cameraLabel,
    streamDescription: entry?.streamDescription,
  };
}

/** Resolve once on the server; the map receives the same public presentation as cards. */
export function presentCatalogue(rows: CatalogueObservatory[], registry: EditorialRegistry): CatalogueObservatory[] {
  return rows.map(row => {
    const presentation = resolveEditorial(row, registry);
    return {
      ...row,
      ...(presentation.displayName !== undefined ? { displayName: presentation.displayName } : {}),
      ...(presentation.locationDetail !== undefined ? { locationDetail: presentation.locationDetail } : {}),
      ...(presentation.cameraLabel !== undefined ? { cameraLabel: presentation.cameraLabel } : {}),
    };
  });
}

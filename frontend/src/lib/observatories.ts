export interface Observatory {
  id: number;
  slug: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  description: string;
  officialUrl: string;
}

function isObservatory(value: unknown): value is Observatory {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  if (!Number.isInteger(item.id) ||
      typeof item.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) ||
      typeof item.name !== 'string' || typeof item.country !== 'string' ||
      typeof item.description !== 'string' || typeof item.officialUrl !== 'string' ||
      typeof item.latitude !== 'number' || !Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90 ||
      typeof item.longitude !== 'number' || !Number.isFinite(item.longitude) || Math.abs(item.longitude) > 180) return false;
  try {
    return ['https:', 'http:'].includes(new URL(item.officialUrl).protocol);
  } catch {
    return false;
  }
}

// Called only by Astro frontmatter at build/dev render time; no database access here.
export async function getObservatories(): Promise<Observatory[]> {
  try {
    const base = import.meta.env.BACKEND_URL;
    if (!base) throw new Error();
    const response = await fetch(new URL('/api/observatories', base), {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error();
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(isObservatory)) throw new Error();
    return data;
  } catch {
    throw new Error('Cannot load observatories from the backend. Check BACKEND_URL, the backend, and PostgreSQL.');
  }
}

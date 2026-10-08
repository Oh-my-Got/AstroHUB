import { getSecret } from 'astro:env/server';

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

export interface Feed {
  id: number;
  title: string;
  provider: string;
  type: 'video' | 'image' | 'external';
  sourceUrl: string;
  embedRef?: string | null;
}

export interface ObservatoryDetail extends Observatory {
  feeds: Feed[];
}

function isPublicUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value !== value.trim()) return false;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

function isFeed(value: unknown): value is Feed {
  if (!value || typeof value !== 'object') return false;
  const feed = value as Record<string, unknown>;
  return Number.isSafeInteger(feed.id) && Number(feed.id) > 0 &&
    typeof feed.title === 'string' && !!feed.title.trim() &&
    typeof feed.provider === 'string' && !!feed.provider.trim() &&
    typeof feed.type === 'string' && ['video', 'image', 'external'].includes(feed.type) &&
    isPublicUrl(feed.sourceUrl) &&
    (feed.embedRef == null || typeof feed.embedRef === 'string');
}

function isObservatory(value: unknown): value is Observatory {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  if (!Number.isSafeInteger(item.id) || Number(item.id) <= 0 ||
      typeof item.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug) ||
      typeof item.name !== 'string' || typeof item.country !== 'string' ||
      typeof item.description !== 'string' || typeof item.officialUrl !== 'string' ||
      typeof item.latitude !== 'number' || !Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90 ||
      typeof item.longitude !== 'number' || !Number.isFinite(item.longitude) || Math.abs(item.longitude) > 180) return false;
  return isPublicUrl(item.officialUrl);
}

export type ObservatoryResult =
  | { status: 200; observatory: ObservatoryDetail }
  | { status: 404 | 503 };

export async function getObservatory(slug: string | undefined): Promise<ObservatoryResult> {
  if (!slug || slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { status: 404 };
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<ObservatoryResult>(resolve => {
    timer = setTimeout(() => {
      resolve({ status: 503 });
      controller.abort();
    }, 8000);
  });
  async function load(): Promise<ObservatoryResult> {
    try {
      const base = getSecret('BACKEND_URL');
      if (!base) return { status: 503 };
      const response = await fetch(new URL('/api/observatories/' + slug, base), {
        signal: controller.signal,
        cache: 'no-store',
        redirect: 'error',
      });
      if (response.status === 404) return { status: 404 };
      if (!response.ok) return { status: 503 };
      const data: unknown = await response.json();
      if (!isObservatory(data) || !('feeds' in data) || !Array.isArray(data.feeds) ||
          !data.feeds.every(isFeed) || new Set(data.feeds.map(feed => feed.id)).size !== data.feeds.length ||
          data.slug !== slug ||
          !data.name.trim() || !data.country.trim() || !data.description.trim()) {
        return { status: 503 };
      }
      return { status: 200, observatory: data as ObservatoryDetail };
    } catch {
      return { status: 503 };
    }
  }
  try {
    // Bound both headers and body parsing; abort also releases the upstream request.
    return await Promise.race([load(), deadline]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

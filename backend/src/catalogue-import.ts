import { isDeepStrictEqual } from 'node:util';
import {recurringSource,channelDirectory} from './recurring-sources.ts';
import type { Prisma } from './generated/prisma/client.ts';

export type CatalogueEntry = {
  slug: string; name: string; country: string; latitude: number; longitude: number;
  description: string; officialUrl: string;
  cameraLabel?: string;
  preview?: { src: string; alt: string; credit?: string; sourceUrl: string; licenseUrl?: string; fit?: 'contain' };
  provenance: { coordinateSource: string; coordinateNote: string; reviewedAt: string; textPolicy: string; mediaPolicy: string };
  feeds: Array<{ title: string; provider: string; type: 'external' | 'video'; sourceUrl: string;
    embedRef: string | null; provenanceUrl: string; mediaPolicy?: string }>;
};

function publicUrl(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.'))
    throw new Error('Catalogue URLs must be public HTTPS URLs without credentials.');
}

export function validateCatalogue(entries: CatalogueEntry[]) {
  const slugs = new Set<string>();
  for (const entry of entries) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug) || entry.slug.length > 100 || slugs.has(entry.slug))
      throw new Error('Invalid or duplicate catalogue slug.');
    slugs.add(entry.slug);
    for (const [text, max] of [[entry.name, 200], [entry.country, 100], [entry.description, 10000]] as const)
      if (!text.trim() || text.length > max) throw new Error('Invalid catalogue text.');
    if (!Number.isFinite(entry.latitude) || Math.abs(entry.latitude) > 90 ||
        !Number.isFinite(entry.longitude) || Math.abs(entry.longitude) > 180) throw new Error('Invalid catalogue coordinates.');
    publicUrl(entry.officialUrl); publicUrl(entry.provenance.coordinateSource);
    if (entry.cameraLabel !== undefined && !entry.cameraLabel.trim()) throw new Error('Invalid camera label.');
    if (entry.preview) {
      publicUrl(entry.preview.src);
      publicUrl(entry.preview.sourceUrl);
      if (entry.preview.licenseUrl) publicUrl(entry.preview.licenseUrl);
      if (!entry.preview.alt.trim() || (entry.preview.credit !== undefined && !entry.preview.credit.trim()) || (entry.preview.fit !== undefined && entry.preview.fit !== 'contain')) throw new Error('Invalid preview text.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.provenance.reviewedAt) ||
        !entry.provenance.coordinateNote || !entry.provenance.textPolicy || !entry.provenance.mediaPolicy)
      throw new Error('Missing catalogue provenance.');
    const urls = new Set<string>();
    for (const feed of entry.feeds) {
      publicUrl(feed.sourceUrl); publicUrl(feed.provenanceUrl);
      if (urls.has(feed.sourceUrl)) throw new Error('Duplicate source within observatory.');
      urls.add(feed.sourceUrl);
      if (!feed.title.trim() || feed.title.length > 200 || !feed.provider.trim() || feed.provider.length > 100)
        throw new Error('Invalid source text.');
      if (feed.type === 'video') {
        const url = new URL(feed.sourceUrl);
        const recurring = recurringSource(feed);
        if (recurring) {
          if (entry.slug !== recurring.slug || feed.sourceUrl !== channelDirectory(recurring.channelId) || !feed.mediaPolicy)
            throw new Error('Invalid recurring YouTube source.');
        } else if (feed.provider === 'Twitch') {
          if (!feed.embedRef || !/^[a-z0-9_]{4,25}$/.test(feed.embedRef) ||
              feed.sourceUrl !== `https://www.twitch.tv/${feed.embedRef}` || !feed.mediaPolicy)
            throw new Error('Invalid Twitch source or missing usage policy.');
        } else if (feed.provider !== 'YouTube' || !feed.embedRef || !/^[A-Za-z0-9_-]{11}$/.test(feed.embedRef) ||
            url.hostname !== 'www.youtube.com' || url.pathname !== '/watch' || url.searchParams.get('v') !== feed.embedRef || !feed.mediaPolicy)
          throw new Error('Invalid YouTube source or missing usage policy.');
      } else if (feed.type !== 'external' || feed.embedRef !== null) throw new Error('Invalid external source.');
    }
  }
}

// Caller supplies one transaction for the entire catalogue. No updates/deletes:
// stable IDs, disabled sources, editorial changes and favorite relations survive.
export async function importCatalogue(transaction: Prisma.TransactionClient, entries: CatalogueEntry[], apply = false) {
  validateCatalogue(entries);
  const report = { mode: apply ? 'apply' : 'dry-run', observatoriesToCreate: 0, feedsToCreate: 0,
    preserved: 0, drift: [] as Array<{ slug: string; fields: string[] }> };
  for (const { provenance: _provenance, feeds, ...core } of entries) {
    let existing = await transaction.observatory.findUnique({ where: { slug: core.slug } });
    if (!existing) report.observatoriesToCreate++;
    else {
      report.preserved++;
      const fields = (Object.keys(core) as Array<keyof typeof core>).filter(key => !isDeepStrictEqual(core[key], existing![key]));
      if (fields.length) report.drift.push({ slug: core.slug, fields });
    }
    if (apply) existing = await transaction.observatory.upsert({ where: { slug: core.slug }, create: core, update: {} });
    for (const { provenanceUrl: _source, mediaPolicy: _policy, ...feed } of feeds) {
      const known = existing && await transaction.feed.findUnique({
        where: { observatoryId_sourceUrl: { observatoryId: existing.id, sourceUrl: feed.sourceUrl } },
      });
      if (!known) report.feedsToCreate++;
      if (apply && existing) await transaction.feed.upsert({
        where: { observatoryId_sourceUrl: { observatoryId: existing.id, sourceUrl: feed.sourceUrl } },
        create: { ...feed, observatoryId: existing.id }, update: {},
      });
    }
  }
  return report;
}

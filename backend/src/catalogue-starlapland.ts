import type { Prisma } from './generated/prisma/client.ts';
import { catalogueLive } from './catalogue-live.ts';
import { validateCatalogue } from './catalogue-import.ts';

// Official live page and YouTube Data API verified 2026-11-29.
// Run inside one caller-owned transaction. Never adds or retires catalogue rows.
export async function correctStarlapland(tx: Prisma.TransactionClient, apply = false) {
  const entry = catalogueLive.find(row => row.slug === 'starlapland')!;
  validateCatalogue([entry]);
  const target = entry.feeds.find(feed => feed.provider === 'YouTube' && feed.type === 'video')!;
  const oldRef = 'ccTVAhJU5lg';
  const oldUrl = `https://www.youtube.com/watch?v=${oldRef}`;
  const site = await tx.observatory.findUnique({ where: { slug: entry.slug }, include: { feeds: true } });
  if (!site) throw new Error('Starlapland identity missing; refusing to create a replacement.');
  const candidates = site.feeds.filter(feed => feed.provider === 'YouTube' && feed.type === 'video' &&
    (feed.embedRef === oldRef || feed.embedRef === target.embedRef));
  if (candidates.length !== 1) throw new Error('Starlapland feed identity conflict.');
  const feed = candidates[0];
  if (feed.embedRef === target.embedRef && feed.sourceUrl === target.sourceUrl)
    return { mode: apply ? 'apply' : 'dry-run', status: 'unchanged', observatoryId: site.id, feedId: feed.id };
  if (feed.embedRef !== oldRef || feed.sourceUrl !== oldUrl)
    throw new Error('Starlapland feed changed; review required.');
  if (apply) {
    const updated = await tx.feed.updateMany({
      where: { id: feed.id, observatoryId: site.id, provider: 'YouTube', type: 'video',
        embedRef: oldRef, sourceUrl: oldUrl, updatedAt: feed.updatedAt },
      data: { embedRef: target.embedRef, sourceUrl: target.sourceUrl },
    });
    if (updated.count !== 1) throw new Error('Concurrent Starlapland change; transaction must roll back.');
    await tx.streamCache.deleteMany({ where: { feedId: feed.id } });
  }
  return { mode: apply ? 'apply' : 'dry-run', status: apply ? 'updated' : 'pending',
    observatoryId: site.id, feedId: feed.id, before: oldRef, after: target.embedRef };
}

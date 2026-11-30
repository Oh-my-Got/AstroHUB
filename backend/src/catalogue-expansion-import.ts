import type { Prisma } from './generated/prisma/client.ts';
import { catalogueExpansion } from './catalogue-expansion.ts';
import { importCatalogue, validateCatalogue, type CatalogueEntry } from './catalogue-import.ts';
import {recurringSource} from './recurring-sources.ts';

// Caller owns one transaction. This path never retires, relists, deletes or edits
// existing records. Conflicts require review, not a guess based on shared operators.
export async function importExpansion(tx: Prisma.TransactionClient, apply = false) {
  return importTargetedCatalogue(tx,catalogueExpansion,apply);
}
export async function importTargetedCatalogue(tx: Prisma.TransactionClient, entries:CatalogueEntry[], apply = false) {
  validateCatalogue(entries);
  const inventory = await tx.observatory.findMany({ include: { feeds: true } });
  for (const entry of entries) {
    const video = entry.feeds.find(feed => feed.type === 'video')!;
    const existing = inventory.find(row => row.slug === entry.slug);
    const conflict = inventory.find(row => row.slug !== entry.slug &&
      (row.name.toLowerCase() === entry.name.toLowerCase() || row.feeds.some(feed =>
        feed.type === 'video' && ((!recurringSource(video)&&feed.sourceUrl === video.sourceUrl) ||
          (feed.provider === video.provider && feed.embedRef === video.embedRef)))));
    if (conflict) throw new Error(`Expansion identity conflict: ${entry.slug} / ${conflict.slug}`);
    if (existing) {
      if (!existing.listed || existing.country !== entry.country ||
          existing.latitude !== entry.latitude || existing.longitude !== entry.longitude)
        throw new Error(`Expansion site needs review: ${entry.slug}`);
      const known = existing.feeds.filter(feed => feed.type === 'video');
      if (known.length !== 1 || !known[0].enabled || known[0].provider !== video.provider ||
          known[0].sourceUrl !== video.sourceUrl || known[0].embedRef !== video.embedRef)
        throw new Error(`Expansion feed needs review: ${entry.slug}`);
    }
  }
  return importCatalogue(tx, entries, apply);
}

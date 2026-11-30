import type { Prisma } from './generated/prisma/client.ts';
import { importCatalogue } from './catalogue-import.ts';
import { catalogueLive, retiredCatalogueSlugs } from './catalogue-live.ts';

export async function importLiveCatalogue(transaction: Prisma.TransactionClient, apply = false) {
  const report = await importCatalogue(transaction, catalogueLive, apply);
  const retirement = { slug: { in: retiredCatalogueSlugs }, listed: true };
  const relisting = { slug: { in: catalogueLive.map(({ slug }) => slug) }, listed: false };
  const retirements = await transaction.observatory.count({ where: retirement });
  const relistings = await transaction.observatory.count({ where: relisting });
  if (apply) {
    await transaction.observatory.updateMany({ where: retirement, data: { listed: false } });
    await transaction.observatory.updateMany({ where: relisting, data: { listed: true } });
  }
  return { ...report, retirements, relistings };
}

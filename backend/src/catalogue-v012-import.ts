import type { Prisma } from './generated/prisma/client.ts';
import { catalogueV012 } from './catalogue-v012.ts';
import { importCatalogue } from './catalogue-import.ts';

/** Apply V0.12 catalogue changes without deleting sites or overwriting editorial content. */
export async function importV012(transaction: Prisma.TransactionClient, apply = false) {
  const report = await importCatalogue(transaction, catalogueV012, apply);
  const retirement = { slug: 'paranal', listed: true };
  const correction = { slug: 'la-silla', latitude: -29.2667, longitude: -70.7 };
  const retirements = await transaction.observatory.count({ where: retirement });
  const coordinateCorrections = await transaction.observatory.count({ where: correction });
  if (apply) {
    await transaction.observatory.updateMany({ where: retirement, data: { listed: false } });
    await transaction.observatory.updateMany({ where: correction, data: { latitude: -29.25, longitude: -70.7333 } });
  }
  return { ...report, retirements, coordinateCorrections };
}

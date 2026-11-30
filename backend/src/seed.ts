import { database } from './database.ts';
import { importLiveCatalogue } from './catalogue-live-import.ts';

try {
  const report = await database.$transaction(transaction => importLiveCatalogue(transaction, true), { timeout: 15000 });
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('Catalogue seed failed; no partial import was committed. Check migrations and database configuration.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

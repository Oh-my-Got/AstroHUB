import { database } from './database.ts';
import { importV012 } from './catalogue-v012-import.ts';

try {
  const report = await database.$transaction(transaction => importV012(transaction, true), { timeout: 15000 });
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('Catalogue seed failed; no partial import was committed. Check migrations and database configuration.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

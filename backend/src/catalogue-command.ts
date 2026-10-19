import { database } from './database.ts';
import { importV012 } from './catalogue-v012-import.ts';

try {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--apply') || args.length > 1) throw new Error('Invalid arguments');
  const report = await database.$transaction(transaction => importV012(transaction, args.includes('--apply')), { timeout: 15000 });
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('Catalogue operation failed. Check the data, arguments and database; no partial import was committed.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

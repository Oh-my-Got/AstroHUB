import { database } from './database.ts';
import { importLiveCatalogue } from './catalogue-live-import.ts';
import { correctStarlapland } from './catalogue-starlapland.ts';
import { importExpansion, importTargetedCatalogue } from './catalogue-expansion-import.ts';
import { catalogueRecurring } from './catalogue-recurring.ts';

try {
  const args = process.argv.slice(2);
  if (args.some(arg => !['--apply', '--starlapland', '--expansion','--recurring'].includes(arg)) || new Set(args).size !== args.length ||
      args.filter(arg=>['--starlapland','--expansion','--recurring'].includes(arg)).length>1) throw new Error('Invalid arguments');
  const operation = args.includes('--recurring') ? (tx:Parameters<typeof importExpansion>[0],apply:boolean)=>importTargetedCatalogue(tx,catalogueRecurring,apply)
    : args.includes('--expansion') ? importExpansion : args.includes('--starlapland') ? correctStarlapland : importLiveCatalogue;
  const report = await database.$transaction(async transaction => await operation(transaction, args.includes('--apply')), {
    timeout: 15000, ...((args.includes('--expansion')||args.includes('--recurring')) ? { isolationLevel: 'Serializable' as const } : {}),
  });
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('Catalogue operation failed. Check the data, arguments and database; no partial import was committed.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

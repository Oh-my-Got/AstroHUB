import { readdirSync, readFileSync } from 'node:fs';
import { createEditorialRegistry } from '../src/lib/editorial.ts';

try {
  const directory = new URL('../src/content/observatories/', import.meta.url);
  const files = readdirSync(directory, { withFileTypes: true });
  for (const file of files) {
    if (!file.isFile() || !file.name.endsWith('.json')) throw new Error(`${file.name}: editorial directory accepts only slug.json files`);
  }
  const registry = createEditorialRegistry(files.map(file => [file.name, readFileSync(new URL(file.name, directory), 'utf8')]));
  console.log(`Validated ${registry.size} editorial record(s). Catalogue membership is a separate read-only review.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Editorial validation failed');
  process.exitCode = 1;
}

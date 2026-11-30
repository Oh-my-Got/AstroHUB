import { createEditorialRegistry, presentCatalogue, resolveEditorial } from './editorial';
import type { CatalogueObservatory } from './catalogue';

// Server/build imports only. Neither raw editorial files nor review metadata go to islands.
const files = import.meta.glob<string>('../content/observatories/*.json', { eager: true, query: '?raw', import: 'default' });
const registry = createEditorialRegistry(Object.entries(files).map(([path, raw]) => [path.split('/').at(-1)!, raw]));

export const resolveObservatoryEditorial = (core: Parameters<typeof resolveEditorial>[0]) => resolveEditorial(core, registry);
export const withCatalogueEditorial = (rows: CatalogueObservatory[]) => presentCatalogue(rows, registry);

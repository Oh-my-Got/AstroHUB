import { database } from './database.ts';

// Small development seed, not the final observatory/provider selection.
// Sources and approximate coordinate precision are recorded in docs/SEED_DATA.md.
const observatories = [
  {
    slug: 'paranal', name: 'Paranal Observatory', country: 'Chile',
    latitude: -24.6667, longitude: -70.4167,
    description: 'An ESO observatory on Cerro Paranal in the Atacama Desert of northern Chile.',
    officialUrl: 'https://www.eso.org/public/teles-instr/paranal-observatory/',
  },
  {
    slug: 'la-silla', name: 'La Silla Observatory', country: 'Chile',
    latitude: -29.2667, longitude: -70.7,
    description: 'An ESO observatory in Chile, north of Santiago, on the edge of the Atacama Desert.',
    officialUrl: 'https://www.eso.org/public/teles-instr/lasilla/',
  },
];

try {
  await database.$transaction(observatories.map(observatory =>
    database.observatory.upsert({
      where: { slug: observatory.slug },
      create: observatory,
      update: {},
    }),
  ));
  console.log('Development seed ready: paranal, la-silla. Existing records preserved.');
} catch {
  console.error('Seed failed. Check the database connection and applied migrations.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

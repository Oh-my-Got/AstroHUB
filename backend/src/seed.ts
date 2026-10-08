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

// Official source pages only: no request to a provider and no assertion of live status.
const feeds = [
  { slug: 'paranal', title: 'Paranal webcam views', provider: 'ESO', type: 'external' as const,
    sourceUrl: 'https://www.eso.org/public/outreach/webcams/#paranal' },
  { slug: 'la-silla', title: 'La Silla night camera', provider: 'ESO', type: 'external' as const,
    sourceUrl: 'https://www.eso.org/public/outreach/webcams/#lasilla' },
  { slug: 'la-silla', title: 'Danish 1.54-metre telescope all-sky camera', provider: 'ASU / ESO', type: 'external' as const,
    sourceUrl: 'https://allsky-dk154.asu.cas.cz/' },
];

try {
  await database.$transaction(observatories.map(observatory =>
    database.observatory.upsert({
      where: { slug: observatory.slug },
      create: observatory,
      update: {},
    }),
  ));
  await database.$transaction(async transaction => {
    for (const { slug, ...feed } of feeds) {
      const observatory = await transaction.observatory.findUniqueOrThrow({ where: { slug } });
      await transaction.feed.upsert({
        where: { observatoryId_sourceUrl: { observatoryId: observatory.id, sourceUrl: feed.sourceUrl } },
        create: { ...feed, observatoryId: observatory.id },
        update: {},
      });
    }
  });
  console.log('Development seed ready: paranal, la-silla and known source links. Existing records preserved.');
} catch {
  console.error('Seed failed. Check the database connection and applied migrations.');
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}

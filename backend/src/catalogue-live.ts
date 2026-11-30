import { cataloguePreviews } from './catalogue-previews.ts';
import type { CatalogueEntry } from './catalogue-import.ts';
import { catalogueV012 } from './catalogue-v012.ts';
import { catalogueExpansion } from './catalogue-expansion.ts';
import { catalogueRecurring } from './catalogue-recurring.ts';

type LiveSite = Omit<CatalogueEntry, 'provenance' | 'feeds'> & {
  coordinateSource: string;
  coordinateNote: string;
  videoId: string;
  feedTitle: string;
  publisher: string;
  sourcePage: string;
};

const liveSites: LiveSite[] = [
  {
    slug: 'alma', name: 'ALMA Observatory', country: 'Chile',
    latitude: -23.02319, longitude: -67.75464,
    description: "Five kilometres up in the Chilean Andes, ALMA's 66 radio dishes work together as one telescope. Just a year after the observatory officially opened in 2013, ALMA revealed dark gaps in the dust around a young star. The gaps may be trails carved by newborn planets as they circle the star.",
    cameraLabel: 'Observatory site webcam',
    preview: {
      src: 'https://cdn.eso.org/images/screen/potw2540a.jpg',
      alt: 'ALMA radio dishes on the Chajnantor Plateau beneath the Licancabur volcano',
      credit: 'Y. Villalon/ESO',
      sourceUrl: 'https://www.eso.org/public/images/potw2540a/',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    officialUrl: 'https://www.almaobservatory.org/en/home/',
    coordinateSource: 'https://www.almaobservatory.org/en/home/',
    coordinateNote: 'Array Operations Site (AOS) coordinates published by ALMA.',
    videoId: 'BVKRAzTSnB0', feedTitle: 'Live from Chajnantor', publisher: 'ALMA Observatory',
    sourcePage: 'https://www.almaobservatory.org/en/live-from-chajnantor/',
  },
  {
    slug: 'starlapland', name: 'Starlapland Sky Camera, Sodankylä', country: 'Finland',
    latitude: 67.41492, longitude: 26.59067,
    description: 'A year-round sky camera looking for northern lights from Sodankylä in Finnish Lapland. The map and weather use an approximate location in Sodankylä.',
    officialUrl: 'https://www.starlapland.fi/live/',
    coordinateSource: 'https://carta.fi/p/sodankyla',
    coordinateNote: 'Approximate town coordinates for the Sodankylä camera identified by Starlapland.',
    videoId: 'dnlQtDad6Dk', feedTitle: 'Sodankylä aurora camera', publisher: 'Starlapland',
    sourcePage: 'https://www.starlapland.fi/live/',
  },
  {
    slug: 'northumberland-astro', name: 'Northumberland Astro Meteor Camera, Embleton', country: 'United Kingdom',
    latitude: 55.49528, longitude: -1.63556,
    description: 'An amateur meteor camera in Embleton on the Northumberland coast. It looks southeast across a wide area of sky. The map and weather use an approximate village location.',
    officialUrl: 'https://northumberland-astro.space/sky-cameras/',
    coordinateSource: 'https://communities.northumberland.gov.uk/Embleton.htm',
    coordinateNote: 'Northumberland County Council village coordinates; the operator identifies Embleton as the camera location.',
    videoId: 'vK_d1lU0Up0', feedTitle: 'Embleton meteor camera', publisher: 'Northumberland Astro',
    sourcePage: 'https://northumberland-astro.space/sky-cameras/',
  },
  {
    slug: 'astrolife', name: 'AstroLife Observatory', country: 'Poland',
    latitude: 51.087, longitude: 19.875,
    description: 'Mateusz Kalisz runs AstroLife and broadcasts sky observations. The observatory is in Przedbórz, whose approximate coordinates are used for the map and weather. The location of this specific broadcast remains unconfirmed.',
    officialUrl: 'https://www.youtube.com/@Mateusz_AstroLife/streams',
    coordinateSource: 'https://radiokielce.pl/1210120/z-youtube-w-kosmos/',
    coordinateNote: 'Approximate Przedbórz town-centre coordinates. Radio Kielce places the observatory in the town centre; the specific video location remains unconfirmed.',
    videoId: 'MvfYVVeK6mw', feedTitle: 'AstroLife live sky observations', publisher: 'AstroLife',
    sourcePage: 'https://www.youtube.com/@Mateusz_AstroLife/streams',
  },
  {
    slug: 'monteromano', name: 'Osservatorio Astronomico Monteromano', country: 'Italy',
    latitude: 44.138286, longitude: 11.635991,
    description: 'An amateur observatory run by Gruppo Astrofili Antares near Brisighella in Emilia-Romagna. The camera shows the surroundings of the observatory.',
    officialUrl: 'https://www.osservatoriomonteromano.it/',
    coordinateSource: 'https://antaresnotizie.blogspot.com/2019/05/date-di-apertura-al-pubblico-dell.html',
    coordinateNote: 'Observatory coordinates published by Gruppo Astrofili Antares.',
    videoId: 'Olvu7Z6_7x0', feedTitle: 'Monteromano observatory webcam', publisher: 'Gruppo Astrofili Antares',
    sourcePage: 'https://www.osservatoriomonteromano.it/webcam/',
  },
  {
    slug: 'nordic-optical-telescope', name: 'Nordic Optical Telescope', country: 'Spain',
    latitude: 28.75569, longitude: -17.88325,
    description: 'An optical telescope at the Roque de los Muchachos Observatory on La Palma. The live camera shows the telescope site and surrounding sky.',
    officialUrl: 'https://www.not.iac.es/',
    coordinateSource: 'https://www.not.iac.es/telescope/tti/technical-details.html',
    coordinateNote: 'Published telescope coordinates converted from degrees, minutes and seconds.',
    videoId: '5TtKfdJuid4', feedTitle: 'Nordic Optical Telescope live webcam', publisher: 'Nordic Optical Telescope',
    sourcePage: 'https://www.not.iac.es/',
  },
  {
    slug: 'mount-john', name: 'University of Canterbury Mount John Observatory', country: 'New Zealand',
    latitude: -43.98667, longitude: 170.465,
    description: 'A research observatory on Mount John above Lake Tekapo (Takapō). A nearby Tekapo Tourism camera shows the lake by day and points toward the southern sky and village at night.',
    officialUrl: 'https://www.canterbury.ac.nz/research/infrastructure/field-stations/mt-john-observatory/research-at-the-observatory',
    coordinateSource: 'https://www.canterbury.ac.nz/research/infrastructure/field-stations/mt-john-observatory/research-at-the-observatory',
    coordinateNote: 'University of Canterbury site coordinates (MPC 474); Tekapo Tourism places its camera near an observatory building.',
    videoId: 'v1dM3zPg0Ho', feedTitle: 'Lake Tekapo live camera from Mount John', publisher: 'Tekapo Tourism',
    sourcePage: 'https://tekapotourism.nz/videocam.html',
  },
  {
    slug: 'arctic-campers-kvaloya', name: 'Arctic Campers Aurora Camera, Kvaløya', country: 'Norway',
    latitude: 69.70252, longitude: 18.91821,
    description: 'An aurora webcam at the Arctic Campers rental station on Kvaløya near Tromsø. It shows the northern sky when the live video is available.',
    officialUrl: 'https://arcticcampers.no/aurora-forecast/webcam/',
    coordinateSource: 'https://arcticcampers.no/troms%C3%B8-rental-station',
    coordinateNote: 'Point for the Kvaløya rental station linked by Arctic Campers, which identifies the station as the camera site.',
    videoId: 'jnOzc1or-oE', feedTitle: 'Kvaløya aurora camera', publisher: 'Arctic Campers',
    sourcePage: 'https://arcticcampers.no/aurora-forecast/webcam/',
  },
];

const retained = new Set(['cfht']);

const catalogueSources: CatalogueEntry[] = [
  ...catalogueExpansion,
  ...catalogueRecurring,
  ...catalogueV012.filter(({ slug }) => retained.has(slug)),
  ...liveSites.map(({ coordinateSource, coordinateNote, videoId, feedTitle, publisher, sourcePage, ...site }): CatalogueEntry => ({
    ...site,
    provenance: {
      coordinateSource, coordinateNote, reviewedAt: '2026-11-24',
      textPolicy: 'Original AstroHUB summary; factual reference linked.',
      mediaPolicy: 'Use the official player on activation and retain publisher attribution. No media copies.',
    },
    feeds: [
      {
        title: feedTitle, provider: 'YouTube', type: 'video', embedRef: videoId,
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`, provenanceUrl: sourcePage,
        mediaPolicy: `Official YouTube player on explicit activation; keep native controls. Publisher: ${publisher}.`,
      },
      {
        title: 'Camera information and current link', provider: publisher, type: 'external',
        sourceUrl: sourcePage, embedRef: null, provenanceUrl: sourcePage,
      },
    ],
  })),
];

// Displaced positions in the previous slug-ordered public catalogue, plus the already retired Paranal.
export const retiredCatalogueSlugs = [
  'siding-spring', 'sutherland', 'teide',
  'calar-alto', 'hankasalmi', 'hanle', 'ishigakijima', 'la-silla', 'mcdonald', 'mont-megantic', 'pic-du-midi', 'paranal',
];

export const catalogueLive:CatalogueEntry[] = catalogueSources.map(site=>({...site,...(cataloguePreviews[site.slug]?{preview:cataloguePreviews[site.slug]}:{})}));

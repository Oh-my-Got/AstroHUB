import type { CatalogueEntry } from './catalogue-import.ts';

// Research expansion reviewed 2026-11-29. Coordinates are map/weather references;
// their precision is explicit below. Published descriptions are maintained in editorial JSON.
type Source = {
  slug: string; name: string; country: string; latitude: number; longitude: number;
  description: string; officialUrl: string; coordinateSource: string; coordinateNote: string;
  reference: string; channelId?: string; provider?: 'Twitch'; publisher: string; sourcePage: string;
};
export const expansionSources: Source[] = [
  {
    slug: 'uda-all-sky', name: 'Uda All-Sky', country: 'Japan', latitude: 34.53, longitude: 135.95,
    description: 'An independent all-sky and weather camera in Uda, Nara. The map uses a representative city location; the camera position is undisclosed.',
    officialUrl: 'https://www.youtube.com/channel/UCg8__rCqh2ZT_9aL_Oq-Fzw',
    coordinateSource: 'https://www.city.uda.nara.jp/kikaku/documents/toukei.pdf',
    coordinateNote: 'City-level reference rounded from official city hall coordinates 34°31′38″ N, 135°57′09″ E. This does not locate the camera at city hall or identify its neighborhood; camera known only to Uda City.',
    reference: 'F0KqwuboZIs', channelId: 'UCg8__rCqh2ZT_9aL_Oq-Fzw', publisher: 'starstyle',
    sourcePage: 'https://www.youtube.com/watch?v=F0KqwuboZIs',
  },
  {
    slug: 'death-valley-observatories', name: 'Death Valley Observatories', country: 'United States', latitude: 36.5825, longitude: -116.5971,
    description: 'A public sky camera at the remote telescope-hosting facility in Amargosa Valley, Nevada. Coordinates are an approximate facility reference.',
    officialUrl: 'https://deathvalleyobservatories.com/', coordinateSource: 'https://bortle.org/sites',
    coordinateNote: 'Approximate site point from the observing-site directory cited by the dossier; official FAQ confirms Amargosa Valley, Nevada. Not a surveyed camera mount or a site in Death Valley National Park.',
    reference: 'Ggf1z-sxGjc', channelId: 'UCBKKHedLt_3J9tVgYMNmO1g', publisher: 'Juan Filas / Death Valley Observatories',
    sourcePage: 'https://deathvalleyobservatories.com/24-7-skycam/',
  },
  {
    slug: 'fairbanks-aurora-camera', name: 'Fairbanks Aurora Camera', country: 'United States', latitude: 64.878, longitude: -147.87,
    description: 'A public aurora camera hosted at the University of Alaska Fairbanks Large Animal Research Station. The map represents the host property, not the camera mount.',
    officialUrl: 'https://explore.org/livecams/UAF/aurora-cam', coordinateSource: 'https://industrytours.net/tours/uaf-large-animal-research-station/',
    coordinateNote: 'Rounded LARS property location from the dossier, corroborated by UAF address at 2220 Yankovich Road. Site locators differ by about 200 m; exact camera position is not disclosed.',
    reference: 'O52zDyxg5QI', channelId: 'UCUtGnX65osNPQ98Y3-SSgpg', publisher: 'Explore.org / UAF',
    sourcePage: 'https://explore.org/livecams/UAF/aurora-cam',
  },
  {
    slug: 'northumberland-astro-cresswell', name: 'Northumberland Astro Cresswell Aurora Camera', country: 'United Kingdom', latitude: 55.23, longitude: -1.54,
    description: 'Northumberland Astro’s north-facing sky camera in Cresswell. The map uses approximate village coordinates; this is distinct from the Embleton station.',
    officialUrl: 'https://northumberland-astro.space/sky-cameras/', coordinateSource: 'https://www.visitnorthumberland.com/explore/destinations/towns-villages/cresswell',
    coordinateNote: 'Approximate Cresswell locality point retained from the dossier. Directory camera pins disagree; no precise installation position is asserted.',
    reference: 'MYeOK93smBw', channelId: 'UCiW5HaKJU6kwrs3G_LG0Geg', publisher: 'Northumberland Astro',
    sourcePage: 'https://northumberland-astro.space/sky-cameras/',
  },
  {
    slug: 'kozushima-dark-sky', name: 'Kozushima Dark Sky Island', country: 'Japan', latitude: 34.2051, longitude: 139.1392,
    description: 'Asahi’s public night-sky broadcast from Kozushima. The map represents the reported Yotane Plaza venue area, not a surveyed camera mounting point.',
    officialUrl: 'https://astroasahi.github.io/kozu', coordinateSource: 'https://kozushima.com/kanko/meisho/other/12088/',
    coordinateNote: 'Rounded map-center reference (34.2050664, 139.1392034) in the official tourism Yotane Plaza page. Venue attribution is reported by Tokyo Islands in the dossier; exact camera position remains unconfirmed. Not an island centroid or another camera.',
    reference: 'K00ZtM98fHs', channelId: 'UCiN7OwV8g8dMm_E0xphBVig', publisher: 'Asahi Astro LIVE',
    sourcePage: 'https://astroasahi.github.io/kozu',
  },
  {
    slug: 'subaru-telescope', name: 'Subaru Telescope', country: 'United States', latitude: 19.82552, longitude: -155.47587,
    description: 'The Subaru–Asahi east-facing StarCam on Maunakea. Its documented camera location is distinct from the CFHT west-facing camera.',
    officialUrl: 'https://subarutelescope.org/en/', coordinateSource: 'https://arxiv.org/html/2508.00245',
    coordinateNote: 'StarCam installation coordinates, WGS84, reported by Tanaka et al. section 2.2, on the fixed enclosure catwalk. Camera coordinates rather than the telescope axis; no absolute camera altitude inferred.',
    reference: 'OVcVOJYXUsc', channelId: 'UCiN7OwV8g8dMm_E0xphBVig', publisher: 'NAOJ / Asahi Shimbun',
    sourcePage: 'https://astroasahi.github.io/maunakea_east',
  },
  {
    slug: 'kiso-observatory', name: 'Kiso Observatory', country: 'Japan', latitude: 35.7972, longitude: 137.6254,
    description: 'The University of Tokyo and Asahi public sky camera at Kiso Observatory, Nagano. Coordinates represent the observatory telescope site, not the separate rooftop camera.',
    officialUrl: 'https://www.ioa.s.u-tokyo.ac.jp/kisohp/OVERVIEW/overview_e.html', coordinateSource: 'https://doi.org/10.1093/pasj/psz120',
    coordinateNote: 'Rounded observatory/telescope WGS84 point from the scientific paper, 35°47′50.0″ N, 137°37′31.5″ E. The camera is on the main building roof; its precise coordinates are not published.',
    reference: '_HZDjlfTuvQ', channelId: 'UCiN7OwV8g8dMm_E0xphBVig', publisher: 'University of Tokyo / Asahi Shimbun',
    sourcePage: 'https://tomoe.mtk.ioa.s.u-tokyo.ac.jp/weather/skylive.php',
  },
  {
    slug: 'fushoushan-farm-all-sky', name: 'Fushoushan Farm All-Sky Camera', country: 'Taiwan', latitude: 24.2345, longitude: 121.2421,
    description: 'Taipei Astronomical Museum’s all-sky camera on the Fushoushan Farm tea-processing facility roof. Coordinates represent the tea-factory area only.',
    officialUrl: 'https://www.fushoushan.com.tw/Outer/FarmOverview', coordinateSource: 'https://www.youtube.com/watch?v=NVMyghzBWv8',
    coordinateNote: 'Approximate tea-factory-area point rounded from coordinates in the farm’s separate flower-camera description (24°14′04.1″ N, 121°14′31.7″ E). Museum confirms all-sky mounting on the tea-factory roof; this is not that camera’s surveyed position or elevation.',
    reference: '4ACaMU8k_fI', channelId: 'UCEdZXvctNcZNikVP26UYucA', publisher: 'Taipei Astronomical Museum',
    sourcePage: 'https://tam.gov.taipei/News_Content.aspx?n=B17B5D8B2BBA1D52&s=5A8A545113358371&sms=FE65951D84AFB89C',
  },
  {
    slug: 'lyngen-north', name: 'Lyngen North Aurora Camera', country: 'Norway', latitude: 69.7631, longitude: 20.4646,
    description: 'Lyngen North’s on-site aurora camera at Spåkenes near Rotsund. Coordinates represent the property, not a surveyed camera mount.',
    officialUrl: 'https://lyngen-north.com/', coordinateSource: 'https://book.visit-lyngenfjord.com/en/accommodation/2137050/lyngen-north/map',
    coordinateNote: 'Rounded regional tourism property marker 69.7631037732743, 20.4646110534668. Not Lyngseidet; exact camera position and mounting height are not documented.',
    reference: 'W6eCjgNWv4E', channelId: 'UCou65n58xvgd6BBkrbluObQ', publisher: 'Lyngen North',
    sourcePage: 'https://lyngen-north.com/',
  },
  {
    slug: 'lights-over-lapland', name: 'Lights Over Lapland Aurora Camera', country: 'Sweden', latitude: 68.357, longitude: 18.782,
    description: 'Lights Over Lapland’s northwest-facing aurora camera near Abisko Turiststation. The map marks the reference locality within about one kilometre of the undisclosed installation.',
    officialUrl: 'https://lightsoverlapland.com/aurora-webcam/', coordinateSource: 'https://angeo.copernicus.org/articles/44/63/2026/',
    coordinateNote: 'Abisko Turiststation reference coordinate from Nanjo et al.; northwest camera lies within 1 km. Exact position deliberately undisclosed. Not the historical Aurora Sky Station summit installation.',
    reference: 'lightsoverlapland', provider: 'Twitch', publisher: 'Lights Over Lapland',
    sourcePage: 'https://lightsoverlapland.com/aurora-webcam/',
  },
];

export const catalogueExpansion: CatalogueEntry[] = expansionSources.map(({ coordinateSource, coordinateNote,
  reference, channelId: _channel, provider = 'YouTube', publisher, sourcePage, ...site }) => ({
  ...site,
  provenance: { coordinateSource, coordinateNote, reviewedAt: '2026-11-29',
    textPolicy: 'Functional catalogue fallback only; approved publication copy remains in the frontend editorial registry.',
    mediaPolicy: 'Official provider player only; no downloaded media or restreaming.' },
  feeds: [{ title: site.name, provider, type: 'video', embedRef: reference,
    sourceUrl: provider === 'Twitch' ? `https://www.twitch.tv/${reference}` : `https://www.youtube.com/watch?v=${reference}`,
    provenanceUrl: sourcePage, mediaPolicy: `Official ${provider} embed; retain native controls and attribution to ${publisher}.` },
  { title: 'Camera information and current link', provider: publisher, type: 'external', sourceUrl: sourcePage,
    embedRef: null, provenanceUrl: sourcePage }].filter((feed, index, feeds) => index === 0 || feed.sourceUrl !== feeds[0].sourceUrl) as CatalogueEntry['feeds'],
}));

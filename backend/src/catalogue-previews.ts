import type {CatalogueEntry} from './catalogue-import.ts';

// Reviewed official photographs / provider previews and credited Commons photographs.
// Selection evidence: docs/CATALOGUE_PREVIEWS.md.
export const cataloguePreviews:Record<string,NonNullable<CatalogueEntry['preview']>> = {
  "uda-all-sky": {
    "src": "https://i.ytimg.com/vi/F0KqwuboZIs/maxresdefault.jpg?v=469",
    "sourceUrl": "https://www.youtube.com/watch?v=F0KqwuboZIs",
    "alt": "Uda All-Sky — official broadcast preview"
  },
  "death-valley-observatories": {
    "src": "https://deathvalleyobservatories.com/wp-content/uploads/elementor/thumbs/WhatsApp-Image-2026-07-01-at-2.09.05-PM-rptex57rgrzmrufdsgmrrwupmrm4zndxrb26ybgpl4.jpeg",
    "sourceUrl": "https://deathvalleyobservatories.com/",
    "alt": "Death Valley Observatories — site photograph"
  },
  "fairbanks-aurora-camera": {
    "src": "https://i.ytimg.com/vi/O52zDyxg5QI/maxresdefault.jpg?v=63fce17e",
    "sourceUrl": "https://www.youtube.com/watch?v=O52zDyxg5QI",
    "alt": "Fairbanks Aurora Camera — official broadcast preview"
  },
  "northumberland-astro-cresswell": {
    "src": "https://i.ytimg.com/vi/MYeOK93smBw/maxresdefault.jpg?v=6acdd574",
    "sourceUrl": "https://www.youtube.com/watch?v=MYeOK93smBw",
    "alt": "Northumberland Astro Cresswell Aurora Camera — official broadcast preview"
  },
  "kozushima-dark-sky": {
    "src": "https://i.ytimg.com/vi/K00ZtM98fHs/maxresdefault.jpg?v=9864",
    "sourceUrl": "https://www.youtube.com/watch?v=K00ZtM98fHs",
    "alt": "Kozushima Dark Sky Island — official broadcast preview"
  },
  "subaru-telescope": {
    "src": "https://subarutelescope.org/img/top/tablet/01.jpg",
    "sourceUrl": "https://subarutelescope.org/en/",
    "alt": "Subaru Telescope — site photograph",
    "credit": "NAOJ",
    "licenseUrl": "https://www.nao.ac.jp/en/terms/copyright.html"
  },
  "kiso-observatory": {
    "src": "https://www.ioa.s.u-tokyo.ac.jp/kisohp/OVERVIEW/pics/obs_zenkei.jpg",
    "sourceUrl": "https://www.ioa.s.u-tokyo.ac.jp/kisohp/OVERVIEW/overview_e.html",
    "alt": "Kiso Observatory — site photograph"
  },
  "fushoushan-farm-all-sky": {
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Looking_towards_Fushoushan_Farm.jpg/960px-Looking_towards_Fushoushan_Farm.jpg",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Looking_towards_Fushoushan_Farm.jpg",
    "alt": "Landscape looking towards Fushoushan Farm; contextual site photograph",
    "credit": "徐芳蘭",
    "licenseUrl": "https://creativecommons.org/licenses/by/2.0"
  },
  "lyngen-north": {
    "src": "https://cdn.sanity.io/images/ebx8bwo7/production/cd5066ba1b0bf0ae41040f5a856e804709f6cf18-2000x3000.webp",
    "sourceUrl": "https://lyngen-north.com/",
    "alt": "Lyngen North Aurora Camera — view from the official site"
  },
  "lights-over-lapland": {
    "src": "https://lightsoverlapland.com/wp-content/uploads/2024/04/DSC09255-Enhanced-NREdited1-1024x683.jpg",
    "sourceUrl": "https://lightsoverlapland.com/aurora-webcam/",
    "alt": "Lights Over Lapland Aurora Camera — site photograph"
  },
  "hotel-everest-view-all-sky": {
    "src": "https://www.hoteleverestview.com/slider/images/hev3.jpg",
    "sourceUrl": "https://www.hoteleverestview.com/",
    "alt": "Hotel Everest View All-Sky — site photograph"
  },
  "harrow-all-sky": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/b/b9/Harrow_on_the_Hill%2C_High_Street_-_geograph.org.uk_-_1655073.jpg",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Harrow_on_the_Hill,_High_Street_-_geograph.org.uk_-_1655073.jpg",
    "alt": "Harrow on the Hill High Street — regional context, camera location undisclosed",
    "credit": "Nigel Cox",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"
  },
  "cfht": {
    "src": "https://upload.wikimedia.org/wikipedia/commons/7/70/Canada-France-Hawaii-Telescope-dome.jpeg",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Canada-France-Hawaii-Telescope-dome.jpeg",
    "alt": "Canada-France-Hawaii Telescope dome on Maunakea",
    "credit": "Marcel VanDalfsen at English Wikipedia",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
  },
  "starlapland": {
    "src": "https://i.ytimg.com/vi/dnlQtDad6Dk/maxresdefault.jpg?v=21395",
    "sourceUrl": "https://www.youtube.com/watch?v=dnlQtDad6Dk",
    "alt": "Starlapland Sky Camera, Sodankylä — official broadcast preview"
  },
  "northumberland-astro": {
    "src": "https://i.ytimg.com/vi/vK_d1lU0Up0/maxresdefault.jpg?v=6afb0865",
    "sourceUrl": "https://www.youtube.com/watch?v=vK_d1lU0Up0",
    "alt": "Northumberland Astro Meteor Camera, Embleton — official broadcast preview"
  },
  "astrolife": {
    "src": "https://i.ytimg.com/vi/MvfYVVeK6mw/maxresdefault.jpg?v=fda",
    "sourceUrl": "https://www.youtube.com/watch?v=MvfYVVeK6mw",
    "alt": "AstroLife Observatory — official broadcast preview"
  },
  "monteromano": {
    "src": "https://www.osservatoriomonteromano.it/wp-content/uploads/elementor/thumbs/monteromano_2020_02-2-qtfn71ouhmjicrgqqiynxeon35d2mh1vd3ytdk36cg.jpg",
    "sourceUrl": "https://www.osservatoriomonteromano.it/",
    "alt": "Osservatorio Astronomico Monteromano — site photograph"
  },
  "nordic-optical-telescope": {
    "src": "https://www.not.iac.es/general/photos/telescope/telescope/lowres/NOT_front_800.jpg",
    "sourceUrl": "https://www.not.iac.es/general/photos/telescope/telescope/",
    "alt": "Nordic Optical Telescope looking out through its upper hatch",
    "credit": "Benjamin Godson / NOT",
    "licenseUrl": "https://www.not.iac.es/general/photos/",
    "fit": "contain"
  },
  "mount-john": {
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Mount_John_University_Observatory_%289618676129%29.jpg/960px-Mount_John_University_Observatory_%289618676129%29.jpg",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:Mount_John_University_Observatory_(9618676129).jpg",
    "alt": "Mount John University Observatory above Lake Tekapo",
    "credit": "Bernard Spragg. NZ from Christchurch, New Zealand",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en"
  },
  "arctic-campers-kvaloya": {
    "src": "https://arcticcampers.no/aurora-forecast/webcam/upload/aurora-cam-tromso-norway.jpg?t=1795986127",
    "sourceUrl": "https://arcticcampers.no/aurora-forecast/webcam/",
    "alt": "Arctic Campers Aurora Camera, Kvaløya — view from the official site"
  }
};

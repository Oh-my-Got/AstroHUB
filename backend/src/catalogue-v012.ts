/* Geographic-diversity catalogue approved by the user on 2026-10-13. */
import type { CatalogueEntry } from "./catalogue-import.ts";

export const catalogueV012 = [
  {
    "slug": "cfht",
    "name": "Canada-France-Hawaii Telescope",
    "country": "United States",
    "latitude": 19.8261,
    "longitude": -155.4708,
    "description": "A 3.6-metre optical and infrared telescope on Maunakea in Hawaii.",
    "officialUrl": "https://www.cfht.hawaii.edu/en/",
    "provenance": {
      "coordinateSource": "https://www.cfht.hawaii.edu/Instruments/Imaging/MegaPrime/fitsheaders.html",
      "coordinateNote": "Published instrument FITS header: latitude 19.82610 N, longitude -155.4708 E.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "CFHT-Asahi StarCam",
        "provider": "YouTube",
        "type": "video",
        "sourceUrl": "https://www.youtube.com/watch?v=Q3UhCgsWDw8",
        "embedRef": "Q3UhCgsWDw8",
        "provenanceUrl": "https://www.cfht.hawaii.edu/en/gallery/starcam.php",
        "mediaPolicy": "Official YouTube embed on explicit activation only; retain YouTube controls and attribution. No media download or thumbnail cache. Publisher: CFHT / Asahi Shimbun. StarCam still-image reuse separately requires GFDL 1.3+; no still images reused."
      },
      {
        "title": "CFHT StarCam information and current link",
        "provider": "CFHT / Asahi Shimbun",
        "type": "external",
        "sourceUrl": "https://www.cfht.hawaii.edu/en/gallery/starcam.php",
        "embedRef": null,
        "provenanceUrl": "https://www.cfht.hawaii.edu/en/gallery/starcam.php"
      }
    ]
  },
  {
    "slug": "mcdonald",
    "name": "McDonald Observatory",
    "country": "United States",
    "latitude": 30.67,
    "longitude": -104.02,
    "description": "A Texas observatory with research telescopes and public astronomy education programs.",
    "officialUrl": "https://lco.global/observatory/sites/mcdonald/",
    "provenance": {
      "coordinateSource": "https://lco.global/observatory/sites/",
      "coordinateNote": "Representative LCO telescope node; rounded decimal conversion of published site coordinates. Not a boundary or visitor entrance.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "McDonald Observatory all-sky and site cameras",
        "provider": "Las Cumbres Observatory",
        "type": "external",
        "sourceUrl": "https://lco.global/camera/elp/",
        "embedRef": null,
        "provenanceUrl": "https://lco.global/observatory/sites/"
      }
    ]
  },
  {
    "slug": "teide",
    "name": "Teide Observatory",
    "country": "Spain",
    "latitude": 28.3011,
    "longitude": -16.5106,
    "description": "An observatory at Izana on Tenerife, with facilities for solar and night-time astronomy.",
    "officialUrl": "https://www.iac.es/en/observatorios-de-canarias/teide-observatory",
    "provenance": {
      "coordinateSource": "https://iac.es/es/observatorios-de-canarias/observatorio-del-teide",
      "coordinateNote": "IAC site coordinates: 28 18 04 N, 16 30 38 W.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Teide all-sky and site cameras",
        "provider": "Las Cumbres Observatory",
        "type": "external",
        "sourceUrl": "https://lco.global/camera/tfn/",
        "embedRef": null,
        "provenanceUrl": "https://lco.global/observatory/sites/"
      }
    ]
  },
  {
    "slug": "la-silla",
    "name": "La Silla Observatory",
    "country": "Chile",
    "latitude": -29.25,
    "longitude": -70.7333,
    "description": "An ESO observatory in Chile, north of Santiago, on the edge of the Atacama Desert.",
    "officialUrl": "https://www.eso.org/public/teles-instr/lasilla/",
    "provenance": {
      "coordinateSource": "https://www.hq.eso.org/sci/facilities/lasilla/site/aboutls.html",
      "coordinateNote": "Site approximation: 29 degrees 15 minutes S, 70 degrees 44 minutes W. Current ESO site page differs from historical development coordinates; report existing drift, never overwrite automatically.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "La Silla night camera",
        "provider": "ESO",
        "type": "external",
        "sourceUrl": "https://www.eso.org/public/outreach/webcams/#lasilla",
        "embedRef": null,
        "provenanceUrl": "https://www.eso.org/public/outreach/webcams/#lasilla"
      },
      {
        "title": "Danish 1.54-metre telescope all-sky camera",
        "provider": "ASU / ESO",
        "type": "external",
        "sourceUrl": "https://allsky-dk154.asu.cas.cz/",
        "embedRef": null,
        "provenanceUrl": "https://www.eso.org/public/outreach/webcams/"
      }
    ]
  },
  {
    "slug": "sutherland",
    "name": "SAAO Sutherland Observatory",
    "country": "South Africa",
    "latitude": -32.3794,
    "longitude": 20.8107,
    "description": "The South African Astronomical Observatory observing site near Sutherland in the Karoo.",
    "officialUrl": "https://www.saao.ac.za/astronomers/sutherland/",
    "provenance": {
      "coordinateSource": "https://www.saao.ac.za/astronomers/sutherland/",
      "coordinateNote": "Representative 1.0-m telescope: 32 22 46 S, 20 48 38.5 E.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Sutherland telescope cameras",
        "provider": "SAAO",
        "type": "external",
        "sourceUrl": "https://www.saao.ac.za/explore/media/saao-live/",
        "embedRef": null,
        "provenanceUrl": "https://www.saao.ac.za/explore/media/saao-live/"
      }
    ]
  },
  {
    "slug": "siding-spring",
    "name": "Siding Spring Observatory",
    "country": "Australia",
    "latitude": -31.2733,
    "longitude": 149.071,
    "description": "An astronomical observing site near Coonabarabran in New South Wales, hosting optical and infrared telescopes.",
    "officialUrl": "https://lco.global/observatory/sites/siding-spring/",
    "provenance": {
      "coordinateSource": "https://lco.global/observatory/sites/",
      "coordinateNote": "Representative LCO telescope node; rounded decimal conversion of published site coordinates. Not a boundary or visitor entrance.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Siding Spring Observatory all-sky and site cameras",
        "provider": "Las Cumbres Observatory",
        "type": "external",
        "sourceUrl": "https://lco.global/camera/coj/",
        "embedRef": null,
        "provenanceUrl": "https://lco.global/observatory/sites/"
      }
    ]
  },
  {
    "slug": "hankasalmi",
    "name": "Hankasalmi Observatory",
    "country": "Finland",
    "latitude": 62.25447,
    "longitude": 26.5997,
    "description": "A remotely operated observatory in central Finland, with optical and radio telescopes and an all-sky camera.",
    "officialUrl": "https://murtoinen.jklsirius.fi/",
    "provenance": {
      "coordinateSource": "https://www.oato.inaf.it/blazars/webt/hankasalmi-observatory-finland-amateur/?print=print",
      "coordinateNote": "Telescope coordinates published by the WEBT collaboration at INAF.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Hankasalmi all-sky camera",
        "provider": "Jyvaskylan Sirius",
        "type": "external",
        "sourceUrl": "https://murtoinen.jklsirius.fi/",
        "embedRef": null,
        "provenanceUrl": "https://murtoinen.jklsirius.fi/"
      }
    ]
  },
  {
    "slug": "pic-du-midi",
    "name": "Pic du Midi Observatory",
    "country": "France",
    "latitude": 42.93643,
    "longitude": 0.14265,
    "description": "A high-altitude observatory in the French Pyrenees with astronomical instruments and sky-monitoring cameras.",
    "officialUrl": "https://picdumidi.obs-mip.fr/",
    "provenance": {
      "coordinateSource": "https://regina.cnes.fr/en/taxonomy/term/18",
      "coordinateNote": "Approximate summit marker from CNES PIMI station coordinates. PIMI station is out of service; this does not describe the observatory or its cameras.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Pic du Midi webcams and all-sky camera",
        "provider": "Observatoire Midi-Pyrenees",
        "type": "external",
        "sourceUrl": "https://picdumidi.obs-mip.fr/webcams-2/",
        "embedRef": null,
        "provenanceUrl": "https://picdumidi.obs-mip.fr/webcams-2/"
      }
    ]
  },
  {
    "slug": "calar-alto",
    "name": "Calar Alto Observatory",
    "country": "Spain",
    "latitude": 37.2236,
    "longitude": -2.5461,
    "description": "An astronomical observatory in the Sierra de los Filabres in Almeria, on mainland Spain.",
    "officialUrl": "https://www.caha.es/",
    "provenance": {
      "coordinateSource": "https://carmenes.caha.es/ext/conferences/201902_granada/20190220_caballero.pdf",
      "coordinateNote": "Site coordinates from the observatory-hosted CARMENES observing guide.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Calar Alto public external webcams",
        "provider": "CAHA",
        "type": "external",
        "sourceUrl": "https://www.caha.es/webcams/external-webcams",
        "embedRef": null,
        "provenanceUrl": "https://www.caha.es/webcams/external-webcams"
      }
    ]
  },
  {
    "slug": "mont-megantic",
    "name": "Mont-Megantic Observatory",
    "country": "Canada",
    "latitude": 45.455,
    "longitude": -71.1533,
    "description": "A university astronomical observatory on Mont-Megantic in Quebec, with cameras that monitor the surrounding sky.",
    "officialUrl": "https://www.cieletoilemontmegantic.org/mesures",
    "provenance": {
      "coordinateSource": "https://www.astrolab.qc.ca/wp-content/uploads/2020/04/OMM.pdf",
      "coordinateNote": "ASTROLab observatory sheet: 45 27 18 N, 71 09 12 W; approximate site marker.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Mont-Megantic nearby all-sky camera",
        "provider": "Mont-Megantic Dark Sky Reserve",
        "type": "external",
        "sourceUrl": "https://www.cieletoilemontmegantic.org/mesures",
        "embedRef": null,
        "provenanceUrl": "https://www.cieletoilemontmegantic.org/mesures"
      }
    ]
  },
  {
    "slug": "hanle",
    "name": "Indian Astronomical Observatory, Hanle",
    "country": "India",
    "latitude": 32.7794,
    "longitude": 78.9642,
    "description": "A high-altitude astronomical observatory in Ladakh, with optical and infrared observing facilities.",
    "officialUrl": "https://www.iiap.res.in/centers/iao/",
    "provenance": {
      "coordinateSource": "https://www.iiap.res.in/centers/iao/",
      "coordinateNote": "IIA current observatory page: 32 46 46 N, 78 57 51 E.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Hanle all-sky camera and site conditions",
        "provider": "Indian Institute of Astrophysics",
        "type": "external",
        "sourceUrl": "https://www.iiap.res.in/centers/iao/mets/",
        "embedRef": null,
        "provenanceUrl": "https://www.iiap.res.in/centers/iao/mets/"
      }
    ]
  },
  {
    "slug": "ishigakijima",
    "name": "Ishigakijima Astronomical Observatory",
    "country": "Japan",
    "latitude": 24.3731,
    "longitude": 124.1392,
    "description": "An optical and infrared observatory on Ishigaki Island, operated for astronomical research and public outreach.",
    "officialUrl": "https://murikabushi.jp/",
    "provenance": {
      "coordinateSource": "https://www.miz.nao.ac.jp/content/facility/ishigakijima-astronomical-observatory.html",
      "coordinateNote": "Japanese NAOJ facility page: 24 22 23 N, 124 08 21 E. English legacy page differs by about 0.8 km; use Japanese facility location, approximate marker, not VERA station.",
      "reviewedAt": "2026-10-13",
      "textPolicy": "Original AstroHUB summary; factual reference linked.",
      "mediaPolicy": "Link only; no copied, cached or hotlinked media. Provider retains rights."
    },
    "feeds": [
      {
        "title": "Ishigakijima official sky camera (beta)",
        "provider": "NAOJ",
        "type": "external",
        "sourceUrl": "https://murikabushi.jp/?page_id=24",
        "embedRef": null,
        "provenanceUrl": "https://murikabushi.jp/?page_id=24"
      }
    ]
  }
] satisfies CatalogueEntry[];

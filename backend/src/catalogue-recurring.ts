import type {CatalogueEntry} from './catalogue-import.ts';
import {channelDirectory,recurringReference,recurringSources} from './recurring-sources.ts';
export const catalogueRecurring:CatalogueEntry[]=[
 {slug:'hotel-everest-view-all-sky',name:'Hotel Everest View All-Sky',country:'Nepal',latitude:27.8167,longitude:86.7235,
  description:'A recurring sky-facing programme associated with Hotel Everest View. Coordinates represent the mapped hotel footprint, not a surveyed all-sky mount.',
  officialUrl:'https://www.hoteleverestview.com/',
  provenance:{coordinateSource:'https://mapcarta.com/W539960397',coordinateNote:'Approximate hotel footprint from the research dossier; rooftop camera coordinates are unconfirmed.',reviewedAt:'2026-11-29',textPolicy:'Functional fallback; approved editorial JSON remains authoritative.',mediaPolicy:'Official YouTube player only.'},feeds:[]},
 {slug:'harrow-all-sky',name:'Harrow All-Sky Night',country:'United Kingdom',latitude:51.57835,longitude:-0.33208,
  description:'Webcam Nepal’s recurring Harrow all-sky NIGHT programme. Coordinates represent Harrow locality, not the undisclosed camera property.',
  officialUrl:channelDirectory('UC9X5f7YQk1zbaWGEoBuGvKQ'),
  provenance:{coordinateSource:'https://www.geonames.org/advanced-search.html?country=GB&featureClass=P&startRow=300',coordinateNote:'GeoNames Harrow locality reference from the research dossier. Not a camera position or property location.',reviewedAt:'2026-11-29',textPolicy:'Functional fallback; approved editorial JSON remains authoritative.',mediaPolicy:'Official YouTube player only.'},feeds:[]},
].map(site=>({...site,feeds:[{title:site.name,provider:'YouTube',type:'video',
 sourceUrl:channelDirectory(recurringSources.find(s=>s.slug===site.slug)!.channelId),embedRef:recurringReference(site.slug),
 provenanceUrl:channelDirectory(recurringSources.find(s=>s.slug===site.slug)!.channelId),mediaPolicy:'Resolve only the verified matching live programme; never embed channel-wide or archived fallback.'}]}));

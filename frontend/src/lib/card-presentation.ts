import type {Conditions} from './conditions';
import type {StreamState} from './streams';

export const unitValue=(value:number|null|undefined,unit:string)=>value==null?'Unknown':`${value}\u202f${unit}`;
export function cloudLabel(value:number|null|undefined){
 if(value==null)return 'Cloud cover unknown';
 return value<=20?'Clear sky':value<=40?'Mostly clear':value<=70?'Partly obscured':'Overcast';
}
export function weatherFreshness(value:Conditions|null,now=Date.now()){
 if(!value?.data)return 'Weather unavailable';
 const age=Math.max(0,Math.floor((now-Date.parse(value.fetchedAt))/60000));
 return value.state==='stale'||Date.parse(value.expiresAt)<=now?`Cached data · ${age} min ago`:`Updated ${age} min ago`;
}
export function cardStreamStatus(rows:StreamState[],now=Date.now()){
 const fresh=rows.filter(row=>row.state==='success'&&row.data&&row.checkedAt&&row.expiresAt&&Date.parse(row.checkedAt)<=now&&Date.parse(row.expiresAt)>now);
 if(fresh.some(row=>row.data?.status==='live'))return 'live';
 if(fresh.some(row=>row.data?.status==='scheduled'))return 'scheduled';
 if(rows.length&&fresh.length===rows.length&&fresh.every(row=>row.data?.status==='offline'))return 'offline';
 return 'unknown';
}
export const streamLabels={live:'Live now',scheduled:'Scheduled',offline:'Offline',unknown:'Status unknown'};
export function countryFlag(country:string){
 const codes:Record<string,string>={'United States':'US','United Kingdom':'GB','France':'FR','Spain':'ES','India':'IN','Japan':'JP','Chile':'CL','Australia':'AU','South Africa':'ZA','Finland':'FI','Canada':'CA','Norway':'NO','Poland':'PL','Italy':'IT','New Zealand':'NZ','Taiwan':'TW','Sweden':'SE','Nepal':'NP'};
 return codes[country]?.toLowerCase()??'';
}

export function sourceDescription(sources:Array<{title:string;type:string}>){
 const media=sources.filter(source=>source.type!=='external');
 const titles=(media.length?media:sources).map(source=>source.title).join(' ');
 const labels:string[]=[];
 if(/aurora|northern lights/i.test(titles))labels.push('Aurora camera');
 if(/meteor/i.test(titles))labels.push('Meteor camera');
 if(/all[ -]?sky/i.test(titles))labels.push('All-sky camera');
 else if(/night[ -]?sky|star.?cam/i.test(titles))labels.push('Night sky');
 else if(/sky observations/i.test(titles))labels.push('Sky observations');
 if(!labels.length&&/webcam|camera/i.test(titles))labels.push('Observatory camera');
 if(!labels.length&&/live/i.test(titles)&&media.some(source=>source.type==='video'))labels.push('Observatory video');
 if(!labels.length)labels.push(media.some(source=>source.type==='image')?'Observatory images':'Observatory sources');
 return [...new Set(labels)].slice(0,2).join(' · ');
}

/** A comma-separated location and generic camera suffix are presentation metadata;
 * the original catalogue name stays intact for accessibility and detail pages. */
export function cardIdentity(name:string){
 const parts=name.split(',').map(part=>part.trim());
 return {name:parts[0].replace(/\s+(?:Meteor|Sky|Aurora) Camera$/i,''),location:parts.slice(1).join(', ')};
}

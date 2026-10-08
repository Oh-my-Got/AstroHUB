export interface Weather {
  source: 'Open-Meteo'; observedAt: string;
  temperatureC: number | null; humidityPercent: number | null;
  cloudCoverPercent: number | null; windSpeedKmh: number | null;
}
export type Conditions = {state:'success'|'stale';data:Weather;fetchedAt:string;expiresAt:string}
  | {state:'unknown'|'unavailable';data:null;fetchedAt:null;expiresAt:null};
export const unknownConditions = (): Conditions => ({state:'unknown',data:null,fetchedAt:null,expiresAt:null});
export function normalizeConditions(value: unknown): Conditions | null {
  if (!value || typeof value !== 'object') return null;
  const row=value as Record<string, unknown>;
  if (row.state==='unknown'||row.state==='unavailable') return row.data===null&&row.fetchedAt===null&&row.expiresAt===null ? {state:row.state,data:null,fetchedAt:null,expiresAt:null} : null;
  if (row.state!=='success'&&row.state!=='stale'||!row.data||typeof row.data!=='object') return null;
  const data=row.data as Record<string,unknown>;
  const ranges={temperatureC:[-100,80],humidityPercent:[0,100],cloudCoverPercent:[0,100],windSpeedKmh:[0,500]};
  const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
  if(data.source!=='Open-Meteo'||!validDate(data.observedAt)||!validDate(row.fetchedAt)||!validDate(row.expiresAt)||Date.parse(row.expiresAt)<=Date.parse(row.fetchedAt)||Date.parse(data.observedAt)>Date.parse(row.fetchedAt)+300000||
    !Object.entries(ranges).every(([key,[min,max]])=>data[key]===null||typeof data[key]==='number'&&Number.isFinite(data[key])&&data[key]>=min&&data[key]<=max)||!Object.keys(ranges).some(key=>data[key]!==null)) return null;
  return {state:row.state,data:{source:'Open-Meteo',observedAt:data.observedAt,temperatureC:data.temperatureC as number|null,humidityPercent:data.humidityPercent as number|null,cloudCoverPercent:data.cloudCoverPercent as number|null,windSpeedKmh:data.windSpeedKmh as number|null},fetchedAt:row.fetchedAt,expiresAt:row.expiresAt};
}
export function conditionsText(value: Conditions | null, snapshot = false) {
  return !value || value.state==='unknown' ? 'No cached conditions data.' : value.state==='unavailable' ? 'Conditions unavailable.' : value.state==='stale' ? 'Stale cached conditions.' : snapshot ? 'Cached conditions — last known data.' : 'Cached conditions — fresh.';
}
export function effectiveConditions(value: Conditions): Conditions {
  return value.state==='success'&&Date.parse(value.expiresAt)<=Date.now()?{...value,state:'stale'}:value;
}

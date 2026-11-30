export interface MapSite { id: number; slug: string; name: string; latitude: number; longitude: number; }
/** Read the same public snapshot used by the grid; no network/catalogue read. */
export function mapSitesFromSnapshot(text: string): MapSite[] {
  const value: unknown = JSON.parse(text);
  if (!Array.isArray(value)) throw new Error('Invalid map catalogue');
  const sites: MapSite[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') throw new Error('Invalid map catalogue');
    const row = item as Record<string, unknown>;
    if (!Number.isSafeInteger(row.id) || Number(row.id) <= 0 || typeof row.slug !== 'string' ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) || typeof row.name !== 'string' || !row.name.trim()) throw new Error('Invalid map catalogue');
    if (typeof row.latitude !== 'number' || !Number.isFinite(row.latitude) || Math.abs(row.latitude) > 90 ||
        typeof row.longitude !== 'number' || !Number.isFinite(row.longitude) || Math.abs(row.longitude) > 180) continue;
    if (row.displayName !== undefined && (typeof row.displayName !== 'string' || !row.displayName.trim())) throw new Error('Invalid map display name');
    sites.push({ id: Number(row.id), slug: row.slug, name: typeof row.displayName === 'string' ? row.displayName : row.name, latitude: row.latitude, longitude: row.longitude });
  }
  if (new Set(sites.map(site => site.id)).size !== sites.length) throw new Error('Duplicate map site');
  return sites;
}

/** Pixel buckets keep nearby markers selectable without another library. */
export function groupMapSites(sites: MapSite[], project: (site: MapSite) => {x:number;y:number}) {
  const groups: {sites:MapSite[];x:number;y:number}[] = [];
  const buckets = new Map<string, typeof groups>();
  for (const site of sites) {
    const point=project(site), x=Math.floor(point.x/48), y=Math.floor(point.y/48);
    let group: (typeof groups)[number] | undefined;
    for(let dx=-1;dx<=1&&!group;dx++)for(let dy=-1;dy<=1&&!group;dy++) {
      group=buckets.get(`${x+dx},${y+dy}`)?.find(candidate=>Math.hypot(candidate.x-point.x,candidate.y-point.y)<48);
    }
    if(group)group.sites.push(site);
    else {const next={sites:[site],...point};groups.push(next);const key=`${x},${y}`;buckets.set(key,[...(buckets.get(key)??[]),next]);}
  }
  return groups.map(group=>group.sites);
}

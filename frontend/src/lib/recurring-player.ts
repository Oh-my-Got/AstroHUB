import type {StreamState} from './streams';
export function resolvedVideo(row:StreamState|undefined,now=Date.now()):string|null {
 const id=row?.data?.videoId;
 return row?.state==='success'&&row.data?.status==='live'&&row.data.embeddable===true&&
  !!row.expiresAt&&Date.parse(row.expiresAt)>now&&typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
}
// Bind through a DOM property so status arriving before module initialization is retained.
export type RecurringMedia=HTMLElement & {streamResolution?:StreamState};

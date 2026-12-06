import {cloudLabel,unitValue,weatherFreshness} from './card-presentation';
import {formatDateTime,formatWeatherTime,formatWeatherDate} from './date-time';
import {catalogueCache} from './catalogue-cache';
import { normalizeConditions, effectiveConditions, conditionsText, type Conditions } from './conditions';
export function patchConditions(root: HTMLElement, value: Conditions) {
  const conditions=effectiveConditions(value), data=conditions.data;
  const setText=(element:Element|null,text:string)=>{if(element&&element.textContent!==text)element.textContent=text;};
  root.dataset.conditionsState=conditions.state;
  const isCard=root.hasAttribute('data-card-weather');
  setText(root.querySelector('[data-condition-status]'),isCard?weatherFreshness(conditions):conditionsText(conditions));
  if(isCard){
    setText(root.querySelector('[data-cloud-label]'),cloudLabel(data?.cloudCoverPercent));
    setText(root.querySelector('[data-cloud-percentage]'),data?.cloudCoverPercent==null?'':` · ${unitValue(data.cloudCoverPercent,'%')}`);
  }
  if (!isCard) {
    const cover = data?.cloudCoverPercent;
    setText(root.querySelector('[data-cloud-label]'), cover == null ? 'Cloud cover unknown' : cloudLabel(cover));
    setText(root.querySelector('[data-sky-visibility]'), cover == null ? '' :
      cover <= 20 ? 'Good sky visibility' : cover <= 70 ? 'Some clouds expected' : 'Limited sky visibility');
    const times = root.querySelector<HTMLElement>('[data-weather-times]');
    if (times) times.hidden = !data;
  }
  const units={temperatureC:'°C',humidityPercent:'%',cloudCoverPercent:'%',windSpeedKmh:'km/h'} as const;
  for (const key of Object.keys(units) as Array<keyof typeof units>) {
    const amount = data?.[key];
    const value = amount == null ? (isCard ? 'Unknown' : '—') :
      isCard ? unitValue(amount, units[key]) : `${String(amount).replace(/^-/, '−')}${key === 'windSpeedKmh' ? '\u202f' : ''}${units[key]}`;
    setText(root.querySelector(`[data-condition-field="${key}"]`), value);
  }
  for(const key of ['observedAt','fetchedAt','expiresAt'] as const){
    const element=root.querySelector<HTMLTimeElement>(`[data-condition-time="${key}"]`);
    const text=key==='observedAt'?data?.observedAt:conditions[key];
    setText(element,isCard?formatWeatherTime(text,conditions.fetchedAt):formatDateTime(text));if(element){element.dateTime=text??'';if(isCard)element.title=formatDateTime(text);}
  }
  if(isCard)setText(root.querySelector('[data-weather-date]'),conditions.fetchedAt?`${formatWeatherDate(conditions.fetchedAt)} · Riga time`:'Riga time');
}
export async function readConditions(url:string):Promise<unknown>{
  const response=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'});
  if(!response.ok)throw new Error('Conditions unavailable');return response.json();
}

export function mountDetailConditions(root: HTMLElement, slug: string) {
  const summary = root.querySelector<HTMLElement>('.conditions-summary')!;
  const button = root.querySelector<HTMLButtonElement>('[data-detail-refresh]')!;
  const notice = root.querySelector<HTMLElement>('[data-conditions-notice]')!;
  let pending = false, disposed = false, paused = false;
  let previous: Conditions | undefined;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;

  function refreshFreshness() {
    clearTimeout(expiryTimer); expiryTimer = undefined;
    if (disposed) return;
    if (!root.isConnected) { dispose(); return; }
    if (previous) {
      previous = effectiveConditions(previous);
      patchConditions(summary, previous);
      if (!paused && !document.hidden && previous.state === 'success' && previous.expiresAt) {
        expiryTimer = setTimeout(refreshFreshness, Math.min(2147483647, Math.max(0, Date.parse(previous.expiresAt) - Date.now())));
      }
    }
  }
  async function load() {
    if (pending || disposed) return;
    pending = true;
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    delete notice.dataset.error;
    notice.textContent = 'Updating weather\u2026';
    try {
      const next = normalizeConditions(await readConditions('/api/observatories/' + slug + '/conditions/'));
      if (!next || next.state === 'unavailable' || (!next.data && previous?.data)) throw new Error('Conditions unavailable');
      if (disposed) return;
      if (!root.isConnected) { dispose(); return; }
      previous = effectiveConditions(next);
      refreshFreshness();
      notice.textContent = previous.data ? '' : 'Weather data unavailable.';
    } catch {
      if (disposed) return;
      if (!root.isConnected) { dispose(); return; }
      previous = previous?.data ? { ...previous, state: 'stale' } :
        { state: 'unavailable', data: null, fetchedAt: null, expiresAt: null };
      refreshFreshness();
      notice.dataset.error = '';
      notice.textContent = 'Unable to update weather.';
    } finally {
      pending = false;
      if (!disposed) {
        button.removeAttribute('aria-busy');
        button.removeAttribute('aria-disabled');
      }
    }
  }
  const onClick = () => { void load(); };
  const onHide = (event: PageTransitionEvent) => {
    paused = true; clearTimeout(expiryTimer); expiryTimer = undefined;
    if (!event.persisted) dispose();
  };
  const onShow = () => { paused = false; refreshFreshness(); };
  function dispose() {
    disposed = true; clearTimeout(expiryTimer); expiryTimer = undefined;
    button.removeEventListener('click', onClick);
    document.removeEventListener('visibilitychange', refreshFreshness);
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('pageshow', onShow);
  }
  button.hidden = false;
  button.addEventListener('click', onClick);
  document.addEventListener('visibilitychange', refreshFreshness);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  void load();
  return dispose;
}

export function mountGalleryConditions(gallery:HTMLElement){
  let request:Promise<void>|undefined,disposed=false;
  const current=new Map<string,Conditions>();
  try {
    const embedded=JSON.parse(document.getElementById('observatory-catalogue')?.textContent??'[]');
    if(Array.isArray(embedded))for(const item of embedded){const value=normalizeConditions(item.enrichment);if(value){current.set(String(item.id),effectiveConditions(value));const card=gallery.querySelector<HTMLElement>(`[data-observatory-id="${item.id}"] .conditions-summary`);if(card&&value.state==='success'&&effectiveConditions(value).state==='stale')patchConditions(card,effectiveConditions(value));}}
  }catch{/* Core HTML still works if optional embedded enrichment is invalid. */}
  const notice=gallery.querySelector<HTMLElement>('[data-gallery-notice]')!;
  const retry=gallery.querySelector<HTMLButtonElement>('[data-gallery-retry]')!;
  function patch(){
    for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){
      const summary=card.querySelector<HTMLElement>('[data-card-weather]'),value=current.get(card.dataset.observatoryId!);
      if(summary){if(value)patchConditions(summary,value);else {const status=summary.querySelector('[data-condition-status]');if(status)status.textContent='Weather unavailable';}}
    }
  }
  const receive=(update:import('./gallery-cache').CacheUpdate)=>{
    if(disposed||!gallery.isConnected)return;
    try{
      const batch=update.ok?(update.value as {conditions?:unknown})?.conditions:null;
      if(!batch||typeof batch!=='object'||Array.isArray(batch))throw new Error('Invalid cache batch');
      for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){
        const id=card.dataset.observatoryId!;
        if(!Object.hasOwn(batch,id))continue;
        const conditions=normalizeConditions((batch as Record<string,unknown>)[id]);
        if(!conditions||conditions.state==='unknown')continue;
        const previous=current.get(id);
        current.set(id,!conditions.data&&previous?.data?{...previous,state:'stale'}:effectiveConditions(conditions));
      }
      retry.hidden=true;notice.textContent='';
    }catch{notice.textContent='Cached conditions could not be updated. Existing data is retained.';retry.hidden=false;}
    patch();
  };
  let unsubscribe: (()=>void)|undefined=catalogueCache.subscribe(receive);
  function load(retryRequest=false){
    if(retryRequest)request=undefined;
    return request??=(async()=>{
      retry.hidden=true;notice.textContent='';
      gallery.querySelectorAll('[data-card-weather] [data-condition-status]').forEach(el=>el.textContent='Updating weather\u2026');
      // Also consume a previously settled shared read if the other owner loaded first.
      try{receive({ok:true,value:await catalogueCache.load(retryRequest)});}catch{receive({ok:false});}
    })();
  }
  let ageTimer:ReturnType<typeof setInterval>|undefined;
  const startTimer=()=>{if(ageTimer===undefined)ageTimer=setInterval(()=>{
    if(!gallery.isConnected){dispose();return;}
    for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){const value=current.get(card.dataset.observatoryId!);const status=card.querySelector('[data-card-weather] [data-condition-status]');if(value&&status)status.textContent=weatherFreshness(value);}
  },30000);};
  let observer:IntersectionObserver|undefined;
  const onRetry=()=>{void load(true);};
  const pause=()=>{clearInterval(ageTimer);ageTimer=undefined;unsubscribe?.();unsubscribe=undefined;observer?.disconnect();};
  const onHide=(event:PageTransitionEvent)=>{pause();if(!event.persisted)dispose();};
  const onShow=(event:PageTransitionEvent)=>{if(event.persisted){unsubscribe??=catalogueCache.subscribe(receive);startTimer();patch();if(!request)observer?.observe(gallery);}};
  function dispose(){disposed=true;pause();retry.removeEventListener('click',onRetry);window.removeEventListener('pagehide',onHide);window.removeEventListener('pageshow',onShow);}
  startTimer();retry.addEventListener('click',onRetry);window.addEventListener('pagehide',onHide);window.addEventListener('pageshow',onShow);
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();void load();}},{rootMargin:'200px'});observer.observe(gallery);}else void load();
  return dispose;
}

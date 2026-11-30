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
  let pending = false;
  let previous: Conditions | undefined;

  async function load() {
    if (pending) return;
    pending = true;
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    delete notice.dataset.error;
    notice.textContent = 'Updating weather…';
    try {
      const next = normalizeConditions(await readConditions('/api/observatories/' + slug + '/conditions/'));
      if (!next || next.state === 'unavailable' || (!next.data && previous?.data)) throw new Error('Conditions unavailable');
      if (!root.isConnected) return;
      previous = effectiveConditions(next);
      patchConditions(summary, previous);
      notice.textContent = previous.data ? '' : 'Weather data unavailable.';
    } catch {
      if (!root.isConnected) return;
      patchConditions(summary, previous?.data ? { ...previous, state: 'stale' } :
        { state: 'unavailable', data: null, fetchedAt: null, expiresAt: null });
      notice.dataset.error = '';
      notice.textContent = 'Unable to update weather.';
    } finally {
      pending = false;
      button.removeAttribute('aria-busy');
      button.removeAttribute('aria-disabled');
    }
  }

  button.hidden = false;
  button.addEventListener('click', () => { void load(); });
  void load();
}

const galleryCache={async load(retry=false){return ((await catalogueCache.load(retry)) as {conditions:unknown}).conditions;}};

export function mountGalleryConditions(gallery:HTMLElement){
  let request:Promise<void>|undefined;
  const current=new Map<string,Conditions>();
  try {
    const embedded=JSON.parse(document.getElementById('observatory-catalogue')?.textContent??'[]');
    if(Array.isArray(embedded))for(const item of embedded){const value=normalizeConditions(item.enrichment);if(value){current.set(String(item.id),effectiveConditions(value));const card=gallery.querySelector<HTMLElement>(`[data-observatory-id="${item.id}"] .conditions-summary`);if(card&&value.state==='success'&&effectiveConditions(value).state==='stale')patchConditions(card,effectiveConditions(value));}}
  }catch{/* Core HTML still works if optional embedded enrichment is invalid. */}
  const notice=gallery.querySelector<HTMLElement>('[data-gallery-notice]')!;
  const retry=gallery.querySelector<HTMLButtonElement>('[data-gallery-retry]')!;
  function load(retryRequest=false){
    if(retryRequest)request=undefined;
    return request??= (async()=>{
      retry.hidden=true;notice.textContent='';
      gallery.querySelectorAll('[data-card-weather] [data-condition-status]').forEach(el=>el.textContent='Updating weather…');
      try{
        const batch=await galleryCache.load(retryRequest);
        if(!batch||typeof batch!=='object'||Array.isArray(batch))throw new Error('Invalid cache batch');
        if(!gallery.isConnected)return;
        for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){
          const id=card.dataset.observatoryId!;
          if(!Object.hasOwn(batch,id))continue;
          const conditions=normalizeConditions((batch as Record<string,unknown>)[id]);
          // Missing/malformed rows cannot erase a useful existing snapshot.
          if(!conditions||conditions.state==='unknown')continue;
          const previous=current.get(id);
          const next=!conditions.data&&previous?.data ? {...previous,state:'stale' as const} : effectiveConditions(conditions);

          current.set(id,next);
          const summary=card.querySelector<HTMLElement>('.conditions-summary');if(summary)patchConditions(summary,next);
        }
      }catch{if(gallery.isConnected){notice.textContent='Cached conditions could not be updated. Existing data is retained.';retry.hidden=false;}}
      finally {for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){const summary=card.querySelector<HTMLElement>('[data-card-weather]');const value=current.get(card.dataset.observatoryId!);if(summary){if(value)patchConditions(summary,value);else {const status=summary.querySelector('[data-condition-status]');if(status)status.textContent='Weather unavailable';}}}}
    })();
  }
  const ageTimer=setInterval(()=>{for(const card of gallery.querySelectorAll<HTMLElement>('[data-observatory-id]')){const value=current.get(card.dataset.observatoryId!);const status=card.querySelector('[data-card-weather] [data-condition-status]');if(value&&status)status.textContent=weatherFreshness(value);}},30000);
  window.addEventListener('pagehide',()=>clearInterval(ageTimer),{once:true});
  retry.addEventListener('click',()=>{void load(true);});
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'200px'});observer.observe(gallery);}else{void load();}
}

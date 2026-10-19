import {formatDateTime} from './date-time';
import {catalogueCache} from './catalogue-cache';
import { normalizeConditions, effectiveConditions, conditionsText, type Conditions } from './conditions';
export function patchConditions(root: HTMLElement, value: Conditions) {
  const conditions=effectiveConditions(value), data=conditions.data;
  const setText=(element:Element|null,text:string)=>{if(element&&element.textContent!==text)element.textContent=text;};
  root.dataset.conditionsState=conditions.state;
  const cloud=root.closest('.observatory-card')?.querySelector<HTMLElement>('[data-cloud-cover]');
  if(cloud){const value=cloud.querySelector('[data-condition-field]');if(value)value.textContent=data?.cloudCoverPercent==null?'Unknown':`${data.cloudCoverPercent} %`;cloud.hidden=data?.cloudCoverPercent==null;cloud.title=conditions.state==='stale'?'Cloud cover · Stale cached data':'Cloud cover';}
  setText(root.querySelector('[data-condition-status]'),conditionsText(conditions));
  const units={temperatureC:'°C',humidityPercent:'%',cloudCoverPercent:'%',windSpeedKmh:'km/h'} as const;
  for(const [key,unit] of Object.entries(units))setText(root.querySelector(`[data-condition-field="${key}"]`),data?.[key as keyof typeof units]==null?'Unknown':`${data[key as keyof typeof units]} ${unit}`);
  for(const key of ['observedAt','fetchedAt','expiresAt'] as const){
    const element=root.querySelector<HTMLTimeElement>(`[data-condition-time="${key}"]`);
    const text=key==='observedAt'?data?.observedAt:conditions[key];
    setText(element,formatDateTime(text));if(element)element.dateTime=text??'';
  }
  root.querySelectorAll<HTMLElement>('dl,.conditions-times').forEach(element=>{element.hidden=!data;});
}
export async function readConditions(url:string):Promise<unknown>{
  const response=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'});
  if(!response.ok)throw new Error('Conditions unavailable');return response.json();
}

export function mountDetailConditions(root:HTMLElement,slug:string){
  const summary=root.querySelector<HTMLElement>('.conditions-summary')!;
  const button=root.querySelector<HTMLButtonElement>('button')!;
  const notice=root.querySelector<HTMLElement>('[data-conditions-notice]')!;
  let pending=false;
  async function load(){
    if(pending)return;pending=true;button.disabled=true;
    const status=summary.querySelector('[data-condition-status]');if(!summary.querySelector('dl')?.hasAttribute('hidden'))notice.textContent='Updating conditions…';else if(status)status.textContent='Loading conditions…';
    try{
      const data=normalizeConditions(await readConditions(`/api/observatories/${slug}/conditions/`));
      if(!data)throw new Error('Invalid conditions');if(!root.isConnected)return;
      patchConditions(summary,data);notice.textContent='';
    }catch{if(root.isConnected){if(summary.dataset.conditionsState==='unknown')patchConditions(summary,{state:'unavailable',data:null,fetchedAt:null,expiresAt:null});notice.textContent='Unable to update conditions. Existing cached data is retained.';}}
    finally{pending=false;if(root.isConnected)button.disabled=false;}
  }
  button.hidden=false;button.addEventListener('click',()=>{void load();});void load();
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
          if(JSON.stringify(previous)===JSON.stringify(next))continue;
          current.set(id,next);
          const summary=card.querySelector<HTMLElement>('.conditions-summary');if(summary)patchConditions(summary,next);
        }
      }catch{if(gallery.isConnected){notice.textContent='Cached conditions could not be updated. Existing data is retained.';retry.hidden=false;}}
    })();
  }
  retry.addEventListener('click',()=>{void load(true);});
  if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'200px'});observer.observe(gallery);}else{void load();}
}

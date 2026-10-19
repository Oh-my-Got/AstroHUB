import {normalizeStreams,streamText,type StreamState} from './streams';
import {catalogueCache} from './catalogue-cache';
export function mountDetailStreams(root:HTMLElement){
 const button=root.querySelector<HTMLButtonElement>('[data-stream-retry]')!,notice=root.querySelector<HTMLElement>('[data-stream-notice]')!;
 let pending=false,rows:StreamState[]=[];
 function patch(){for(const row of rows){const target=root.querySelector(`[data-feed-id="${row.feedId}"] [data-stream-status]`);if(target)target.textContent=streamText(row);}}
 async function load(){
  if(pending)return;pending=true;button.disabled=true;notice.textContent='Checking feed status…';
  try {
   const response=await fetch(`/api/observatories/${root.dataset.streamsSlug}/streams/`,{cache:'no-store',signal:AbortSignal.timeout(12000),redirect:'error'});
   if(!response.ok)throw new Error();const data=normalizeStreams(await response.json());if(!root.isConnected)return;rows=data;patch();notice.textContent='';
  }catch{if(root.isConnected){patch();notice.textContent='Status could not be updated. Source links and players remain available.';}}
  finally{pending=false;if(root.isConnected)button.disabled=false;}
 }
 button.hidden=false;button.addEventListener('click',()=>{void load();});void load();
 const timer=setInterval(patch,30000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}
export function mountGalleryStreams(root:HTMLElement){
 let rows:StreamState[]=[],pending=false;
 const notice=root.querySelector<HTMLElement>('[data-stream-cache-notice]'),retry=root.querySelector<HTMLButtonElement>('[data-stream-cache-retry]');
 function patch(){
  for(const card of root.querySelectorAll<HTMLElement>('[data-observatory-id]')){
   const matches=rows.filter(row=>row.observatoryId===Number(card.dataset.observatoryId));
   const target=card.querySelector('[data-stream-summary]');
   if(target&&matches.length){
    for(const row of matches){
     let detail=target.querySelector<HTMLDetailsElement>(`[data-status-feed="${row.feedId}"]`);
     if(!detail){
      if(!target.querySelector('[data-status-feed]'))target.replaceChildren();
      detail=document.createElement('details');detail.name='source-check-details';detail.className='stream-status';detail.dataset.statusFeed=String(row.feedId);
      const line=document.createElement('div');line.className='source-status-row';
      const badge=document.createElement('span');badge.className='stream-badge';line.append(badge);
      const provider=document.createElement('span');provider.textContent='YouTube';line.append(provider);
      const trigger=document.createElement('summary');trigger.className='stream-check-icon';trigger.textContent='ⓘ';trigger.title='Last availability check';detail.append(trigger);
      target.append(line);line.append(detail);
      const info=document.createElement('p');info.className='stream-info';detail.append(info);
     }
     const expired=!!row.checkedAt&&Date.now()-Date.parse(row.checkedAt)>=24*60*60_000;
     const status=expired?'unknown':row.data?.status??(row.state==='unavailable'?'unavailable':'unknown');
     const stale=!expired&&!!row.data&&(row.state==='stale'||Date.parse(row.expiresAt!)<=Date.now());
     const label={live:'Live',offline:'Not live',scheduled:'Scheduled',unknown:'Unknown',unavailable:'Unavailable'}[status];
     const badge=detail.parentElement!.querySelector<HTMLElement>('.stream-badge')!;
     badge.textContent=`${label}${stale?' · Stale':''}`;badge.dataset.status=stale?'stale':status;
     detail.querySelector('summary')!.setAttribute('aria-label',`Source ${row.feedId}: ${label}${stale?', stale data':''}. Show last availability check`);
     detail.querySelector('summary')!.title=streamText(row);
     detail.querySelector('p')!.textContent=`Source ${row.feedId}. ${streamText(row)}`;
    }
   }
  }
 }
 async function load(again=false){
  if(pending)return;pending=true;if(retry)retry.disabled=true;
  try{const batch=await catalogueCache.load(again) as {streams:unknown};rows=normalizeStreams(batch.streams);if(root.isConnected){patch();if(notice)notice.textContent='';if(retry)retry.hidden=true;}}
  catch{if(notice)notice.textContent='Cached feed status is unavailable.';if(retry)retry.hidden=false;}
  finally{pending=false;if(retry)retry.disabled=false;}
 }
 retry?.addEventListener('click',()=>{void load(true);});
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'300px'});observer.observe(root);window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});}
 else void load();
 const timer=setInterval(patch,30000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}

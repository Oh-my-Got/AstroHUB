import {cardStreamStatus,streamLabels} from './card-presentation';
import {normalizeStreams,streamText,type StreamState} from './streams';
import {catalogueCache} from './catalogue-cache';
import type {RecurringMedia} from './recurring-player';
export function mountDetailStreams(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-stream-retry]')!;
  const notice = root.querySelector<HTMLElement>('[data-stream-notice]')!;
  const badge = root.closest('.detail-panels')?.querySelector<HTMLElement>('[data-primary-stream]');
  const rows = new Map<number, StreamState>();
  let pending = false;

  function patch() {
    const media=root.closest('.detail-panels')?.querySelector<RecurringMedia>('[data-recurring="true"]');
    if(media){media.streamResolution=rows.get(Number(media.dataset.feedId));media.dispatchEvent(new Event('stream-resolution'));}
    for (const row of rows.values()) {
      const target = root.querySelector('[data-feed-id="' + row.feedId + '"] [data-stream-status]');
      if (target) target.textContent = streamText(row);
    }
    if (badge) {
      const primary = rows.get(Number(badge.dataset.primaryStream));
      const status = cardStreamStatus(primary ? [primary] : []);
      badge.dataset.status = status;
      badge.textContent = streamLabels[status];
    }
  }

  async function load() {
    if (pending) return;
    pending = true;
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    delete notice.dataset.error;
    notice.textContent = 'Checking stream status…';
    try {
      const response = await fetch('/api/observatories/' + root.dataset.streamsSlug + '/streams/', {
        cache: 'no-store', signal: AbortSignal.timeout(12000), redirect: 'error',
      });
      if (!response.ok) throw new Error('Stream status unavailable');
      const updates = normalizeStreams(await response.json());
      if (!root.isConnected) return;
      for (const row of updates) {
        if (root.closest('.detail-panels')?.querySelector('[data-recurring="true"]') || row.data || !rows.get(row.feedId)?.data) rows.set(row.feedId, row);
      }
      patch();
      if (updates.some(row => row.state === 'unavailable')) throw new Error('Stream status unavailable');
      notice.textContent = '';
    } catch {
      if (!root.isConnected) return;
      notice.dataset.error = '';
      notice.textContent = 'Status could not be updated.';
    } finally {
      pending = false;
      button.removeAttribute('aria-busy');
      button.removeAttribute('aria-disabled');
    }
  }

  button.hidden = false;
  button.addEventListener('click', () => { void load(); });
  void load();
  const tick=()=>{patch();if(root.closest('.detail-panels')?.querySelector('[data-recurring="true"]')&&!document.hidden)void load();};
  let timer = setInterval(tick, 30000);
  window.addEventListener('pagehide', () => clearInterval(timer));
  window.addEventListener('pageshow', event => { if (event.persisted) { tick(); timer = setInterval(tick, 30000); } });
}

export function mountGalleryStreams(root:HTMLElement){
 let rows:StreamState[]=[],pending=false,started=false,lastRead=0,retryDelay=60000;
 const notice=root.querySelector<HTMLElement>('[data-stream-cache-notice]'),retry=root.querySelector<HTMLButtonElement>('[data-stream-cache-retry]');
 function patch(){
  for(const card of root.querySelectorAll<HTMLElement>('[data-observatory-id]')){
   const matches=rows.filter(row=>row.observatoryId===Number(card.dataset.observatoryId));
   const badge=card.querySelector<HTMLElement>('.stream-badge');
   if(!badge)continue;
   const status=cardStreamStatus(matches);
   if(badge.textContent!==streamLabels[status])badge.textContent=streamLabels[status];
   badge.dataset.status=status;
   badge.title=matches.length?matches.map(streamText).join('\n'):'The API has not confirmed the current broadcast state.';

  }
 }
 async function load(again=false){
  if(pending)return;pending=true;started=true;lastRead=Date.now();if(retry)retry.disabled=true;
  try{const batch=await catalogueCache.load(again) as {streams:unknown};rows=normalizeStreams(batch.streams);retryDelay=60000;if(root.isConnected){patch();if(notice)notice.textContent='';if(retry)retry.hidden=true;}}
  catch{retryDelay=Math.min(retryDelay*2,15*60000);if(notice)notice.textContent='Cached feed status is unavailable.';if(retry)retry.hidden=false;}
  finally{pending=false;if(retry)retry.disabled=false;}
 }
 retry?.addEventListener('click',()=>{void load(true);});
 if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'300px'});observer.observe(root);window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});}
 else void load();
 const refresh=()=>{if(started&&!document.hidden&&root.isConnected&&Date.now()-lastRead>=retryDelay)void load(true);};
 let timer:ReturnType<typeof setInterval>|undefined;
 const startTimer=()=>{if(timer===undefined)timer=setInterval(()=>{patch();refresh();},30000);};
 startTimer();
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('pageshow',event=>{if(event.persisted){startTimer();if(started)void load(true);}});
 window.addEventListener('pagehide',()=>{clearInterval(timer);timer=undefined;});
}

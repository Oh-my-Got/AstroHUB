import { twitchPlayerUrl } from './player-source';
import {resolvedVideo,type RecurringMedia} from './recurring-player';
interface Player {destroy():void;}
interface YouTubeAPI {Player:new(element:HTMLIFrameElement,options:{events:{onReady:()=>void;onError:()=>void}})=>Player;}
declare global {interface Window {YT?:YouTubeAPI;onYouTubeIframeAPIReady?:()=>void;}}
let sdk:Promise<YouTubeAPI>|undefined;
function loadSDK():Promise<YouTubeAPI> {
 if(window.YT?.Player)return Promise.resolve(window.YT);
 return sdk??=new Promise<YouTubeAPI>((resolve,reject)=>{
  const script=document.createElement('script');
  const fail=()=>{clearTimeout(timer);script.remove();sdk=undefined;reject(new Error('Player unavailable'));};
  const timer=setTimeout(fail,12000);
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);if(window.YT?.Player)resolve(window.YT);else fail();};
  script.src='https://www.youtube.com/iframe_api';script.referrerPolicy='strict-origin-when-cross-origin';script.onerror=fail;document.head.append(script);
 });
}
export function mountPlayer(root:HTMLElement){
 const stage=root.querySelector<HTMLElement>('[data-media-stage]')!,notice=root.querySelector<HTMLElement>('[data-player-notice]');
 if(!notice)return;
 if(root.dataset.provider==='Twitch'){
  const channel=root.dataset.video??'';
  let frame:HTMLIFrameElement|undefined;
  const clear=()=>{frame?.remove();frame=undefined;};
  const update=()=>{
   const url=twitchPlayerUrl(channel,new URL(location.href));
   if(!url){clear();notice.textContent='Twitch requires HTTPS or http://localhost. Open the source link to watch.';return;}
   if(stage.clientWidth<400||stage.clientHeight<300){clear();notice.textContent='Twitch needs a player area of at least 400 × 300 pixels. Widen the window or open the source link.';return;}
   if(frame)return;
   frame=document.createElement('iframe');frame.title=root.dataset.title??'Twitch player';
   frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.src=url;stage.append(frame);
   // iframe load does not establish video playback or channel availability.
   notice.textContent='Use the Twitch player controls to start playback. If playback is unavailable, open the source link.';
  };
  const observer=new ResizeObserver(update);observer.observe(stage);
  window.addEventListener('pagehide',()=>{observer.disconnect();clear();});
  window.addEventListener('pageshow',event=>{if(event.persisted){observer.observe(stage);update();}});
  update();return;
 }
 const recurring=root.dataset.recurring==='true';
 const sourceLink=root.querySelector<HTMLAnchorElement>('.media-source a');
 const directory=sourceLink?.href;
 let id=recurring?null:root.dataset.video;if(!recurring&&(!id||!/^[A-Za-z0-9_-]{11}$/.test(id)))return;
 let player:Player|undefined,generation=0,timer:ReturnType<typeof setTimeout>|undefined;
 let expiry:ReturnType<typeof setTimeout>|undefined;
 function reset(){generation++;clearTimeout(timer);player?.destroy();player=undefined;stage.replaceChildren();}
 window.addEventListener('pagehide',()=>{clearTimeout(expiry);reset();});
 window.addEventListener('pageshow',event=>{if(event.persisted){if(recurring){id=null;updateRecurring();}else void openPlayer();}});
 async function openPlayer(){
  if(!id)return;
  reset();const epoch=generation;notice!.textContent='';
  function fail(){if(epoch!==generation)return;reset();stage.textContent='Player unavailable.';notice!.textContent='YouTube could not open this video. Reload the page or use its source link.';}
  try {
   const frame=document.createElement('iframe');frame.title=root.dataset.title??'YouTube player';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
   const url=new URL('https://www.youtube-nocookie.com/embed/'+id);url.search=new URLSearchParams({enablejsapi:'1',origin:location.origin,autoplay:'0',playsinline:'1',controls:'1'}).toString();frame.src=url.href;stage.append(frame);
   // The embed works without the monitoring SDK. Slow third-party scripts must
   // not destroy a usable player or require a second click to warm their cache.
   const slow=()=>{if(epoch!==generation||!root.isConnected)return;notice!.textContent='YouTube is taking longer to respond. You can use its player controls or open the source link.';};
   let api:YouTubeAPI;
   try{api=await loadSDK();}catch{slow();return;}
   if(epoch!==generation||!root.isConnected)return;
   timer=setTimeout(slow,12000);
   player=new api.Player(frame,{events:{onReady:()=>{if(epoch!==generation)return;clearTimeout(timer);notice!.textContent='';},onError:fail}});
  }catch{fail();}
 }
 function updateRecurring(){
  const row=(root as RecurringMedia).streamResolution;
  const next=resolvedVideo(row);clearTimeout(expiry);
  if(next){
   if(sourceLink)sourceLink.href=`https://www.youtube.com/watch?v=${next}`;
   if(next!==id){id=next;void openPlayer();}
   expiry=setTimeout(updateRecurring,Math.max(1,Date.parse(row!.expiresAt!)-Date.now()));
  }else{
   if(sourceLink&&directory)sourceLink.href=directory;
   id=null;reset();
   stage.textContent=row?.state==='success'&&row.data?.status==='offline'?'No active broadcast.':row?.state==='success'&&row.data?.status==='scheduled'?'Broadcast scheduled.':'Current broadcast unavailable.';
   notice!.textContent='This programme uses recurring sessions. Check again later or open the channel’s broadcast directory.';
  }
 }
 if(recurring){root.addEventListener('stream-resolution',updateRecurring);updateRecurring();}
 else void openPlayer();
}

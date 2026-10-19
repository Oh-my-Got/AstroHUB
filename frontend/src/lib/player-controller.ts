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
 const close=root.querySelector<HTMLButtonElement>('[data-close-player]')!;
 const buttons=[...root.querySelectorAll<HTMLButtonElement>('[data-play-video]')];
 let player:Player|undefined,generation=0,timer:ReturnType<typeof setTimeout>|undefined,active:HTMLButtonElement|undefined;
 function reset(){generation++;clearTimeout(timer);player?.destroy();player=undefined;stage.replaceChildren();close.hidden=true;buttons.forEach(b=>b.disabled=false);}
 close.addEventListener('click',()=>{reset();stage.textContent='Player closed.';notice.textContent='';active?.focus();});
 window.addEventListener('pagehide',reset);
 buttons.forEach(button=>{button.hidden=false;button.addEventListener('click',async()=>{
  const id=button.dataset.playVideo;if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return;
  reset();active=button;const epoch=generation;button.disabled=true;close.hidden=false;close.focus();notice.textContent='Opening YouTube player…';
  function fail(){if(epoch!==generation)return;reset();stage.textContent='Player unavailable.';notice!.textContent='YouTube could not open this video. Retry the player or use its source link.';button.focus();}
  try {
   const api=await loadSDK();if(epoch!==generation||!root.isConnected)return;
   const frame=document.createElement('iframe');frame.title=button.dataset.title??'YouTube player';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
   const url=new URL('https://www.youtube-nocookie.com/embed/'+id);url.search=new URLSearchParams({enablejsapi:'1',origin:location.origin,autoplay:'0',playsinline:'1',controls:'1'}).toString();frame.src=url.href;stage.append(frame);
   timer=setTimeout(fail,12000);
   player=new api.Player(frame,{events:{onReady:()=>{if(epoch!==generation)return;clearTimeout(timer);notice!.textContent='Player ready. Press Play in YouTube to watch.';},onError:fail}});
  }catch{fail();}
 });});
}

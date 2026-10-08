import {useEffect,useRef,useState} from 'react';
import {mapSitesFromSnapshot} from '../lib/map-data';
import type {MapController} from '../lib/leaflet-map';

export default function ObservatoryMap({datasetId='observatory-catalogue'}:{datasetId?:string}) {
  const surface=useRef<HTMLDivElement>(null);
  const controller=useRef<MapController|null>(null);
  const [state,setState]=useState<'idle'|'loading'|'ready'|'empty'|'error'>('idle');
  const [interaction,setInteraction]=useState(false);
  const [tileError,setTileError]=useState(false);
  useEffect(()=>{
    let disposed=false;
    async function load(){
      setState('loading');
      try{
        const text=document.getElementById(datasetId)?.textContent;
        if(!text)throw new Error('Missing catalogue');
        const sites=mapSitesFromSnapshot(text);
        if(!sites.length){setState('empty');return;}
        const {createLeafletMap}=await import('../lib/leaflet-map');
        if(disposed||!surface.current)return;
        controller.current=createLeafletMap(surface.current,sites,()=>{if(!disposed)setTileError(true);});
        setState('ready');
      }catch{if(!disposed)setState('error');}
    }
    void load();
    return()=>{disposed=true;controller.current?.dispose();controller.current=null;};
  },[datasetId]);
  function toggle(){const next=!interaction;controller.current?.setInteraction(next);setInteraction(next);}
  function escape(event:React.KeyboardEvent){if(event.key==='Escape'){controller.current?.setInteraction(false);setInteraction(false);}}
  const message=state==='error'?'Map unavailable. Use the observatory locations below.':state==='empty'?'No map coordinates are available. All observatories remain in the list below.':state==='loading'?'Loading map… The location list remains available.':state==='ready'?(tileError?'Map tiles unavailable. Markers and location links remain available.':'Map ready. Select a marker to see observatory links.'):'Interactive map not loaded. The location list below is always available.';
  return <div className="observatory-map" data-map-state={state} onKeyDown={escape}>
    <p role="status" className="map-status">{message}</p>
    <div className="map-controls" hidden={state!=='ready'}>
      <button type="button" onClick={()=>controller.current?.zoomIn()} aria-label="Zoom map in">+</button>
      <button type="button" onClick={()=>controller.current?.zoomOut()} aria-label="Zoom map out">−</button>
      <button type="button" onClick={()=>controller.current?.reset()}>World view</button>
      <button type="button" aria-pressed={interaction} onClick={toggle}>{interaction?'Disable map interaction':'Enable map interaction'}</button>
    </div>
    <p className="map-instructions" hidden={state!=='ready'}>Use the zoom buttons or select a marker. Enable interaction to drag, pinch or pan with arrow keys. Escape disables interaction; Tab leaves the map. Page scrolling works while interaction is disabled.</p>
    <div ref={surface} className="map-surface" role="region" aria-label="World map of observatory locations" tabIndex={state==='ready'?0:-1} />
  </div>;
}

import {useEffect,useRef,useState} from 'react';
import type {CatalogueObservatory} from '../lib/catalogue';
import {mapSitesFromSnapshot} from '../lib/map-data';
import type {MapController} from '../lib/leaflet-map';

export default function ObservatoryMap({datasetId='observatory-catalogue'}:{datasetId?:string}) {
  const surface=useRef<HTMLDivElement>(null);
  const controller=useRef<MapController|null>(null);
  const [state,setState]=useState<'idle'|'loading'|'ready'|'empty'|'error'>('idle');
  const [interaction,setInteraction]=useState(false);
  const [selected,setSelected]=useState<CatalogueObservatory|null>(null);
  const [choices,setChoices]=useState<CatalogueObservatory[]>([]);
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
        const rows=JSON.parse(text) as CatalogueObservatory[];
        const choices=rows.filter(row=>sites.some(site=>site.id===row.id));
        setChoices(choices);setSelected(choices[0]??null);
        const {createLeafletMap}=await import('../lib/leaflet-map');
        if(disposed||!surface.current)return;
        controller.current=createLeafletMap(surface.current,sites,()=>{if(!disposed)setTileError(true);},site=>{if(!disposed)setSelected(choices.find(row=>row.id===site.id)??null);});
        setState('ready');
      }catch{if(!disposed)setState('error');}
    }
    void load();
    return()=>{disposed=true;controller.current?.dispose();controller.current=null;};
  },[datasetId]);
  function toggle(){const next=!interaction;controller.current?.setInteraction(next);setInteraction(next);}
  function escape(event:React.KeyboardEvent){if(event.key==='Escape'){controller.current?.setInteraction(false);setInteraction(false);}}
  const message=state==='error'?'Map unavailable. Use the observatory locations below.':state==='empty'?'No map coordinates are available. All observatories remain in the list below.':state==='loading'?'Loading map… The location list remains available.':state==='ready'?(tileError?'Map tiles unavailable. Markers and location links remain available.':''):'Interactive map not loaded. The location list below is always available.';
  return <div className="map-composition"><div className="observatory-map" data-map-state={state} onKeyDown={escape}>
    <div className="map-controls" hidden={state!=='ready'}>
      <button type="button" onClick={()=>controller.current?.zoomIn()} aria-label="Zoom map in">+</button>
      <button type="button" onClick={()=>controller.current?.zoomOut()} aria-label="Zoom map out">−</button>
      <button type="button" onClick={()=>controller.current?.reset()}>World view</button>
      <button type="button" aria-pressed={interaction} onClick={toggle}>{interaction?'Disable map interaction':'Enable map interaction'}</button>
    </div>
    <p id={`map-help-${datasetId}`} className="map-instructions" hidden={state!=='ready'}>Use the zoom buttons or select a marker. Enable interaction to drag, pinch or pan with arrow keys. Escape disables interaction; Tab leaves the map. Page scrolling works while interaction is disabled.</p>
    <div ref={surface} className="map-surface" role="region" aria-label="World map of observatory locations" aria-describedby={`map-help-${datasetId}`} tabIndex={state==='ready'?0:-1} />
    <p role="status" className="map-status" hidden={!message}>{message}</p>
  </div><aside className="map-selection" aria-label="Selected observatory" aria-live="polite">
      {selected ? <>
        <p className="eyebrow">{selected.country}</p><h3>{selected.name}</h3>
        <a href={'/observatories/'+selected.slug+'/'}>Explore this observatory ↗</a>
        <p className="map-coordinates">{Math.abs(selected.latitude!).toFixed(2)}° {selected.latitude!>=0?'N':'S'} / {Math.abs(selected.longitude!).toFixed(2)}° {selected.longitude!>=0?'E':'W'}</p>

        <label className="map-picker">Choose an observatory<select value={selected.id} onChange={event=>{const site=choices.find(site=>site.id===Number(event.target.value))??null;setSelected(site);if(site&&site.latitude!==null&&site.longitude!==null)controller.current?.focus(site.latitude,site.longitude);}}>{choices.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
      </> : <><p className="eyebrow">Your next destination</p><h3>A world of discovery.</h3><p>Select a map marker or browse the observatory locations below.</p></>}
    </aside></div>;
}

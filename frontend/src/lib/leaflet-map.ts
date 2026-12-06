import * as L from 'leaflet';
import land from '../assets/world-land.json';
import type {GeoJsonObject} from 'geojson';
import leafletStyles from 'leaflet/dist/leaflet.css?inline';
import {groupMapSites,type MapSite} from './map-data';
export interface MapController {setInteraction(enabled:boolean):void;zoomIn():void;zoomOut():void;reset():void;focus(id:number):void;dispose():void;}

export function createLeafletMap(host:HTMLElement,sites:MapSite[],onTileAvailability:(unavailable:boolean)=>void,onSelect?:(site:MapSite)=>void):MapController {
  const style=document.createElement('style');style.dataset.leafletStyles='true';style.textContent=leafletStyles;document.head.append(style);
  const map=L.map(host,{zoomControl:false,zoomSnap:1,scrollWheelZoom:false,dragging:false,touchZoom:false,doubleClickZoom:false,boxZoom:false,keyboard:false,inertia:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,minZoom:0,maxZoom:12,maxBounds:[[-85.0511,-180],[85.0511,180]],maxBoundsViscosity:1});
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    opacity:0,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',maxZoom:12,updateWhenIdle:true,keepBuffer:1,noWrap:true,bounds:[[-85.0511,-180],[85.0511,180]],
  });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let fallback = true, timedOut = false;
  let reported: boolean | undefined;
  const tiles = new Map<HTMLElement, {coords:L.Coords; state:'pending'|'loaded'|'failed'}>();
  function assessTiles() {
    if (layer.isLoading() && !timedOut) return;
    const viewport = map.getPixelBounds(), size = layer.getTileSize();
    let total = 0, loaded = 0;
    for (const tile of tiles.values()) {
      if (tile.coords.z !== map.getZoom()) continue;
      const min = L.point(tile.coords.x * size.x, tile.coords.y * size.y);
      if (!viewport.overlaps(L.bounds(min, min.add(size)))) continue;
      total++;
      if (tile.state === 'loaded') loaded++;
    }
    // Assess the settled current viewport, not a lifetime success flag or one failed tile.
    // Pending tiles count as unavailable only after the existing eight-second deadline.
    fallback = loaded === 0 || (total - loaded >= 2 && loaded * 2 < total);
    layer.setOpacity(fallback ? 0 : 1);
    if (fallback) { if (!map.hasLayer(atlas)) atlas.addTo(map); }
    else if (map.hasLayer(atlas)) map.removeLayer(atlas);
    if (reported !== fallback) { reported = fallback; onTileAvailability(fallback); }
  }
  layer.on('loading', () => {
    timedOut = false; clearTimeout(timeout);
    timeout = setTimeout(() => { timedOut = true; assessTiles(); }, 8000);
  });
  layer.on('tileloadstart', event => { tiles.set(event.tile, {coords:event.coords, state:'pending'}); });
  layer.on('tileload', event => { const tile=tiles.get(event.tile); if(tile)tile.state='loaded'; if(timedOut)assessTiles(); });
  layer.on('tileerror', event => { const tile=tiles.get(event.tile); if(tile)tile.state='failed'; });
  layer.on('tileunload', event => { tiles.delete(event.tile); });
  layer.on('load', () => { clearTimeout(timeout); assessTiles(); });
  layer.addTo(map);
  // Local atlas silhouette remains usable when remote tiles fail.
  const atlas=L.layerGroup();
  L.geoJSON(land as unknown as GeoJsonObject,{interactive:false,style:{color:'var(--color-map-land-border)',weight:.6,fillColor:'var(--color-map-land)',fillOpacity:.94},attribution:'<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>'}).addTo(atlas);
  for(let latitude=-60;latitude<=60;latitude+=30)L.polyline([[latitude,-180],[latitude,180]],{interactive:false,color:'var(--color-map-land-border)',weight:.4,opacity:.25}).addTo(atlas);
  for(let longitude=-180;longitude<=180;longitude+=30)L.polyline([[-80,longitude],[80,longitude]],{interactive:false,color:'var(--color-map-land-border)',weight:.4,opacity:.25}).addTo(atlas);
  const markers=L.layerGroup().addTo(map);
  let selectedId=sites[0]?.id;
  let rendered:Array<{marker:L.Marker;group:MapSite[]}>=[];
  function select(id:number){
    selectedId=id;
    for(const {marker,group} of rendered){const active=group.some(site=>site.id===id);const element=marker.getElement();element?.classList.toggle('is-selected',active);element?.setAttribute('aria-pressed',String(active));marker.setZIndexOffset(active?500:0);}
  }
  function redraw(){
    if(fallback&&!map.hasLayer(atlas))atlas.addTo(map);
    markers.clearLayers();rendered=[];
    for(const group of groupMapSites(sites,site=>map.project([site.latitude,site.longitude],map.getZoom()))){
      const first=group[0];
      const label=group.length===1?`View ${first.name}`:`${group.length} observatories: ${group.map(site=>site.name).join(', ')}`;
      const icon=L.divIcon({className:`observatory-marker${group.length>1?' is-cluster':''}`,html:`<span aria-hidden="true">${group.length===1?'✦':group.length}</span>`,iconSize:[44,44],iconAnchor:[22,22]});
      const marker=L.marker([first.latitude,first.longitude],{icon,keyboard:true,autoPanOnFocus:false}).addTo(markers);
      rendered.push({marker,group});
      const popup=document.createElement('div');
      const heading=document.createElement('p');heading.textContent=group.length===1?first.name:`${group.length} observatories in this area`;popup.append(heading);
      const list=document.createElement('ul');
      for(const site of group){const li=document.createElement('li'),link=document.createElement('a');link.href=`/observatories/${site.slug}/`;link.textContent=`View ${site.name}`;li.append(link);list.append(li);}
      popup.append(list);
      if(group.length>1){const button=document.createElement('button');button.type='button';button.textContent='Zoom to these locations';button.addEventListener('click',()=>{map.fitBounds(L.latLngBounds(group.map(site=>[site.latitude,site.longitude] as L.LatLngTuple)),{animate:false,maxZoom:8,padding:[40,40]});host.focus({preventScroll:true});});popup.append(button);}
      marker.bindPopup(popup,{autoPan:false,closeButton:true,maxWidth:320,maxHeight:Math.max(100,host.clientHeight-80)});
      marker.on('popupopen',()=>{
        select(first.id);onSelect?.(first);
        const box=marker.getPopup()?.getElement()?.getBoundingClientRect(),bounds=host.getBoundingClientRect();
        if(!box)return;
        const dx=box.left<bounds.left+12?box.left-bounds.left-12:box.right>bounds.right-12?box.right-bounds.right+12:0;
        const dy=box.top<bounds.top+12?box.top-bounds.top-12:box.bottom>bounds.bottom-12?box.bottom-bounds.bottom+12:0;
        if(dx||dy)map.setView(map.unproject(map.project(map.getCenter()).add(L.point(dx,dy))),map.getZoom(),{animate:false});
      });
      const element=marker.getElement();element?.setAttribute('aria-label',label);
      element?.addEventListener('keydown',event=>{if(event.key===' '){event.preventDefault();marker.openPopup();}});
    }
    if(selectedId!==undefined)select(selectedId);
  }
  function reset(){map.fitBounds([[-55,-180],[75,180]],{animate:false,padding:[0,0]});}
  map.on('zoomend',redraw);
  map.on('moveend',assessTiles);
  reset();redraw();host.style.touchAction='pan-y';
  let interactive=false;
  const panKeys:Record<string,[number,number]>={ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]};
  const keydown=(event:KeyboardEvent)=>{
    const offset=panKeys[event.key];
    if(!interactive||!offset||event.altKey||event.ctrlKey||event.metaKey)return;
    event.preventDefault();event.stopPropagation();const delta=L.point(offset.map(value=>event.shiftKey?value*3:value) as [number,number]);map.setView(map.unproject(map.project(map.getCenter()).add(delta)),map.getZoom(),{animate:false});
  };
  host.addEventListener('keydown',keydown);
  const resize=new ResizeObserver(()=>map.invalidateSize({animate:false,pan:false}));resize.observe(host);
  return {
    setInteraction(enabled){
      interactive=enabled;host.style.touchAction=enabled?'none':'pan-y';
      for(const handler of [map.dragging,map.touchZoom])if(enabled)handler.enable();else handler.disable();
      if(!enabled)map.closePopup();
    },
    zoomIn(){map.zoomIn(1,{animate:false});},zoomOut(){map.zoomOut(1,{animate:false});},reset,
    focus(id){const site=sites.find(site=>site.id===id);if(!site)return;select(id);map.closePopup();map.setView([site.latitude,site.longitude],6,{animate:false});},
    dispose(){host.removeEventListener('keydown',keydown);clearTimeout(timeout);resize.disconnect();map.off('zoomend',redraw);map.off('moveend',assessTiles);layer.off();tiles.clear();map.remove();style.remove();},
  };
}

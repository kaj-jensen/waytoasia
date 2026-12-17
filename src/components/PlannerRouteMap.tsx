import {useEffect,useRef,useState} from 'react';
import type {GeoJSONSource,Map as LibreMap,Marker as LibreMarker} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {legFeatures,type MapMode,type Point} from '../lib/mapGeometry';
import {plannerMapModel} from '../lib/plannerMap';
import {placeMapMarkers} from '../lib/markerLayout';
import {addRouteLayers,basemapStyleUrl,styleBasemap} from '../lib/liveMapStyle';
import type {SuggestedRouteStop} from '../lib/tripPlanner';

export interface PlannerRouteMapLabels {heading:string;whole:string;legend:string;note:string;error:string;show:string;modes:Record<MapMode,string>}

export default function PlannerRouteMap({route,locale,labels}:{route:SuggestedRouteStop[];locale:string;labels:PlannerRouteMapLabels}){
  const container=useRef<HTMLDivElement>(null);
  const mapRef=useRef<LibreMap|undefined>(undefined);
  const [status,setStatus]=useState<'idle'|'ready'|'error'>('idle');
  const [active,setActive]=useState<number|null>(null);
  const {stops,legs}=plannerMapModel(route);
  const key=stops.map(stop=>stop.point.join(',')).join('|');
  const modes=[...new Set(legs.flatMap(leg=>leg.modes))] as MapMode[];

  const fit=(map:LibreMap,points:Point[],animate:boolean)=>{
    if(points.length===1){map.flyTo({center:points[0],zoom:9,duration:animate?900:0});return;}
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:{top:55,bottom:95,left:55,right:70},maxZoom:9,duration:animate?900:0});
  };

  useEffect(()=>{
    const element=container.current;
    if(!element||stops.length<2)return;
    let cancelled=false;const markers:Array<{marker:LibreMarker;point:Point}>=[];
    const load=async()=>{
      try{
        const {Map,NavigationControl,FullscreenControl,Marker,setWorkerUrl}=await import('maplibre-gl');
        if(cancelled)return;
        setWorkerUrl(workerUrl);
        const map=new Map({container:element,style:basemapStyleUrl,center:stops[0].point,zoom:4,attributionControl:{compact:true},cooperativeGestures:true});
        mapRef.current=map;
        // Refit the overview after responsive or fullscreen changes; attribution
        // and navigation controls must not cover the outer route markers.
        map.on('resize',()=>{setActive(null);fit(map,stops.map(stop=>stop.point),false);});
        map.addControl(new NavigationControl({showCompass:false}),'top-right');
        map.addControl(new FullscreenControl(),'top-right');
        map.on('error',()=>{if(!element.dataset.ready)setStatus('error');});
        map.on('style.load',()=>{
          // The basemap names towns; the numbered controls retain the full itinerary
          // labels without oversized, clipped destination names across the map.
          styleBasemap(map,locale);
          addRouteLayers(map,'planner-route',{type:'FeatureCollection',features:legFeatures(legs)});
          map.addSource('planner-marker-anchors',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
          map.addLayer({id:'planner-marker-anchors',type:'line',source:'planner-marker-anchors',paint:{'line-color':'#18382d','line-width':1.5,'line-opacity':.8}});
          const seen=new globalThis.Map<string,number>();
          stops.forEach((stop,i)=>{
            const id=stop.point.join(',');
            if(seen.has(id))return;seen.set(id,i);
            const el=document.createElement('button');
            el.type='button';el.className='planner-map-marker';el.textContent=String(i+1);
            el.setAttribute('aria-label',`${stop.label}, ${stop.days}: ${labels.show}`);el.title=`${stop.label} · ${stop.days}`;
            el.addEventListener('click',()=>{setActive(i);fit(map,[stop.point],true);});
            markers.push({marker:new Marker({element:el}).setLngLat(stop.point).addTo(map),point:stop.point});
          });
          let anchorKey='';
          const separateMarkers=()=>{
            const rect=element.getBoundingClientRect();
            const controls=[...element.querySelectorAll('.maplibregl-control-container .maplibregl-ctrl')].map(control=>{
              const box=control.getBoundingClientRect();return {left:box.left-rect.left-4,top:box.top-rect.top-4,right:box.right-rect.left+4,bottom:box.bottom-rect.top+4};
            });
            const points=markers.map(({point})=>map.project(point)),positions=placeMapMarkers(points,rect.width,rect.height,controls);
            const features:GeoJSON.Feature<GeoJSON.LineString>[]=[];
            markers.forEach(({marker,point},i)=>{
              const offset:[number,number]=[positions[i].x-points[i].x,positions[i].y-points[i].y];marker.setOffset(offset);
              if(Math.hypot(...offset)>1){const end=map.unproject([positions[i].x,positions[i].y]);features.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[point,[end.lng,end.lat]]}});}
            });
            const nextKey=JSON.stringify(features);
            if(nextKey!==anchorKey){anchorKey=nextKey;(map.getSource('planner-marker-anchors') as GeoJSONSource).setData({type:'FeatureCollection',features});}
          };
          map.on('move',separateMarkers);
          map.on('resize',separateMarkers);
          map.on('idle',separateMarkers);
          fit(map,stops.map(stop=>stop.point),false);
          separateMarkers();
          map.once('idle',()=>{element.dataset.ready='true';setStatus('ready');});
        });
      }catch{setStatus('error');}
    };
    const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'300px'});
    observer.observe(element);
    return ()=>{cancelled=true;observer.disconnect();markers.forEach(({marker})=>marker.remove());mapRef.current?.remove();mapRef.current=undefined;delete element.dataset.ready;};
  // Rebuild only when the set of positions or locale changes (for example after a refinement).
  },[key,locale]);

  if(stops.length<2)return null;
  return <figure className="planner-route-map" data-status={status}>
    <figcaption><strong>{labels.heading}</strong>{modes.length>0&&<span className="planner-map-legend" aria-label={labels.legend}>{modes.map(mode=><span key={mode}><i className={mode}/>{labels.modes[mode]}</span>)}</span>}</figcaption>
    <div className="planner-map-stage">
      <div ref={container} className="planner-map-canvas" role="region" aria-label={labels.heading}/>
      {status==='error'&&<p className="planner-map-status" role="status">{labels.error}</p>}
    </div>
    <div className="planner-map-stops">
      <button type="button" aria-pressed={active===null} onClick={()=>{setActive(null);if(mapRef.current)fit(mapRef.current,stops.map(stop=>stop.point),true);}}>↖ {labels.whole}</button>
      {stops.map((stop,i)=><button type="button" key={`${stop.days}-${i}`} aria-pressed={active===i} onClick={()=>{setActive(i);if(mapRef.current)fit(mapRef.current,[stop.point],true);}}><b>{i+1}</b> {stop.label}</button>)}
    </div>
    <small className="planner-map-note">{labels.note}</small>
  </figure>;
}

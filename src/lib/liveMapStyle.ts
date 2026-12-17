import type {Map as LibreMap} from 'maplibre-gl';
import {localizedNameField,modeColors,modeDash,type MapMode} from './mapGeometry';

export const basemapStyleUrl='https://tiles.openfreemap.org/styles/liberty';

/**
 * Calm, readable basemap for itineraries: softer water and roads, labels in the reader's
 * language where OpenStreetMap has them, and no shop/restaurant icons at route scale.
 */
export function styleBasemap(map:LibreMap,locale:string,stopNames:readonly string[]=[]){
  const nameField=localizedNameField(locale);
  // The itinerary draws its own stop labels; drop basemap labels that would duplicate or crowd them.
  const names=[...new Set(stopNames.flatMap(name=>[name,name.replace(/’/g,"'"),name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'')]))];
  const notAStop=['all',...['name','name:en','name:latin',`name:${locale}`].map(key=>['!',['in',['coalesce',['get',key],''],['literal',names]]])];
  for(const layer of map.getStyle().layers){
    const sourceLayer='source-layer' in layer?layer['source-layer']:undefined;
    if(layer.type==='fill'&&sourceLayer==='water')map.setPaintProperty(layer.id,'fill-color','#a9cfe2');
    if(layer.type==='line'&&sourceLayer==='transportation')map.setPaintProperty(layer.id,'line-color','#d6ccb8');
    if(layer.type==='fill'&&(sourceLayer==='landcover'||sourceLayer==='park'))map.setPaintProperty(layer.id,'fill-opacity',0.55);
    if(layer.type==='symbol'&&(sourceLayer==='poi'||/country/.test(layer.id)))map.setLayoutProperty(layer.id,'visibility','none');
    if(layer.type==='symbol'&&sourceLayer==='place'&&names.length){const filter=map.getFilter(layer.id);map.setFilter(layer.id,(filter?['all',filter,notAStop]:notAStop) as never);}
    if(layer.type==='symbol'){
      const field=map.getLayoutProperty(layer.id,'text-field');
      // Replace only name labels; keep road numbers, house numbers and shields as they are.
      if(field&&JSON.stringify(field).includes('name')&&!JSON.stringify(field).includes('housenumber'))map.setLayoutProperty(layer.id,'text-field',nameField as never);
    }
  }
}

/** Casing, one dashed line per transport mode (offset side by side on multi-mode legs) and direction marks. */
export function addRouteLayers(map:LibreMap,sourceId:string,data:GeoJSON.FeatureCollection){
  map.addSource(sourceId,{type:'geojson',data});
  map.addLayer({id:`${sourceId}-casing`,type:'line',source:sourceId,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fffdf2','line-width':7,'line-opacity':.9,'line-offset':['get','offset']}});
  for(const [mode,color] of Object.entries(modeColors) as [MapMode,string][]){
    map.addLayer({id:`${sourceId}-${mode}`,type:'line',source:sourceId,filter:['==',['get','mode'],mode],layout:{'line-cap':mode==='road'?'round':'butt','line-join':'round'},paint:{'line-color':color,'line-width':3.2,'line-dasharray':modeDash[mode],'line-offset':['get','offset']}});
  }
  map.addLayer({id:`${sourceId}-direction`,type:'symbol',source:sourceId,filter:['==',['get','offset'],0],layout:{'symbol-placement':'line-center','text-field':'›','text-font':['Noto Sans Bold'],'text-size':26,'text-keep-upright':false,'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':['match',['get','mode'],'rail',modeColors.rail,'flight',modeColors.flight,'boat',modeColors.boat,modeColors.road],'text-halo-color':'#fffdf2','text-halo-width':1.5}});
}

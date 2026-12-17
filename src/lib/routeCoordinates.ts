import {mapPlaces} from '../content/mapCoordinates';

type Point=[number,number];
const normalize=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();

// Curated itinerary coordinates win over model output. Regional placeholders are excluded.
const curated=new Map<string,Point>(Object.values(mapPlaces).flatMap(places=>Object.entries(places)
  .filter(([,place])=>!place.note?.startsWith('Representative'))
  .map(([name,place])=>[normalize(name),place.coordinates] as [string,Point])));

/** Rough envelope of Asia and its islands used to reject impossible model coordinates. */
const inAsia=([lng,lat]:Point)=>lat>=-12&&lat<=56&&lng>=25&&lng<=155;

/**
 * Indicative map position for a planner route stop such as "Japan: Kyoto".
 * Uses the curated gazetteer when the base is known; otherwise accepts the model's
 * coordinates only when they are finite and inside Asia. Returns undefined when unsure.
 */
export function routeStopCoordinates(place:string,longitude:unknown,latitude:unknown):Point|undefined{
  const base=normalize(place.includes(':')?place.split(':').slice(1).join(':'):place);
  const known=curated.get(base)??curated.get(base.replace(/\s+(city|old town|town)$/,''));
  if(known)return known;
  const lng=Number(longitude),lat=Number(latitude);
  if(typeof longitude!=='number'||typeof latitude!=='number'||!Number.isFinite(lng)||!Number.isFinite(lat))return undefined;
  const point:Point=[Math.round(lng*1e4)/1e4,Math.round(lat*1e4)/1e4];
  return inAsia(point)?point:undefined;
}

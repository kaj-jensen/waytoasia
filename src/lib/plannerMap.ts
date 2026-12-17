import {modeFromTravel,type Point} from './mapGeometry';
import type {SuggestedRouteStop} from './tripPlanner';

/** Stops with a known position, and one drawn leg between each consecutive pair. A return to the same base draws one marker. */
export function plannerMapModel(route:SuggestedRouteStop[]){
  const stops=route.flatMap((stop,index)=>stop.coordinates?[{index,label:stop.place.includes(':')?stop.place.split(':').slice(1).join(':').trim():stop.place,days:stop.days,point:stop.coordinates as Point}]:[]);
  const legs=stops.slice(1).map((stop,i)=>{
    const from=route[stops[i].index];
    return {points:[stops[i].point,stop.point] as [Point,Point],modes:[modeFromTravel(from.transferOptions?.[0]?.mode,from.onwardTravel)]};
  }).filter(leg=>leg.points[0][0]!==leg.points[1][0]||leg.points[0][1]!==leg.points[1][1]);
  return {stops,legs};
}


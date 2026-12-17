/**
 * Map geometry shared by the tour map and the Journey Designer map.
 * Lines are indicative: flights follow a lifted great-circle arc, surface legs a gentle
 * curve. Neither is a surveyed track; the curve only keeps legs readable and distinct.
 */
export type Point=[number,number];
export type MapMode='rail'|'road'|'flight'|'boat';

export const modeColors:Record<MapMode,string>={rail:'#977b0a',road:'#626963',flight:'#397b9b',boat:'#087e8b'};
export const modeDash:Record<MapMode,number[]>={rail:[3,1.5],road:[1,0],flight:[1,2],boat:[2,2]};

const rad=Math.PI/180;

/** Spherical interpolation between two lon/lat points. */
export function greatCircle(a:Point,b:Point,segments=48):Point[]{
  const [l1,p1]=[a[0]*rad,a[1]*rad],[l2,p2]=[b[0]*rad,b[1]*rad];
  const d=2*Math.asin(Math.sqrt(Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin((l2-l1)/2)**2));
  if(!d)return [a,b];
  return Array.from({length:segments+1},(_,i)=>{
    const f=i/segments,A=Math.sin((1-f)*d)/Math.sin(d),B=Math.sin(f*d)/Math.sin(d);
    const x=A*Math.cos(p1)*Math.cos(l1)+B*Math.cos(p2)*Math.cos(l2);
    const y=A*Math.cos(p1)*Math.sin(l1)+B*Math.cos(p2)*Math.sin(l2);
    const z=A*Math.sin(p1)+B*Math.sin(p2);
    return [Math.atan2(y,x)/rad,Math.atan2(z,Math.sqrt(x*x+y*y))/rad] as Point;
  });
}

/** A quadratic curve bowed to the left of travel by `bend` × the leg length. */
export function bowed(a:Point,b:Point,bend:number,segments=32):Point[]{
  const dx=b[0]-a[0],dy=b[1]-a[1];
  if(!dx&&!dy)return [a,b];
  const control:Point=[(a[0]+b[0])/2-dy*bend,(a[1]+b[1])/2+dx*bend];
  return Array.from({length:segments+1},(_,i)=>{
    const t=i/segments,u=1-t;
    return [u*u*a[0]+2*u*t*control[0]+t*t*b[0],u*u*a[1]+2*u*t*control[1]+t*t*b[1]] as Point;
  });
}

/** The drawn path for one leg: lifted arcs for flights, a slight curve on the surface. */
export function legPath(a:Point,b:Point,modes:readonly string[]):Point[]{
  if(modes.includes('flight')&&modes.length===1){
    const arc=greatCircle(a,b,48);
    // Lift the arc so flights read as air legs, not ground routes.
    const lifted=bowed(a,b,0.18,48);
    return arc.map((p,i)=>[p[0]+(lifted[i][0]-((a[0]*(48-i)+b[0]*i)/48)),p[1]+(lifted[i][1]-((a[1]*(48-i)+b[1]*i)/48))] as Point);
  }
  return bowed(a,b,modes.includes('boat')?0.12:0.06,32);
}

export interface RouteLeg {points:[Point,Point]|Point[];modes:readonly string[]}

/**
 * One full-length line per mode. A leg with two modes (for example flight + boat) is drawn
 * as two parallel lines side by side, so neither mode is shown as a fake partial segment.
 */
export function legFeatures(legs:readonly RouteLeg[]){
  return legs.flatMap((leg,legIndex)=>{
    const [a,b]=[leg.points[0],leg.points[leg.points.length-1]];
    const modes=leg.modes.length?leg.modes:['road'];
    const path=legPath(a,b,modes);
    return modes.map((mode,i)=>({type:'Feature' as const,properties:{mode,leg:legIndex,offset:modes.length>1?(i-(modes.length-1)/2)*4:0},geometry:{type:'LineString' as const,coordinates:path}}));
  });
}

/** OSM names in the reader's language, falling back to Latin script, then the local name. */
export function localizedNameField(locale:string):unknown[]{
  const keys=locale==='no'?['name:nb','name:no']:[`name:${locale}`];
  return ['coalesce',...keys.map(key=>['get',key]),['get','name:en'],['get','name:latin'],['get','name']];
}

/** Map a planner transfer mode or travel description to a drawn mode. */
export function modeFromTravel(transferMode:string|undefined,description:string):MapMode{
  const m=(transferMode??'').toLowerCase();
  if(m==='flight')return 'flight';
  if(m==='ferry')return 'boat';
  if(m==='train')return 'rail';
  if(m==='shared_bus'||m==='private_transfer')return 'road';
  const d=description.toLowerCase();
  if(/\b(fly|flight|flights|plane)\b/.test(d))return 'flight';
  if(/\b(ferry|boat|speedboat|cruise|sail)\b/.test(d))return 'boat';
  if(/\b(train|rail|ktx|shinkansen)\b/.test(d))return 'rail';
  return 'road';
}

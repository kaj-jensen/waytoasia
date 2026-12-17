export interface MarkerPoint {x:number;y:number}
export interface MarkerBounds {left:number;top:number;right:number;bottom:number}
const intersects=(a:MarkerBounds,b:MarkerBounds)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;

/** Separate nearby numbered pins in screen space, retaining their geographic anchors. */
export function placeMapMarkers(points:MarkerPoint[],width:number,height:number,controls:MarkerBounds[]=[]):MarkerPoint[]{
 const radius=17,step=36,occupied=[...controls];
 const offsets:MarkerPoint[]=[{x:0,y:0}];
 for(let ring=1;ring<=3;ring++){
  const edge:MarkerPoint[]=[];
  for(let x=-ring;x<=ring;x++)for(let y=-ring;y<=ring;y++)if(Math.max(Math.abs(x),Math.abs(y))===ring)edge.push({x:x*step,y:y*step});
  offsets.push(...edge.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y)));
 }
 return points.map(point=>{
  // Other bases stay off screen when the traveller focuses one location.
  if(point.x<0||point.x>width||point.y<0||point.y>height)return point;
  const candidate=offsets.map(offset=>({x:point.x+offset.x,y:point.y+offset.y})).find(p=>{
   const box={left:p.x-radius,top:p.y-radius,right:p.x+radius,bottom:p.y+radius};
   return box.left>=0&&box.right<=width&&box.top>=0&&box.bottom<=height&&!occupied.some(other=>intersects(box,other));
  })??point;
  occupied.push({left:candidate.x-radius,top:candidate.y-radius,right:candidate.x+radius,bottom:candidate.y+radius});
  return candidate;
 });
}

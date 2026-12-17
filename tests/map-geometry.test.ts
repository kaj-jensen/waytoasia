import test from 'node:test';
import assert from 'node:assert/strict';
import {bowed,greatCircle,legFeatures,legPath,localizedNameField,modeFromTravel,type Point} from '../src/lib/mapGeometry';
import {routeStopCoordinates} from '../src/lib/routeCoordinates';
import {plannerMapModel} from '../src/lib/plannerMap';
import {placeMapMarkers} from '../src/lib/markerLayout';

const seoul:Point=[126.978,37.5665],busan:Point=[129.0756,35.1796];
const close=(a:Point,b:Point)=>Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6;

test('paths start and end exactly at the stops',()=>{
  for(const modes of [['flight'],['rail'],['boat'],['road','boat']]){
    const path=legPath(seoul,busan,modes);
    assert.ok(close(path[0],seoul)&&close(path.at(-1)!,busan),modes.join('+'));
  }
  assert.ok(close(greatCircle(seoul,busan).at(-1)!,busan));
});

test('surface legs bow gently; flights bow more',()=>{
  const mid=(path:Point[])=>path[Math.floor(path.length/2)];
  const straight:Point=[(seoul[0]+busan[0])/2,(seoul[1]+busan[1])/2];
  const offset=(p:Point)=>Math.hypot(p[0]-straight[0],p[1]-straight[1]);
  assert.ok(offset(mid(legPath(seoul,busan,['flight'])))>offset(mid(legPath(seoul,busan,['rail']))));
  assert.ok(offset(mid(bowed(seoul,busan,0.06)))>0);
});

test('multi-mode legs become parallel full-length lines, not split segments',()=>{
  const features=legFeatures([{points:[seoul,busan],modes:['flight','boat']}]);
  assert.equal(features.length,2);
  assert.deepEqual(features.map(f=>f.properties.offset),[-2,2]);
  assert.deepEqual(features[0].geometry.coordinates,features[1].geometry.coordinates);
});

test('labels prefer the reader language, then Latin script',()=>{
  assert.deepEqual(localizedNameField('da').slice(0,3),['coalesce',['get','name:da'],['get','name:en']]);
  assert.deepEqual(localizedNameField('no').slice(1,3),[['get','name:nb'],['get','name:no']]);
});

test('transfer modes map to drawn modes',()=>{
  assert.equal(modeFromTravel('ferry',''),'boat');
  assert.equal(modeFromTravel('private_transfer',''),'road');
  assert.equal(modeFromTravel(undefined,'Fly from Hanoi to Hoi An via Da Nang'),'flight');
  assert.equal(modeFromTravel(undefined,'High-speed train to Gyeongju'),'rail');
});

test('route stops use curated coordinates first, model coordinates only inside Asia',()=>{
  assert.deepEqual(routeStopCoordinates('Thailand: Chiang Mai',0,0),[98.985,18.7904]);
  assert.deepEqual(routeStopCoordinates('Japan: Kanazawa',136.6562,36.5613),[136.6562,36.5613]);
  assert.equal(routeStopCoordinates('Japan: Kanazawa',-73.9,40.7),undefined);
  assert.equal(routeStopCoordinates('Japan: Kanazawa','136','36'),undefined);
  assert.equal(routeStopCoordinates('Japan: Kanazawa',undefined,undefined),undefined);
});

test('planner map skips stops without coordinates and takes the recommended transfer mode',()=>{
  const stop=(place:string,coordinates:Point|undefined,mode?:string)=>({days:'Days 1–3',place,plan:'',focus:'',highlights:[],onwardTravel:'Continue onward.',transferOptions:mode?[{id:'a',mode,name:'x',description:'y'}]:[],coordinates});
  const model=plannerMapModel([stop('Korea: Seoul',seoul,'train'),stop('Korea: Nowhere',undefined),stop('Korea: Busan',busan,'ferry'),stop('Japan: Fukuoka',[130.4017,33.5902])]);
  assert.equal(model.stops.length,3);
  assert.deepEqual(model.legs.map(leg=>leg.modes[0]),['rail','boat']);
});

test('nearby map pins separate without covering controls or losing geographic anchors',()=>{
 const points=[{x:150,y:65},{x:155,y:160},{x:155,y:178},{x:155,y:178},{x:165,y:285}];
 const original=structuredClone(points),controls=[{left:270,top:0,right:320,bottom:120},{left:0,top:310,right:320,bottom:340}];
 const placed=placeMapMarkers(points,320,340,controls);
 assert.deepEqual(points,original);
 for(const [i,p] of placed.entries()){
  assert.ok(p.x>=17&&p.x<=303&&p.y>=17&&p.y<=323);
  assert.ok(placed.slice(i+1).every(q=>Math.abs(p.x-q.x)>=34||Math.abs(p.y-q.y)>=34));
  assert.ok(controls.every(box=>p.x+17<=box.left||p.x-17>=box.right||p.y+17<=box.top||p.y-17>=box.bottom));
 }
 assert.notDeepEqual(placed[2],points[2]);
 assert.deepEqual(placeMapMarkers([{x:-100,y:50}],320,340),[{x:-100,y:50}]);
});

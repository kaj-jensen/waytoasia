import {hotelOptionMatchesBudget,type SuggestedDayOption,type SuggestedHotelOption,type SuggestedRouteStop,type TripPlannerBudget,type TripSuggestion} from './tripPlanner';
import {routeStopCoordinates} from './routeCoordinates';
import {journeyCopy} from '../content/journeyCopy';

export const baseName=(place:string)=>place.includes(':')?place.split(':').at(-1)!.trim():place.replace(/\b(?:Thailand|Vietnam|Indonesia|China|Japan|South Korea|Korea|Taiwan)\b,?\s*/gi,'').replace(/^[,\s—–-]+|[,\s—–-]+$/g,'');
const key=(value:string)=>baseName(value).replace(/\([^)]*\)/g,' ').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const range=(stop:SuggestedRouteStop)=>{const n=stop.days.match(/\d+/g)?.map(Number)??[];return {start:n[0]??0,end:n[1]??n[0]??0}};
/** Scope is server-owned, including when reopening older flight-enabled designs. */
export function landArrangementProfile(profile:Record<string,unknown>){
 const scoped:Record<string,unknown>={...profile,serviceScope:'land-only'};
 delete scoped.departureAirport;delete scoped.flightItinerary;
 const preferences=profile.preferences&&typeof profile.preferences==='object'?profile.preferences as Record<string,unknown>:{};
 scoped.preferences={...preferences,includeInternationalFlights:false};
 return scoped;
}
export const sameBase=(a:string,b:string)=>Boolean(key(a)&&key(a)===key(b));
const islands=['Koh Yao Noi','Koh Yao Yai','Koh Samui','Koh Phangan','Koh Tao'];
export const hotelFitsBase=(hotel:SuggestedHotelOption,place:string)=>!islands.some(island=>key(hotel.name).includes(key(island))&&islands.some(base=>sameBase(base,place))&&!sameBase(island,place));
const distance=(a:[number,number],b:[number,number])=>{
 const rad=Math.PI/180,x=(b[1]-a[1])*rad,y=(b[0]-a[0])*rad;
 return 12742*Math.asin(Math.sqrt(Math.sin(x/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(y/2)**2));
};
export interface JourneyDay {day:number;place:string;kind:'arrival'|'departure'|'travel'|'experience'|'review';option?:SuggestedDayOption;connection?:JourneyConnection}
export interface JourneyConnection {from:string;to:string;mode:string;name:string;description:string;gatewayFlight:boolean;review:boolean;external:boolean;airAlternative:boolean;optionId?:string}
export interface JourneyRecommendation {route:SuggestedRouteStop[];stays:Array<{place:string;nights:number;hotel?:SuggestedHotelOption}>;days:JourneyDay[];connections:JourneyConnection[];choices:{hotels:Record<string,string>;hotelNotes:Record<string,string>;days:Record<string,string>;dayNotes:Record<string,string>;transfers:Record<string,string>};needsReview:boolean}
const isAirConnection=(option:NonNullable<SuggestedRouteStop['transferOptions']>[number])=>{
 // The declared surface mode wins over names such as “air-conditioned train”
 // or “airport transfer”. Legacy options without a known mode use the name.
 if(/^(?:shared_bus|private_transfer|train|rail|ferry|road|bus|boat)$/i.test(option.mode))return false;
 return /^(?:flight|fly|air|plane|airplane)$/i.test(option.mode)||/\b(?:flight|fly|flying|airplane|plane)\b|\bair (?:connection|travel|service|route|ticket)\b/i.test(option.name);
};

/** One consistent recommendation for the screen, email and consultant handoff.
 * Old saved suggestions are treated as untrusted research: never promote sandbox
 * rates, an island mismatch, duplicate days or a long bus connection to a recommendation.
 */
export function buildJourneyRecommendation(suggestion:TripSuggestion,profile:Record<string,unknown>):JourneyRecommendation{
 const duration=Math.min(35,Math.max(5,Number(profile.durationDays)||Number(suggestion.recommendedDuration.match(/\d+/)?.[0])||12));
 const budget=(profile.budget||'comfort') as TripPlannerBudget;
 const stays=suggestion.route.map((stop,index)=>{
  const stay=suggestion.hotelStays?.find(s=>sameBase(s.place,stop.place));
  const eligible=stay?.options.filter(o=>o.supplierQuote?.mode!=='sandbox'&&o.verification!=='unverified'&&hotelFitsBase(o,stop.place))??[];
  // Comfort is a target, not live room pricing. Keep a sourced property visible
  // when a conservative brand-tier heuristic needs a consultant's judgement.
  const hotel=eligible.find(o=>hotelOptionMatchesBudget(o,budget))??eligible[0];
  const {start,end}=range(stop);
  return {place:stop.place,nights:Math.max(0,end-start+1-(index===suggestion.route.length-1?1:0)),hotel};
 });
 const connections=suggestion.route.slice(0,-1).map((stop,index):JourneyConnection=>{
  const next=suggestion.route[index+1];
  const a=stop.coordinates??routeStopCoordinates(stop.place,undefined,undefined),b=next.coordinates??routeStopCoordinates(next.place,undefined,undefined);
  const long=Boolean(a&&b&&distance(a,b)>500);
  const flight=(stop.transferOptions??[]).find(isAirConnection);
  const rail=(stop.transferOptions??[]).find(o=>/rail|train/i.test(`${o.mode} ${o.name}`));
  const first=stop.transferOptions?.[0];
  const option=rail??(long?(first&&isAirConnection(first)?first:flight):first);
  const gatewayFlight=long&&!option;
  const description=option?.description||(!gatewayFlight?stop.onwardTravel:'');
  return {optionId:option?.id,from:baseName(stop.place),to:baseName(next.place),mode:gatewayFlight?'flight':option?.mode||'',name:option?.name||'',description,gatewayFlight,airAlternative:Boolean(flight&&option?.id!==flight.id),external:gatewayFlight||Boolean(option&&isAirConnection(option)),review:gatewayFlight||!description};
 });
 const route=suggestion.route.map((stop,index)=>{
  const connection=connections[index];
  // Keep the map's mode honest even when an older saved result needs a fresh connection.
  if(!connection)return stop;
  if(connection.gatewayFlight)return {...stop,onwardTravel:'Regional flight with local road or boat connections.',transferOptions:[{id:`gateway-flight-${index}`,mode:'flight',name:'Regional flight',description:'Regional gateways and local connections require confirmation.'}]};
  const selected=stop.transferOptions?.find(option=>option.id===connection.optionId);
  return {...stop,onwardTravel:connection.description,transferOptions:selected?[selected]:[]};
 });
 // Keep recurring visits on their weekday, swapping only flexible days in the same base.
 const dayPlans=(suggestion.dayPlans??[]).map(day=>({...day,options:[...day.options]}));
 const startDate=typeof profile.travelStartDate==='string'?new Date(profile.travelStartDate+'T12:00:00Z'):null;
 if(startDate&&Number.isFinite(startDate.getTime())&&new Set(dayPlans.map(day=>day.day)).size===duration){
  const weekday=(day:number)=>(startDate.getUTCDay()+day-1)%7;
  const fixedWeekday=(name:string)=>{
   const normalized=name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
   return ['sunday|domingo|domenica|dimanche|zondag|vasarnap|sondag|søndag','monday|lunes|lunedi|lundi|maandag|hetfo|mandag','tuesday|martes|martedi|mardi|dinsdag|kedd|tirsdag|tisdag','wednesday|miercoles|mercoledi|mercredi|woensdag|szerda|onsdag','thursday|jueves|giovedi|jeudi|donderdag|csutortok|torsdag','friday|viernes|venerdi|vendredi|vrijdag|pentek|fredag','saturday|sabado|sabato|samedi|zaterdag|szombat|lørdag|lordag'].findIndex(words=>new RegExp(`\\b(?:${words})\\b`,'i').test(normalized));
  };
  const regular=(day:number)=>day>1&&day<duration&&!suggestion.route.slice(1).some(stop=>range(stop).start===day);
  for(const day of dayPlans){
   const required=fixedWeekday(day.options[0]?.name??'');
   if(required<0||required===weekday(day.day)||!regular(day.day))continue;
   const target=dayPlans.filter(other=>sameBase(other.place,day.place)&&regular(other.day)&&weekday(other.day)===required&&fixedWeekday(other.options[0]?.name??'')<0).sort((a,b)=>Math.abs(a.day-day.day)-Math.abs(b.day-day.day))[0];
   if(target)[day.options,target.options]=[target.options,day.options];
  }
 }
 const used=new Set<string>();let cookingDays=0;
 const days=Array.from({length:duration},(_,i):JourneyDay=>{
  const day=i+1,stopIndex=suggestion.route.findIndex(stop=>{const r=range(stop);return day>=r.start&&day<=r.end}),stop=suggestion.route[stopIndex];
  const place=stop?.place||'';
  if(day===1)return {day,place,kind:'arrival'};
  if(day===duration)return {day,place,kind:'departure'};
  if(stopIndex>0&&day===range(stop).start)return {day,place,kind:'travel',connection:connections[stopIndex-1]};
  const candidates=dayPlans.filter(p=>p.day===day&&sameBase(p.place,place)).flatMap(p=>p.options).filter(o=>!o.supplierProductId&&!used.has(key(o.name)));
  // Prefer the model's recommended choice. Repeated experiences never become separate days.
  const cooking=(o:SuggestedDayOption)=>/cooking|cookery|culinary class/i.test(o.name);
  const option=(cookingDays>=2?candidates.find(o=>!cooking(o)):undefined)??candidates[0];if(option){used.add(key(option.name));if(cooking(option))cookingDays++}
  return {day,place,kind:option?'experience':'review',...(option?{option}:{})};
 });
 const choices={hotels:Object.fromEntries(stays.flatMap((s,i)=>s.hotel?[[`stay-${i}`,s.hotel.id]]:[])),hotelNotes:{},days:Object.fromEntries(days.flatMap(d=>d.option?[[`day-${d.day}`,d.option.id]]:[])),dayNotes:{},transfers:Object.fromEntries(route.flatMap((s,i)=>!connections[i]?.external&&s.transferOptions?.[0]?[[`transfer-${i}`,s.transferOptions[0].id]]:[]))};
 return {route,stays,days,connections,choices,needsReview:stays.some(s=>s.nights>0&&(!s.hotel||!hotelOptionMatchesBudget(s.hotel,budget)))||days.some(d=>d.kind==='review')||connections.some(c=>c.review)};
}

/** The consultant receives exactly the recommendation the traveller reviewed. */
export function materializeRecommendation(original:TripSuggestion,profile:Record<string,unknown>,locale:string){
 const plan=buildJourneyRecommendation(original,profile),c=journeyCopy(locale);
 const fill=(s:string,place:string)=>s.replaceAll('{place}',place);
 const suggestion:TripSuggestion={...original,serviceScope:'land-only',
  route:plan.route.map((stop,index)=>({...stop,onwardTravel:plan.connections[index]?.external?fill(c.gatewayFlight,plan.connections[index].to):stop.onwardTravel,transferOptions:stop.transferOptions?.slice(0,1)})),
  hotelStays:plan.stays.map(stay=>({place:stay.place,nights:stay.nights,options:stay.hotel?[stay.hotel]:[]})),
  dayPlans:plan.days.map(day=>({day:day.day,place:day.place,theme:day.option?.name||day.kind,options:[day.option??{id:`recommended-day-${day.day}`,name:day.kind==='arrival'?c.arrival:day.kind==='departure'?c.departure:day.kind==='travel'?fill(c.travel,baseName(day.place)):fill(c.review,baseName(day.place)),type:day.kind,description:day.kind==='arrival'?c.arrivalBody:day.kind==='departure'?c.departureBody:day.connection?(day.connection.external?fill(c.gatewayFlight,day.connection.to):day.connection.description):c.reviewBody,whyFit:day.kind==='review'?c.reviewBody:c.intro,interestTags:[],sources:[]}]})),
 };
 delete suggestion.airportTransfers;delete suggestion.supplierPlanningNote;
 if(plan.needsReview||original.serviceScope!=='land-only')delete suggestion.priceEstimate;
 delete suggestion.flightPlanning;
 return {suggestion,profile:landArrangementProfile(profile),choices:{...plan.choices,serviceScope:{included:[],excluded:[c.airExcluded],pending:[c.stay,c.connections,c.itinerary]},days:Object.fromEntries(suggestion.dayPlans.map(day=>[`day-${day.day}`,day.options[0].id]))}};
}

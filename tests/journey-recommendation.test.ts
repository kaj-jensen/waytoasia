import assert from 'node:assert/strict';
import test from 'node:test';
import {baseName,sameBase,hotelFitsBase,buildJourneyRecommendation,materializeRecommendation} from '../src/lib/journeyRecommendation';
import {journeyCopy,journeyCopyCounts,journeyCopyKeys,journeyLocales} from '../src/content/journeyCopy';
import {journeyEmail,parseJourneyContact} from '../functions/_lib/journey-delivery';
import {parseTripPlannerRequest,type TripSuggestion} from '../src/lib/tripPlanner';
import {onRequestPost} from '../functions/api/trip-enquiry';
import {onRequestPost as generateJourney} from '../functions/api/trip-suggestion';

const hotel=(id:string,name:string)=>({id,name,area:'Local base',standard:'Comfort',whyFit:'A researched base suited to the travel brief.',roomGuidance:'A comfortable double room.',reviewSignal:'Location supported by research.',sources:[{title:name,url:`https://www.booking.com/hotel/${id}`,domain:'booking.com'}]});
const option=(id:string,name:string)=>({id,name,type:'nature',description:'A specific, relaxed local experience for this day.',whyFit:'Matches the requested interests and pace.',interestTags:['nature'],sources:[{title:name,url:`https://www.getyourguide.com/${id}`,domain:'getyourguide.com'}]});
export const profile={locale:'en',durationDays:14,adults:2,children:0,budget:'comfort',pace:'balanced',interests:['food','nature'],travelStartDate:'2027-02-21',travelEndDate:'2027-03-06',departureAirport:'CPH'};
export const fixture={id:'legacy',generatedAt:'2026-12-17T00:00:00Z',title:'Thailand with time to explore',summary:'A fourteen-day journey through Thailand, combining Bangkok food culture, the northern landscapes around Chiang Mai and a relaxed finish on Koh Yao Noi.',recommendedDuration:'14 days / 13 nights',route:[{days:'Days 1–5',place:'Thailand: Bangkok',plan:'Explore Bangkok from a comfortable base with time for food and neighbourhood walks.',focus:'Explore Bangkok from a comfortable base.',highlights:['Market','Canals'],onwardTravel:'Shared bus to Chiang Mai.',transferOptions:[{id:'bus-north',mode:'road',name:'Shared bus',description:'A long shared bus from Bangkok to Chiang Mai.'}],coordinates:[100.5,13.7]},{days:'Days 6–10',place:'Thailand: Chiang Mai',plan:'Spend time with northern food culture and accessible countryside.',focus:'Spend time with northern food culture and accessible countryside.',highlights:['Market','Waterfall'],onwardTravel:'Bus to Krabi and ferry to Koh Yao Noi.',transferOptions:[{id:'bus-south',mode:'road',name:'Bus and ferry',description:'Cross the country by bus and ferry.'}],coordinates:[99,18.7]},{days:'Days 11–14',place:'Thailand: Koh Yao Noi',plan:'An island base with time at leisure and a gentle coastal outing.',focus:'An island base with time at leisure.',highlights:['Bay','Village'],onwardTravel:'',coordinates:[98.6,8.1]}],hotelStays:[{place:'Bangkok',nights:5,options:[{...hotel('test','Test supplier hotel'),supplierQuote:{provider:'Hotelbeds',mode:'sandbox',hotelId:'123',checkin:'2027-02-21',checkout:'2027-02-26',amount:20,currency:'EUR',board:'',basis:'test'}},hotel('bangkok','Bangkok Researched Hotel')]},{place:'Chiang Mai',nights:5,options:[hotel('north','Chiang Mai Researched Hotel')]},{place:'Koh Yao Noi',nights:3,options:[hotel('wrong','Koh Yao Yai Hillside Resort'),hotel('right','Paradise Koh Yao')]}],dayPlans:[{day:2,place:'Bangkok',theme:'Food',options:[option('a','A local cooking class')]},{day:2,place:'Bangkok',theme:'Nature',options:[option('b','Park walk')]},{day:3,place:'Bangkok',theme:'Food',options:[option('c','A local cooking class'),option('d','Canal neighbourhood walk')]}],fitReasons:['Food and nature together.','An unhurried island finish.'],practicalNotes:['Seasonal coast guidance.','Allow space around connections.','Keep a quieter first evening.'],travellerInsights:[],matchedJourneys:[],travellerResearch:'live-sources',closing:'Tell us if you wish to change anything.',availability:'not-connected',pricing:'illustrative-only'} as TripSuggestion;

test('legacy journeys become one safe recommendation with complete, unique days',()=>{
 const result=buildJourneyRecommendation(fixture,profile);
 assert.deepEqual(result.days.map(d=>d.day),Array.from({length:14},(_,i)=>i+1));
 assert.deepEqual(result.stays.map(s=>s.nights),[5,5,3]);
 assert.equal(result.stays[0].hotel?.name,'Bangkok Researched Hotel');
 assert.equal(result.stays[2].hotel?.name,'Paradise Koh Yao');
 assert.equal(result.days[0].kind,'arrival');assert.equal(result.days[13].kind,'departure');
 assert.equal(result.days[5].kind,'travel');assert.equal(result.days[10].kind,'travel');
 assert.equal(result.days[2].option?.name,'Canal neighbourhood walk');
 assert.equal(result.days[3].kind,'review');
 assert.ok(result.connections.every(c=>c.gatewayFlight));assert.ok(result.needsReview);
 assert.ok(result.route.slice(0,-1).every(s=>s.transferOptions?.[0].mode==='flight'));
});
test('sourced hotel recommendations remain visible when their tier needs consultant review',()=>{
 const premium={...hotel('premium','Bangkok Marriott Marquis Queen’s Park'),standard:'Comfort',whyFit:'A five-star property with comfortable rooms.',verification:'named-source' as const};
 const result=buildJourneyRecommendation({...fixture,hotelStays:[{place:'Bangkok',nights:5,options:[premium]}]},profile);
 assert.equal(result.stays[0].hotel?.id,'premium');assert.equal(result.needsReview,true);
 const preferred=buildJourneyRecommendation({...fixture,hotelStays:[{place:'Bangkok',nights:5,options:[premium,hotel('comfort','Bangkok Local Stay')]}]},profile);
 assert.equal(preferred.stays[0].hotel?.id,'comfort');
 const unsafe=buildJourneyRecommendation({...fixture,hotelStays:[{place:'Bangkok',nights:5,options:[{...premium,verification:'unverified'}]}]},profile);
 assert.equal(unsafe.stays[0].hotel,undefined);
});
test('country separators and regional descriptions do not change the overnight base',()=>{
 assert.equal(baseName('Thailand - Bangkok'),'Bangkok');
 assert.ok(sameBase('Thailand - Koh Yao Noi (Andaman Coast)','Koh Yao Noi'));
 assert.equal(hotelFitsBase(hotel('wrong','Koh Yao Yai Hillside Resort'),'Thailand - Koh Yao Noi (Andaman Coast)'),false);
});
test('dated market days move within the same base without losing or duplicating experiences',()=>{
 const full={...fixture,route:fixture.route.map((stop,index)=>({...stop,days:['Days 1–4','Days 5–9','Days 10–14'][index]})),dayPlans:Array.from({length:14},(_,index)=>({day:index+1,place:index<4?'Bangkok':index<9?'Chiang Mai':'Koh Yao Noi',theme:'Food and nature',options:[option(`day-${index+1}`,index===8?'Chiang Mai Sunday Night Market':`Local outing ${index+1}`)]}))};
 const result=buildJourneyRecommendation(full,profile);
 assert.equal(result.days[7].option?.name,'Chiang Mai Sunday Night Market'); // 28 Feb 2027, Sunday
 assert.equal(result.days[8].option?.name,'Local outing 8');
 assert.equal(full.dayPlans[8].options[0].name,'Chiang Mai Sunday Night Market');
 assert.equal(new Set(result.days.flatMap(day=>day.option?[day.option.id]:[])).size,result.days.filter(day=>day.option).length);
 assert.equal(materializeRecommendation(full,profile,'en').suggestion.dayPlans[7].options[0].name,'Chiang Mai Sunday Night Market');
 const email=journeyEmail(full,profile,'en','https://waytoasia.com/en/trip-planner/?trip='+'a'.repeat(43));
 assert.match(email.text,/Day 8 · Chiang Mai\nChiang Mai Sunday Night Market/);
});
test('the handoff contains the same single recommendation, including arrival, transfer and departure days',()=>{
 const result=materializeRecommendation(fixture,profile,'en');
 assert.equal(result.suggestion.dayPlans.length,14);
 assert.ok(result.suggestion.dayPlans.every(d=>d.options.length===1));
 assert.equal(result.suggestion.hotelStays[2].options[0].name,'Paradise Koh Yao');
 assert.equal(Object.keys(result.choices.days).length,14);
 assert.doesNotMatch(JSON.stringify(result),/Test supplier hotel|Koh Yao Yai Hillside|bus-south/);
});
test('land arrangements prefer rail, retain only an external air alternative and discard legacy flight offers',()=>{
 const flight={id:'air',mode:'flight',name:'Regional air connection',description:'A separately arranged air connection.'};
 const rail={id:'rail',mode:'train',name:'Air-conditioned overnight train',description:'Travel north by sleeper train with a local station transfer.'};
 const legacy={...fixture,route:fixture.route.map((stop,index)=>index===0?{...stop,transferOptions:[flight,rail]}:stop),flightPlanning:{status:'search-results',offers:[{source:'serpapi-google-flights',slices:[[{airline:'Legacy airline',flightNumber:'OLD123'}]]}]}};
 const plan=buildJourneyRecommendation(legacy,profile);
 assert.equal(plan.connections[0].mode,'train');assert.equal(plan.connections[0].external,false);assert.equal(plan.connections[0].airAlternative,true);
 assert.equal(plan.choices.transfers['transfer-0'],'rail');assert.equal('flightItinerary' in plan.choices,false);
 const scoped=materializeRecommendation(legacy,{...profile,flightItinerary:{airline:'Legacy airline'},preferences:{includeInternationalFlights:true}},'en');
 assert.equal(scoped.suggestion.flightPlanning,undefined);assert.equal(scoped.profile.departureAirport,undefined);assert.equal(scoped.profile.flightItinerary,undefined);assert.equal(scoped.profile.serviceScope,'land-only');assert.equal((scoped.profile.preferences as {includeInternationalFlights:boolean}).includeInternationalFlights,false);
 assert.match(scoped.choices.serviceScope.excluded[0],/air tickets/);
 const email=journeyEmail(legacy,profile,'en','https://waytoasia.com/en/trip-planner/?trip='+'a'.repeat(43));
 assert.match(email.text,/Land arrangements only/);assert.match(email.text,/sleeper train/);assert.match(email.text,/arrange the ticket separately/);assert.doesNotMatch(email.text,/Legacy airline|OLD123|Copenhagen/);
});
test('airport transfers remain land arrangements rather than air connections',()=>{
 const road={id:'road',mode:'private_transfer',name:'Airport transfer by air-conditioned vehicle',description:'A local road connection.'};
 const route=fixture.route.map((stop,index)=>({...stop,coordinates:[100.5+index*0.1,13.75] as [number,number],...(index===0?{transferOptions:[road]}:{})}));
 const plan=buildJourneyRecommendation({...fixture,route},profile);
 assert.equal(plan.connections[0].external,false);assert.equal(plan.connections[0].airAlternative,false);assert.equal(plan.choices.transfers['transfer-0'],'road');
});
test('all nine locales have complete recommendation copy, unchanged placeholders and brand',()=>{
 const source=journeyCopy('en');
 for(const locale of journeyLocales){
  if(locale!=='en')assert.equal(journeyCopyCounts[locale],journeyCopyKeys.length,locale);
  const copy=journeyCopy(locale);
  for(const key of journeyCopyKeys){assert.ok(copy[key],`${locale}:${key}`);assert.deepEqual(copy[key].match(/\{\w+\}/g),source[key].match(/\{\w+\}/g));assert.equal(copy[key].split('Way to Asia').length,source[key].split('Way to Asia').length)}
 }
});
test('budget, rooms, hotel style and transport preferences are bounded and preserved',()=>{
 const preferences={budgetPerPerson:4500,budgetCurrency:'EUR',rooms:1,hotelStyle:'boutique',transport:'efficient',avoid:'Long bus journeys',includeInternationalFlights:true};
 assert.deepEqual(parseTripPlannerRequest({...profile,preferences})?.preferences,{...preferences,includeInternationalFlights:false});
 assert.equal(parseTripPlannerRequest({...profile,preferences:{...preferences,rooms:3}}),null);
 assert.equal(parseTripPlannerRequest({...profile,preferences:{...preferences,budgetPerPerson:-1}}),null);
 assert.equal(parseTripPlannerRequest({...profile,preferences:{...preferences,budgetCurrency:'invalid'}}),null);
});
test('the email includes the full journey and an explicit offer link, escapes prose and omits test supplier data',()=>{
 const email=journeyEmail({...fixture,title:'Journey <script>unsafe</script>'},profile,'en','https://waytoasia.com/en/trip-planner/?trip='+'a'.repeat(43));
 assert.match(email.html,/Journey &lt;script&gt;unsafe/);assert.doesNotMatch(email.html,/<script>|Test supplier hotel|Koh Yao Yai Hillside/i);
 assert.match(email.text,/Day 14/);assert.match(email.text,/Bangkok Researched Hotel/);assert.match(email.html,/#priced-offer/);assert.match(email.html,/Convert this into a priced offer/);assert.doesNotMatch(email.html,/api\/trip-enquiry/);
 assert.equal(parseJourneyContact({name:'Name',email:'a@example.com',consent:false}),null);
});
test('saved-trip conversion ignores forged client recommendations and repeated requests cannot create duplicates',async t=>{
 let inserted:unknown[]|undefined,emails=0;
 const db={prepare(sql:string){let values:unknown[]=[];const statement={bind(...v:unknown[]){values=v;return statement},async first(){if(sql.includes('FROM saved_trips'))return {locale:'en',profile_json:JSON.stringify(profile),suggestion_json:JSON.stringify(fixture),created_at:'2026-12-17',expires_at:'2030-01-01'};if(sql.includes('SELECT id FROM proposals'))return inserted?{id:inserted[0]}:null;return null},async run(){if(sql.startsWith('INSERT INTO proposals')){inserted=values}return {meta:{changes:1}}}};return statement}};
 t.mock.method(globalThis,'fetch',async()=>{emails++;return Response.json({id:'test-only'})});
 const env={PROPOSALS_DB:db,RESEND_API_KEY:'test',LEAD_TO_EMAIL:'staff@example.invalid',PROPOSAL_ORIGIN:'https://proposal.waytoasia.com'} as unknown as Parameters<typeof onRequestPost>[0]['env'];
 const request=()=>new Request('https://waytoasia.com/api/trip-enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({savedTripToken:'a'.repeat(43),name:'Test Traveller',email:'test@example.invalid',consent:true,suggestion:{title:'Forged title'},builderChoices:{hotels:{'stay-0':'test'}}})});
 assert.equal((await onRequestPost({request:request(),env})).status,200);
 const payload=JSON.parse(String(inserted?.[10]));assert.equal(payload.suggestion.title,fixture.title);assert.equal(payload.suggestion.hotelStays[0].options[0].name,'Bangkok Researched Hotel');assert.equal(emails,2);
 const second=await onRequestPost({request:request(),env});assert.equal(second.status,200);assert.equal((await second.json() as {alreadyRequested:boolean}).alreadyRequested,true);assert.equal(emails,2);
});

test('optional email delivers the full design without sending customer contact details to the model',async t=>{
 const contact={name:'Private Traveller',email:'private@example.invalid',consent:true};
 let modelInput='',storedProfile:Record<string,unknown>={},emailText='';
 const complete={...fixture,hotelStays:fixture.hotelStays.map(stay=>({...stay,options:[hotel('one-'+stay.place,stay.place+' Hotel One'),hotel('two-'+stay.place,stay.place+' Hotel Two')]})),dayPlans:Array.from({length:14},(_,i)=>({day:i+1,place:fixture.route[i<5?0:i<10?1:2].place,theme:'A considered local day',options:[option('a-'+i,'Local experience '+i),option('b-'+i,'Alternative experience '+i)]}))};
 t.mock.method(globalThis,'fetch',async(url:RequestInfo|URL,init?:RequestInit)=>{
  if(new URL(url instanceof Request?url.url:String(url)).hostname==='api.openai.com'){modelInput=String(init?.body);return Response.json({output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(complete)}]}]})}
  if(new URL(url instanceof Request?url.url:String(url)).hostname==='api.resend.com'){emailText=JSON.parse(String(init?.body)).text;return Response.json({id:'test-email'})}
  throw Error('Unexpected network destination');
 });
 const db={prepare(){return {bind(...values:unknown[]){storedProfile=JSON.parse(String(values[2]));return {async run(){return {meta:{changes:1}}}}}}}};
 const response=await generateJourney({request:new Request('https://waytoasia.com/api/trip-suggestion',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...profile,delivery:contact})}),env:{OPENAI_API_KEY:'test',RESEND_API_KEY:'test',EMAIL_SEND_ENABLED:'true',PROPOSALS_DB:db as never}});
 assert.equal(response.status,200);assert.equal((await response.json() as {deliveryStatus:string}).deliveryStatus,'sent');assert.doesNotMatch(modelInput,/private@example.invalid|Private Traveller/);assert.deepEqual(storedProfile.delivery,contact);assert.match(emailText,/Day 14/);assert.match(emailText,/Convert this into a priced offer/);
});

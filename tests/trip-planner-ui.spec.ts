import fs from 'node:fs';
import {expect,test} from '@playwright/test';

const suggestion={id:'test-suggestion',generatedAt:'2026-09-24T00:00:00.000Z',title:'Thailand at a thoughtful pace',summary:'Here is a food-led 12-day Thailand route with four nights in Bangkok, four in the north and a quiet four-night coastal finish, moving Bangkok → Chiang Mai → the southern coast.',recommendedDuration:'12 days / 11 nights',route:[{days:'Days 1–4',place:'Thailand: Bangkok',focus:'Use one riverside base for neighbourhood markets, old-city temples and an introduction to regional Thai cooking.',highlights:['Morning at a local market','Thonburi canals and kitchens'],onwardTravel:'Fly or take the overnight train north to Chiang Mai.'},{days:'Days 5–8',place:'Thailand: Chiang Mai',focus:'Slow down for northern food traditions, craft communities and a full day outside the city.',highlights:['Northern cooking session','Lanna craft district'],onwardTravel:'Fly south, then continue by road or boat to the season-matched coast.'},{days:'Days 9–12',place:'Thailand: Southern coast',focus:'Finish with one coastal base and enough unscheduled time for weather-led island or mainland outings.',highlights:['Half-day coastal outing','Two unhurried beach days'],onwardTravel:''}],hotelStays:[{place:'Bangkok',nights:4,options:[{id:'bangkok-a',name:'Riva Surya Bangkok',area:'Riverside',standard:'Luxury',whyFit:'A practical riverside base with character.',roomGuidance:'Request a 30 m² Riva Room or larger.',reviewSignal:'Guests repeatedly praise the location and service.',sources:[{title:'Hotel reviews',url:'https://www.tripadvisor.com/example-hotel',domain:'tripadvisor.com'}]},{id:'bangkok-b',name:'Eastin Grand Hotel Sathorn',area:'Sathorn',standard:'Comfort',whyFit:'Direct transport access and a full-service feel.',roomGuidance:'Request a Superior Sky room or larger.',reviewSignal:'Reviews often mention the pool and transport access.',sources:[{title:'Hotel reviews',url:'https://www.booking.com/example-hotel',domain:'booking.com'}]}]}],dayPlans:[{day:1,place:'Bangkok',theme:'Ease into Bangkok through food or heritage',options:[{id:'day-1-food',name:'Bangrak tasting walk',type:'Culinary',description:'A guided neighbourhood tasting route through family-run kitchens.',whyFit:'A gentle first-day introduction for food-focused travellers.',interestTags:['food'],sources:[{title:'Experience reviews',url:'https://www.tripadvisor.com/example-tour',domain:'tripadvisor.com'}]},{id:'day-1-history',name:'Old Bangkok riverside heritage',type:'History',description:'Explore riverside temples and historic lanes with a local guide.',whyFit:'Adds context without overloading arrival day.',interestTags:['history'],sources:[{title:'Experience reviews',url:'https://www.getyourguide.com/example-tour',domain:'getyourguide.com'}]}]}],fitReasons:['Balances food and local culture.','Keeps the requested pace comfortable.'],practicalNotes:['Choose the Andaman or Gulf coast only after the travel month is known.','Compare the Bangkok–Chiang Mai sleeper with a flight based on comfort and available time.','For a slower route, keep all four northern nights and remove one Bangkok excursion rather than changing hotels again.'],travellerResearch:'not-connected',travellerInsights:[],closing:'Would you like to choose a coast, slow the route, or add a specific food experience?',availability:'not-connected',pricing:'illustrative-only',priceEstimate:{currency:'EUR',totalLow:9800,totalHigh:13200,adults:2,children:0,standard:'Comfort',basis:'public-listed-plus-buffer',hotelNights:11,hotelStays:3,plannedExperiences:6,regionalTravelLegs:2,sourceDomains:['booking.com','getyourguide.com'],planningUpliftLow:15,planningUpliftHigh:20},matchedJourneys:[{slug:'northern-table-southern-sea',name:'Northern Table, Southern Sea',country:'thailand',duration:11,href:'/en/thailand/tours/northern-table-southern-sea',prices:{USD:5400,EUR:4950,DKK:36900,SEK:55300,NOK:57600,HUF:1940000}}]};

test('trip planner creates a clearly unbooked itinerary suggestion',async({page})=>{
  const sourcedSuggestion={...suggestion,travellerResearch:'live-sources',travellerInsights:[{insight:'Travellers repeatedly recommend keeping Chiang Mai as a proper base rather than compressing the north into a day trip.',sources:[{title:'Thailand route discussion',url:'https://www.reddit.com/r/ThailandTourism/example',domain:'reddit.com'}]}]};
  let consultantRequest:{profile?:{durationDays?:number;interests?:string[];travelStartDate?:string;travelEndDate?:string;dateFlexibilityDays?:number;departureAirport?:string};suggestion?:{title?:string};builderChoices?:{hotels?:Record<string,string>;days?:Record<string,string>;dayNotes?:Record<string,string>}}={};
  await page.route('**/api/trip-suggestion',async route=>{await new Promise(resolve=>setTimeout(resolve,500));return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:sourcedSuggestion,requestId:'test-request'})})});
  await page.route('**/api/trip-enquiry',route=>{consultantRequest=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,proposalUrl:'https://waytoasia.com/proposal/test-private-token'})})});
  await page.goto('/en/trip-planner');
  await expect(page.getByRole('heading',{name:'Design a journey worth taking.'})).toBeVisible();
  await expect(page.getByText('Journey Designer · Way to Asia')).toBeVisible();
  await page.getByLabel('Thailand').check();
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Outbound date').fill('2027-03-10');
  await page.getByLabel('Return date').fill('2027-03-21');
  await page.getByLabel('Date flexibility').selectOption('3');
  await page.getByLabel('Departure airport or city').fill('Copenhagen (CPH)');
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Food & local culture').check();
  await page.getByRole('button',{name:/Create my trip idea/}).click();
  await expect(page.getByRole('heading',{name:'We’re putting your journey together'})).toBeVisible();
  await expect(page.getByText('Keep this page open — your itinerary will appear here automatically.')).toBeVisible();
  await expect(page.getByRole('heading',{name:suggestion.title})).toBeVisible();
  await expect(page.getByText('Ideas only · No live availability or confirmed prices yet')).toBeVisible();
  await expect(page.getByText('Rough planning estimate')).toBeVisible();
  await expect(page.getByText(/€9,800.*€13,200/)).toBeVisible();
  await expect(page.getByText(/per adult|per person/i)).toHaveCount(0);
  await page.getByText('What this estimate covers').click();
  await expect(page.getByText(/11 hotel nights.*3 selected stays/)).toBeVisible();
  await expect(page.getByText('booking.com, getyourguide.com')).toBeVisible();
  await expect(page.getByText(/International flights are not included/)).toBeVisible();
  await expect(page.getByRole('link',{name:/Northern Table, Southern Sea/})).toHaveAttribute('href','/en/thailand/tours/northern-table-southern-sea');
  await expect(page.getByRole('heading',{name:'What travellers consistently mention'})).toBeVisible();
  await expect(page.getByRole('link',{name:/Thailand route discussion/})).toHaveAttribute('href','https://www.reddit.com/r/ThailandTourism/example');
  await page.setViewportSize({width:390,height:844});
  const resultWidths=await page.locator('[data-trip-result]').evaluate(element=>({client:element.clientWidth,scroll:element.scrollWidth}));
  expect(resultWidths.scroll).toBeLessThanOrEqual(resultWidths.client);
  await expect(page.getByRole('heading',{name:'Send this plan to a travel consultant'})).toBeVisible();
  await expect(page.getByText('Eastin Grand Hotel Sathorn').locator('..').locator('input')).toBeChecked();
  await page.getByLabel('Write my own idea for this day — Day 1').fill('A quiet first evening with a private street-food guide.');
  await expect(page.getByRole('heading',{name:'Check the HBX sandbox'})).toHaveCount(0);
  await page.getByLabel('Your name').fill('Test Traveller');
  await page.getByLabel('Email address').fill('test@example.com');
  await page.getByLabel(/I agree that Way to Asia/).check();
  await page.getByRole('button',{name:/Create my private proposal/}).click();
  await expect(page.getByText(/Your private journey page is ready/)).toBeVisible();
  await expect(page.getByRole('link',{name:/View my private journey/})).toHaveAttribute('href','https://waytoasia.com/proposal/test-private-token');
  expect(consultantRequest.profile?.durationDays).toBe(12);
  expect(consultantRequest.profile?.travelStartDate).toBe('2027-03-10');
  expect(consultantRequest.profile?.travelEndDate).toBe('2027-03-21');
  expect(consultantRequest.profile?.dateFlexibilityDays).toBe(3);
  expect(consultantRequest.profile?.departureAirport).toBe('Copenhagen (CPH)');
  expect(consultantRequest.profile?.interests).toContain('food');
  expect(consultantRequest.suggestion?.title).toBe(suggestion.title);
  expect(consultantRequest.builderChoices?.hotels?.['stay-0']).toBe('bangkok-b');
  expect(consultantRequest.builderChoices?.days?.['day-1']).toBe('custom');
  expect(consultantRequest.builderChoices?.dayNotes?.['day-1']).toContain('street-food');
});

test('trip planner remains usable at a mobile width',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/da/trip-planner');
  await expect(page.getByRole('heading',{name:'Design en rejse, der er værd at tage på.'})).toBeVisible();
  await expect(page.locator('.menu')).toBeVisible();
  await expect(page.locator('.menu')).not.toHaveAccessibleName('');
  await expect(page.getByRole('button',{name:/Fortsæt/})).toBeVisible();
});

test('agent plans beyond the catalogue and revises the complete journey',async({page})=>{
  const independent={...suggestion,title:'Japan and Taiwan beyond the catalogue',summary:'Here is a 12-day route balancing food, craft and landscapes across Japan and Taiwan, moving Tokyo → Kanazawa → Kyoto, then flying from Osaka to Taipei → Hualien.',route:[{days:'Days 1–6',place:'Japan: Tokyo, Kanazawa & Kyoto',focus:'Link three distinct bases by rail for Tokyo neighbourhoods, Kanazawa craft and Kyoto temple districts.',highlights:['Tokyo food markets','Kanazawa craft quarter'],onwardTravel:'International flight from Osaka to Taipei.'},{days:'Days 7–12',place:'Taiwan: Taipei & Hualien',focus:'Use rail for Taipei food culture and a quieter east-coast finish with room for landscapes.',highlights:['Taipei night markets','East-coast rail journey'],onwardTravel:''}],matchedJourneys:[]};
  const revised={...independent,title:'Japan and Taiwan with fewer cities',route:[{days:'Days 1–5',place:'Japan: Japanese Alps',focus:'Use two unhurried bases for village walks, craft and mountain landscapes instead of several cities.',highlights:['Mountain village walk','Local craft workshop'],onwardTravel:'International flight from central Japan to Taipei.'},{days:'Days 6–12',place:'Taiwan: Taipei & the east coast',focus:'Travel by rail for food culture, coastal scenery and national-park landscapes without a domestic flight.',highlights:['Taipei night market','East-coast rail and walking'],onwardTravel:''}]};
  let receivedDestination='';
  let receivedRefinement='';
  await page.route('**/api/trip-suggestion',async route=>{
    const body=route.request().postDataJSON() as {destinationIdeas?:string;refinement?:string};
    receivedDestination=body.destinationIdeas??receivedDestination;
    receivedRefinement=body.refinement??receivedRefinement;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:body.refinement?revised:independent,requestId:'agent-test'})});
  });
  await page.goto('/en/trip-planner');
  await expect(page.getByText('Anywhere in Asia',{exact:true})).toHaveCount(0);
  await page.getByLabel('Other countries or regions in Asia').fill('Japan and Taiwan');
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Outbound date').fill('2027-04-05');
  await page.getByLabel('Return date').fill('2027-04-16');
  await page.getByLabel('Departure airport or city').fill('Copenhagen (CPH)');
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Food & local culture').check();
  await page.getByRole('button',{name:/Create my trip idea/}).click();
  await expect(page.getByRole('heading',{name:independent.title})).toBeVisible();
  await expect(page.getByText('Tailor-made beyond the catalogue')).toBeVisible();
  await expect(page.getByText('International flight from Osaka to Taipei.',{exact:true})).toBeVisible();
  await page.getByPlaceholder(/Replace the final city/).fill('Use fewer cities and add more nature.');
  await page.getByRole('button',{name:/Revise my journey/}).click();
  await expect(page.getByRole('heading',{name:revised.title})).toBeVisible();
  await expect(page.getByPlaceholder(/Replace the final city/)).toHaveValue('');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(receivedDestination).toBe('Japan and Taiwan');
  expect(receivedRefinement).toBe('Use fewer cities and add more nature.');
});

for(const locale of ['da','sv','no','es','it','fr','nl','hu']){
 test(`${locale}: generated journey choices and handoff stay localized`,async({page})=>{
  const catalog={...JSON.parse(fs.readFileSync('src/content/translations.generated.json','utf8'))[locale],...JSON.parse(fs.readFileSync(`src/content/editorial/${locale}.json`,'utf8'))};
  const text=(source:string,variables:Record<string,string|number>={})=>Object.entries(variables).reduce((value,[key,replacement])=>value.replaceAll(`{${key}}`,String(replacement)),catalog[source]??source);
  let submitted:Record<string,unknown>={};
  await page.route('**/api/trip-suggestion',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion})}));
  await page.route('**/api/trip-enquiry',route=>{submitted=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,proposalUrl:'/proposal/test-localized-plan'})})});
  await page.setViewportSize({width:390,height:844});
  await page.goto(`/${locale}/trip-planner/`);
  await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
  for(const country of ['China','South Korea','Thailand','Vietnam','Indonesia'])await expect(page.getByLabel(text(country),{exact:true})).toBeVisible();
  await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');
  await page.locator('[name="travelEndDate"]').fill('2027-03-21');
  await page.locator('[name="departureAirport"]').fill('Copenhagen');
  await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();
  await page.locator('.trip-planner button[type="submit"]').click();
  await expect(page.getByRole('heading',{name:text('Build this journey around you')})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Build this journey around you'})).toHaveCount(0);
  await expect(page.locator('.stay-choice legend')).toContainText(text('{count} nights',{count:4}));
  await expect(page.locator('.day-choice legend')).toContainText(text('Day {day}',{day:1}));
  await page.getByLabel(`${text('Write my own idea for this day')} — ${text('Day {day}',{day:1})}`).fill('Personal choice');
  await expect(page.locator('.handoff-includes')).toContainText(text('Your {count} hotel and day decisions',{count:2}));
  await expect(page.locator('.matches')).not.toContainText('Northern Table, Southern Sea');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#consultant-request [name="name"]').fill('Test Traveller');
  await page.locator('#consultant-request [name="email"]').fill('test@example.com');
  await page.locator('#consultant-request [name="consent"]').check();
  await page.locator('#consultant-request button[type="submit"]').click();
  await expect(page.getByRole('link',{name:text('View my private journey')+' ↗'})).toBeVisible();
  expect(submitted.locale).toBe(locale);
  expect((submitted.builderChoices as {dayNotes:Record<string,string>}).dayNotes['day-1']).toBe('Personal choice');
 });
}

test('localized planner does not expose English backend or network errors',async({page})=>{
 await page.route('**/api/trip-suggestion',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Upstream request failed'})}));
 await page.goto('/fr/trip-planner/');
 await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');
 await page.locator('[name="travelEndDate"]').fill('2027-03-21');
  await page.locator('[name="departureAirport"]').fill('Copenhagen');
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();
 await page.locator('.trip-planner button[type="submit"]').click();
 await expect(page.getByRole('alert')).toContainText('Nous n’avons pas pu préparer');
 await expect(page.getByRole('alert')).not.toContainText('Upstream request failed');
 await page.route('**/api/trip-suggestion',route=>route.abort('failed'));
 await page.locator('.trip-planner button[type="submit"]').click();
 await expect(page.getByRole('alert')).toContainText('Impossible de créer la proposition.');
 await expect(page.getByRole('alert')).not.toContainText('Failed to fetch');
});

test('AI planner carries selected test flight itinerary into the customer journey',async({page})=>{
 const flight={source:'duffel-test',offerId:'off_browser',retrievedAt:'2026-10-07T00:00:00Z',slices:[[{origin:'CPH',destination:'BKK',departure:'2027-03-09T14:00:00',arrival:'2027-03-10T06:00:00',airline:'Duffel Airways',flightNumber:'ZZ 101',duration:'PT10H',cabin:'economy'}]]};
 let submitted:Record<string,unknown>={};
 await page.route('**/api/trip-suggestion',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:{...suggestion,flightPlanning:{status:'test-results',offers:[flight,{...flight,offerId:'off_second'},{...flight,offerId:'off_third'}]}}})}));
 await page.route('**/api/trip-enquiry',route=>{submitted=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,proposalUrl:'/proposal/test-flight'})})});
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto('/en/trip-planner/');
  await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
  await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');await page.locator('[name="travelEndDate"]').fill('2027-03-21');await page.locator('[name="departureAirport"]').fill('Copenhagen');await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();await page.locator('.trip-planner button[type="submit"]').click();
  await expect(page.getByRole('heading',{name:'Flights for your journey'})).toBeVisible();
  await expect(page.locator('.planner-flights .hotel-option')).toHaveCount(2);
  const details=page.locator('.flight-details').first();
  if(width===390){await expect(details).not.toHaveAttribute('open','');await expect(details.locator('.flight-table')).not.toBeVisible();await expect(page.locator('.flight-compact-summary').first()).toContainText('CPH 14:00 → BKK 06:00');await page.getByRole('button',{name:'No thanks',exact:true}).click();await page.getByRole('heading',{name:'Flights for your journey'}).click();await page.locator('.planner-flights').screenshot({path:'/tmp/waytoasia-flights-compact-mobile.png'});await details.locator('summary').click();await expect(details.locator('.flight-table')).toBeVisible();await expect(page.locator('[name="planner-flight"][value="off_browser"]')).toBeChecked();await details.locator('summary').click();await expect(details.locator('.flight-table')).not.toBeVisible();await details.locator('summary').click();}
  else await expect(details.locator('.flight-table')).toBeVisible();
 await expect(page.locator('.planner-flights')).toContainText('Copenhagen');await expect(page.locator('.planner-flights')).toContainText('Bangkok');await expect(page.locator('.planner-flights')).toContainText('14:00');await expect(page.locator('.planner-flights')).toContainText('Economy');await expect(page.locator('.planner-flights')).toContainText('10h 0m');await expect(page.locator('[name="planner-flight"][value="off_browser"]')).toBeChecked();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('.planner-flights').screenshot({path:`/tmp/waytoasia-planner-flights-${width}.png`});
  if(width===390){const optOut=page.getByRole('radio',{name:'I don’t need flight suggestions'});await optOut.check();await expect(optOut).toBeChecked();await expect(page.locator('[name="planner-flight"][value="off_browser"]')).not.toBeChecked();}
  await page.locator('#consultant-request [name="name"]').fill('Test Traveller');await page.locator('#consultant-request [name="email"]').fill('test@example.invalid');await page.locator('#consultant-request [name="consent"]').check();await page.locator('#consultant-request button[type="submit"]').click();await expect(page.getByRole('link',{name:'View my private journey ↗'})).toBeVisible();
  if(width===1440)expect((submitted.builderChoices as {flightItinerary:{offerId:string}}).flightItinerary.offerId).toBe('off_browser');
  else expect((submitted.builderChoices as {flightItinerary?:unknown}).flightItinerary).toBeUndefined();
 }
});

test('planner selects transfer preferences and saves them with the customer journey',async({page})=>{
 const transferSuggestion={...suggestion,route:suggestion.route.map((stop,index)=>({...stop,transferOptions:index===0?[{id:'rail',mode:'train',name:'Overnight train to Chiang Mai',description:'Station-to-station travel, subject to confirmation.'},{id:'air',mode:'flight',name:'Flight to Chiang Mai',description:'Airport transfers to be arranged separately.'}]:[]}))};
 let submitted:Record<string,unknown>={};
 await page.route('**/api/trip-suggestion',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:transferSuggestion})}));
 await page.route('**/api/trip-enquiry',route=>{submitted=route.request().postDataJSON();return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,proposalUrl:'/proposal/test-transfer'})})});
 for(const width of [1440,390]){
 await page.setViewportSize({width,height:900});await page.goto('/en/trip-planner/');
 await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');await page.locator('[name="travelEndDate"]').fill('2027-03-21');await page.locator('[name="departureAirport"]').fill('Copenhagen');await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();await page.locator('.trip-planner button[type="submit"]').click();
 await expect(page.getByRole('heading',{name:'Transfers between destinations'})).toBeVisible();
 await expect(page.locator('[name="transfer-0"][value="rail"]')).toBeChecked();
 await page.locator('[name="transfer-0"][value="air"]').check();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('.planner-transfers').screenshot({path:`/tmp/waytoasia-planner-transfers-${width}.png`});
 await page.locator('#consultant-request [name="name"]').fill('Test Traveller');await page.locator('#consultant-request [name="email"]').fill('test@example.invalid');await page.locator('#consultant-request [name="consent"]').check();await page.locator('#consultant-request button[type="submit"]').click();await expect(page.getByRole('link',{name:'View my private journey ↗'})).toBeVisible();
 expect((submitted.builderChoices as {transfers:Record<string,string>}).transfers['transfer-0']).toBe('air');
 }
});

for(const locale of ['es','it','fr','nl','hu','sv','da','no'])test(`${locale}: supplier hotel cards translate after hydration`,async({page})=>{
 const catalog=JSON.parse(fs.readFileSync(`src/content/editorial/${locale}.json`,'utf8'));
 const option={...suggestion.hotelStays[0].options[1],standard:'Comfort',whyFit:'Hotelbeds supplier option for these overnight dates. Room and availability require confirmation.',roomGuidance:'Superior Room · ROOM ONLY',reviewSignal:'No independently verified review score supplied.',supplierQuote:{provider:'Hotelbeds',mode:'sandbox',amount:156.32,currency:'DKK',checkin:'2027-03-10',checkout:'2027-03-14',board:'ROOM ONLY',basis:'Evaluation rate for the stated party in one room; Denmark source market assumed for testing.'}};
 await page.route('**/api/trip-suggestion',route=>route.fulfill({json:{suggestion:{...suggestion,hotelStays:[{place:'Bangkok',nights:4,options:[{...option,id:'supplier-a'},{...option,id:'supplier-b'}]}]}}}));
 await page.setViewportSize({width:390,height:844});
 await page.goto(`/${locale}/trip-planner/`);
 await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');
 await page.locator('[name="travelEndDate"]').fill('2027-03-21');
 await page.locator('[name="departureAirport"]').fill('Copenhagen');
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();
 await page.locator('.trip-planner button[type="submit"]').click();
 const cards=page.locator('.hotel-card');
 await expect(cards.first()).toContainText(catalog['Our recommendation']);
 await expect(cards.nth(1)).toContainText(catalog['Alternative stay']);
 for(const key of ['Selected for your journey','Superior Room','ROOM ONLY','No independently verified review score supplied.','for the stay','Evaluation rate'])await expect(cards.first()).toContainText(catalog[key]);
 await cards.first().locator('summary').click();
 await expect(cards.first()).toContainText(catalog[option.supplierQuote.basis]);
 await expect(cards.first()).not.toContainText('Subject to recheck; no reservation has been made.');
 const sizes=await cards.first().evaluate(card=>[card.querySelector('p'),card.querySelector('dd'),card.querySelector('.hotel-demo-rate p')].map(element=>parseFloat(getComputedStyle(element!).fontSize)));
 expect(sizes.every(size=>size>=16)).toBe(true);
 const contrast=await page.locator('.handoff-story>.agent-mark').evaluate(element=>{
  const channels=(color:string)=>(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(value=>{const channel=value/255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4});
  const luminance=(color:string)=>{const [r,g,b]=channels(color);return .2126*r+.7152*g+.0722*b};
  const foreground=luminance(getComputedStyle(element).color),background=luminance(getComputedStyle(element.closest('.consultant-handoff')!).backgroundColor);
  return (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05);
 });
 expect(contrast).toBeGreaterThanOrEqual(4.5);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(locale==='da'){
  await page.getByRole('button',{name:'Nej tak',exact:true}).click();
  await page.getByRole('heading').first().click();
  await cards.first().screenshot({path:'/tmp/waytoasia-readable-hotel-mobile.png'});
  await page.locator('.day-choice').first().screenshot({path:'/tmp/waytoasia-readable-activities-mobile.png'});
  await page.locator('.handoff-story').screenshot({path:'/tmp/waytoasia-readable-handoff-mobile.png'});
 }

});

test('AI itinerary shows its route on an interactive map',async({page})=>{
  const style={version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#ccdfdc'}}]};
  await page.route('https://tiles.openfreemap.org/styles/liberty',route=>route.fulfill({json:style}));
  const mapped={...suggestion,route:suggestion.route.map((stop,index)=>({...stop,coordinates:[[100.5014,13.754],[98.985,18.7904],[98.596,8.117]][index]}))};
  await page.route('**/api/trip-suggestion',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:mapped,requestId:'map-test'})}));
  await page.goto('/en/trip-planner');
  await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
  await page.getByLabel('Thailand').check();
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Outbound date').fill('2027-03-10');
  await page.getByLabel('Return date').fill('2027-03-21');
  await page.getByLabel('Departure airport or city').fill('Copenhagen (CPH)');
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Food & local culture').check();
  await page.getByRole('button',{name:/Create my trip idea/}).click();
  const map=page.locator('.planner-route-map');
  await map.scrollIntoViewIfNeeded();
  await expect(map.locator('.planner-map-marker')).toHaveCount(3);
  await expect(map.locator('.planner-map-legend')).toContainText('Flight');
  await expect(map.getByText('Indicative connections between overnight bases, not exact roads or flight paths.')).toBeVisible();
  await map.getByRole('button',{name:/2 Chiang Mai/}).click();
  await expect(map.getByRole('button',{name:/2 Chiang Mai/})).toHaveAttribute('aria-pressed','true');
  await map.getByRole('button',{name:/Whole journey/}).click();
  await expect(map.getByRole('button',{name:/Whole journey/})).toHaveAttribute('aria-pressed','true');
});

test('streamed planning shows the route first, then saves a private link that restores the trip',async({page})=>{
  const style={version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#ccdfdc'}}]};
  await page.route('https://tiles.openfreemap.org/styles/liberty',route=>route.fulfill({json:style}));
  const token='A'.repeat(43);
  let release:()=>void=()=>{};const gate=new Promise<void>(resolve=>{release=resolve});
  await page.route('**/api/trip-suggestion',async route=>{
    expect(route.request().headers()['accept']).toContain('application/x-ndjson');
    // Playwright cannot hold a response half-sent, so the preview step is tested by delaying the whole body.
    await gate;
    const lines=[{type:'stage',stage:'research'},{type:'route',title:suggestion.title,route:suggestion.route},{type:'result',suggestion,savedTrip:{token,expiresAt:'2027-01-31T00:00:00.000Z'},requestId:'stream-test'}];
    await route.fulfill({status:200,contentType:'application/x-ndjson',body:lines.map(line=>JSON.stringify(line)).join('\n')+'\n'});
  });
  await page.route(`**/api/saved-trips/${token}`,route=>route.fulfill({json:{locale:'en',profile:{locale:'en',destinations:['thailand'],destinationIdeas:'',travelStartDate:'2027-03-10',travelEndDate:'2027-03-21',dateFlexibilityDays:0,departureAirport:'Copenhagen (CPH)',travelMonth:'2027-03',durationDays:12,adults:2,children:0,budget:'comfort',pace:'balanced',interests:['food'],notes:''},suggestion,expiresAt:'2027-01-31T00:00:00.000Z'}}));
  await page.goto('/en/trip-planner');
  await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
  await page.getByLabel('Thailand').check();
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Outbound date').fill('2027-03-10');
  await page.getByLabel('Return date').fill('2027-03-21');
  await page.getByLabel('Departure airport or city').fill('Copenhagen (CPH)');
  await page.locator('.trip-planner button[type="submit"]').click();
  await page.getByLabel('Food & local culture').check();
  await page.getByRole('button',{name:/Create my trip idea/}).click();
  await expect(page.getByRole('heading',{name:'We’re putting your journey together'})).toBeVisible();
  release();
  await expect(page.getByRole('heading',{name:suggestion.title})).toBeVisible();
  await expect(page.getByText('Your trip is saved for 30 days.')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?trip=${token}$`));
  await page.reload();
  await expect(page.getByRole('heading',{name:suggestion.title})).toBeVisible();
  await expect(page.getByRole('button',{name:'Copy private link'})).toBeVisible();
});

test('an expired saved-trip link explains itself and leaves the form usable',async({page})=>{
  await page.route('**/api/saved-trips/**',route=>route.fulfill({status:404,json:{error:'Not found'}}));
  await page.goto(`/en/trip-planner?trip=${'B'.repeat(43)}`);
  await expect(page.getByText('This saved trip has expired or the link is not valid.')).toBeVisible();
  await expect(page.getByRole('button',{name:/Continue/})).toBeVisible();
});

test('hotel cards say whether each hotel is confirmed to exist',async({page})=>{
  const comfort=suggestion.hotelStays[0].options[1];
  const checked={...suggestion,hotelStays:[{...suggestion.hotelStays[0],options:[{...comfort,verification:'named-source'},{...comfort,id:'bangkok-c',name:'Centre Point Silom',verification:'unverified'}]}]};
  await page.route('**/api/trip-suggestion',route=>route.fulfill({json:{suggestion:checked}}));
  await page.goto('/da/trip-planner/');
  await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
  await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');
  await page.locator('[name="travelEndDate"]').fill('2027-03-21');
  await page.locator('[name="departureAirport"]').fill('Copenhagen');
  await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();
  await page.locator('.trip-planner button[type="submit"]').click();
  const cards=page.locator('.hotel-card');
  await expect(cards.first().locator('.hotel-check')).toHaveText('Nævnt i en kilde, vi henviser til');
  await expect(cards.nth(1).locator('.hotel-check')).toHaveText('Endnu ikke bekræftet. Din rejsekonsulent tjekker dette hotel.');
});

for(const locale of ['en','da','sv','no','es','it','fr','nl','hu'] as const)test(`${locale}: best-matching signature journey appears beside the AI route`,async({page})=>{
 const catalog=locale==='en'?{}:{...JSON.parse(fs.readFileSync('src/content/translations.generated.json','utf8'))[locale],...JSON.parse(fs.readFileSync(`src/content/editorial/${locale}.json`,'utf8'))};
 const text=(source:string,variables:Record<string,string|number>={})=>Object.entries(variables).reduce((value,[key,replacement])=>value.replaceAll(`{${key}}`,String(replacement)),(catalog as Record<string,string>)[source]??source);
 // Shape produced by rankCatalogueTours for a 12-day, food-led Thailand request (see tests/catalogue-ranking.test.ts).
 const best={slug:'northern-table-southern-sea',name:'Northern Table, Southern Sea',country:'thailand',duration:11,href:`/${locale}/thailand/tours/northern-table-southern-sea`,image:'/images/journey-styles/private-dinner-koh-kut.jpg',teaser:'Bangkok kitchens, Lanna craft and an island chosen for the season.',prices:{USD:5400,EUR:4950,DKK:36900,SEK:55300,NOK:57600,HUF:1940000},score:96,fit:{country:true,places:[],tourDays:11,requestedDays:12,interests:['food'],pace:true}};
 const signatureJourneys=[best];
 await page.route('**/api/trip-suggestion',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({suggestion:{...suggestion,signatureJourneys,matchedJourneys:[{slug:best.slug,name:best.name,country:best.country,duration:best.duration,href:best.href,prices:best.prices}]}})}));
 await page.goto(`/${locale}/trip-planner/`);
 await page.locator('astro-island').evaluate(async node=>{while(node.hasAttribute('ssr'))await new Promise(resolve=>setTimeout(resolve,25));});
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="travelStartDate"]').fill('2027-03-10');
 await page.locator('[name="travelEndDate"]').fill('2027-03-21');
 await page.locator('[name="departureAirport"]').fill('Copenhagen');
 await page.locator('.trip-planner button[type="submit"]').click();
 await page.locator('[name="interests"][value="food"]').check();
 await page.locator('.trip-planner button[type="submit"]').click();
 const card=page.locator('.result-grid aside .signature-match');
 await expect(card).toBeVisible();
 await expect(card).toHaveAttribute('href',best.href);
 await expect(card).toContainText(text('Our signature journey that matches best'));
 await expect(card).toContainText(text(best.name));
 await expect(card).toContainText(text('{score}% match',{score:best.score}));
 await expect(card).toContainText(text('Your chosen destination'));
 await expect(card).toContainText(text('View this journey'));
 if(locale!=='en')await expect(card).not.toContainText('Our signature journey that matches best');
 // The same journey is not repeated in the "journeys to explore" list.
 await expect(page.locator('.matches')).toHaveCount(0);
});

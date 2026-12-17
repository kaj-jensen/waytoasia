import {expect,test} from '@playwright/test';

const suggestion={id:'test-suggestion',generatedAt:'2026-09-24T00:00:00.000Z',title:'Thailand at a thoughtful pace',summary:'Here is a food-led 12-day Thailand route with four nights in Bangkok, four in the north and a quiet four-night coastal finish, moving Bangkok → Chiang Mai → the southern coast.',recommendedDuration:'12 days / 11 nights',route:[{days:'Days 1–4',place:'Thailand: Bangkok',focus:'Use one riverside base for neighbourhood markets, old-city temples and an introduction to regional Thai cooking.',highlights:['Morning at a local market','Thonburi canals and kitchens'],onwardTravel:'Fly or take the overnight train north to Chiang Mai.'},{days:'Days 5–8',place:'Thailand: Chiang Mai',focus:'Slow down for northern food traditions, craft communities and a full day outside the city.',highlights:['Northern cooking session','Lanna craft district'],onwardTravel:'Fly south, then continue by road or boat to the season-matched coast.'},{days:'Days 9–12',place:'Thailand: Southern coast',focus:'Finish with one coastal base and enough unscheduled time for weather-led island or mainland outings.',highlights:['Half-day coastal outing','Two unhurried beach days'],onwardTravel:''}],hotelStays:[{place:'Bangkok',nights:4,options:[{id:'bangkok-a',name:'Riva Surya Bangkok',area:'Riverside',standard:'Luxury',whyFit:'A practical riverside base with character.',roomGuidance:'Request a 30 m² Riva Room or larger.',reviewSignal:'Guests repeatedly praise the location and service.',sources:[{title:'Hotel reviews',url:'https://www.tripadvisor.com/example-hotel',domain:'tripadvisor.com'}]},{id:'bangkok-b',name:'Eastin Grand Hotel Sathorn',area:'Sathorn',standard:'Comfort',whyFit:'Direct transport access and a full-service feel.',roomGuidance:'Request a Superior Sky room or larger.',reviewSignal:'Reviews often mention the pool and transport access.',sources:[{title:'Hotel reviews',url:'https://www.booking.com/example-hotel',domain:'booking.com'}]}]}],dayPlans:[{day:1,place:'Bangkok',theme:'Ease into Bangkok through food or heritage',options:[{id:'day-1-food',name:'Bangrak tasting walk',type:'Culinary',description:'A guided neighbourhood tasting route through family-run kitchens.',whyFit:'A gentle first-day introduction for food-focused travellers.',interestTags:['food'],sources:[{title:'Experience reviews',url:'https://www.tripadvisor.com/example-tour',domain:'tripadvisor.com'}]},{id:'day-1-history',name:'Old Bangkok riverside heritage',type:'History',description:'Explore riverside temples and historic lanes with a local guide.',whyFit:'Adds context without overloading arrival day.',interestTags:['history'],sources:[{title:'Experience reviews',url:'https://www.getyourguide.com/example-tour',domain:'getyourguide.com'}]}]}],fitReasons:['Balances food and local culture.','Keeps the requested pace comfortable.'],practicalNotes:['Choose the Andaman or Gulf coast only after the travel month is known.','Compare the Bangkok–Chiang Mai sleeper with a flight based on comfort and available time.','For a slower route, keep all four northern nights and remove one Bangkok excursion rather than changing hotels again.'],travellerResearch:'not-connected',travellerInsights:[],closing:'Would you like to choose a coast, slow the route, or add a specific food experience?',availability:'not-connected',pricing:'illustrative-only',priceEstimate:{currency:'EUR',totalLow:9800,totalHigh:13200,adults:2,children:0,standard:'Comfort',basis:'public-listed-plus-buffer',hotelNights:11,hotelStays:3,plannedExperiences:6,regionalTravelLegs:2,sourceDomains:['booking.com','getyourguide.com'],planningUpliftLow:15,planningUpliftHigh:20},matchedJourneys:[{slug:'northern-table-southern-sea',name:'Northern Table, Southern Sea',country:'thailand',duration:11,href:'/en/thailand/tours/northern-table-southern-sea',prices:{USD:5400,EUR:4950,DKK:36900,SEK:55300,NOK:57600,HUF:1940000}}]};

test('streamed planning shows the route first, then saves a private link that restores the trip',async({page})=>{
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
  await expect(page.getByRole('button',{name:'Copy private link'})).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`\\?trip=${token}$`));
  await page.reload();
  await expect(page.getByRole('heading',{name:suggestion.title})).toBeVisible();
  await expect(page.getByRole('button',{name:'Copy private link'})).toBeVisible();
});

import {countries,tours,type CountrySlug,type Tour} from '../content/data';
import {photoSize} from './photoSize';
import type {TripPlannerInterest,TripPlannerRequest} from './tripPlanner';

/**
 * Deterministic catalogue pre-ranking for the Journey Designer.
 *
 * The model used to pick catalogue slugs on its own, which made the match
 * depend on prompt luck. We score every Way to Asia journey in code by
 * country, duration, interests and pace, then pass the best few to the model
 * (with a "why it fits" explanation) and show the top one beside the AI route.
 */

export interface CatalogueFit {
  /** The traveller asked for this country (false when they were open to ideas). */
  country:boolean;
  /** Named route places that the traveller also typed in their destination ideas. */
  places:string[];
  tourDays:number;
  requestedDays:number;
  interests:TripPlannerInterest[];
  pace:boolean;
}

export interface CatalogueMatch {
  slug:string;
  name:string;
  country:CountrySlug;
  duration:number;
  href:string;
  image:string;
  teaser:string;
  prices:Record<string,number>;
  /** 0–100. */
  score:number;
  fit:CatalogueFit;
}

/** Below this score a journey is not shown as "matches best"; an honest empty result beats a forced match. */
export const catalogueMatchThreshold=55;

const interestStyles:Record<TripPlannerInterest,string[]>={
  food:['food-and-culture'],
  history:[],
  nature:['nature-and-wildlife'],
  art:[],
  active:[],
  wellness:['honeymoons'],
  family:[],
  celebration:['honeymoons'],
};

const interestKeywords:Record<TripPlannerInterest,RegExp>={
  food:/\b(food|market|cook|cooking|tasting|street food|cuisine|culinary|tea|kitchen|noodle|kimchi|table)\w*/i,
  history:/\b(temple|palace|heritage|ancient|dynast|kingdom|historic|museum|unesco|ruin|imperial|silla|court|old town|monaster|pagoda|citadel|warrior)\w*/i,
  nature:/\b(nature|mountain|national park|wildlife|volcan|jungle|rice terrace|karst|river|lake|forest|beach|island|reef|panda|dragon)\w*/i,
  art:/\b(art|design|craft|gallery|architecture|batik|ceramic|porcelain|calligraph|artisan|weav)\w*/i,
  active:/\b(hike|hiking|trek|cycl|bike|kayak|snorkel|div|climb|trail|sunrise walk|paddl)\w*/i,
  wellness:/\b(spa|wellness|yoga|massage|retreat|hot spring|slow|unhurried|quiet|restful)\w*/i,
  family:/\b(family|families|children|kids|panda|cooking class|beach)\w*/i,
  celebration:/\b(honeymoon|romantic|private dinner|villa|sunset|celebrat|couple)\w*/i,
};

const countryAliases:Record<CountrySlug,string[]>={
  china:['china','chinese','beijing','shanghai','yunnan'],
  'south-korea':['korea','seoul','busan','jeju'],
  thailand:['thailand','thai','bangkok','chiang mai','phuket'],
  vietnam:['vietnam','viet nam','hanoi','saigon','ho chi minh','hoi an'],
  indonesia:['indonesia','bali','java','komodo','flores','lombok'],
};

const normalized=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

const tourText=(tour:Tour)=>[tour.name,tour.teaser,tour.bestFor??'',...(tour.highlights??[]),...tour.itinerary.flatMap(item=>[item.title,item.copy])].join(' ');

const routePlaces=(tour:Tour)=>tour.route?.length?tour.route:tour.itinerary.map(item=>item.title);

/** Overnight bases per day is a fair proxy for how brisk a catalogue journey feels. */
const paceFits=(tour:Tour,pace:TripPlannerRequest['pace'])=>{
  const bases=tour.accommodation?.length||routePlaces(tour).length||1;
  const nightsPerBase=tour.duration/bases;
  if(pace==='slow')return nightsPerBase>=2.75;
  if(pace==='active')return nightsPerBase<=3;
  return nightsPerBase>=2&&nightsPerBase<=4;
};

const requestedCountries=(profile:TripPlannerRequest):Set<CountrySlug>=>{
  const ideas=normalized(profile.destinationIdeas??'');
  const requested=new Set<CountrySlug>(profile.destinations.filter((slug):slug is CountrySlug=>countries.some(country=>country.slug===slug)));
  for(const [slug,aliases] of Object.entries(countryAliases) as Array<[CountrySlug,string[]]>){
    if(aliases.some(alias=>new RegExp(`\\b${alias}\\b`).test(ideas)))requested.add(slug);
  }
  return requested;
};

/** Asian destinations outside the catalogue: naming only these means no catalogue journey fits. */
const nonCatalogueDestinations=/\b(japan|tokyo|kyoto|osaka|taiwan|taipei|cambodia|angkor|laos|luang prabang|myanmar|burma|malaysia|borneo|singapore|philippines|india|sri lanka|nepal|bhutan|mongolia|maldives|uzbekistan|hong kong|macau)\b/;

export function scoreCatalogueTour(tour:Tour,profile:TripPlannerRequest,requested=requestedCountries(profile)):CatalogueMatch|null{
  const ideas=normalized(profile.destinationIdeas??'');
  const countryRequested=requested.size>0;
  if(countryRequested&&!requested.has(tour.country))return null;
  const named=(value:string)=>new RegExp(`\\b${normalized(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\b`);
  const routeAndName=normalized([tour.name,...routePlaces(tour)].join(' '));
  // Places the traveller typed that this journey visits: its route stops, plus well-known regions in its name or route (e.g. "Bali").
  const titleCase=(value:string)=>value.replace(/\b\w/g,letter=>letter.toUpperCase());
  const visited=ideas?[
    ...routePlaces(tour).filter(place=>place.length>=3&&named(place).test(ideas)),
    ...countryAliases[tour.country].filter(alias=>!countries.some(country=>normalized(country.name)===alias)&&named(alias).test(ideas)&&named(alias).test(routeAndName)).map(titleCase),
  ]:[];
  const places=[...new Map(visited.map(place=>[place.toLowerCase(),place])).values()];

  // Country: 40 when the traveller asked for it, a neutral 20 when they are open to ideas.
  const countryScore=countryRequested?40:20;
  // Duration: full marks for the same length, falling to zero at a week's difference.
  const dayGap=Math.abs(tour.duration-profile.durationDays);
  const durationScore=25*Math.max(0,1-dayGap/7);
  // Interests: the share of the traveller's interests that the journey's style or content covers.
  const text=tourText(tour);
  const interests=profile.interests.filter(interest=>interestStyles[interest].some(style=>tour.styles.includes(style))||interestKeywords[interest].test(text));
  const interestScore=profile.interests.length?25*interests.length/profile.interests.length:12.5;
  const pace=paceFits(tour,profile.pace);
  const paceScore=pace?10:3;
  const placeBonus=Math.min(10,places.length*5);
  const score=Math.round(Math.min(100,countryScore+durationScore+interestScore+paceScore+placeBonus));

  return {
    slug:tour.slug,
    name:tour.name,
    country:tour.country,
    duration:tour.duration,
    href:`/${profile.locale}/${tour.country}/tours/${tour.slug}`,
    image:photoSize(tour.image,720),
    teaser:tour.teaser,
    prices:tour.prices,
    score,
    fit:{country:countryRequested,places,tourDays:tour.duration,requestedDays:profile.durationDays,interests,pace},
  };
}

/** Rank every catalogue journey for this traveller; returns at most `limit` matches above the threshold, best first. */
export function rankCatalogueTours(profile:TripPlannerRequest,limit=3):CatalogueMatch[]{
  const requested=requestedCountries(profile);
  if(!requested.size&&nonCatalogueDestinations.test(normalized(profile.destinationIdeas??'')))return [];
  return tours
    .map(tour=>scoreCatalogueTour(tour,profile,requested))
    .filter((match):match is CatalogueMatch=>Boolean(match&&match.score>=catalogueMatchThreshold))
    .sort((a,b)=>b.score-a.score||Math.abs(a.duration-profile.durationDays)-Math.abs(b.duration-profile.durationDays)||a.slug.localeCompare(b.slug))
    .slice(0,limit);
}

/** English "why it fits" sentence for the model prompt. Customer-facing copy is localized in the UI from `fit`. */
export function whyItFits(match:CatalogueMatch):string{
  const parts=[
    match.fit.country?`in the requested country (${match.country})`:`a ${match.country} option for a traveller open to ideas`,
    match.fit.places.length?`covers requested places: ${match.fit.places.join(', ')}`:'',
    `${match.fit.tourDays} days vs ${match.fit.requestedDays} requested`,
    match.fit.interests.length?`matches interests: ${match.fit.interests.join(', ')}`:'few interest overlaps',
    match.fit.pace?'suits the requested pace':'pace differs from the request',
  ].filter(Boolean);
  return parts.join('; ');
}

export const catalogueMatchesForAgent=(matches:CatalogueMatch[])=>matches.map(match=>({slug:match.slug,name:match.name,fitScore:match.score,whyItFits:whyItFits(match)}));

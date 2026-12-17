import type {D1Database} from '@cloudflare/workers-types';
import type {SuggestedRouteStop,TravellerResearchSource,TripPlannerBudget} from '../../src/lib/tripPlanner';

/**
 * Per-stop research for the Journey Designer. After the core route exists, each overnight
 * base gets its own hotel search and its own experience search, instead of two generic
 * searches for the whole trip. Results are cached in D1 so popular bases (Tokyo, Kyoto,
 * Hanoi…) cost nothing for a week.
 */

export interface StopResearchEnv {PROPOSALS_DB?:D1Database}
export type ResearchSearch=(query:string)=>Promise<TravellerResearchSource[]>;
export interface OvernightBase {key:string;label:string}
export interface StopResearch {hotelSources:TravellerResearchSource[];experienceSources:TravellerResearchSource[];cachedSearches:number;liveSearches:number}

export const stopResearchCacheDays=7;
/** Bounds the Tavily calls and Worker subrequests one itinerary can trigger. */
export const maxResearchedBases=6;
const sourcesPerSearch=6;
const maxCachedJsonBytes=60_000;

export const hotelTierForBudget=(budget:TripPlannerBudget):string=>budget==='luxury'?'distinctive top-tier luxury':budget==='premium'?'upscale premium':budget==='value'?'dependable mid-range value':'upper-mid-range 4-star comfort, excluding 5-star and luxury';

const slug=(value:string):string=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80);

/** "Japan: Kyoto" → "Kyoto, Japan". Route chapters name one overnight base each. */
export const searchLabelForPlace=(place:string):string=>{
  const cleaned=place.replace(/\([^)]*\)/g,' ').replace(/[\r\n\t"“”]+/g,' ').replace(/\s+/g,' ').trim();
  const [country,...rest]=cleaned.split(':');
  const town=rest.join(':').trim();
  return (town?`${town}, ${country.trim()}`:cleaned).slice(0,100);
};

/** Distinct overnight bases in route order; a base revisited later in the trip is searched once. */
export const overnightBases=(route:SuggestedRouteStop[]):OvernightBase[]=>{
  const seen=new Set<string>();
  return route.flatMap(stop=>{
    const label=searchLabelForPlace(stop.place);
    const key=slug(label);
    if(!key||seen.has(key))return [];
    seen.add(key);
    return [{key,label}];
  }).slice(0,maxResearchedBases);
};

export const hotelCacheKey=(base:OvernightBase,budget:TripPlannerBudget):string=>`hotels:${base.key}:${budget==='unsure'?'comfort':budget}`;
export const experienceCacheKey=(base:OvernightBase,interests:string[]):string=>`experiences:v2:${base.key}:${[...interests].map(slug).filter(Boolean).sort().join('+')||'general'}`;

export const hotelQuery=(base:OvernightBase,budget:TripPlannerBudget):string=>`${base.label} best well reviewed ${hotelTierForBudget(budget)} hotels spacious rooms room size traveller reviews`;
export const experienceQuery=(base:OvernightBase,interests:string[]):string=>`${base.label} best ${interests.join(', ')||'culture'} varied local experiences excursions guided outings meaningful places practical activities traveller reviews`;

const parseCached=(value:unknown):TravellerResearchSource[]|undefined=>{
  if(typeof value!=='string')return undefined;
  try{
    const parsed=JSON.parse(value) as unknown;
    if(!Array.isArray(parsed))return undefined;
    const sources=parsed.filter((item):item is TravellerResearchSource=>!!item&&typeof item==='object'&&typeof (item as TravellerResearchSource).url==='string'&&typeof (item as TravellerResearchSource).title==='string');
    return sources.length?sources:undefined;
  }catch{return undefined}
};

export async function readResearchCache(db:D1Database|undefined,keys:string[],now:Date):Promise<Map<string,TravellerResearchSource[]>>{
  const found=new Map<string,TravellerResearchSource[]>();
  if(!db||!keys.length)return found;
  try{
    const placeholders=keys.map(()=>'?').join(',');
    const result=await db.prepare(`SELECT cache_key,sources_json FROM research_cache WHERE cache_key IN (${placeholders}) AND expires_at>?`).bind(...keys,now.toISOString()).all<{cache_key:string;sources_json:string}>();
    for(const row of result.results??[]){
      const sources=parseCached(row.sources_json);
      if(sources)found.set(row.cache_key,sources);
    }
  }catch(error){
    // A missing migration or a D1 outage only means a live search.
    console.warn('Research cache unavailable',{error:error instanceof Error?error.message:String(error)});
  }
  return found;
}

export async function writeResearchCache(db:D1Database|undefined,entries:Array<{key:string;sources:TravellerResearchSource[]}>,now:Date):Promise<void>{
  const storable=entries.filter(entry=>entry.sources.length).map(entry=>({key:entry.key,json:JSON.stringify(entry.sources)})).filter(entry=>entry.json.length<=maxCachedJsonBytes);
  if(!db||!storable.length)return;
  const expiresAt=new Date(now.getTime()+stopResearchCacheDays*86_400_000).toISOString();
  try{
    const statement=db.prepare('INSERT INTO research_cache (cache_key,sources_json,created_at,expires_at) VALUES (?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET sources_json=excluded.sources_json,created_at=excluded.created_at,expires_at=excluded.expires_at');
    await db.batch(storable.map(entry=>statement.bind(entry.key,entry.json,now.toISOString(),expiresAt)));
  }catch(error){
    console.warn('Research cache not stored',{error:error instanceof Error?error.message:String(error)});
  }
}

const dedupe=(sources:TravellerResearchSource[],prefix:string):TravellerResearchSource[]=>{
  const seen=new Set<string>();
  return sources.filter(source=>{if(seen.has(source.url))return false;seen.add(source.url);return true}).map((source,index)=>({...source,id:`${prefix}${index+1}`}));
};

/**
 * One hotel search and one experience search per overnight base, all in parallel, with
 * cached results reused. Failed or empty searches are never cached.
 */
export async function researchRouteStops(options:{route:SuggestedRouteStop[];budget:TripPlannerBudget;interests:string[];search:ResearchSearch;db?:D1Database;now?:Date}):Promise<StopResearch>{
  const now=options.now??new Date();
  const bases=overnightBases(options.route);
  const jobs=bases.flatMap(base=>[
    {kind:'hotel' as const,key:hotelCacheKey(base,options.budget),query:hotelQuery(base,options.budget)},
    {kind:'experience' as const,key:experienceCacheKey(base,options.interests),query:experienceQuery(base,options.interests)},
  ]);
  const cached=await readResearchCache(options.db,jobs.map(job=>job.key),now);
  const live=jobs.filter(job=>!cached.has(job.key));
  const results=await Promise.allSettled(live.map(job=>options.search(job.query)));
  const fresh=new Map<string,TravellerResearchSource[]>();
  results.forEach((result,index)=>{
    if(result.status==='fulfilled'&&result.value.length)fresh.set(live[index].key,result.value.slice(0,sourcesPerSearch));
  });
  await writeResearchCache(options.db,[...fresh].map(([key,sources])=>({key,sources})),now);
  const collect=(kind:'hotel'|'experience')=>jobs.filter(job=>job.kind===kind).flatMap(job=>(cached.get(job.key)??fresh.get(job.key)??[]).slice(0,sourcesPerSearch));
  return {
    hotelSources:dedupe(collect('hotel'),'H'),
    experienceSources:dedupe(collect('experience'),'E'),
    cachedSearches:jobs.length-live.length,
    liveSearches:live.length,
  };
}

/** Called by the nightly retention worker. */
export async function expireResearchCache(db:D1Database,now=new Date()):Promise<number>{
  const result=await db.prepare('DELETE FROM research_cache WHERE expires_at<=?').bind(now.toISOString()).run();
  return result.meta.changes??0;
}

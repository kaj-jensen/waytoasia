import assert from 'node:assert/strict';
import test from 'node:test';
import {experienceCacheKey,hotelCacheKey,overnightBases,researchRouteStops,searchLabelForPlace,stopResearchCacheDays} from '../functions/_lib/stop-research';
import type {SuggestedRouteStop,TravellerResearchSource} from '../src/lib/tripPlanner';

const stop=(place:string):SuggestedRouteStop=>({days:'Days 1–3',place,plan:'Plan',focus:'Plan',highlights:['A','B'],onwardTravel:'',transferOptions:[],airportCode:'',airportCountry:'',airportTransfer:false} as unknown as SuggestedRouteStop);
const source=(url:string):TravellerResearchSource=>({id:'x',title:url,url,domain:'tripadvisor.com',excerpt:'Excerpt'});

type Row={cache_key:string;sources_json:string;created_at:string;expires_at:string};
/** In-memory stand-in for the D1 statements the research cache uses. */
function memoryDb(){
  const rows=new Map<string,Row>();
  const statement=(sql:string,values:string[]=[])=>({
    bind:(...next:string[])=>statement(sql,next),
    async all(){const now=values[values.length-1];return {results:[...rows.values()].filter(row=>values.slice(0,-1).includes(row.cache_key)&&row.expires_at>now)}},
    async run(){const [cache_key,sources_json,created_at,expires_at]=values;rows.set(cache_key,{cache_key,sources_json,created_at,expires_at});return {meta:{changes:1}}},
  });
  return {rows,prepare:(sql:string)=>statement(sql),async batch(list:Array<{run():Promise<unknown>}>){for(const item of list)await item.run();return []}};
}

test('turns route chapters into distinct searchable overnight bases',()=>{
  assert.equal(searchLabelForPlace('Japan: Kyoto'),'Kyoto, Japan');
  assert.equal(searchLabelForPlace('Vietnam: Hoi An (Old Town)'),'Hoi An, Vietnam');
  const bases=overnightBases([stop('Japan: Tokyo'),stop('Japan: Kyoto'),stop('Japan: Tokyo')]);
  assert.deepEqual(bases.map(base=>base.label),['Tokyo, Japan','Kyoto, Japan']);
  assert.equal(hotelCacheKey(bases[0],'unsure'),'hotels:tokyo-japan:comfort');
  assert.equal(experienceCacheKey(bases[0],['nature','food']),'experiences:v2:tokyo-japan:food+nature');
});

test('runs one hotel and one experience search per base, in parallel, then serves them from cache for 7 days',async()=>{
  const db=memoryDb();
  const queries:string[]=[];
  let inFlight=0,maxInFlight=0;
  const search=async(query:string)=>{
    queries.push(query);inFlight+=1;maxInFlight=Math.max(maxInFlight,inFlight);
    await new Promise(resolve=>setTimeout(resolve,5));inFlight-=1;
    const place=query.split(',')[0].toLowerCase().replace(/\s+/g,'-');
    return [source(`https://www.tripadvisor.com/${place}/${query.includes('hotels')?'hotel':'tour'}`)];
  };
  const route=[stop('Japan: Tokyo'),stop('Japan: Kyoto'),stop('South Korea: Seoul')];
  const now=new Date('2027-01-01T00:00:00Z');
  const first=await researchRouteStops({route,budget:'comfort',interests:['food'],search,db:db as never,now});
  assert.equal(first.liveSearches,6);
  assert.equal(first.cachedSearches,0);
  assert.equal(maxInFlight,6);
  assert.equal(queries.filter(query=>query.startsWith('Kyoto, Japan')&&query.includes('4-star comfort')).length,1);
  assert.equal(queries.filter(query=>query.startsWith('Seoul, South Korea')&&query.includes('food')).length,1);
  assert.deepEqual(first.hotelSources.map(item=>item.url),['https://www.tripadvisor.com/tokyo/hotel','https://www.tripadvisor.com/kyoto/hotel','https://www.tripadvisor.com/seoul/hotel']);
  assert.equal(first.experienceSources.length,3);
  assert.equal(db.rows.size,6);

  queries.length=0;
  const second=await researchRouteStops({route,budget:'comfort',interests:['food'],search,db:db as never,now:new Date(now.getTime()+(stopResearchCacheDays-1)*86_400_000)});
  assert.equal(second.liveSearches,0);
  assert.equal(second.cachedSearches,6);
  assert.deepEqual(second.hotelSources.map(item=>item.url),first.hotelSources.map(item=>item.url));

  // A different budget searches hotels again but reuses the experience results.
  const luxury=await researchRouteStops({route,budget:'luxury',interests:['food'],search,db:db as never,now});
  assert.equal(luxury.liveSearches,3);
  assert.ok(queries.every(query=>query.includes('luxury hotels')));

  queries.length=0;
  const expired=await researchRouteStops({route,budget:'comfort',interests:['food'],search,db:db as never,now:new Date(now.getTime()+(stopResearchCacheDays+1)*86_400_000)});
  assert.equal(expired.liveSearches,6);
});

test('never caches failed or empty searches, and works without D1',async()=>{
  const db=memoryDb();
  const route=[stop('Thailand: Chiang Mai'),stop('Thailand: Bangkok')];
  const result=await researchRouteStops({route,budget:'value',interests:[],search:async query=>{if(query.startsWith('Bangkok'))throw new Error('timeout');return query.includes('hotels')?[]:[source('https://www.viator.com/chiang-mai')]},db:db as never});
  assert.deepEqual([...db.rows.keys()],['experiences:v2:chiang-mai-thailand:general']);
  assert.equal(result.hotelSources.length,0);
  assert.equal(result.experienceSources.length,1);
  const noDb=await researchRouteStops({route,budget:'value',interests:[],search:async()=>[source('https://www.viator.com/x')]});
  assert.equal(noDb.liveSearches,4);
  assert.equal(noDb.hotelSources.length,1,'identical URLs are deduplicated');
});

test('a missing research_cache table falls back to live searches',async()=>{
  const broken={prepare(){throw new Error('no such table: research_cache')},async batch(){throw new Error('no such table')}};
  const result=await researchRouteStops({route:[stop('Indonesia: Ubud')],budget:'premium',interests:['nature'],search:async()=>[source('https://www.booking.com/ubud')],db:broken as never});
  assert.equal(result.liveSearches,2);
  assert.equal(result.hotelSources.length,1);
});

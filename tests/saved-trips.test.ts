import assert from 'node:assert/strict';
import test from 'node:test';
import {expireSavedTrips,hashTripToken,loadTrip,saveTrip,validTripToken} from '../functions/_lib/saved-trips';
import {onRequestPost} from '../functions/api/trip-suggestion';
import {onRequestGet} from '../functions/api/saved-trips/[token]';

type Row={token_hash:string;locale:string;profile_json:string;suggestion_json:string;created_at:string;expires_at:string};
/** A tiny in-memory stand-in for the three D1 statements saved trips use. */
function memoryDb(){
  const rows:Row[]=[];
  const db={rows,prepare(sql:string){return {bind(...values:string[]){return {
    async run(){
      if(sql.startsWith('INSERT')){const [token_hash,locale,profile_json,suggestion_json,created_at,expires_at]=values;rows.push({token_hash,locale,profile_json,suggestion_json,created_at,expires_at});return {meta:{changes:1}}}
      const before=rows.length;for(let index=rows.length-1;index>=0;index-=1)if(rows[index].expires_at<=values[0])rows.splice(index,1);return {meta:{changes:before-rows.length}};
    },
    async first(){return rows.find(row=>row.token_hash===values[0]&&row.expires_at>values[1])??null},
  }}}}};
  return db;
}

test('saves a trip under a hashed private token and restores it until it expires',async()=>{
  const db=memoryDb();const env={PROPOSALS_DB:db as never};const now=new Date('2027-01-01T00:00:00Z');
  const saved=await saveTrip(env,'da',{destinationIdeas:'Japan'},{title:'Japan'},now);
  assert.ok(saved&&validTripToken(saved.token));
  assert.equal(saved.expiresAt,'2027-01-31T00:00:00.000Z');
  assert.notEqual(db.rows[0].token_hash,saved.token);
  assert.equal(db.rows[0].token_hash,await hashTripToken(saved.token));
  assert.deepEqual((await loadTrip(env,saved.token,now))?.suggestion,{title:'Japan'});
  assert.equal(await loadTrip(env,saved.token,new Date('2027-02-01T00:00:00Z')),null);
  assert.equal(await loadTrip(env,'not-a-token',now),null);
  assert.equal(await expireSavedTrips(db as never,'2027-02-01T00:00:00.000Z'),1);
});

test('a missing table or database never blocks the itinerary',async()=>{
  assert.equal(await saveTrip({},'en',{},{}),undefined);
  const broken={prepare(){return {bind(){return {async run(){throw new Error('no such table: saved_trips')}}}}}};
  assert.equal(await saveTrip({PROPOSALS_DB:broken as never},'en',{},{}),undefined);
});

test('the saved-trip endpoint returns only valid, unexpired trips and is never cached',async()=>{
  const db=memoryDb();const env={PROPOSALS_DB:db as never};
  const saved=await saveTrip(env,'en',{destinationIdeas:'Japan'},{title:'Japan'});
  assert.ok(saved);
  const ok=await onRequestGet({env,params:{token:saved.token}} as never);
  assert.equal(ok.status,200);
  assert.match(ok.headers.get('Cache-Control')??'',/no-store/);
  assert.equal(((await ok.json()) as {suggestion:{title:string}}).suggestion.title,'Japan');
  assert.equal((await onRequestGet({env,params:{token:'x'.repeat(43)}} as never)).status,404);
});

const openAiResponse=(draft:unknown)=>new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(draft),annotations:[]}]}]}),{status:200,headers:{'Content-Type':'application/json'}});

test('streams progress as NDJSON and returns a private saved-trip link',async()=>{
  const request=new Request('https://waytoasia.com/api/trip-suggestion',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://waytoasia.com'},body:JSON.stringify({locale:'en',destinations:['south-korea'],destinationIdeas:'',travelMonth:'flexible',durationDays:12,adults:2,children:0,budget:'comfort',pace:'balanced',interests:['history','food'],notes:''})});
  request.headers.set('Accept','application/x-ndjson, application/json');
  const draft={title:'Korea in balance',summary:'Here is a 12-day route through South Korea, moving Seoul → Gyeongju → Busan with a balanced mix of palace history, market food and coastal landscapes.',recommendedDuration:'12 days',route:[{days:'Days 1–4',place:'Korea: Seoul',plan:'Settle into one Seoul base for palaces, traditional neighbourhoods and two contrasting market evenings.',highlights:['Gyeongbokgung and Bukchon','Gwangjang Market'],onwardTravel:'High-speed train toward Gyeongju with a short final transfer.'},{days:'Days 5–9',place:'Korea: Gyeongju',plan:'Give the Silla capital enough time for its tombs, temples and a quieter rural day beyond the centre.',highlights:['Daereungwon tombs','Bulguksa Temple'],onwardTravel:'Continue south by train or road to Busan.'},{days:'Days 10–12',place:'Korea: Busan',plan:'Finish beside the sea with harbour food, coastal walks and a final unhurried neighbourhood day.',highlights:['Jagalchi Market','Igidae coastal walk'],onwardTravel:''}],fitReasons:['Balances food and heritage.','Matches the requested duration.'],practicalNotes:['Compare a Korail pass with point-to-point fares for the Seoul–Gyeongju–Busan sectors.','Spring and autumn are especially comfortable for the palace, temple and coastal walking days.','For a slower pace, cut one Seoul night and keep Gyeongju as a proper base rather than a day trip.'],travellerInsights:[],matchedJourneySlugs:['seoul-and-ancient-kingdoms'],closing:'Would you like a slower version or more time on the coast?'};
  const db=memoryDb();
  const originalFetch=globalThis.fetch;globalThis.fetch=async()=>openAiResponse(draft);
  const pending:Promise<unknown>[]=[];
  try{
    const response=await onRequestPost({request,env:{OPENAI_API_KEY:'test-key',PROPOSALS_DB:db as never},waitUntil:(job:Promise<unknown>)=>{pending.push(job)}} as never);
    assert.equal(response.status,200);
    assert.match(response.headers.get('Content-Type')??'',/application\/x-ndjson/);
    const events=(await response.text()).trim().split('\n').map(line=>JSON.parse(line) as {type:string;stage?:string;savedTrip?:{token:string};suggestion?:{title:string}});
    await Promise.all(pending);
    assert.ok(events.some(event=>event.type==='stage'));
    const result=events.at(-1);
    assert.equal(result?.type,'result');
    assert.equal(result?.suggestion?.title,'Korea in balance');
    assert.ok(result?.savedTrip&&validTripToken(result.savedTrip.token));
    assert.equal(db.rows.length,1);
  }finally{globalThis.fetch=originalFetch}
});

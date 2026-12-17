import type {D1Database} from '@cloudflare/workers-types';

export interface SavedTripEnv {PROPOSALS_DB?:D1Database}
export interface SavedTrip {locale:string;profile:Record<string,unknown>;suggestion:Record<string,unknown>;createdAt:string;expiresAt:string}

/** Saved trips are private drafts: kept 30 days, then removed by the retention worker. */
export const savedTripDays=30;
const maxPayloadBytes=400_000;
const encoder=new TextEncoder();

export function newTripToken():string{
  const bytes=new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export const validTripToken=(token:string):boolean=>/^[A-Za-z0-9_-]{43}$/.test(token);
export async function hashTripToken(token:string):Promise<string>{
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode(`saved-trip:${token}`));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}

/** Store a generated trip and return its private token, or undefined when storage is unavailable. */
export async function saveTrip(env:SavedTripEnv,locale:string,profile:unknown,suggestion:unknown,now=new Date()):Promise<{token:string;expiresAt:string}|undefined>{
  if(!env.PROPOSALS_DB)return undefined;
  const profileJson=JSON.stringify(profile??{}),suggestionJson=JSON.stringify(suggestion??{});
  if(profileJson.length+suggestionJson.length>maxPayloadBytes)return undefined;
  const token=newTripToken();
  const expiresAt=new Date(now.getTime()+savedTripDays*86_400_000).toISOString();
  try{
    await env.PROPOSALS_DB.prepare('INSERT INTO saved_trips (token_hash,locale,profile_json,suggestion_json,created_at,expires_at) VALUES (?,?,?,?,?,?)')
      .bind(await hashTripToken(token),locale.slice(0,5),profileJson,suggestionJson,now.toISOString(),expiresAt).run();
    return {token,expiresAt};
  }catch(error){
    // A missing migration or a D1 outage must never cost the traveller their itinerary.
    console.warn('Saved trip not stored',{error:error instanceof Error?error.message:String(error)});
    return undefined;
  }
}

export async function loadTrip(env:SavedTripEnv,token:string,now=new Date()):Promise<SavedTrip|null>{
  if(!env.PROPOSALS_DB||!validTripToken(token))return null;
  const row=await env.PROPOSALS_DB.prepare('SELECT locale,profile_json,suggestion_json,created_at,expires_at FROM saved_trips WHERE token_hash=? AND expires_at>?')
    .bind(await hashTripToken(token),now.toISOString()).first<{locale:string;profile_json:string;suggestion_json:string;created_at:string;expires_at:string}>();
  if(!row)return null;
  try{return {locale:row.locale,profile:JSON.parse(row.profile_json),suggestion:JSON.parse(row.suggestion_json),createdAt:row.created_at,expiresAt:row.expires_at};}catch{return null}
}

export async function expireSavedTrips(db:D1Database,now=new Date().toISOString()):Promise<number>{
  const result=await db.prepare('DELETE FROM saved_trips WHERE expires_at<=?').bind(now).run();
  return result.meta.changes;
}

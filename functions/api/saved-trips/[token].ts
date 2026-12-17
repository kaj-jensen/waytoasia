import {loadTrip,type SavedTripEnv} from '../../_lib/saved-trips';

interface Context {request:Request;env:SavedTripEnv;params:{token?:string|string[]}}
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};

/** Reopen a Journey Designer result from its private link. */
export const onRequestGet=async({env,params}:Context):Promise<Response>=>{
  const token=Array.isArray(params.token)?params.token[0]:params.token??'';
  try{
    const trip=await loadTrip(env,token);
    if(!trip)return Response.json({error:'This saved trip has expired or the link is not valid.'},{status:404,headers});
    return Response.json({locale:trip.locale,profile:trip.profile,suggestion:trip.suggestion,expiresAt:trip.expiresAt},{headers});
  }catch{
    return Response.json({error:'Saved trips are unavailable just now.'},{status:503,headers});
  }
};

import type {D1Database} from '@cloudflare/workers-types';
import {expireSavedTrips} from '../functions/_lib/saved-trips';
import {expireResearchCache} from '../functions/_lib/stop-research';
export interface RetentionEnv {PROPOSALS_DB:D1Database}
export async function expireCustomerRecords(env:RetentionEnv,now=new Date().toISOString()){
 const result=await env.PROPOSALS_DB.prepare('DELETE FROM customer_records WHERE retention_until IS NOT NULL AND retention_until<=?').bind(now).run();
 return result.meta.changes;
}
export default {async scheduled(_event:unknown,env:RetentionEnv){const count=await expireCustomerRecords(env);console.log('Expired protected records removed:',count);const trips=await expireSavedTrips(env.PROPOSALS_DB).catch(()=>0);console.log('Expired saved trips removed:',trips);const research=await expireResearchCache(env.PROPOSALS_DB).catch(()=>0);console.log('Expired research cache rows removed:',research)},fetch(){return new Response('Not found',{status:404})}};

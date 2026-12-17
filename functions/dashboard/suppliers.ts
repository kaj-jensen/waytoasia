import {authenticate,privateHeaders,type DashboardEnv} from '../_lib/dashboard';
export async function onRequest({request,env}:{request:Request;env:DashboardEnv}){
 try{await authenticate(request,env);return new Response('Supplier test searches have been retired. Journey Designer uses independent internet research.',{status:410,headers:privateHeaders()});}catch(error){return error instanceof Response?error:new Response('Unavailable',{status:500,headers:privateHeaders()})}
}

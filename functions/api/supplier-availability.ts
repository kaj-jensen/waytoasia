/** Retired: Journey Designer now uses independently researched recommendations. */
export const onRequest=()=>Response.json({error:'Supplier test searches have been retired.'},{status:410,headers:{'Cache-Control':'no-store'}});

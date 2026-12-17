import {journeyCopy} from '../../src/content/journeyCopy';
import {baseName,buildJourneyRecommendation} from '../../src/lib/journeyRecommendation';
import type {TripSuggestion} from '../../src/lib/tripPlanner';
import {escapeHtml,sendResend} from './proposals';

export interface JourneyContact {name:string;email:string;consent:true}
export function parseJourneyContact(value:unknown):JourneyContact|null{
 if(!value||typeof value!=='object')return null;
 const raw=value as Record<string,unknown>;
 const name=typeof raw.name==='string'?raw.name.trim().slice(0,160):'',email=typeof raw.email==='string'?raw.email.trim().toLowerCase().slice(0,240):'';
 return name&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&raw.consent===true?{name,email,consent:true}:null;
}
const fill=(source:string,values:Record<string,string|number>)=>Object.entries(values).reduce((s,[key,value])=>s.replaceAll(`{${key}}`,String(value)),source);

/** Full recommendation in both email formats. Email links only open the design;
 * requesting an offer always requires the customer's explicit POST action.
 */
export function journeyEmail(suggestion:TripSuggestion,profile:Record<string,unknown>,locale:string,url:string){
 const c=journeyCopy(locale),plan=buildJourneyRecommendation(suggestion,profile),e=escapeHtml;
 const offerUrl=new URL(url);offerUrl.hash='priced-offer';
 const connectionText=(connection:typeof plan.connections[number])=>connection.gatewayFlight?fill(c.gatewayFlight,{place:connection.to}):connection.description;
 const preferences=(profile.preferences??{}) as Record<string,unknown>;
 const brief=[`${Number(profile.adults)||2} ${c.adults}${Number(profile.children)>0?` · ${profile.children} ${c.children}`:''}`,String(profile.departureAirport||''),preferences.rooms?`${c.rooms}: ${preferences.rooms}`:'',preferences.budgetPerPerson?`${c.budget}: ${new Intl.NumberFormat(locale,{style:'currency',currency:String(preferences.budgetCurrency||'EUR'),maximumFractionDigits:0}).format(Number(preferences.budgetPerPerson))}`:'',preferences.hotelStyle?`${c.hotelStyle}: ${preferences.hotelStyle==='boutique'?c.boutique:preferences.hotelStyle==='resort'?c.resort:c.bestFit}`:'',preferences.transport?`${c.transport}: ${preferences.transport==='surface'?c.surface:c.efficient}`:'',String(profile.notes||''),preferences.avoid?`${c.avoid} ${preferences.avoid}`:''].filter(Boolean);
 const flights=plan.choices.flightItinerary?.slices.map(segments=>`${segments[0]?.origin} → ${segments.at(-1)?.destination} · ${segments[0]?.departure.replace('T',' ').slice(0,16)} → ${segments.at(-1)?.arrival.replace('T',' ').slice(0,16)}`)??(preferences.includeInternationalFlights!==false?[c.flightsPending]:[]);
 const days=plan.days.map(day=>({label:fill(c.day,{day:day.day}),place:baseName(day.place),title:day.kind==='arrival'?c.arrival:day.kind==='departure'?c.departure:day.kind==='travel'?fill(c.travel,{place:baseName(day.place)}):day.option?.name||fill(c.review,{place:baseName(day.place)}),body:day.kind==='arrival'?c.arrivalBody:day.kind==='departure'?c.departureBody:day.connection?connectionText(day.connection):day.option?.description||c.reviewBody}));
 const text=[c.title,suggestion.title,suggestion.summary,suggestion.recommendedDuration,`${profile.travelStartDate||''} – ${profile.travelEndDate||''}`,c.brief,...brief,c.notBooked,`${c.offer}: ${offerUrl.href}`,c.stay,...plan.stays.map(stay=>`${baseName(stay.place)} · ${fill(c.nights,{count:stay.nights})}\n${stay.hotel?`${stay.hotel.name}\n${stay.hotel.whyFit}\n${stay.hotel.roomGuidance}`:c.hotelPending}`),c.itinerary,...days.map(day=>`${day.label} · ${day.place}\n${day.title}\n${day.body}`),c.connections,...plan.connections.map(connection=>`${connection.from} → ${connection.to}\n${connectionText(connection)}`),...(flights.length?[c.flight,...flights]:[]),c.details,...suggestion.practicalNotes,`${c.offer}: ${offerUrl.href}`,c.saved].join('\n\n');
 const button=`<a href="${e(offerUrl.href)}" style="display:inline-block;padding:15px 22px;background:#b44b37;color:white;text-decoration:none;font-weight:bold">${e(c.offer)} →</a>`;
 const section=(title:string,body:string)=>`<h2 style="font:26px Georgia,serif;color:#173229;margin:30px 0 14px">${e(title)}</h2>${body}`;
 const paragraph=(value:string)=>`<p style="line-height:1.65;color:#3d5548">${e(value)}</p>`;
 const html=`<!doctype html><html lang="${e(locale)}"><body style="margin:0;background:#eee7d7;font:15px Arial,sans-serif"><div style="max-width:680px;margin:auto;background:#fffdf7;padding:30px"><div style="background:#153329;color:#fff;padding:20px" translate="no">Way to Asia</div><p style="color:#914331">${e(c.title)}</p><h1 style="font:34px/1.15 Georgia,serif;color:#173229">${e(suggestion.title)}</h1>${paragraph(suggestion.summary)}${paragraph(`${suggestion.recommendedDuration} · ${profile.travelStartDate||''} – ${profile.travelEndDate||''}`)}${section(c.brief,brief.map(paragraph).join(''))}${button}${paragraph(c.offerHelp)}${paragraph(c.notBooked)}${plan.needsReview?paragraph(c.reviewNotice):''}${section(c.stay,plan.stays.map(stay=>`<h3>${e(baseName(stay.place))} · ${e(fill(c.nights,{count:stay.nights}))}</h3>${paragraph(stay.hotel?`${stay.hotel.name} — ${stay.hotel.whyFit}`:c.hotelPending)}${stay.hotel?paragraph(stay.hotel.roomGuidance):''}`).join(''))}${section(c.itinerary,days.map(day=>`<div style="border-top:1px solid #d9d2c1;padding:15px 0"><small>${e(day.label)} · ${e(day.place)}</small><h3>${e(day.title)}</h3>${paragraph(day.body)}</div>`).join(''))}${section(c.connections,plan.connections.map(connection=>`<h3>${e(connection.from)} → ${e(connection.to)}</h3>${paragraph(connectionText(connection))}`).join(''))}${flights.length?section(c.flight,flights.map(paragraph).join('')):''}${section(c.details,suggestion.practicalNotes.map(paragraph).join(''))}${button}${paragraph(c.saved)}<p translate="no">Way to Asia</p></div></body></html>`;
 return {subject:`${c.emailSubject}: ${suggestion.title}`,text,html};
}
export async function deliverJourney(apiKey:string,contact:JourneyContact,suggestion:TripSuggestion,profile:Record<string,unknown>,locale:string,url:string){return sendResend(apiKey,{to:[contact.email],...journeyEmail(suggestion,profile,locale,url)})}

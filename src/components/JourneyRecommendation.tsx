import {useMemo,useState,type SyntheticEvent} from 'react';
import PlannerRouteMap from './PlannerRouteMap';
import {journeyCopy,type JourneyCopy} from '../content/journeyCopy';
import {baseName,buildJourneyRecommendation,materializeRecommendation,type JourneyConnection} from '../lib/journeyRecommendation';
import type {TripSuggestion} from '../lib/tripPlanner';
import {photoSize,photoSrcSet} from '../lib/photoSize';

type Contact={name:string;email:string;consent:boolean};
const text=(value:unknown)=>typeof value==='string'?value:'';
const replace=(source:string,values:Record<string,string|number>)=>Object.entries(values).reduce((s,[k,v])=>s.replaceAll(`{${k}}`,String(v)),source);
function Connection({connection,c}:{connection:JourneyConnection;c:JourneyCopy}){
 return <><strong>{connection.from} → {connection.to}</strong><p>{connection.gatewayFlight?replace(c.gatewayFlight,{place:connection.to}):connection.description}</p></>;
}

export default function JourneyRecommendation({suggestion,profile,savedLink,locale,translate,onNewIdea,onRefine,status,error,emailStatus}:{suggestion:TripSuggestion;profile:Record<string,unknown>;savedLink:string;locale:string;translate:(source:string,values?:Record<string,string|number>)=>string;onNewIdea:()=>void;onRefine:(event:SyntheticEvent<HTMLFormElement,SubmitEvent>)=>Promise<void>;status:string;error:string;emailStatus?:string}){
 const c=journeyCopy(locale),plan=useMemo(()=>buildJourneyRecommendation(suggestion,profile),[suggestion,profile]);
 const delivery=profile.delivery as Contact|undefined;
 const knownContact=delivery?.name&&delivery.email&&delivery.consent?delivery:undefined;
 const [contactOpen,setContactOpen]=useState(false),[requestStatus,setRequestStatus]=useState<'idle'|'sending'|'sent'|'error'>('idle'),[proposalUrl,setProposalUrl]=useState(''),[copied,setCopied]=useState(false);
 const preferences=(profile.preferences??{}) as Record<string,unknown>;
 const mapLabels={heading:translate('Itinerary & map'),whole:translate('Whole journey'),legend:translate('Route & transport'),note:translate('Indicative connections between overnight bases, not exact roads or flight paths.'),error:translate('Detailed map unavailable. The geographic route preview remains available.'),show:translate('Show on map'),modes:{rail:translate('Train'),road:translate('Private vehicle'),flight:translate('Flight'),boat:translate('Boat')}};
 const date=(day:number)=>{
  if(!text(profile.travelStartDate))return '';
  const d=new Date(text(profile.travelStartDate)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+day-1);
  return Number.isFinite(d.getTime())?new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'}).format(d):'';
 };
 async function convert(contact:Contact,message=''){
  if(requestStatus==='sending'||requestStatus==='sent')return;
  setRequestStatus('sending');
  const token=savedLink?new URL(savedLink).searchParams.get('trip'):null;
  const canonical=materializeRecommendation(suggestion,profile,locale);
  try{
   const response=await fetch('/api/trip-enquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({locale,...contact,message,...(token?{savedTripToken:token}:{suggestion:canonical.suggestion,profile,builderChoices:canonical.choices})})});
   const result=await response.json() as {ok?:boolean;proposalUrl?:string;alreadyRequested?:boolean};
   if(!response.ok||!result.ok||!result.proposalUrl&&!result.alreadyRequested)throw Error('Request failed');
   setProposalUrl(result.proposalUrl??'');setRequestStatus('sent');
  }catch{setRequestStatus('error')}
 }
 function offer(){
  if(knownContact){void convert(knownContact);return}
  setContactOpen(true);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('#priced-offer input[name="name"]')?.focus());
 }
 function submitContact(event:SyntheticEvent<HTMLFormElement,SubmitEvent>){event.preventDefault();const data=new FormData(event.currentTarget);void convert({name:String(data.get('name')||''),email:String(data.get('email')||''),consent:data.get('consent')==='yes'},String(data.get('message')||''))}
 const signature=suggestion.signatureJourneys?.[0];
 return <article className="trip-result recommended-journey" data-trip-result>
  <header className="recommendation-hero"><div><span className="agent-mark" translate="no">Way to Asia</span><p className="recommendation-kicker">{c.title}</p><h2>{suggestion.title}</h2><p>{suggestion.summary}</p><div className="recommendation-meta"><span>{suggestion.recommendedDuration}</span><span>{date(1)} – {date(plan.days.length)}</span><span>{text(profile.departureAirport)}</span></div><p className="recommendation-intro">{c.intro}</p>{savedLink&&<div className="journey-tools"><button className="secondary" type="button" onClick={()=>{void navigator.clipboard?.writeText(savedLink).then(()=>setCopied(true)).catch(()=>setCopied(false))}}>{copied?translate('Link copied'):c.copy}</button><button className="secondary" type="button" onClick={()=>window.print()}>{c.print}</button></div>}{emailStatus&&<p role="status">{emailStatus==='sent'?c.emailSent:c.emailFailed}</p>}</div>
   <aside className="offer-panel" id="priced-offer"><span className="agent-mark">{c.ready}</span><h3>{c.offer}</h3><p>{c.offerHelp}</p>{requestStatus==='sent'?<div className="offer-success" role="status"><p>{c.sent}</p>{proposalUrl&&<a className="secondary" href={proposalUrl}>{c.view} →</a>}</div>:<><form id="offer-contact" onSubmit={submitContact}>{contactOpen&&<><label>{c.name}<input name="name" required maxLength={160} autoComplete="name"/></label><label>{c.emailAddress}<input name="email" type="email" required maxLength={240} autoComplete="email"/></label><label>{c.notes}<textarea name="message" maxLength={1600} rows={2}/></label><label className="consent"><input name="consent" type="checkbox" value="yes" required/><span>{c.consent}</span></label></>}<button aria-label={c.offer} className="btn" type={contactOpen?'submit':'button'} disabled={requestStatus==='sending'} onClick={contactOpen?undefined:offer}>{requestStatus==='sending'?c.sendWorking:c.offer} →</button></form>{requestStatus==='error'&&<p className="form-error" role="alert">{c.requestError}</p>}</>}<small>{c.notBooked}</small></aside>
  </header>
  {plan.needsReview&&<p className="recommendation-review" data-recommendation-review>{c.reviewNotice}</p>}
  <section className="journey-brief"><h3>{c.brief}</h3><dl><div><dt>{translate('Dates & travellers')}</dt><dd>{date(1)} – {date(plan.days.length)} · {Number(profile.adults)||2} {translate('adults')}{Number(profile.children)>0?` · ${Number(profile.children)} ${translate('children')}`:''}</dd></div><div><dt>{translate('Your travel style')}</dt><dd>{translate(text(profile.budget))} · {translate(text(profile.pace))}{Boolean(preferences?.rooms)&&<> · {c.rooms}: {String(preferences.rooms)}</>}</dd></div><div><dt>{translate('What should shape the journey?')}</dt><dd>{(Array.isArray(profile.interests)?profile.interests:[]).map(v=>translate(String(v))).join(' · ')}</dd></div>{Boolean(preferences?.budgetPerPerson)&&<div><dt>{c.budget}</dt><dd>{new Intl.NumberFormat(locale,{style:'currency',currency:String(preferences.budgetCurrency||'EUR'),maximumFractionDigits:0}).format(Number(preferences.budgetPerPerson))}</dd></div>}{text(profile.notes)&&<div><dt>{c.brief}</dt><dd>{text(profile.notes)}</dd></div>}{text(preferences?.avoid)&&<div><dt>{c.avoid}</dt><dd>{text(preferences?.avoid)}</dd></div>}</dl></section>
  <div className="recommendation-route"><div><h3>{translate('Itinerary & map')}</h3><ol className="recommended-stops">{plan.stays.map((stay,index)=><li key={`${stay.place}-${index}`}><span className="stop-number">{index+1}</span><div><span className="agent-mark">{suggestion.route[index].days} · {replace(c.nights,{count:stay.nights})}</span><h4>{baseName(stay.place)}</h4><p>{suggestion.route[index].plan||suggestion.route[index].focus}</p>{stay.nights>0&&<div className="recommended-hotel"><span className="agent-mark">{c.stay}</span>{stay.hotel?<><h5>{stay.hotel.name}</h5><p>{stay.hotel.whyFit}</p><small>{stay.hotel.roomGuidance}</small>{stay.hotel.verification==='unverified'&&<p>{c.noPrice}</p>}</>:<p>{c.hotelPending}</p>}</div>}</div></li>)}</ol></div><aside><PlannerRouteMap route={plan.route} locale={locale} labels={mapLabels}/><section className="recommendation-fit"><h3>{translate('Why it fits')}</h3><ul>{suggestion.fitReasons.map(reason=><li key={reason}>{reason}</li>)}</ul></section></aside></div>
  <section className="recommended-days"><header><span className="agent-mark">{c.itinerary}</span><h3>{c.itinerary}</h3></header><ol>{plan.days.map(day=><li key={day.day} data-recommended-day={day.day}><div className="recommended-day-date"><b>{replace(c.day,{day:day.day})}</b><span>{date(day.day)}</span></div><div><small>{baseName(day.place)}</small><h4>{day.kind==='arrival'?c.arrival:day.kind==='departure'?c.departure:day.kind==='travel'?replace(c.travel,{place:baseName(day.place)}):day.option?.name||replace(c.review,{place:baseName(day.place)})}</h4><p>{day.kind==='arrival'?c.arrivalBody:day.kind==='departure'?c.departureBody:day.connection?(day.connection.gatewayFlight?replace(c.gatewayFlight,{place:day.connection.to}):day.connection.description):day.option?.description||c.reviewBody}</p>{day.option&&<p className="recommendation-reason">{day.option.whyFit}</p>}</div></li>)}</ol></section>
  <section className="recommended-connections"><h3>{c.connections}</h3>{plan.connections.map((connection,index)=><div key={index}><Connection connection={connection} c={c}/></div>)}{preferences?.includeInternationalFlights!==false&&<div><strong>{c.flight}</strong>{plan.choices.flightItinerary?<ul>{plan.choices.flightItinerary.slices.map((segments,index)=><li key={index}>{segments[0]?.origin} → {segments.at(-1)?.destination} · {[...new Set(segments.map(s=>s.airline))].join(' / ')}<br/>{segments[0]?.departure.replace('T',' ').slice(0,16)} → {segments.at(-1)?.arrival.replace('T',' ').slice(0,16)}</li>)}</ul>:<p>{c.flightsPending}</p>}</div>}</section>
  <details className="recommendation-research"><summary>{c.details}</summary><ul>{suggestion.practicalNotes.map(note=><li key={note}>{note}</li>)}</ul>{suggestion.travellerInsights.map(insight=><p key={insight.insight}>{insight.insight}</p>)}<div className="option-sources">{Array.from(new Map([...plan.stays.flatMap(s=>s.hotel?.sources??[]),...plan.days.flatMap(d=>d.option?.sources??[])].map(s=>[s.url,s])).values()).map(source=><a href={source.url} key={source.url} rel="noreferrer" target="_blank">{source.domain} ↗</a>)}</div></details>
  <details className="recommendation-refine"><summary>{c.refine}</summary><form onSubmit={onRefine}><label>{c.refine}<textarea name="refinement" rows={3} maxLength={700} placeholder={c.refinePlaceholder} required/></label><button type="submit" className="secondary" disabled={status==='loading'}>{c.refineSubmit} →</button></form>{error&&<p role="alert" className="form-error">{error}</p>}</details>
  {signature&&<details className="recommendation-catalogue"><summary>{translate('Our signature journey that matches best')}</summary><a className="signature-match" href={signature.href} data-signature-match={signature.slug}><img src={photoSize(signature.image,768)} srcSet={photoSrcSet(signature.image,[480,768,1200])} alt="" loading="lazy"/><b>{translate(signature.name)}</b><span>{translate('{score}% match',{score:signature.score})} · {signature.duration} {translate('days')}</span><p>{translate(signature.teaser)}</p><strong>{translate('View this journey')} →</strong></a></details>}
  <footer><button type="button" className="secondary" onClick={onNewIdea}>{c.edit}</button><a className="btn" href="#priced-offer">{c.offer} ↑</a></footer>
 </article>;
}

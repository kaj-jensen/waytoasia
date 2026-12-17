import {useEffect,useMemo,useState} from 'react';
import TourGallery from './TourGallery';

type T={slug:string;country:string;countryLabel:string;priceLabel:string;name:string;duration:number;styles:string[];price:string;image:string;gallery:string[];teaser:string;href:string};
type Duration='all'|'short'|'medium'|'long';
type Filters={country:string;duration:Duration;style:string};
const ALL:Filters={country:'all',duration:'all',style:'all'};
// Accepts the tour page's own values and the older homepage values (10, 14, 15) that may still be in shared links.
const durationFrom=(value:string|null):Duration=>value==='short'||value==='10'?'short':value==='medium'||value==='14'?'medium':value==='long'||value==='15'?'long':'all';
const fitsDuration=(days:number,duration:Duration)=>duration==='all'||(duration==='short'?days<=11:duration==='long'?days>=14:days>=12&&days<=13);
const matches=(t:T,f:Filters)=>(f.country==='all'||t.country===f.country)&&(f.style==='all'||t.styles.includes(f.style))&&fitsDuration(t.duration,f.duration);

export default function TourFilter({items,labels,plannerHref}:{items:T[];labels:Record<string,string>;plannerHref:string}){
  const copy=(s:string)=>labels[s]??s;
  const [filters,setFilters]=useState<Filters>(ALL);
  const {country,duration,style}=filters;
  // Read the finder's choices after hydration so the server HTML and first client render agree.
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const fromUrl=params.get('country')??'';const styleFromUrl=params.get('style')??'';
    setFilters({country:items.some(i=>i.country===fromUrl)?fromUrl:'all',duration:durationFrom(params.get('duration')),style:items.some(i=>i.styles.includes(styleFromUrl))?styleFromUrl:'all'});
  },[items]);
  const update=(next:Partial<Filters>)=>{
    const merged={...filters,...next};setFilters(merged);
    const params=new URLSearchParams();(Object.keys(merged) as (keyof Filters)[]).forEach(key=>{if(merged[key]!=='all')params.set(key,merged[key])});
    const search=params.toString();window.history.replaceState(null,'',window.location.pathname+(search?`?${search}`:'')+window.location.hash);
  };
  const shown=useMemo(()=>items.filter(t=>matches(t,filters)),[filters,items]);
  // When nothing fits every choice, loosen duration first, then style, then destination, so the visitor never lands on an empty page.
  const closest=useMemo(()=>{
    if(shown.length)return [];
    for(const relaxed of [{...filters,duration:'all' as Duration},{...filters,style:'all'},{...filters,duration:'all' as Duration,style:'all'},{...filters,country:'all'}]){const found=items.filter(t=>matches(t,relaxed));if(found.length)return found;}
    return items;
  },[shown,filters,items]);
  const card=(t:T)=><article className="tour" key={t.slug}><TourGallery images={t.gallery} name={t.name} labels={labels}/><section><span>{t.countryLabel} · {t.duration} {copy('days')}</span><h2><a href={t.href}>{t.name}</a></h2><p>{t.teaser}</p><footer><b>{t.priceLabel} {t.price}</b><a href={t.href}>{copy('View journey')} ↗</a></footer></section></article>;
  return <>
    <div className="filters"><label>{copy('Destination')}<select value={country} onChange={e=>update({country:e.target.value})}><option value="all">{copy('All destinations')}</option>{[...new Set(items.map(i=>i.country))].map(c=><option key={c} value={c}>{items.find(item=>item.country===c)?.countryLabel}</option>)}</select></label><label>{copy('Duration')}<select value={duration} onChange={e=>update({duration:e.target.value as Duration})}><option value="all">{copy('Any length')}</option><option value="short">{copy('Up to 11 days')}</option><option value="medium">{copy('12–13 days')}</option><option value="long">{copy('14+ days')}</option></select></label><label>{copy('Travel style')}<select value={style} onChange={e=>update({style:e.target.value})}><option value="all">{copy('Every style')}</option><option value="first-time-asia">{copy('First journeys')}</option><option value="food-and-culture">{copy('Food & culture')}</option><option value="nature-and-wildlife">{copy('Nature & wild places')}</option><option value="honeymoons">{copy('Private celebrations')}</option></select></label><span aria-live="polite">{shown.length.toString().padStart(2,'0')} {copy('journeys')}</span></div>
    {shown.length?<div className="tour-grid">{shown.map(card)}</div>:<>
      <div className="tour-empty" role="status"><p>{copy('No journey matches all your choices yet. These come closest.')}</p><div><button type="button" className="btn" onClick={()=>update(ALL)}>{copy('Clear filters')}</button><a className="btn" href={plannerHref}>{copy('Design this journey with us')} ↗</a></div></div>
      <div className="tour-grid">{closest.map(card)}</div>
    </>}
    <style>{`.filters{display:flex;align-items:end;gap:1.2rem;padding:.5rem 0 1rem;border-bottom:1px solid #aaa}.filters label{display:flex;flex-direction:column;gap:.35rem;font:500 .64rem var(--mono);text-transform:uppercase;letter-spacing:.1em}.filters select{min-width:180px;padding:.75rem;background:transparent;border:1px solid #aaa}.filters>span{margin-left:auto;font:.7rem var(--mono);text-transform:uppercase}.tour-empty{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;margin-top:1rem;padding:1.1rem 1.4rem;background:#faf7ef;border:1px solid #c7c0b1}.tour-empty p{margin:0;max-width:52ch}.tour-empty div{display:flex;flex-wrap:wrap;gap:.6rem}.tour-empty button{cursor:pointer}.tour-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5rem;padding-top:1rem}.tour{display:flex;flex-direction:column;min-width:0;background:#faf7ef;border:1px solid #c7c0b1}.tour section{display:flex;flex:1;flex-direction:column;padding:1.4rem}.tour section>span,.tour footer{font:500 .61rem var(--mono);text-transform:uppercase;letter-spacing:.08em}.tour h2{font-size:clamp(1.65rem,2.5vw,2.35rem);margin:.65rem 0}.tour h2 a:hover,.tour footer a:hover{color:var(--vermilion)}.tour p{color:#626d68}.tour footer{display:flex;justify-content:space-between;gap:1rem;margin-top:auto;padding-top:1.4rem;color:var(--vermilion)}.tour footer a{color:var(--ink)}@media(max-width:1000px){.tour-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.filters{display:grid;grid-template-columns:1fr 1fr}.filters>span{margin:0}}@media(max-width:700px){.filters{grid-template-columns:1fr 1fr;gap:.6rem}.filters select{min-width:0;width:100%;padding:.55rem}.tour-grid{grid-template-columns:1fr}.filters>span{margin:0}}`}</style>
  </>
}

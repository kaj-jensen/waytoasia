import type {SuggestedHotelStay,TravellerResearchSource} from '../../src/lib/tripPlanner';

/** Host + path, ignoring protocol, www, query, fragment and trailing slashes. */
export const citationKey=(value:string):string=>{
  try{
    const url=new URL(value);
    const hostname=url.hostname.toLowerCase().replace(/^www\./,'');
    const pathname=(url.pathname.replace(/\/+$/,'')||'/').toLowerCase();
    return `${hostname}${pathname}`;
  }catch{return ''}
};

const normalize=(value:string):string=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'`]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

// Words that describe a kind of place or product rather than identify one.
const genericTerms=new Set(['hotel','hotels','resort','resorts','hostel','inn','lodge','suites','suite','residence','boutique','villa','villas','house','guesthouse','homestay','ryokan','hanok','spa','the','and','tour','tours','trip','class','classes','cooking','market','markets','walk','walking','visit','day','half','full','private','guided','experience','excursion','temple','museum','park','national','old','city','town','street','food','night','with','from','into','near','around','local']);

/** Distinctive tokens of a hotel or experience name, used to recognise a page that is actually about it. */
export const distinctiveTerms=(name:string):string[]=>[...new Set(normalize(name).split(' ').filter(term=>term.length>=3&&!genericTerms.has(term)&&!/^\d+$/.test(term)))];

/** True only when the source text names the option: the full name, or every distinctive term of it. */
export const sourceMentionsName=(source:TravellerResearchSource,name:string):boolean=>{
  const terms=distinctiveTerms(name);
  if(!terms.length)return false;
  let path='';try{path=decodeURIComponent(new URL(source.url).pathname)}catch{/* ignore */}
  const haystack=` ${normalize(`${source.title} ${source.excerpt} ${path}`)} `;
  const full=normalize(name);
  if(full.length>=6&&haystack.includes(` ${full} `))return true;
  return terms.every(term=>haystack.includes(` ${term} `));
};

/**
 * Keep the model's citations only when they are exact research URLs. When none survive,
 * attach a research source only if that source names this specific hotel or experience;
 * otherwise return no citation rather than a plausible-looking but unrelated link.
 */
export const reconcileSourceUrls=(value:unknown,name:string,researchSources:TravellerResearchSource[]):string[]=>{
  const supplied=Array.isArray(value)?value.filter((url):url is string=>typeof url==='string'):[];
  const verified=[...new Set(supplied.flatMap(url=>{
    const key=citationKey(url);
    const source=researchSources.find(candidate=>candidate.url===url||(key&&citationKey(candidate.url)===key));
    return source?[source.url]:[];
  }))].slice(0,3);
  if(verified.length||!researchSources.length)return verified;
  return researchSources.filter(source=>sourceMentionsName(source,name)).slice(0,2).map(source=>source.url);
};

export const reconcileDraftCitations=(value:unknown,researchSources:TravellerResearchSource[]):unknown=>{
  if(!value||typeof value!=='object'||!researchSources.length)return value;
  const draft=value as Record<string,unknown>;
  const reconcileOptions=(items:unknown)=>Array.isArray(items)?items.map(rawItem=>{
    if(!rawItem||typeof rawItem!=='object')return rawItem;
    const item=rawItem as Record<string,unknown>;
    const options=Array.isArray(item.options)?item.options.map(rawOption=>{
      if(!rawOption||typeof rawOption!=='object')return rawOption;
      const option=rawOption as Record<string,unknown>;
      return {...option,sourceUrls:reconcileSourceUrls(option.sourceUrls,typeof option.name==='string'?option.name:'',researchSources)};
    }):item.options;
    return {...item,options};
  }):items;
  return {...draft,hotelStays:reconcileOptions(draft.hotelStays),dayPlans:reconcileOptions(draft.dayPlans)};
};

/**
 * Record whether each recommended hotel is known to exist. A Hotelbeds match counts as
 * supplier inventory; otherwise the hotel counts as checked only when a research page names
 * it (that page is then shown as a source). Anything else stays "unverified" so the
 * traveller sees that a consultant still has to confirm it.
 */
export const markHotelVerification=(stays:SuggestedHotelStay[],researchSources:TravellerResearchSource[]):SuggestedHotelStay[]=>stays.map(stay=>({...stay,options:stay.options.map(option=>{
  if(option.supplierQuote)return {...option,verification:'supplier' as const};
  const cited=new Set(option.sources.map(source=>citationKey(source.url)));
  const naming=researchSources.filter(source=>sourceMentionsName(source,option.name));
  if(!naming.length)return {...option,verification:'unverified' as const};
  const known=naming.filter(source=>cited.has(citationKey(source.url)));
  const added=known.length?[]:naming.slice(0,1).map(source=>({title:source.title,url:source.url,domain:source.domain}));
  return {...option,verification:'named-source' as const,sources:[...option.sources,...added].slice(0,3)};
})}));

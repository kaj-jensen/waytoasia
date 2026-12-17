import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileDraftCitations,reconcileSourceUrls,sourceMentionsName,markHotelVerification} from '../functions/_lib/citations';

const source=(id:string,title:string,url:string,excerpt=''):{id:string;title:string;url:string;domain:string;excerpt:string}=>({id,title,url,domain:new URL(url).hostname,excerpt});
const research=[
  source('R1','Hotel Gracery Shinjuku - Reviews','https://www.tripadvisor.com/Hotel_Review-g1066457-d6484753-Reviews-Hotel_Gracery_Shinjuku-Shinjuku_Tokyo.html','Rooms are compact but the location is excellent.'),
  source('R2','Best cooking classes in Kyoto','https://www.viator.com/Kyoto/d332-ttd','Includes the Uzuki Japanese home cooking class and a Nishiki Market walk.'),
  source('R3','Tokyo hotels thread','https://www.reddit.com/r/JapanTravel/comments/abc/where_to_stay/','People suggest Shinjuku or Ginza for first visits.'),
];

test('keeps exact research citations, normalising www and trailing slashes',()=>{
  assert.deepEqual(reconcileSourceUrls(['https://reddit.com/r/JapanTravel/comments/abc/where_to_stay'],'Any hotel',research),[research[2].url]);
});

test('drops invented URLs and does not attach an unrelated source',()=>{
  assert.deepEqual(reconcileSourceUrls(['https://invented.example/hotel'],'Mitsui Garden Hotel Ginza Premier',research),[]);
  assert.deepEqual(reconcileSourceUrls([],'Tsukiji Outer Market food walk',research),[]);
});

test('falls back only to a source that names the option',()=>{
  assert.deepEqual(reconcileSourceUrls([],'Hotel Gracery Shinjuku',research),[research[0].url]);
  assert.deepEqual(reconcileSourceUrls(['https://invented.example/'],'Uzuki home cooking class',research),[research[1].url]);
});

test('generic names never match',()=>{
  assert.equal(sourceMentionsName(research[2],'City hotel'),false);
  assert.equal(sourceMentionsName(research[1],'Private cooking class'),false);
});

test('reconciles hotel and day options in a draft',()=>{
  const draft=reconcileDraftCitations({hotelStays:[{place:'Japan: Tokyo',options:[{name:'Hotel Gracery Shinjuku',sourceUrls:['https://invented.example/']},{name:'Unmentioned Hotel Kanda',sourceUrls:[]}]}],dayPlans:[{day:1,options:[{name:'Nishiki Market walk',sourceUrls:[]}]}]},research) as {hotelStays:{options:{sourceUrls:string[]}[]}[];dayPlans:{options:{sourceUrls:string[]}[]}[]};
  assert.deepEqual(draft.hotelStays[0].options.map(option=>option.sourceUrls),[[research[0].url],[]]);
  assert.deepEqual(draft.dayPlans[0].options[0].sourceUrls,[research[1].url]);
});

test('marks hotels as supplier-listed, named in research, or still unverified',()=>{
  const option=(id:string,name:string,sources:Array<{title:string;url:string;domain:string}>=[])=>({id,name,area:'Old Quarter',standard:'Comfort',whyFit:'A practical base.',roomGuidance:'Ask for a quiet room.',reviewSignal:'Reviews praise the location.',sources});
  const research=[
    {id:'r1',title:'La Siesta Classic Ma May – hotel review',url:'https://www.tripadvisor.com/Hotel_Review-La_Siesta_Classic_Ma_May',domain:'tripadvisor.com',excerpt:'Rooms at La Siesta Classic Ma May are compact but quiet.'},
    {id:'r2',title:'Hanoi Old Quarter guide',url:'https://example.org/hanoi',domain:'example.org',excerpt:'Where to stay in Hanoi.'},
  ];
  const [stay]=markHotelVerification([{place:'Hanoi',nights:3,options:[
    {...option('a','Hotelbeds Hanoi Plaza'),supplierQuote:{provider:'Hotelbeds',mode:'sandbox',hotelId:'1',checkin:'2027-03-10',checkout:'2027-03-13',amount:300,currency:'EUR',board:'BB',basis:'test'}},
    option('b','La Siesta Classic Ma May',[{title:'Guide',url:'https://example.org/hanoi',domain:'example.org'}]),
    option('c','Imaginary Lantern Boutique Hotel',[{title:'Guide',url:'https://example.org/hanoi',domain:'example.org'}]),
  ]}],research);
  assert.deepEqual(stay.options.map(item=>item.verification),['supplier','named-source','unverified']);
  // The page that names the hotel is surfaced so the traveller can check it themselves.
  assert.ok(stay.options[1].sources.some(source=>source.domain==='tripadvisor.com'));
  assert.equal(stay.options[2].sources.length,1);
});

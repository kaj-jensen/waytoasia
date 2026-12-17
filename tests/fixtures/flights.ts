import type {FlightItinerary} from '../../functions/_lib/flight-itinerary';
class FlightError extends Error{constructor(message:string,_status=400){super(message)}}
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const text=(v:unknown)=>typeof v==='string'?v.slice(0,160):'';
export function normaliseOffer(value:unknown):FlightItinerary {
 const offer=record(value);if(offer.live_mode!==false)throw new FlightError('Only test flight offers are allowed.',502);
 const slices=(Array.isArray(offer.slices)?offer.slices:[]).slice(0,6).map(raw=>{
  const segments=record(raw).segments;if(!Array.isArray(segments)||!segments.length||segments.length>6)throw new FlightError('Flight itinerary is incomplete.',502);
  return segments.map(raw=>{const s=record(raw),airline=record(s.marketing_carrier);const leg={origin:text(record(s.origin).iata_code),destination:text(record(s.destination).iata_code),departure:text(s.departing_at),arrival:text(s.arriving_at),airline:text(airline.name),flightNumber:`${text(airline.iata_code)} ${text(s.marketing_carrier_flight_number)}`.trim(),duration:text(s.duration),originCity:text(record(s.origin).city_name),originName:text(record(s.origin).name),destinationCity:text(record(s.destination).city_name),destinationName:text(record(s.destination).name),cabin:text(record(Array.isArray(s.passengers)?s.passengers[0]:null).cabin_class),operatingAirline:text(record(s.operating_carrier).name),originTimeZone:text(record(s.origin).time_zone),destinationTimeZone:text(record(s.destination).time_zone),stops:(Array.isArray(s.stops)?s.stops:[]).map(raw=>{const stop=record(raw),airport=record(stop.airport);return {airport:text(airport.iata_code),city:text(airport.city_name),name:text(airport.name),arrival:text(stop.arriving_at),departure:text(stop.departing_at),duration:text(stop.duration)}})};
   if(!/^[A-Z]{3}$/.test(leg.origin)||!/^[A-Z]{3}$/.test(leg.destination)||!/^\d{4}-\d{2}-\d{2}T/.test(leg.departure)||!/^\d{4}-\d{2}-\d{2}T/.test(leg.arrival))throw new FlightError('Flight itinerary is incomplete.',502);return leg;});
 });
 if(!slices.length)throw new FlightError('Flight itinerary is incomplete.',502);
 const totalAmount=text(offer.total_amount),totalCurrency=text(offer.total_currency);
 const fare=/^\d+(?:\.\d+)?$/.test(totalAmount)&&Number(totalAmount)>0&&/^[A-Z]{3}$/.test(totalCurrency)?{totalAmount,totalCurrency}:{};
 return {source:'serpapi-google-flights',offerId:text(offer.id),retrievedAt:new Date().toISOString(),slices,...fare};
}
export function sampleFlight():FlightItinerary{return {source:'serpapi-google-flights',offerId:'sample',retrievedAt:new Date().toISOString(),slices:[[{origin:'CPH',destination:'BKK',departure:'2027-02-10T14:00:00',arrival:'2027-02-11T06:00:00',airline:'Sample airline',flightNumber:'DEMO 101',duration:'PT10H',cabin:'economy'}],[{origin:'BKK',destination:'CPH',departure:'2027-02-24T12:00:00',arrival:'2027-02-24T18:00:00',airline:'Sample airline',flightNumber:'DEMO 102',duration:'PT12H',cabin:'economy'}]]};}

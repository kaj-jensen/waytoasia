import {liveFlightNote,flightTable} from './flight-display';
export interface FlightSegment {origin:string;destination:string;departure:string;arrival:string;airline:string;flightNumber:string;duration:string;connectionDuration?:string;originCity?:string;originName?:string;destinationCity?:string;destinationName?:string;cabin?:string;operatingAirline?:string;originTimeZone?:string;destinationTimeZone?:string;stops?:Array<{airport:string;city:string;name:string;arrival:string;departure:string;duration:string}>}
export interface FlightItinerary {source:'serpapi-google-flights';offerId:string;retrievedAt:string;totalAmount?:string;totalCurrency?:string;slices:FlightSegment[][];transfers?:Array<{place:string;airport:string;airportName?:string}>}
export class FlightError extends Error {publicMessage:string;constructor(message:string,public status=400){super(message);this.publicMessage=message}}
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const labels:Record<string,[string,string]>={en:['Flight itinerary','Times are local to each airport.'],da:['Flyrejseplan','Tiderne er lokale for hver lufthavn.'],sv:['Flygresplan','Tiderna är lokala för varje flygplats.'],no:['Flyreiseplan','Tidene er lokale for hver flyplass.'],fr:['Itinéraire aérien','Les heures sont locales pour chaque aéroport.'],es:['Itinerario de vuelos','Las horas son locales para cada aeropuerto.'],it:['Itinerario dei voli','Gli orari sono locali per ogni aeroporto.'],nl:['Vluchtschema','De tijden zijn lokaal voor elke luchthaven.'],hu:['Repülési útiterv','Az időpontok az adott repülőtér helyi idejét mutatják.']};
export function renderFlights(value:unknown,locale='en'):string{
 const f=record(value);if(f.source!=='serpapi-google-flights'||!Array.isArray(f.slices))return '';
 const c=labels[locale.split('-')[0]]||labels.en;
 return `<section id="flights" class="stays-section"><div class="brochure-heading"><h2>${c[0]}</h2><p>${liveFlightNote(locale)}</p><small>${c[1]}</small></div>${flightTable(f as unknown as FlightItinerary,locale)}</section>`;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {routeGateway} from '../functions/_lib/airport-routing';
import {mapPlaces} from '../src/content/mapCoordinates';
test('every catalogue map place has a geographically scoped airport gateway',()=>{
 for(const [country,entries] of Object.entries(mapPlaces))for(const place of Object.keys(entries))assert.ok(routeGateway({place:`${country==='south-korea'?'South Korea':country}: ${place}`},'return').airport,`${country}: ${place}`);
});
test('worldwide route gateways handle modifiers, regions, localised countries and validated model selections',()=>{
 for(const [place,code] of [['China: Lijiang, Yunnan Province','LJG'],['China: Dali, Yunnan Province','DLU'],['Japan: Kyoto','KIX'],['Nepal: Kathmandu','KTM'],['India: Delhi','DEL'],['Cambodia: Siem Reap','SAI'],['Laos: Luang Prabang','LPQ'],['Vietnam: Hoi An','DAD'],['Thailand: Khao Sok','URT']]){
 const metadata=place==='Japan: Kyoto'?{airportCode:'KIX',airportCountry:'JP',airportTransfer:true}:{};
 assert.equal(routeGateway({place,...metadata},'return').airport,code,place);
 }
 assert.equal(routeGateway({place:'Chine: Lijiang, Yunnan Province',airportCode:'LHR',airportCountry:'GB'},'return').airport,'LJG');
 assert.equal(routeGateway({place:'China: Lijiang',airportCode:'KMG',airportCountry:'CN'},'return').airport,'LJG');
 assert.equal(routeGateway({place:'Unidentified remote base',airportCode:'ZZZ'},'return').airport,'');
 assert.equal(routeGateway({place:'Japan: Kyoto',airportCode:'KIX',airportCountry:'JP',airportTransfer:true},'return').transfer,true);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {catalogueMatchThreshold,catalogueMatchesForAgent,rankCatalogueTours} from '../src/lib/catalogueRanking';
import {parseTripPlannerRequest} from '../src/lib/tripPlanner';

const profile=(input:Record<string,unknown>)=>{const parsed=parseTripPlannerRequest({locale:'en',durationDays:12,adults:2,budget:'comfort',pace:'balanced',...input});assert.ok(parsed);return parsed};

test('ranks the requested country first and returns at most three matches',()=>{
  const matches=rankCatalogueTours(profile({destinations:['south-korea'],durationDays:12,interests:['food','history']}));
  assert.ok(matches.length>0&&matches.length<=3);
  assert.ok(matches.every(match=>match.country==='south-korea'));
  assert.equal(matches[0].slug,'seoul-and-ancient-kingdoms');
  assert.ok(matches[0].fit.country);
  assert.deepEqual(matches[0].fit.interests,['food','history']);
  assert.equal(matches[0].href,'/en/south-korea/tours/seoul-and-ancient-kingdoms');
  assert.ok(matches.every((match,index)=>index===0||matches[index-1].score>=match.score));
});

test('reads countries and places from free-text destination ideas',()=>{
  const matches=rankCatalogueTours(profile({destinationIdeas:'Bali, slowly, with rice fields',durationDays:10,interests:['food','wellness'],pace:'slow'}));
  assert.ok(matches.length>0);
  assert.ok(matches.every(match=>match.country==='indonesia'));
  assert.equal(matches[0].slug,'bali-beyond-the-obvious');
});

test('does not force a match for destinations outside the catalogue',()=>{
  assert.deepEqual(rankCatalogueTours(profile({destinationIdeas:'Japan and Taiwan',interests:['food']})),[]);
});

test('scores reward interest overlap and similar duration',()=>{
  const nature=rankCatalogueTours(profile({destinations:['china'],durationDays:9,interests:['nature']}));
  assert.equal(nature[0].slug,'rivers-and-rice-terraces');
  assert.ok(nature.every(match=>match.score>=catalogueMatchThreshold&&match.score<=100));
});

test('gives the model a compact why-it-fits summary',()=>{
  const [first]=catalogueMatchesForAgent(rankCatalogueTours(profile({destinations:['vietnam'],durationDays:13,interests:['food']})));
  assert.equal(first.slug,'vietnam-long-table');
  assert.equal(typeof first.fitScore,'number');
  assert.match(first.whyItFits,/requested country/);
  assert.match(first.whyItFits,/13 days vs 13 requested/);
});

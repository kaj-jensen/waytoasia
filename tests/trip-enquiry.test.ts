import assert from 'node:assert/strict';
import test from 'node:test';
import {onRequestPost as submitContact} from '../functions/api/lead';
import {isCaptchaSolverAd} from '../functions/_lib/enquiry-spam';
import {onRequestPost as submitTrip, planningEstimateLabel} from '../functions/api/trip-enquiry';

test('formats only the expected locale currency for a saved proposal',()=>{
  const suggestion={priceEstimate:{currency:'DKK',totalLow:62500,totalHigh:81000}};
  assert.match(planningEstimateLabel(suggestion,'da'),/62\.500/);
  assert.equal(planningEstimateLabel({...suggestion,priceEstimate:{currency:'EUR',totalLow:8000,totalHigh:10000}},'da'),'');
});

test('filters solver advertisements on both public enquiry routes before capture or email', async (t) => {
  const ad = 'Try ＸＥＶＩＬ with 2captcha.';
  assert.equal(isCaptchaSolverAd('The CAPTCHA timed out. Can we book this tour?'), false);
  assert.equal(isCaptchaSolverAd('I received an email about XEvil. Is my booking confirmed?'), false);
  const env = {
    HBX_API_BASE_URL: 'https://api.test.hotelbeds.com' as const,
    PROPOSAL_ORIGIN: 'https://proposal.waytoasia.com' as const,
    RESEND_API_KEY: 'test',
    LEAD_TO_EMAIL: 'staff@example.invalid',
    get PROPOSALS_DB(): never { throw new Error('Filtered enquiries must never access the database'); },
  };
  const send = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network call'); });
  const origin = 'https://example.invalid';
  for (const field of ['requirements', 'message']) {
    const form = new URLSearchParams({
      firstName: 'Test', lastName: 'Guest', phone: '123', residence: 'DK', preferredContact: 'email',
      destination: 'Japan', departureDate: '2030-04-01', dateFlexibility: 'fixed', duration: '7',
      adults: '2', rooms: '1', departureAirport: 'CPH', budgetCurrency: 'DKK', budgetPerPerson: '10000',
      accommodation: 'hotel', consent: 'yes', email: 'guest@example.invalid', [field]: ad,
    });
    const request = new Request(origin + '/api/lead', {method: 'POST', body: form});
    assert.equal((await submitContact({request, env})).status, 422);
  }
  const request = new Request(origin + '/api/trip-enquiry', {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({message: ad}),
  });
  assert.equal((await submitTrip({request, env})).status, 422);
  assert.equal(send.mock.callCount(), 0);
});

> Historical research only. Way to Asia now offers land arrangements only. All flight search and schedule integrations are retired; air tickets are traveller-arranged and excluded from offers.

# Supplier integration options

> Retired in December 2026. Kaj requested removal of test suppliers. The setup and integration instructions below are historical records and must not be followed. Current behaviour is documented in [Journey Designer](trip-suggestion-agent.md). Only internet research is used for customer recommendations.

Research checked against official supplier documentation on 24 September 2026.

## Recommendation

The free **HBX / Hotelbeds evaluation account is active**, with sandbox keys available for Hotels, Activities and Transfers. Use it only for read-only evaluation after the normalized proposal flow has been tested against deterministic local fixtures. Do not start certification, commercial onboarding, live booking or traveller-data transmission.

Keep **HBX / Hotelbeds** as the preferred future commercial candidate because it covers all three product types through one supplier relationship. Revisit certification only after Way to Asia has a registered company and is ready to assess contracts, settlement and production responsibilities.

In parallel, qualify **Mozio** for transfers and **Viator** for tours and activities. They provide specialist benchmarks for coverage, content quality, support and commercial terms. Keep **Booking.com Demand API** and **Expedia Rapid** as later accommodation alternatives rather than adding four integrations at once.

## Candidate comparison

| Provider | Products relevant to Way to Asia | Entry route | Strength for this project | Main constraint |
| --- | --- | --- | --- | --- |
| HBX / Hotelbeds | Hotels, activities, transfers | Self-service evaluation keys, then certification/commercial approval | One suite and authentication pattern for all three verticals | Production terms, certification, settlement and Asian route depth still need confirmation |
| Mozio | Airport and point-to-point transfers | Commercial contact; API, white label, widget or agent tool | Specialist ground transport with partner support and several integration depths | Public technical detail is limited until partner onboarding |
| Viator | Tours and activities | Partner approval with basic, full, booking-affiliate and merchant tiers | Strong specialist activity API and a low-complexity redirect path | Transactional endpoints depend on the approved access tier |
| Booking.com Demand | Accommodation; attractions in limited/beta flows | Affiliate/partner credentials | Can begin with search/look/redirect and later expand to orders | Attractions and ordering scope depend on partner access; not a complete transfer solution |
| Expedia Rapid | Accommodation and activities | Partner application, restricted development key, launch review | Mature lodging shopping, price and cancellation detail | Separate launch requirements and production approval increase initial scope |

## Evidence from official documentation

- HBX registration provides separate Hotel, Activities and Transfers evaluation keys. Authentication uses an API key plus a SHA-256 signature, and the evaluation plan is limited to 50 requests per day. This remains background research, not a current registration task. <https://developer.hotelbeds.com/documentation/getting-started/>
- HBX hotel APIs separate live booking/availability from static hotel content. <https://developer.hotelbeds.com/documentation/hotels/booking-api/>
- HBX activities cover availability, real-time detail/check-rate, booking and post-booking. Activity rate keys are short-lived and must be refreshed before booking. <https://developer.hotelbeds.com/documentation/activities/booking-api/overview/> and <https://developer.hotelbeds.com/documentation/activities/booking-api/details-checkrate/detail-simple-and-full-request/>
- Mozio offers API, white label, widget and travel-agent tooling for transfers, with real-time availability/pricing available through its API route. <https://www.mozio.com/business-partners>
- Viator exposes different endpoint sets for affiliate and merchant access, with booking and cancellation available only at the relevant transactional tiers. <https://docs.viator.com/partner-api/technical/>
- Booking.com Demand supports content-only, search-and-redirect, integrated ordering and post-booking flows, but availability varies by vertical and partner access. <https://developers.booking.com/demand/docs/getting-started/overview>
- Expedia Rapid requires partner approval, development credentials, testing and a site review before production enablement. <https://developers.expediagroup.com/rapid/setup>

## Stage 2 technical boundary

Stage 2 is **search and proposal support only**:

1. A traveller accepts or refines the AI itinerary idea.
2. A travel designer supplies exact dates, room allocation, child ages, traveller country, currency and transfer locations.
3. Server-side adapters query one or more sandboxes.
4. Supplier responses are converted into the Way to Asia types in `src/lib/suppliers/contracts.ts`.
5. The proposal displays retrieval time, supplier, currency, total, cancellation rules and a clear “recheck required” state.
6. No booking, cancellation, payment or traveller-data transmission is enabled in this stage.

Short-lived rate keys and offer tokens are not durable product identifiers. Store stable supplier product IDs separately and recheck every selected offer before it appears in a final proposal.

## Information needed before a real search

- Exact check-in/check-out or activity dates—not only a travel month.
- Adults, every child’s age and room allocation.
- Traveller country/point of sale and display currency.
- Precise transfer pickup/drop-off identifiers, local time and timezone.
- Flight number, luggage, mobility/accessibility needs where relevant.
- Consent before sending any personal details to a supplier.

## Questions for HBX before certification or production

1. Which commercial model applies to Way to Asia: agency, merchant, net rates or commission?
2. What certification is required for each of Hotels, Activities and Transfers?
3. What is the live inventory depth in China, South Korea, Thailand, Vietnam and Indonesia?
4. Which currencies can be searched, settled and refunded independently?
5. Who is merchant of record and who handles customer payment, chargebacks and refunds?
6. What are the support and escalation procedures for in-trip failures?
7. Which customer fields are mandatory for search versus confirmation?
8. Are webhooks available for amendments/cancellations under the proposed agreement?
9. What rate limits and caching rules apply in certification and production?
10. Can one contract and settlement account cover all three API suites?

## Delivery sequence

- **2A — Local simulation:** create deterministic hotel, activity and transfer fixtures covering availability, sold-out results, price changes, cancellation terms and supplier errors.
- **2B — Normalization:** implement a read-only fixture adapter behind the supplier contract and verify that no supplier-specific fields leak into the proposal UI.
- **2C — Internal proposal view:** let a Way to Asia designer compare normalized offers; do not expose raw supplier payloads to the browser.
- **2D — HBX sandbox validation:** connect the existing evaluation credentials server-side, using secrets rather than source files, and compare selected destinations without enabling booking.
- **2E — Company and supplier readiness:** once a legal company exists, assess HBX certification plus Mozio and Viator onboarding, then choose the provider mix using coverage, net price, cancellation quality, response time, support and settlement—not inventory count alone.
- **Stage 3 — Transaction design:** only after the commercial decision, design recheck, payment, booking, cancellation, audit and human-approval flows.

## Implemented HBX safety boundary

The server-side adapter in `src/lib/suppliers/hbx.ts` is locked to `https://api.test.hotelbeds.com`, signs requests with Web Crypto and accepts only allowlisted search/check-rate endpoints. It has no booking, cancellation, profile or live-host methods. Real credentials belong in Cloudflare Pages secrets; `.dev.vars.example` contains names only and `.dev.vars` is ignored by Git.

## Journey Designer evaluation integration — 7 October 2026

Journey Designer now queries Hotelbeds hotel, activity and airport-transfer searches. It retains exact supplier product IDs and displays supplier images where returned; hotels use the matching hotel-content record. Selected tour images and airport transfers carry into the private proposal. No booking endpoints are called and no traveller identity is sent.

The initial evaluation covers verified Bangkok, Hanoi, Beijing, Seoul and Bali gateways, with a maximum of three supported bases per generation and one activity date per base. Unmapped places, unavailable responses, family parties without child ages, and inconsistent overnight dates retain researched suggestions with an explanation. Hotel rates use one room and the Denmark source market for testing. Airport transfers use a clearly labelled provisional pickup time and the first offered hotel; a consultant must confirm the actual chosen hotel and flight.

All offers remain evaluation results. Binding credentials is not proof of successful supplier authentication or production availability. Commercial access and full destination coverage remain outstanding. Public itinerary totals are omitted when supplier products replace the researched selections, because those estimates refer to different products.

An authenticated staff check at `/dashboard/suppliers` tests the three API categories independently of AI itinerary generation. It requires the same staff authentication as the dashboard and sends only synthetic dates and party counts.

## Main supplier rollout — 7 October 2026

The owner requested Hotelbeds as the main supplier. Journey Designer now prioritizes Hotelbeds hotel and exact-day tour offers, with airport-transfer choices tied to the chosen hotel. Child ages can be supplied for family searches. Curated exact city coordinates extend searches beyond the original five gateway codes, including Chiang Mai and Tokyo/Hakone/Kyoto. Composite and unresolved bases retain clearly labelled researched recommendations. Tours are not substituted on arrival or departure days, and a product is not repeated on successive days at one base.

The configured Cloudflare account remains evaluation. Confirmed live evaluation searches returned Bangkok hotels, tours and airport transfers, with hotel and activity photos loading in the browser. The generation pipeline now gives each model request its own deadline and adequate output budget for its chunk; Bangkok–Chiang Mai generated successfully after the change. Failures return safe stage/code diagnostics, never supplier keys or rate tokens. Public benchmark calculations are skipped when supplier products replace the researched selections.

Production activation is prepared but has not been performed. After Hotelbeds grants the required commercial/API approvals, place production credentials for all three categories in the existing encrypted Cloudflare bindings, set `HBX_ENVIRONMENT=production`, `HBX_PRODUCTION_APPROVED=true`, and `HBX_API_BASE_URL=https://api.hotelbeds.com`, then verify real searches and image loading before launch claims. The adapter rejects a mismatched host or unapproved production setting. Both modes remain read-only; no booking/payment endpoints are enabled. Evaluation generation is bounded to three bases and ten exact-day activity checks; production supports twelve bases and thirty-five activity days. Missing products or exhausted limits retain researched alternatives rather than inventing supplier availability.

## SerpApi Google Flights pilot (October 2026)

The Journey Designer supports Google Flights schedules through SerpApi when the
Cloudflare Pages production secret `SERPAPI_API_KEY` is configured. Keep the key
in an encrypted secret, never in `wrangler.jsonc`, Git, browser code or chat.
No SerpApi credential was present when this pilot was prepared.

The pilot searches two possible outbound dates (arrival in Asia on the brief's
start date) and one homebound date, including different arrival and departure
airports. This costs at most three search requests per generation. It selects
only complete segments for the correct airports and arrival date, retains actual
flight numbers, local clocks and supplied connection durations, and labels the
result as separately searched one-way journeys. It does not sum fares, claim a
return-ticket quote, reserve seats or book anything. Prices are deliberately
omitted until tested with actual account results and party pricing semantics.
Families require known child ages; age 12+ counts as an adult, age 2–11 as a child.
Infant searches await explicit seating requirements and are not guessed.

Without this secret the existing Duffel test connector remains available. With
SerpApi configured, a failed or empty search returns an unavailable state rather
than substituting sandbox flights as live results.

Free plan observed at https://serpapi.com/pricing: 250 searches/month,
50 searches/hour. No paid plan has been purchased or authorized. Signup requires
user acceptance of terms. After secure key setup, test Copenhagen–Bangkok,
Copenhagen–Tokyo, and Copenhagen–Bangkok / Chiang Mai–Copenhagen against Google
Flights, including dates, all connections, family counts, mobile layout, and
private-proposal rendering before claiming live acceptance.

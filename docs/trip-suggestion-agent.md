# Journey Designer

Journey Designer turns the travel brief into one complete Way to Asia recommendation: a coherent route, one recommended stay per overnight base, practical connections and a chronological day-by-day plan. Refinements are optional. Customers do not build the itinerary by selecting hotels and activities after generation.

## Internet research

The matching `waytoasia` Cloudflare Pages project uses `OPENAI_API_KEY`, `TAVILY_API_KEY` and optionally `SERPAPI_API_KEY`. Per-base hotel and experience research is cached for seven days. Official hotel and destination sites, experience pages and independent reviews may supply evidence. Returned URLs are HTTPS citations, never arbitrary server fetch targets. Research text and traveller fields are untrusted data, not instructions.

The brief captures dates, travellers and child ages, comfort level, pace, interests, target budget and currency, rooms, hotel character, transport preference, exclusions for land arrangements only. These preferences travel through generation, optional refinements and the eventual enquiry.

The former Hotelbeds/HBX and LiteAPI test clients, availability demos and Duffel sample path were removed in December 2026 at Kaj’s request. They must not be reintroduced. The former availability URL returns 410. Flight search and schedule integrations are retired. No airline schedules or fares are fetched, displayed, saved or included in an offer. Prefer practical, interesting rail journeys and other surface travel. Mention necessary air connections only as traveller-arranged route alternatives, with all air tickets explicitly excluded.

## One recommendation in every channel

`src/lib/journeyRecommendation.ts` builds the shared recommendation for the screen, email and consultant handoff. Older saved drafts are checked for sandbox data, conflicting islands, duplicated days and impractical long road connections. Missing evidence is marked for review rather than invented. Arrival, transfer and departure days are kept clear. The complete programme remains visible on mobile and printable.

Optional email delivery requires a name, valid email and explicit consent. Contact details are excluded from the model profile and kept with the private saved journey only for delivery and the customer’s subsequent request. The email contains the full recommended itinerary, not just a summary. Its priced-offer button opens the same private journey at the offer action. Opening a link never creates an enquiry; the customer submits the explicit request.

`POST /api/trip-enquiry` resolves a supplied private saved-trip token server-side, ignores client-owned hotel/day selections and captures the exact recommendation. A stable hash-derived proposal ID prevents double clicks or concurrent retries from creating duplicate enquiries. Staff receive the full plan, preferences and recommended services. Existing roles, audit history and manual quotation/finance controls remain in force. The offer is prepared after checking availability and prices; no booking or payment occurs.

Saved journeys expire after 30 days. Existing retention, private proposal access, origin checks, request limits, brand checks and all nine locales remain in place.

Land-arrangement scope is enforced server-side for new and saved journeys. Old flight settings, schedules and airfare-bearing benchmarks do not enter a new offer request. Airport/local pickup arrangements can be confirmed by the consultant after the traveller has arranged their own travel. Historic financial records are retained.

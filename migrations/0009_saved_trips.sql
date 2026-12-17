-- Journey Designer results saved behind a private link, so a refresh or another
-- device can reopen the same itinerary. Only a hash of the link token is stored.
CREATE TABLE IF NOT EXISTS saved_trips (
  token_hash TEXT PRIMARY KEY,
  locale TEXT NOT NULL DEFAULT 'en',
  profile_json TEXT NOT NULL,
  suggestion_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS saved_trips_expires_at_idx ON saved_trips(expires_at);

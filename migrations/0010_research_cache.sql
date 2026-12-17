-- Journey Designer research cache: per-stop hotel and experience search results,
-- keyed by place plus budget (hotels) or interests (experiences), kept 7 days.
-- Holds only public search results, no traveller data.
CREATE TABLE IF NOT EXISTS research_cache (
  cache_key TEXT PRIMARY KEY,
  sources_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS research_cache_expires_at_idx ON research_cache(expires_at);

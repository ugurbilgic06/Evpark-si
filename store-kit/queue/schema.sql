-- Evpark shared chargers (store-kit/queue): one row per page, the page itself as JSON (doc: name, charge points, queue,
-- residents' nicknames and the SHA-256 of their keys), the SHA-256 of the page's admin key (ak), the minute it was made and
-- last used (seen), and a version (v) that grows with every change. A page nobody used for 90 days is deleted.
CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY,
  doc TEXT NOT NULL,
  ak TEXT NOT NULL,
  made INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  v INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS sites_seen ON sites (seen);
CREATE INDEX IF NOT EXISTS sites_made ON sites (made);
-- A page reported to Evpark for abuse: its code, the reason and the minute. Kept for 400 days, then deleted.
CREATE TABLE IF NOT EXISTS flags (
  id TEXT NOT NULL,
  why TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS flags_t ON flags (t);
CREATE INDEX IF NOT EXISTS flags_id ON flags (id, t);

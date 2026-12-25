-- One row per report: country file (c), place (k, "lat,lon" with 4 decimals), kind (s: ok, broken, queue, price, cam)
-- and the minute since 1970 (t). No name, account, device ID or IP address. Rows older than 30 days are deleted.
CREATE TABLE IF NOT EXISTS reports (
  c TEXT NOT NULL,
  k TEXT NOT NULL,
  s TEXT NOT NULL,
  t INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS reports_one ON reports (c, k, s, t);
CREATE INDEX IF NOT EXISTS reports_ct ON reports (c, t);
-- The cameras of a country without its other reports; the daily deletion without reading the whole table
CREATE INDEX IF NOT EXISTS reports_cst ON reports (c, s, t);
CREATE INDEX IF NOT EXISTS reports_t ON reports (t);

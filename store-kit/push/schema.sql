-- Evpark push (Cloudflare D1 "evpark-push-db"). No device, token, account or address is kept here.
-- Topics someone follows, by language: b is the topic without the language (st_<16 hex> a station, cold_<lat>_<lon> a place
-- rounded to 0.1° for cold-night alerts, cm_<id> replies to a comment), l the app language, seen the day (Unix days) a phone
-- last said it still follows it. Rows not renewed for 60 days are deleted. Several phones on one topic share one row.
-- pr_<country>_<16 hex> means a network's prices. For these topics v (DC)
-- and c (AC) are separate publication cutoffs (ms) per topic and language,
-- kept for the same 60 days. A legacy null c inherits v.
-- av_<fr|nl>_<4 digits>_<16 hex> means availability at a public station.
-- sent.k includes the language, t is the last official snapshot (ms), v is
-- the observed state (1 full, 2 free, 0 unknown). Expires with the topic.
CREATE TABLE IF NOT EXISTS subs (b TEXT NOT NULL, l TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY (b, l));
-- What was last sent: k is the topic (with ":broken" or ":queue" for stations), t the time in ms, v the night's lowest
-- temperature for cold-night alerts, c the local day a place was last checked. Rows older than 30 days are deleted.
CREATE TABLE IF NOT EXISTS sent (k TEXT PRIMARY KEY, t INTEGER, v REAL, c INTEGER);

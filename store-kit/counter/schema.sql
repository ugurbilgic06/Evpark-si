-- One row per day, action, platform and phone region; no ID, no IP, no time finer than the day.
-- Actions: onb (welcome finished, first time), loc (location allowed in the welcome), route (route drawn),
-- nav (navigation started), plus (Plus screen opened).
CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  platform TEXT NOT NULL,
  region TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, platform, region)
);
-- Weekly funnel per region, for the revenue monitor:
-- SELECT region, event, SUM(n) FROM counts WHERE day >= date('now', '-7 days') GROUP BY region, event ORDER BY region, event;

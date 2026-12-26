-- One row per day, action, platform and phone region; no ID, no IP, no time finer than the day.
-- day is the Turkish day (UTC+3) from 21 December 2026; earlier rows are tests and use UTC days.
-- Actions: onb (welcome finished, first time), loc (location allowed in the welcome), route (route drawn),
-- nav (navigation started), plus (Plus screen opened), open (the app opened: a phone counts once a Turkish day, from version 1.0.2).
-- While the Worker's ADIM_SAY is "1", also the steps in its list ADIM, each once per installation and always with region XX.
CREATE TABLE IF NOT EXISTS counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  platform TEXT NOT NULL,
  region TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, platform, region)
);
-- The Vardan panel reads daily totals at GET /api/panel-ozet (see worker.js).
-- Weekly funnel per region, for the revenue monitor:
-- SELECT region, event, SUM(n) FROM counts WHERE day >= date('now', '-7 days') GROUP BY region, event ORDER BY region, event;

-- Vardan paneli ayrımı: açılışlar dışarıdan / biz / robot diye de sayılır (worker.js, ayrimSinifi). IP saklanmaz.
CREATE TABLE IF NOT EXISTS panel_ayrim (gun TEXT NOT NULL, platform TEXT NOT NULL, sinif TEXT NOT NULL, aktif INTEGER NOT NULL DEFAULT 0, yeni INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gun, platform, sinif));
-- Ekibin ağ adresleri (tek IP ya da CIDR); satırlar canlı veritabanına elle eklenir, depoya yazılmaz.
CREATE TABLE IF NOT EXISTS panel_ekip (ag TEXT PRIMARY KEY, ad TEXT);

-- Vardan paneli: ADIM_SAY "1" iken sayılan her olay (uygulamanın adı, ör. route, plus) ayrıca dışarıdan / biz / robot diye toplanır (worker.js, adimYaz). Kimlik, IP ve bölge yok.
CREATE TABLE IF NOT EXISTS panel_adim_ayrim (gun TEXT NOT NULL, platform TEXT NOT NULL, adim TEXT NOT NULL, sinif TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gun, platform, adim, sinif));

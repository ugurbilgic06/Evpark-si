-- Vardan paneli: ADIM_SAY "1" iken sayılan her olay (uygulamanın adı, ör. route, plus) ayrıca dışarıdan / biz / robot diye toplanır (worker.js, adimYaz). Kimlik, IP ve bölge yok.
CREATE TABLE IF NOT EXISTS panel_adim_ayrim (gun TEXT NOT NULL, platform TEXT NOT NULL, adim TEXT NOT NULL, sinif TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (gun, platform, adim, sinif));

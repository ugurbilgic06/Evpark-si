// Evpark app counter: five actions and the app's first opening of the day on a phone, counted per day (Turkish time), platform
// and phone region. No ID, no IP, nothing else is stored.
// Deployed as the Cloudflare Worker "evpark-count" at https://evpark-count.vardan.systems (workers.dev off),
// with the D1 database "evpark-count-db" bound as DB. Table: schema.sql. The app sends POST /c {"e","p","r"}.
// GET /api/panel-ozet gives the Vardan panel daily totals (format v2: Turkish days, the last 35 days, oldest first) and
// answers only the panel server's address; everyone else gets the same 404 as any unknown path. While the variable ADIM_SAY
// is "1" it also takes the steps in ADIM (below) and splits every count, not only openings and new users, into outside, team and
// robot: off by default, and on only once the privacy page says both. Besides DB it reads,
// when they are bound, the station report database (RDB, "evpark-report-db": reports per day, which hold no personal data)
// and the Community database (CDB, "evpark-community-db": comments, reactions and new accounts per day). Bind CDB only once
// the privacy page says that the Community is counted. Only numbers leave: no ID, nickname, text, place or address.
// Local test: node --no-warnings store-kit/counter/test.mjs
const EV = new Set(['onb', 'loc', 'route', 'nav', 'plus', 'open']);
const PANEL_IP = '178.105.28.169';
// Days before this one hold only simulator and team tests, and were counted in UTC days.
const START = '2026-12-21';
const DAYS = 35;
const H3 = 3 * 3600e3, DAY = 864e5;
const trDay = ms => new Date(ms + H3).toISOString().slice(0, 10);
// The minute since 1970 at which a Turkish day starts (Turkey keeps UTC+3 all year).
const dayMin = d => (Date.parse(d + 'T00:00:00Z') - H3) / 60000;
const FROM_EV = { route: 'rota', nav: 'navigasyon', plus: 'plus_ekrani', loc: 'konum_izni' };
const NAMES = {
  rota: 'Rota çizimi', navigasyon: 'Navigasyon', plus_ekrani: 'Plus ekranı açılışı', konum_izni: 'Karşılamada konum izni',
  istasyon_bildirimi: 'İstasyon bildirimi', kamera_bildirimi: 'Hız kamerası bildirimi',
  yorum: 'Topluluk yorumu', tepki: 'Haber tepkisi', topluluk_hesap: 'Topluluk hesabı açılışı'
};
const TRD = "date((t + 180) * 60, 'unixepoch')";
// Steps of the welcome and of Plus, each sent once per installation (index.html, adim). They carry no region.
const ADIM = ['karsilama', 'secim', 'konum_ret', 'teklif_kutu', 'teklif_rota', 'teklif_uyari', 'teklif_favori', 'teklif_arabam',
  'satin_al', 'vazgec', 'alim_hata', 'onay_bekliyor', 'urun_yok'];
const SAYILAN = { open: 'acilis', onb: 'karsilama_bitti', ...FROM_EV };

// ---------- Vardan paneli: açılışı kim yaptı (dışarıdan / biz / robot) ----------
// Sayılan her açılış üç sınıftan birine de yazılır: "biz" (panel_ekip tablosundaki ekip ağları), "robot" (mağaza incelemesi,
// deneme çiftlikleri, CI ve kendi sunucularımız: Google, Apple, Microsoft, Hetzner ağları) ya da "dis". IP saklanmaz; yalnız
// gün, platform ve sınıf başına toplam tutulur. Eski aktif/yeni toplamları değişmez.
const AYRIM_BAS = "2026-12-24";
const ROBOT_ASN = [15169, 396982, 19527, 714, 6185, 8075, 24940];
function ipSayisi(s) {
  const v6 = s.includes(":");
  let p;
  if (v6) {
    const [bas, son] = s.split("::");
    const b = bas ? bas.split(":") : [], e = son ? son.split(":") : [];
    p = son === undefined ? b : [...b, ...Array(Math.max(0, 8 - b.length - e.length)).fill("0"), ...e];
  } else p = s.split(".");
  if (p.length !== (v6 ? 8 : 4)) return null;
  let n = 0n;
  for (const x of p) n = (n << (v6 ? 16n : 8n)) | BigInt(parseInt(x, v6 ? 16 : 10) || 0);
  return { bit: v6 ? 128 : 32, n };
}
// ag: "1.2.3.4", "1.2.3.0/24" ya da "2a02:abcd:12:3400::/56".
function ekipAginda(ip, ag) {
  const [adres, uzunluk] = String(ag).split("/");
  const x = ipSayisi(ip), y = ipSayisi(adres);
  if (!x || !y || x.bit !== y.bit) return false;
  const kay = BigInt(x.bit - (uzunluk === undefined ? x.bit : +uzunluk));
  return x.n >> kay === y.n >> kay;
}
// Hata sayımı bozmaz: sınıf bulunamazsa ayrıma yazılmaz.
async function ayrimSinifi(req, env) {
  try {
    const ip = req.headers.get("CF-Connecting-IP") || "";
    const ekip = (await env.DB.prepare("SELECT ag FROM panel_ekip").all()).results || [];
    if (ekip.some((r) => ekipAginda(ip, r.ag))) return "biz";
    return ROBOT_ASN.includes(Number(req.cf?.asn)) ? "robot" : "dis";
  } catch (e) {
    console.log("ayrim", String(e));
    return null;
  }
}
async function ayrimYaz(env, g, platform, sinif, aktif, yeni) {
  if (!sinif || (!aktif && !yeni)) return;
  try {
    await env.DB.prepare(
      "INSERT INTO panel_ayrim (gun, platform, sinif, aktif, yeni) VALUES (?, ?, ?, ?, ?) ON CONFLICT(gun, platform, sinif) DO UPDATE SET aktif = aktif + excluded.aktif, yeni = yeni + excluded.yeni"
    ).bind(g, platform, sinif, aktif, yeni).run();
  } catch (e) {
    console.log("ayrim", String(e));
  }
}
// Panel özeti: gün → { dis, biz, robot: { aktif: {ios, android}, yeni: {ios, android} } }; ölçümden önceki gün null.
async function ayrimOku(env, ilk) {
  let satirlar;
  try {
    satirlar = (await env.DB.prepare("SELECT gun, platform, sinif, aktif, yeni FROM panel_ayrim WHERE gun >= ?").bind(ilk).all()).results || [];
  } catch {
    return () => null;
  }
  return (g) => {
    if (g < AYRIM_BAS) return null;
    const o = Object.fromEntries(["dis", "biz", "robot"].map((s) => [s, { aktif: { ios: 0, android: 0 }, yeni: { ios: 0, android: 0 } }]));
    for (const r of satirlar) {
      if (r.gun !== g || !o[r.sinif]) continue;
      o[r.sinif].aktif[r.platform] = r.aktif;
      o[r.sinif].yeni[r.platform] = r.yeni;
    }
    return o;
  };
}
// ADIM_SAY "1" iken sayılan her olay sınıfıyla da toplanır (gün, platform, olay, sınıf); tablo yoksa atlanır (goc-adim.sql).
async function adimYaz(env, g, platform, olay, sinif) {
  if (!sinif) return;
  try {
    await env.DB.prepare(
      "INSERT INTO panel_adim_ayrim (gun, platform, adim, sinif, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT(gun, platform, adim, sinif) DO UPDATE SET n = n + 1"
    ).bind(g, platform, olay, sinif).run();
  } catch (e) {
    console.log("adim", String(e));
  }
}
// Panel özeti: gün → { rota: { dis, biz, robot: { ios, android } }, ... }. Kaydı olmayan gün null: ADIM_SAY kapalıydı, tablo yoktu
// ya da o gün hiç olay gelmedi. Yeni adımlar ilk sayıldıkları günden önceki günlerde yer almaz.
async function adimOku(env, ilk) {
  let satirlar, baslar;
  try {
    satirlar = (await env.DB.prepare("SELECT gun, platform, adim, sinif, n FROM panel_adim_ayrim WHERE gun >= ?").bind(ilk).all()).results || [];
    baslar = (await env.DB.prepare("SELECT adim, MIN(gun) AS gun FROM panel_adim_ayrim GROUP BY adim").all()).results || [];
  } catch {
    return () => null;
  }
  const olculen = new Set(satirlar.map((r) => r.gun));
  const bas = (l) => baslar.filter((r) => l.includes(r.adim)).map((r) => r.gun).sort()[0];
  const eski = Object.keys(SAYILAN), b1 = bas(eski), b2 = bas(ADIM);
  return (g) => {
    const l = [...(b1 && g >= b1 ? eski : []), ...(b2 && g >= b2 ? ADIM : [])];
    if (!olculen.has(g)) return null;
    const o = Object.fromEntries(l.map((a) => [a, Object.fromEntries(["dis", "biz", "robot"].map((s) => [s, { ios: 0, android: 0 }]))]));
    for (const r of satirlar) if (r.gun === g && o[r.adim]?.[r.sinif]) o[r.adim][r.sinif][r.platform] = r.n;
    return Object.fromEntries(l.map((a) => [SAYILAN[a] || a, o[a]]));
  };
}

async function summary(env, now) {
  const today = trDay(now);
  let first = trDay(now - (DAYS - 1) * DAY);
  if (first < START) first = START;
  const days = [];
  for (let ms = Date.parse(first + 'T00:00:00Z'); ; ms += DAY) {
    const d = new Date(ms).toISOString().slice(0, 10);
    if (d > today) break;
    days.push(d);
  }
  const m0 = dayMin(first);
  // A source that is bound but fails makes the whole answer fail, so the panel keeps its last good numbers.
  const q = (db, sql, arg) => db ? db.prepare(sql).bind(arg).all().then(r => r.results) : Promise.resolve(null);
  let cnt, opn, rep, com, rea, usr;
  try {
    [cnt, opn, rep, com, rea, usr] = await Promise.all([
      q(env.DB, 'SELECT day AS dd, event AS e, platform AS p, SUM(n) AS n FROM counts WHERE day >= ?1 GROUP BY day, event, platform', first),
      // Each platform's first day with an opening; the primary key is in day order, so the search ends at that day.
      q(env.DB, `SELECT p, (SELECT day FROM counts WHERE day >= ?1 AND event = 'open' AND platform = p ORDER BY day LIMIT 1) AS dd
        FROM (SELECT 'ios' AS p UNION ALL SELECT 'android')`, START),
      q(env.RDB, `SELECT ${TRD} AS dd, SUM(s = 'cam') AS cam, SUM(s <> 'cam') AS st FROM reports WHERE t >= ?1 GROUP BY 1`, m0),
      q(env.CDB, `SELECT ${TRD} AS dd, COUNT(*) AS n, COUNT(DISTINCT NULLIF(u, '')) AS k FROM comments WHERE t >= ?1 GROUP BY 1`, m0),
      q(env.CDB, `SELECT ${TRD} AS dd, COUNT(*) AS n FROM reactions WHERE t >= ?1 GROUP BY 1`, m0),
      q(env.CDB, `SELECT ${TRD} AS dd, COUNT(*) AS n FROM users WHERE t >= ?1 GROUP BY 1`, m0)
    ]);
  } catch (e) { return null; }
  if (!cnt) return null;
  const C = new Map();
  for (const r of cnt) C.set(r.dd + ' ' + r.e + ' ' + r.p, Number(r.n) || 0);
  const n = (d, e, p) => C.get(d + ' ' + e + ' ' + p) || 0;
  // Grouped by position: reactions has its own column d, which GROUP BY d would pick instead of the alias.
  const by = rows => new Map((rows || []).map(r => [r.dd, r]));
  const R = by(rep), K = by(com), T = by(rea), U = by(usr);
  // Station reports are deleted after 30 days, so older days would look like zero: they are left unmeasured.
  const repFrom = trDay(now - 29 * DAY);
  // Only versions from 1.0.2 count openings: before a platform's first one its daily users are unmeasured, not zero.
  const since = {};
  for (const r of opn || []) since[r.p] = r.dd;
  const active = d => {
    const a = {};
    for (const p of ['ios', 'android']) if (since[p] && d >= since[p]) a[p] = n(d, 'open', p);
    return Object.keys(a).length ? a : null;
  };
  const adlar = {};
  for (const k of Object.values(FROM_EV)) adlar[k] = NAMES[k];
  if (rep) adlar.istasyon_bildirimi = NAMES.istasyon_bildirimi, adlar.kamera_bildirimi = NAMES.kamera_bildirimi;
  if (com) adlar.yorum = NAMES.yorum, adlar.tepki = NAMES.tepki, adlar.topluluk_hesap = NAMES.topluluk_hesap;
  const gunler = days.map(d => {
    const kullanim = {};
    for (const [e, k] of Object.entries(FROM_EV)) kullanim[k] = { adet: n(d, e, 'ios') + n(d, e, 'android') };
    if (rep) {
      const r = R.get(d), ok = d >= repFrom;
      kullanim.istasyon_bildirimi = ok ? { adet: Number(r && r.st) || 0 } : null;
      kullanim.kamera_bildirimi = ok ? { adet: Number(r && r.cam) || 0 } : null;
    }
    if (com) {
      const c = K.get(d), t = T.get(d), u = U.get(d);
      kullanim.yorum = { kisi: Number(c && c.k) || 0, adet: Number(c && c.n) || 0 };
      kullanim.tepki = { adet: Number(t && t.n) || 0 };
      kullanim.topluluk_hesap = { adet: Number(u && u.n) || 0 };
    }
    // aktif: phones that opened the app that day. yeni: phones that finished the welcome for the first time.
    return { gun: d, aktif: active(d), yeni: { ios: n(d, 'onb', 'ios'), android: n(d, 'onb', 'android') }, kullanim };
  });
  // TestFlight and team phones cannot be told apart from users.
  const ayrim = await ayrimOku(env, first), adimlar = await adimOku(env, first);
  return { v: 2, olcum_ts: Math.floor(now / 1000), olcum_bas: START, ekip_dahil: true, ayrim_bas: AYRIM_BAS, gunler: gunler.map(x => ({ ...x, ayrim: ayrim(x.gun), adimlar: adimlar(x.gun) })), adlar };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/panel-ozet' && req.method === 'GET' && req.headers.get('CF-Connecting-IP') === PANEL_IP) {
      const s = await summary(env, Date.now());
      if (!s) return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
      return new Response(JSON.stringify(s), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    }
    if (req.method !== 'POST' || url.pathname !== '/c') return new Response('Not found', { status: 404 });
    const t = await req.text();
    if (t.length > 200) return new Response(null, { status: 413 });
    let b; try { b = JSON.parse(t); } catch (e) { return new Response(null, { status: 400 }); }
    const e = String(b && b.e || ''), p = b && (b.p === 'ios' || b.p === 'android') ? b.p : '', r = /^[A-Z]{2}$/.test(String(b && b.r || '')) ? b.r : 'XX';
    const say = env.ADIM_SAY === '1', adim = say && ADIM.includes(e), acilis = e === 'open' || e === 'onb';
    if (!EV.has(e) && !adim || !p) return new Response(null, { status: 400 });
    const day = trDay(Date.now());
    await env.DB.prepare('INSERT INTO counts (day, event, platform, region, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, event, platform, region) DO UPDATE SET n = n + 1').bind(day, e, p, adim ? 'XX' : r).run();
    if (acilis || say) {
      const sinif = await ayrimSinifi(req, env);
      if (acilis) await ayrimYaz(env, day, p, sinif, e === 'open' ? 1 : 0, e === 'onb' ? 1 : 0);
      if (say) await adimYaz(env, day, p, e, sinif);
    }
    return new Response(null, { status: 204 });
  }
};

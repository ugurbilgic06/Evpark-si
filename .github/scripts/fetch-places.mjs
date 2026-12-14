// Real charging points and what is around them, per language/country city, from OpenStreetMap (Overpass API).
// Writes places/<lang>.json. Data © OpenStreetMap contributors, ODbL. No prices or live availability: OSM has neither.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';

const CITIES = {
  en: [['London', 51.51, -0.13], ['Manchester', 53.48, -2.24], ['Edinburgh', 55.95, -3.19], ['Birmingham', 52.49, -1.89]],
  tr: [['İstanbul', 41.01, 28.98], ['Ankara', 39.93, 32.86], ['İzmir', 38.42, 27.14], ['Antalya', 36.9, 30.7]],
  de: [['Berlin', 52.52, 13.4], ['München', 48.14, 11.58], ['Hamburg', 53.55, 9.99], ['Köln', 50.94, 6.96]],
  es: [['Madrid', 40.42, -3.7], ['Barcelona', 41.39, 2.17], ['Valencia', 39.47, -0.38], ['Sevilla', 37.39, -5.98]],
  fr: [['Paris', 48.86, 2.35], ['Lyon', 45.76, 4.84], ['Marseille', 43.3, 5.37], ['Toulouse', 43.6, 1.44]],
  it: [['Roma', 41.9, 12.5], ['Milano', 45.46, 9.19], ['Napoli', 40.85, 14.27], ['Torino', 45.07, 7.69]],
  pt: [['Lisboa', 38.72, -9.14], ['Porto', 41.15, -8.61], ['Braga', 41.55, -8.42], ['Faro', 37.02, -7.93]],
  nl: [['Amsterdam', 52.37, 4.9], ['Rotterdam', 51.92, 4.48], ['Utrecht', 52.09, 5.12], ['Eindhoven', 51.44, 5.47]],
  pl: [['Warszawa', 52.23, 21.01], ['Kraków', 50.06, 19.94], ['Wrocław', 51.11, 17.04], ['Gdańsk', 54.35, 18.65]],
  ru: [['Москва', 55.76, 37.62], ['Санкт-Петербург', 59.94, 30.31], ['Казань', 55.79, 49.12], ['Сочи', 43.6, 39.73]],
  ar: [['دبي', 25.2, 55.27], ['أبو ظبي', 24.45, 54.38], ['الشارقة', 25.35, 55.39], ['العين', 24.21, 55.74]],
  us: [['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24], ['San Francisco', 37.77, -122.42], ['Chicago', 41.88, -87.63]],
  ca: [['Toronto', 43.65, -79.38], ['Vancouver', 49.28, -123.12], ['Montréal', 45.5, -73.57], ['Calgary', 51.05, -114.07]],
  au: [['Sydney', -33.87, 151.21], ['Melbourne', -37.81, 144.96], ['Brisbane', -27.47, 153.03], ['Perth', -31.95, 115.86]],
  sg: [['Downtown', 1.28, 103.85], ['Orchard', 1.3, 103.83], ['Jurong East', 1.33, 103.74], ['Tampines', 1.35, 103.94]],
  ko: [['서울', 37.57, 126.98], ['부산', 35.18, 129.08], ['인천', 37.46, 126.71], ['대구', 35.87, 128.6]],
  zh: [['臺北', 25.03, 121.56], ['臺中', 24.15, 120.67], ['高雄', 22.63, 120.3], ['臺南', 22.99, 120.21]],
  ja: [['東京', 35.68, 139.69], ['大阪', 34.69, 135.5], ['名古屋', 35.18, 136.91], ['福岡', 33.59, 130.4]] };
const ENDPOINTS = ['https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const SITES = 6, NEAR_M = 320, PER_KIND = 2, MAX_NEAR = 6;
const SOCK = { type2: 'Type 2', type2_cable: 'Type 2', type2_combo: 'CCS', chademo: 'CHAdeMO', tesla_supercharger: 'Tesla', tesla_supercharger_ccs: 'CCS', ccs: 'CCS', type1: 'Type 1', type1_combo: 'CCS1', schuko: 'Schuko', gb_dc: 'GB/T DC', gb_ac: 'GB/T AC', type3c: 'Type 3C' };
const DC = new Set(['CCS', 'CHAdeMO', 'Tesla', 'CCS1', 'GB/T DC']);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function overpass(q) {
  let last;
  for (let round = 0; round < 3; round++) {
    for (const ep of [...ENDPOINTS]) {
      try {
        const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'evpark-places/1.0 (https://evpark.si)' }, signal: AbortSignal.timeout(60000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const text = await r.text(); if (text[0] !== '{') throw new Error('busy'); // Overpass answers with an XML/HTML notice when it is rate limiting
        if (ENDPOINTS[0] !== ep) { ENDPOINTS.splice(ENDPOINTS.indexOf(ep), 1); ENDPOINTS.unshift(ep); } // stay on the endpoint that answers
        return JSON.parse(text).elements || [];
      } catch (e) { last = e; console.log('  ', ep.split('/')[2], String(e.message || e)); await sleep(3000); }
    }
    await sleep(20000 * (round + 1));
  }
  throw last;
}
const pos = e => e.lat != null ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : null;
function dist(a, b) { const R = 6371000, p = Math.PI / 180, x = (b[1] - a[1]) * p * Math.cos((a[0] + b[0]) * p / 2), y = (b[0] - a[0]) * p; return Math.sqrt(x * x + y * y) * R; }
function kw(v) { const m = String(v || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kw|kva|w)?/i); if (!m) return 0; let n = parseFloat(m[1]); if ((m[2] || '').toLowerCase() === 'w' || n > 1000) n /= 1000; return n > 0 && n <= 400 ? n : 0; }
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

export function site(e) {
  const t = e.tags || {}, p = pos(e); if (!p) return null;
  if (t.motorcar === 'no' || ((t.bicycle === 'yes' || t.scooter === 'yes' || t.motorcycle === 'yes') && t.motorcar !== 'yes')) return null;
  const so = {}; let top = Math.max(kw(t['charging_station:output']), kw(t.maxpower), kw(t.output));
  for (const k of Object.keys(t)) { const m = k.match(/^socket:([a-z0-9_]+)(:output)?$/); if (!m) continue;
    if (m[2]) top = Math.max(top, kw(t[k])); else { const n = parseInt(t[k], 10), label = SOCK[m[1]]; if (label && (n > 0 || t[k] === 'yes')) so[label] = (so[label] || 0) + (n > 0 ? n : 1); } }
  const list = Object.entries(so), dc = list.some(x => DC.has(x[0])) || top >= 50;
  const cap = parseInt(t.capacity, 10) || list.reduce((a, x) => a + x[1], 0) || 0;
  const op = clip(t.operator || t.brand || t.network || '', 40), street = clip([t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), 60);
  const n = clip(t.name || op || '', 60);
  return { n, op: op && op !== n ? op : '', a: street, la: +p[0].toFixed(5), lo: +p[1].toFixed(5), kw: Math.round(top), dc, cap, fee: t.fee === 'yes' ? 1 : t.fee === 'no' ? 0 : -1, h24: t.opening_hours === '24/7', so: list,
    score: (t.name ? 3 : 0) + (op ? 2 : 0) + (list.length ? 3 : 0) + (top ? 2 : 0) + Math.min(cap, 8) / 2 + (dc ? 1 : 0) + (street ? 1 : 0) };
}
function pick(all, centre) {
  const out = [], pool = all.filter(s => s.n).sort((a, b) => b.score - a.score || dist([a.la, a.lo], centre) - dist([b.la, b.lo], centre));
  for (const gap of [700, 250, 0]) for (const s of pool) { if (out.length >= SITES) break; if (out.includes(s)) continue;
    if (out.every(o => dist([o.la, o.lo], [s.la, s.lo]) >= gap && (gap || o.n !== s.n))) out.push(s); }
  return out;
}
function kind(t) {
  if (t.amenity === 'restaurant' || t.amenity === 'fast_food') return 'food'; if (t.amenity === 'cafe' || t.shop === 'bakery') return 'cafe';
  if (t.amenity === 'toilets') return 'wc'; if (t.leisure === 'playground') return 'kids'; if (t.tourism === 'hotel') return 'stay';
  if (t.shop) return 'shop'; if (t.tourism === 'museum') return 'museum'; if (t.amenity === 'cinema') return 'cinema'; if (t.amenity === 'pharmacy') return 'pharm'; return '';
}
function nearQuery(sites) {
  const f = '[~"^(amenity|leisure|tourism|shop)$"~"^(restaurant|cafe|fast_food|toilets|cinema|pharmacy|playground|hotel|museum|supermarket|mall|bakery)$"]';
  return '[out:json][timeout:60];(' + sites.map(s => 'nwr(around:' + NEAR_M + ',' + s.la + ',' + s.lo + ')' + f + ';').join('') + ');out center tags 600;';
}
function attach(sites, els) {
  for (const s of sites) {
    const rows = els.map(e => { const p = pos(e), k = kind(e.tags || {}); if (!p || !k) return null; const d = dist([s.la, s.lo], p); if (d > NEAR_M) return null;
      const n = clip((e.tags || {}).name || '', 44); if (!n && k !== 'wc' && k !== 'kids') return null; return { k, n, m: Math.max(1, Math.ceil(d * 1.3 / 80)), d }; }).filter(Boolean).sort((a, b) => a.d - b.d);
    const cnt = {}, seen = new Set(); s.near = [];
    for (const r of rows) { const key = r.k + '|' + r.n; if (seen.has(key) || (cnt[r.k] || 0) >= PER_KIND) continue; seen.add(key); cnt[r.k] = (cnt[r.k] || 0) + 1; s.near.push({ k: r.k, n: r.n, m: r.m }); if (s.near.length >= MAX_NEAR) break; }
    s.kinds = [...new Set(rows.map(r => r.k))];
  }
}

async function city(c) {
  const els = await overpass('[out:json][timeout:60];nwr["amenity"="charging_station"]["access"!~"^(private|no)$"](around:9000,' + c[1] + ',' + c[2] + ');out center tags 400;');
  const sites = pick(els.map(site).filter(Boolean), [c[1], c[2]]);
  if (sites.length) { await sleep(4000); attach(sites, await overpass(nearQuery(sites)).catch(e => { console.log('  near failed', String(e.message || e)); return []; })); }
  sites.forEach(s => { delete s.score; s.near = s.near || []; s.kinds = s.kinds || []; });
  return { n: c[0], la: c[1], lo: c[2], sites };
}
async function main() {
  mkdirSync('places', { recursive: true }); let ok = 0;
  const t0 = Date.now();
  const only = process.argv.slice(2).filter(l => CITIES[l]);
  for (const lang of only.length ? only : Object.keys(CITIES)) {
    if (Date.now() - t0 > 28 * 60000) { console.log('time budget used; remaining languages keep their previous data'); break; }
    const file = 'places/' + lang + '.json', prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, cities = [];
    for (let i = 0; i < CITIES[lang].length; i++) {
      try { const c = await city(CITIES[lang][i]); console.log(lang, c.n, c.sites.length, 'sites'); if (c.sites.length) ok++; cities.push(c.sites.length || !prev ? c : prev.cities[i]); }
      catch (e) { console.log('fail', lang, CITIES[lang][i][0], String(e.message || e)); cities.push(prev ? prev.cities[i] : { n: CITIES[lang][i][0], la: CITIES[lang][i][1], lo: CITIES[lang][i][2], sites: [] }); }
      await sleep(5000);
    }
    if (prev && JSON.stringify(prev.cities) === JSON.stringify(cities)) continue;
    writeFileSync(file, JSON.stringify({ updated: new Date().toISOString(), source: 'OpenStreetMap contributors (ODbL)', cities }));
  }
  if (!ok) console.log('no city could be fetched this time');
}
if (process.argv[1] && process.argv[1].endsWith('fetch-places.mjs')) main();

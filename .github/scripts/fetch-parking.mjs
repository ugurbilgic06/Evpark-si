// Live free spaces in off-street car parks, from open data that publishes them.
// de: ParkenDD (api.parkendd.de, OK Lab Dresden, licence per city source) and MobiData BW ParkAPI v3 (DL-DE-BY-2.0)
// nl: RDW Nationaal Parkeer Register, SPDP v2 (open data; each facility's dynamic feed is run by its operator)
// Writes <OUT>/park-<country>.json: {d, src:[...], n, p:[[lat, lon, free, total, name, updated ms, source index], ...]}
// Only car parks updated in the last 3 hours are kept. A country that fails keeps its previous file.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';

const UA = 'evpark-parking/1.0 (https://evpark.si; info@vardan.systems)';
const OUT = process.env.OUT || 'live', NLMAP = process.env.NLMAP || '/tmp/nlpark.json', FRESH = 3 * 3600e3;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function json(url, t = 60000) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(t) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.json();
}
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const ok = (la, lo) => isFinite(la) && isFinite(lo) && Math.abs(la) > .1 && Math.abs(lo) > .01;
// Germany only: ParkenDD also serves Swiss and Danish cities.
const inDE = (la, lo) => la >= 47.27 && la <= 55.06 && lo >= 5.87 && lo <= 15.04 && !(la < 47.81 && lo < 8.9);
// Pool of places per country; the same car park from two sources is kept once (closer than 80 m).
const P = {}, SRC = {};
function add(c, src, la, lo, free, total, name, t) {
  if (!ok(la, lo) || !(free >= 0) || !(Date.now() - t < FRESH) || t > Date.now() + 600e3) return;
  const list = P[c] = P[c] || [], si = (SRC[c] = SRC[c] || []).indexOf(src) > -1 ? SRC[c].indexOf(src) : SRC[c].push(src) - 1;
  if (list.some(x => Math.abs(x[0] - la) < .0008 && Math.abs(x[1] - lo) < .0012)) return;
  list.push([+la.toFixed(5), +lo.toFixed(5), Math.round(free), Math.round(total) || 0, clip(name, 48), t, si]);
}

async function parkendd() {
  const root = await json('https://api.parkendd.de/'), cities = root.cities || {};
  const ids = Object.keys(cities).filter(id => { const c = cities[id] || {}, k = c.coords || {}; return c.active_support !== false && (!k.lat || inDE(k.lat, k.lng)); });
  console.log('  parkendd cities', ids.length);
  for (const id of ids) {
    try { const j = await json('https://api.parkendd.de/' + encodeURIComponent(id)), t = Date.parse(String(j.last_updated || '').replace(/Z?$/, 'Z'));
      let n = 0; for (const l of j.lots || []) { const k = l.coords || {}; if (l.state === 'nodata' || l.state === 'closed' || !inDE(k.lat, k.lng)) continue;
        add('de', 'ParkenDD', k.lat, k.lng, +l.free, +l.total, l.name, t); n++; }
      console.log('   ', id, n, j.last_updated); }
    catch (e) { console.log('   ', id, String(e.message || e)); }
    await sleep(300);
  }
}
async function mobidata() {
  const j = await json('https://api.mobidata-bw.de/park-api/api/public/v3/parking-sites', 120000), items = j.items || j || [];
  let n = 0;
  for (const s of items) { const free = s.realtime_free_capacity, t = Date.parse(s.realtime_data_updated_at || '');
    if (free == null || !/CAR_PARK|UNDERGROUND|OFF_STREET|PARKING_LOT/i.test(s.type || '') || s.realtime_opening_status === 'CLOSED') continue;
    add('de', 'MobiData BW', +s.lat, +s.lon, +free, +(s.realtime_capacity || s.capacity), s.name, t); n++; }
  console.log('  mobidata', items.length, 'sites,', n, 'with live spaces');
}
// First point with latitude and longitude anywhere in a static SPDP record.
function where(o, d = 0) { if (!o || typeof o !== 'object' || d > 8) return null;
  const la = +(o.latitude ?? o.lat), lo = +(o.longitude ?? o.lon ?? o.lng); if (ok(la, lo)) return [la, lo];
  for (const v of Object.values(o)) { const r = where(v, d + 1); if (r) return r; } return null; }
async function rdw() {
  const idx = await json('https://npropendata.rdw.nl/parkingdata/v2/', 120000), list = (idx.ParkingFacilities || []).filter(f => f.dynamicDataUrl && !f.limitedAccess);
  const map = existsSync(NLMAP) ? JSON.parse(readFileSync(NLMAP, 'utf8')) : {};
  console.log('  rdw facilities with a dynamic feed', list.length, '· places known', Object.keys(map).length);
  let i = 0, got = 0;
  async function one(f) {
    try { let pos = map[f.identifier];
      if (!pos && f.staticDataUrl) { pos = where(await json(f.staticDataUrl, 20000)); if (pos) map[f.identifier] = pos; }
      if (!pos) return;
      const d = await json(f.dynamicDataUrl, 20000), st = ((d.parkingFacilityDynamicInformation || {}).facilityActualStatus) || {};
      if (st.open === false || st.vacantSpaces == null) return;
      const lu = +st.lastUpdated, t = lu > 1e12 ? lu : lu * 1000;
      add('nl', 'RDW NPR', pos[0], pos[1], +st.vacantSpaces, +st.parkingCapacity, (d.parkingFacilityDynamicInformation || {}).name || f.name, t); got++; }
    catch (e) {}
  }
  const workers = Array.from({ length: 12 }, async () => { while (i < list.length) await one(list[i++]); });
  await Promise.all(workers);
  writeFileSync(NLMAP, JSON.stringify(map));
  console.log('  rdw live', got);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  for (const [name, fn] of [['parkendd', parkendd], ['mobidata', mobidata], ['rdw', rdw]]) {
    try { await fn(); } catch (e) { console.log('::warning::' + name + ' failed: ' + String(e.message || e)); }
  }
  for (const c of Object.keys(P)) {
    if (P[c].length < 3) { console.log(c, 'only', P[c].length, 'car parks; previous file kept'); continue; }
    writeFileSync(OUT + '/park-' + c + '.json', JSON.stringify({ d: new Date().toISOString(), src: SRC[c], n: P[c].length, p: P[c] }));
    console.log(c, P[c].length, 'car parks with live spaces');
  }
}
main();

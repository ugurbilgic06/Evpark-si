// Free / busy / out of order, right now, for countries whose official open data carries it.
// fr: Base nationale des IRVE, dynamic part (transport.data.gouv.fr, Licence Ouverte 2.0), joined to the static part for places.
// nl: DOT-NL, NDW (the Dutch national access point), OCPI locations with EVSE status.
// Writes <out>/<lang>.json: {d, src, url, lic, n, p:[[lat, lon, free, busy, out, unknown, DC free, DC points], ...]}
// A country that fails keeps its previous file.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const UA = 'evpark-live/1.0 (https://evpark.si; info@vardan.systems)';
const OUT = process.env.OUT || 'live', FRMAP = process.env.FRMAP || '/tmp/frmap.json';
// How long a status stays believable: many feeds send only changes, so a free or broken charger can keep an old time;
// an "in use" older than half a day is almost surely a missed update.
const KEEP = { libre: 72 * 3600e3, hors_service: 72 * 3600e3, occupe: 12 * 3600e3, reserve: 12 * 3600e3 }, STALE = 6 * 3600e3;

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(600000) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return r;
}
function csv(s, sep) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const num = v => parseFloat(String(v || '').replace(',', '.'));

// Add one charge point to its place. st: 0 free, 1 busy, 2 out, 3 unknown.
function adder() {
  const by = new Map();
  return {
    add(la, lo, st, dc) { if (!isFinite(la) || !isFinite(lo) || Math.abs(la) < .1) return;
      const k = la.toFixed(5) + ',' + lo.toFixed(5); let p = by.get(k);
      if (!p) by.set(k, p = [+la.toFixed(5), +lo.toFixed(5), 0, 0, 0, 0, 0, 0]);
      p[2 + st]++; if (dc) { p[7]++; if (st === 0) p[6]++; } },
    list() { return [...by.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); }
  };
}

async function datagouv() {
  const j = await (await get('https://www.data.gouv.fr/api/1/datasets/685965d0ab901919e14a4a1b/')).json();
  const pick = s => (j.resources || []).filter(r => /csv/i.test(r.format || r.url) && new RegExp(s).test((r.schema && r.schema.name) || '')).sort((a, b) => (b.filesize || 0) - (a.filesize || 0))[0];
  return { stat: pick('irve-statique'), dyn: pick('irve-dynamique') };
}

async function fr() {
  const res = await datagouv(); if (!res.dyn) throw new Error('IRVE: no dynamic resource');
  // Places and power of each charge point; rebuilt once a day (the workflow caches this file).
  let map = existsSync(FRMAP) ? JSON.parse(readFileSync(FRMAP, 'utf8')) : null;
  if (!map) { if (!res.stat) throw new Error('IRVE: no static resource');
    console.log('  fr static', res.stat.url); const all = csv(await (await get(res.stat.url)).text(), ',');
    const H = all[0].map(c => c.trim()), cId = H.indexOf('id_pdc_itinerance'), cXY = H.indexOf('coordonneesXY'), cKw = H.indexOf('puissance_nominale');
    if (cId < 0 || cXY < 0) throw new Error('IRVE static: columns missing ' + H.join('|'));
    map = {};
    for (const r of all.slice(1)) { const m = String(r[cXY] || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/); if (!m || !r[cId]) continue;
      let k = num(r[cKw]); if (k > 1000) k /= 1000; map[r[cId].trim()] = [+(+m[2]).toFixed(5), +(+m[1]).toFixed(5), k >= 50 ? 1 : 0]; }
    writeFileSync(FRMAP, JSON.stringify(map)); console.log('  fr map', Object.keys(map).length); }
  console.log('  fr dynamic', res.dyn.url);
  const all = csv(await (await get(res.dyn.url)).text(), ','), H = all[0].map(c => c.trim());
  console.log('  fr columns', H.join('|'));
  const cId = H.indexOf('id_pdc_itinerance'), cEt = H.indexOf('etat_pdc'), cOc = H.indexOf('occupation_pdc'), cT = H.indexOf('horodatage');
  if (cId < 0 || cEt < 0 || cOc < 0) throw new Error('IRVE dynamic: columns missing');
  const now = Date.now(), A = adder(), seen = new Set(), tally = {}; let miss = 0;
  for (const r of all.slice(1)) { const id = String(r[cId] || '').trim(); if (!id || seen.has(id)) continue; seen.add(id);
    const at = map[id]; if (!at) { miss++; continue; }
    const et = String(r[cEt] || '').trim(), oc = String(r[cOc] || '').trim(), t = Date.parse(r[cT] || ''), fresh = isFinite(t) && now - t < (KEEP[et === 'hors_service' ? et : oc] || STALE);
    tally[et + '/' + oc + (fresh ? '' : ' old')] = (tally[et + '/' + oc + (fresh ? '' : ' old')] || 0) + 1;
    const st = !fresh ? 3 : et === 'hors_service' ? 2 : et === 'en_service' && oc === 'libre' ? 0 : et === 'en_service' && (oc === 'occupe' || oc === 'reserve') ? 1 : 3;
    A.add(at[0], at[1], st, at[2]); }
  console.log('  fr statuses', JSON.stringify(tally), 'not on the map', miss);
  return { src: 'transport.data.gouv.fr (IRVE dynamique)', url: 'https://transport.data.gouv.fr/datasets/base-nationale-des-irve-infrastructures-de-recharge-pour-vehicules-electriques', lic: 'Licence Ouverte 2.0', p: A.list() };
}

async function nl() {
  const r = await get('https://opendata.ndw.nu/charging_point_locations_ocpi.json.gz');
  const lm = Date.parse(r.headers.get('last-modified') || ''); console.log('  nl last-modified', r.headers.get('last-modified'));
  if (isFinite(lm) && Date.now() - lm > STALE) throw new Error('DOT-NL file is ' + Math.round((Date.now() - lm) / 3600e3) + ' h old');
  let buf = Buffer.from(await r.arrayBuffer()); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const j = JSON.parse(buf.toString('utf8')), locs = Array.isArray(j) ? j : j.data || [];
  console.log('  nl locations', locs.length);
  const A = adder(), tally = {};
  const S = { AVAILABLE: 0, CHARGING: 1, BLOCKED: 1, RESERVED: 1, OUTOFORDER: 2, INOPERATIVE: 2 };
  for (const l of locs) { const c = l.coordinates || {}, la = num(c.latitude), lo = num(c.longitude);
    for (const e of l.evses || []) { const s = String(e.status || 'UNKNOWN').toUpperCase(); tally[s] = (tally[s] || 0) + 1;
      if (s === 'REMOVED' || s === 'PLANNED') continue;
      const dc = (e.connectors || []).some(x => /DC/.test(x.power_type || '') || (x.max_electric_power || 0) >= 50000);
      A.add(la, lo, S[s] ?? 3, dc); } }
  console.log('  nl statuses', JSON.stringify(tally));
  return { src: 'NDW DOT-NL', url: 'https://docs.ndw.nu/en/faq/DOT-NL/', lic: 'Open data (AFIR)', p: A.list() };
}

const RUN = { fr, nl };
mkdirSync(OUT, { recursive: true });
let failed = 0;
for (const l of process.argv.slice(2)) {
  console.log(l);
  try { const o = await RUN[l](); o.p = o.p.filter(p => p[2] + p[3] + p[4] > 0); const known = o.p.reduce((a, p) => a + p[2] + p[3] + p[4], 0);
    if (o.p.length < 50 || known < 100) throw new Error('too few live points: ' + o.p.length + ' places, ' + known + ' known');
    writeFileSync(OUT + '/' + l + '.json', JSON.stringify({ d: new Date().toISOString(), src: o.src, url: o.url, lic: o.lic, n: o.p.length, p: o.p }));
    console.log('  wrote', o.p.length, 'places,', known, 'points with a status');
  } catch (e) { failed++; console.log('  FAILED, keeping the previous file:', e.message); }
}
process.exitCode = 0; if (failed) console.log(failed, 'country failed');

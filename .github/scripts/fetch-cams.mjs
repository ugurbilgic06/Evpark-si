// Fixed speed cameras per country, from OpenStreetMap (Overpass API). Writes cams/<lang>.json as {d, c:[[lat, lon, limit]]}.
// Data © OpenStreetMap contributors, ODbL. Germany and France are left out: showing camera positions to drivers is not allowed there.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';

const ISO = { tr: 'TR', en: 'GB', es: 'ES', it: 'IT', pt: 'PT', nl: 'NL', pl: 'PL', ru: 'RU', ar: 'AE', us: 'US', ca: 'CA', au: 'AU', sg: 'SG', ko: 'KR', zh: 'TW', ja: 'JP' };
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function overpass(q) {
  let last;
  for (let round = 0; round < 4; round++) {
    for (const ep of ENDPOINTS) {
      try {
        const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'evpark-cams/1.0 (https://evpark.si)' }, signal: AbortSignal.timeout(240000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const text = await r.text(); if (text[0] !== '{') throw new Error('busy');
        const j = JSON.parse(text); if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(j.remark.slice(0, 120));
        return j.elements || [];
      } catch (e) { last = e; console.log('  ', ep.split('/')[2], String(e.message || e)); await sleep(5000); }
    }
    await sleep(30000 * (round + 1));
  }
  throw last;
}

const l = process.argv[2], iso = ISO[l];
if (!iso) { console.log('no camera layer for', l); process.exit(0); }
const els = await overpass(`[out:json][timeout:180];area["ISO3166-1"="${iso}"][admin_level=2]->.a;node[highway=speed_camera](area.a);out;`);
const seen = new Set(), c = [];
for (const e of els) {
  if (e.lat == null) continue; const la = +e.lat.toFixed(5), lo = +e.lon.toFixed(5), k = la + ',' + lo; if (seen.has(k)) continue; seen.add(k);
  const m = String((e.tags || {}).maxspeed || '').match(/^(\d{1,3})\s*(mph)?/i);
  c.push([la, lo, m ? m[1] + (m[2] ? ' mph' : '') : '']);
}
const file = `cams/${l}.json`;
if (existsSync(file)) { const old = JSON.parse(readFileSync(file, 'utf8')).c.length; if (c.length < old * 0.7) { console.log(`${l}: ${c.length} < 70% of ${old}, keeping the old file`); process.exit(0); } }
mkdirSync('cams', { recursive: true });
writeFileSync(file, JSON.stringify({ d: new Date().toISOString(), c }));
console.log(`${l}: ${c.length} cameras`);

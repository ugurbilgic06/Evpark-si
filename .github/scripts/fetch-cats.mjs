// City guide categories around each guide city: museums, history, parks and malls from Wikidata; restaurants and cafés from OpenStreetMap (Overpass).
// Writes guide/cats-<lang>.json as {d, cities:[{n, la, lo, c:{food:[[name, lat, lon, detail]], cafe, museum, history, park, shop}}]}.
// Wikidata CC0; OpenStreetMap © contributors, ODbL. No ratings: places with more public detail come first.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const CITIES = JSON.parse(readFileSync(new URL('./cities.json', import.meta.url), 'utf8'));
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const PER = 12, sleep = ms => new Promise(r => setTimeout(r, ms));

async function overpass(q) {
  let last;
  for (let round = 0; round < 2; round++) {
    for (const ep of ENDPOINTS) {
      try {
        const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'evpark-guide/1.0 (https://evpark.si)' }, signal: AbortSignal.timeout(180000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const t = await r.text(); if (t[0] !== '{') throw new Error('busy');
        const j = JSON.parse(t); if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(j.remark.slice(0, 100));
        return j.elements || [];
      } catch (e) { last = e; console.log('  ', ep.split('/')[2], String(e.message || e)); await sleep(5000); }
    }
    await sleep(25000 * (round + 1));
  }
  throw last;
}
const HIST = '^(monument|castle|memorial|ruins|archaeological_site|fort|palace|city_gate|tower|church|mosque|aqueduct)$';
function cat(t) {
  if (t.amenity === 'restaurant') return 'food'; if (t.amenity === 'cafe') return 'cafe'; if (t.tourism === 'museum') return 'museum';
  if (t.historic && new RegExp(HIST).test(t.historic)) return 'history'; if (t.leisure === 'park') return 'park'; if (t.shop === 'mall') return 'shop'; return '';
}
const score = t => (t.wikidata ? 4 : 0) + (t.wikipedia ? 2 : 0) + (t.website || t['contact:website'] ? 1 : 0) + (t.opening_hours ? 1 : 0) + (t.cuisine ? .5 : 0) + (t.image || t.wikimedia_commons ? .5 : 0);
const km = (a, b) => Math.hypot((b[1] - a[1]) * 111 * Math.cos(a[0] * Math.PI / 180), (b[0] - a[0]) * 111);
const clip = (s, n) => { s = String(s || '').replace(/[;_]/g, ', ').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Museums, historic places, parks and malls: Wikidata, ranked by how many Wikipedias write about them (a fair stand-in for fame).
const WD = [['Q33506','museum'],['Q207694','museum'],['Q4989906','history'],['Q23413','history'],['Q16560','history'],['Q32815','history'],['Q839954','history'],['Q16970','history'],['Q22698','park'],['Q22746','park'],['Q11315','shop']];
async function wikidata(lang, la, lo) {
  const ln = { us: 'en', ca: 'en', au: 'en', sg: 'en', zh: 'zh-tw,zh-hant,zh' }[lang] || lang;
  const q = `SELECT ?item ?itemLabel ?loc ?k ?sl WHERE { SERVICE wikibase:around { ?item wdt:P625 ?loc. bd:serviceParam wikibase:center "Point(${lo} ${la})"^^geo:wktLiteral. bd:serviceParam wikibase:radius "8". }
 VALUES (?cls ?k) { ${WD.map(x => `(wd:${x[0]} "${x[1]}")`).join(' ')} } ?item wdt:P31 ?cls. ?item wikibase:sitelinks ?sl.
 SERVICE wikibase:label { bd:serviceParam wikibase:language "${ln},en". } } ORDER BY DESC(?sl) LIMIT 400`;
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { accept: 'application/sparql-results+json', 'user-agent': 'evpark-guide/1.0 (https://evpark.si)' }, signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).results.bindings; }
    catch (e) { console.log('   wikidata', String(e.message || e)); await sleep(15000 * (i + 1)); }
  }
  return null;
}
async function city(lang, [n, la, lo]) {
  const c = { food: [], cafe: [], museum: [], history: [], park: [], shop: [] }, seen = new Set();
  const wd = await wikidata(lang, la, lo);
  for (const b of wd || []) { const k = b.k.value, nm = b.itemLabel.value, m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.loc.value);
    if (!m || /^Q\d+$/.test(nm) || seen.has(k + '|' + nm) || c[k].length >= PER) continue; seen.add(k + '|' + nm); c[k].push([clip(nm, 60), +(+m[2]).toFixed(5), +(+m[1]).toFixed(5), '']); }
  // Restaurants and cafés: OpenStreetMap; if its servers are down, these two stay empty and the site hides them.
  try { await osm(lang, [n, la, lo], c, seen); } catch (e) { console.log('   osm', String(e.message || e)); }
  if (!wd && !c.food.length && !c.cafe.length) throw new Error('no source answered');
  return { n, la, lo, c };
}
async function osm(lang, [n, la, lo], c, seen) {
  const a = (r, f) => `nwr(around:${r},${la},${lo})${f}[name];`;
  const q = `[out:json][timeout:150];(${a(3000, '[amenity=restaurant]')}${a(3000, '[amenity=cafe]')});out center tags;`;
  const els = await overpass(q);
  const nm = t => t['name:' + (lang === 'zh' ? 'zh-Hant' : lang === 'us' || lang === 'ca' || lang === 'au' || lang === 'sg' ? 'en' : lang)] || t.name;
  const rows = els.map(e => { const t = e.tags || {}, k = cat(t), p = e.lat != null ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : null;
    return k && p ? { k, n: nm(t), p, s: score(t) - km([la, lo], p) / 4, d: clip(t.cuisine || t.historic || '', 40) } : null; }).filter(Boolean)
    .sort((x, y) => y.s - x.s);
  for (const r of rows) { const key = r.k + '|' + r.n; if (seen.has(key) || c[r.k].length >= PER) continue; seen.add(key); c[r.k].push([clip(r.n, 60), +r.p[0].toFixed(5), +r.p[1].toFixed(5), r.d]); }
}
const only = process.argv.slice(2).filter(l => CITIES[l]);
for (const lang of only.length ? only : Object.keys(CITIES)) {
  const file = `guide/cats-${lang}.json`, prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, cities = [];
  for (let i = 0; i < CITIES[lang].length; i++) {
    try { const r = await city(lang, CITIES[lang][i]); const tot = Object.values(r.c).reduce((s, x) => s + x.length, 0); console.log(lang, r.n, tot, 'places'); const old = prev && prev.cities[i]; if (old) for (const k of Object.keys(r.c)) if (!r.c[k].length && old.c[k] && old.c[k].length) r.c[k] = old.c[k]; cities.push(tot || !old ? r : old); }
    catch (e) { console.log(lang, CITIES[lang][i][0], 'failed:', String(e.message || e)); if (prev && prev.cities[i]) cities.push(prev.cities[i]); }
    await sleep(4000);
  }
  if (cities.length) writeFileSync(file, JSON.stringify({ d: new Date().toISOString(), cities }));
}

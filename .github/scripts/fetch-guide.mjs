// City guide: the best-known sights in each city, in the page's language.
// Places: OpenStreetMap (ODbL). Fame: number of Wikipedia language editions (Wikidata).
// Text and picture: the Wikipedia article summary in that language (CC BY-SA), linked to its article.
// Writes guide/<lang>.json: {updated, cities:[{n, sights:[{n, k, la, lo, x, img, w}]}]}
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';

const UA = 'evpark-guide/1.0 (https://evpark.si; info@vardan.systems)';
const CITIES = JSON.parse(readFileSync(new URL('./cities.json', import.meta.url), 'utf8'));
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const PER_CITY = 8, RADIUS = 7000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); return c.slice(0, c.lastIndexOf(' ')) + '…'; };
// Whole sentences up to n characters. "I." or "St." in the middle of a sentence is not an end.
function story(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); let end = 0;
  for (const m of s.matchAll(/[.!?。](?=\s|$)/g)) { const w = s.slice(0, m.index).split(' ').pop();
    if (w.length < 3 || /^[IVXLC]+$/.test(w) || /^(St|Dr|Mr|Mrs|vs|ca|yy|MÖ|MS|ul|pl|św|bl|nr|ok|tzw|ap|av|Av|Pr|Bd)$/.test(w)) continue;
    if (m.index + 1 > n) break; end = m.index + 1; }
  return end ? s.slice(0, end) : clip(s, n); }

async function json(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(90000) });
  if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
}
async function overpass(q) {
  let last;
  for (let round = 0; round < 3; round++) for (const ep of [...ENDPOINTS]) {
    try { const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA }, signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); const t = await r.text(); if (t[0] !== '{') throw new Error('busy');
      if (ENDPOINTS[0] !== ep) { ENDPOINTS.splice(ENDPOINTS.indexOf(ep), 1); ENDPOINTS.unshift(ep); }
      return JSON.parse(t).elements || []; }
    catch (e) { last = e; console.log('  ', ep.split('/')[2], String(e.message || e)); await sleep(4000); }
    await sleep(20000 * (round + 1)); }
  throw last;
}
function kindOf(t) {
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
  if (t.tourism === 'viewpoint') return 'view'; if (t.tourism === 'zoo' || t.tourism === 'aquarium' || t.tourism === 'theme_park') return 'family';
  if (t.historic || t.building === 'mosque' || t.building === 'church' || t.building === 'cathedral' || t.amenity === 'place_of_worship') return 'history';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'park'; return 'sight';
}
// Events are not sights. Without this, a memorial linked to its event showed "September 11 attacks" with a photo of the burning towers.
// occurrence, planned event, historical event, terrorist attack, suicide attack, aircraft hijacking, hostage taking, massacre, mass murder,
// mass shooting, school shooting, battle, siege, war, conflict, military campaign, military operation, offensive, rebellion, disaster,
// natural disaster, earthquake, political crisis
const EVENT = new Set(['Q1190554', 'Q1656682', 'Q13418847', 'Q2223653', 'Q217327', 'Q898712', 'Q1371150', 'Q3199915', 'Q750215',
  'Q21480300', 'Q473853', 'Q178561', 'Q188055', 'Q198', 'Q180684', 'Q831663', 'Q645883', 'Q2001676', 'Q124734', 'Q3839081',
  'Q8065', 'Q7944', 'Q3002772']);
const EVENT_WORDS = /\b(attacks?|massacres?|shootings?|bombings?|terroris[mt]|genocide|pogrom|battle|war|siege|invasion|disaster|earthquake|explosion|assassination|hijacking|riots?|mass murder|killings?)\b/i;
const PLACE_WORDS = /\b(museum|memorial|monument|park|garden|cemetery|square|building|church|cathedral|mosque|temple|castle|fort|tower|bridge|site|statue)\b/i;
const WIKI = { us: 'en', ca: 'en', au: 'en', sg: 'en' }; // countries of the English site read the English Wikipedia
async function city(site, c) {
  const lang = WIKI[site] || site;
  const els = await overpass('[out:json][timeout:90];(' +
    'nwr["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"]["wikidata"](around:' + RADIUS + ',' + c[1] + ',' + c[2] + ');' +
    'nwr["historic"~"^(castle|monument|palace|fort|city_gate|archaeological_site|ruins)$"]["wikidata"](around:' + RADIUS + ',' + c[1] + ',' + c[2] + ');' +
    'nwr["leisure"~"^(park|garden)$"]["wikidata"]["name"](around:' + RADIUS + ',' + c[1] + ',' + c[2] + ');' +
    ');out center tags 400;');
  const byQ = new Map();
  for (const e of els) { const t = e.tags || {}, q = t.wikidata; if (!/^Q\d+$/.test(q || '') || byQ.has(q)) continue;
    const la = e.lat ?? (e.center && e.center.lat), lo = e.lon ?? (e.center && e.center.lon); if (la == null) continue;
    byQ.set(q, { q, k: kindOf(t), la: +la.toFixed(5), lo: +lo.toFixed(5), name: t['name:' + lang] || t.name || '' }); }
  const ids = [...byQ.keys()], fame = new Map();
  const claim = (ent, p) => ((ent.claims || {})[p] || []).map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
  for (let i = 0; i < ids.length; i += 20) {
    const j = await json('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks|claims|descriptions&languages=en&ids=' + ids.slice(i, i + 20).join('|'));
    for (const [q, ent] of Object.entries(j.entities || {})) { const sl = ent.sitelinks || {};
      if (claim(ent, 'P31').some(v => v.id === 'Q5' || v.id === 'Q4167410' || EVENT.has(v.id))) continue; // people, disambiguation pages and events are not places
      const desc = ((ent.descriptions || {}).en || {}).value || '';
      if (EVENT_WORDS.test(desc) && !PLACE_WORDS.test(desc)) continue; // a memorial in OpenStreetMap can link to the attack or massacre itself
      const img = claim(ent, 'P18').find(v => typeof v === 'string' && /\.(jpe?g|png|webp)$/i.test(v)) || '';
      fame.set(q, { img, n: Object.keys(sl).filter(k => /wiki$/.test(k) && !/commons|species|wikiquote|wikivoyage/.test(k)).length, title: sl[lang + 'wiki'] && sl[lang + 'wiki'].title }); }
    await sleep(500); }
  const ranked = [...byQ.values()].filter(s => fame.get(s.q) && fame.get(s.q).title).sort((a, b) => fame.get(b.q).n - fame.get(a.q).n);
  const out = [];
  for (const s of ranked) { if (out.length >= PER_CITY) break;
    if (out.some(o => Math.abs(o.la - s.la) < .0008 && Math.abs(o.lo - s.lo) < .0008)) continue;
    const title = fame.get(s.q).title;
    try { const w = await json('https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), lang === 'zh' ? { headers: { 'accept-language': 'zh-TW' } } : {});
      if (w.type === 'disambiguation' || !w.extract) continue;
      const file = fame.get(s.q).img;
      out.push({ n: clip(w.title || s.name || title, 60), k: s.k, la: s.la, lo: s.lo, x: story(w.extract, 240),
        img: file ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file) + '?width=640' : '',
        ph: file ? 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_')) : '', w: (w.content_urls && w.content_urls.desktop && w.content_urls.desktop.page) || '' }); }
    catch (e) { console.log('   summary', title, String(e.message || e)); }
    await sleep(250); }
  return { n: c[0], la: c[1], lo: c[2], sights: out };
}
async function main() {
  mkdirSync('guide', { recursive: true });
  const only = process.argv.slice(2).filter(l => CITIES[l]);
  for (const lang of only.length ? only : Object.keys(CITIES)) {
    const file = 'guide/' + lang + '.json', prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, cities = [];
    for (let i = 0; i < CITIES[lang].length; i++) {
      try { const c = await city(lang, CITIES[lang][i]); console.log(lang, c.n, c.sights.length, 'sights'); cities.push(c.sights.length || !prev ? c : prev.cities[i]); }
      catch (e) { console.log('fail', lang, CITIES[lang][i][0], String(e.message || e)); cities.push(prev ? prev.cities[i] : { n: CITIES[lang][i][0], la: CITIES[lang][i][1], lo: CITIES[lang][i][2], sights: [] }); }
      await sleep(4000); }
    if (prev && JSON.stringify(prev.cities) === JSON.stringify(cities)) continue;
    writeFileSync(file, JSON.stringify({ updated: new Date().toISOString(), source: 'OpenStreetMap contributors (ODbL), Wikipedia (CC BY-SA 4.0)', cities }));
  }
}
main();

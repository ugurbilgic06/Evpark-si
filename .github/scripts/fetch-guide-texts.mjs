// The city guide in the reader's language. guide/<country>.json holds each sight's name and story in the country's own language; whoever
// reads Turkish in Amsterdam gets them here from the Turkish Wikipedia and, where that has no article, from the English one.
// Text: the Wikipedia article summary (CC BY-SA), linked to its article. Asks no map server, so it is quick and runs right after fetch-guide.mjs.
// Writes guide/t/<country>-<language>.json: {updated, s:{<last part of the sight's own article address>: [name, story, article address]}}
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { LANGS, OWN, article, clip, json, sleep } from './wiki.mjs';

const part = url => String(url || '').split('/wiki/')[1] || '';
// Without the note that only tells two articles apart: "Dam (Amsterdam)" stands under Amsterdam anyway
const plain = s => clip(String(s || '').replace(/\s*[(（][^()（）]*[)）]\s*$/, '') || s, 60);

async function country(c) {
  const own = OWN[c] || c, guide = JSON.parse(readFileSync('guide/' + c + '.json', 'utf8'));
  const keys = [...new Set(guide.cities.flatMap(x => x.sights.map(s => part(s.w))).filter(Boolean))], title = k => decodeURIComponent(k).replace(/_/g, ' '), item = new Map();
  for (let i = 0; i < keys.length; i += 40) {
    const j = await json('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks|labels&languages=' + [...LANGS, 'zh-hant', 'zh-tw'].join('|') + '&sites=' + own + 'wiki&titles=' + encodeURIComponent(keys.slice(i, i + 40).map(title).join('|')));
    for (const e of Object.values(j.entities || {})) { const t = ((e.sitelinks || {})[own + 'wiki'] || {}).title; if (t) item.set(t, e); }
    await sleep(300); }
  const link = (k, l) => { const e = item.get(title(k)); return e && (e.sitelinks[l + 'wiki'] || {}).title; };
  const label = (k, l) => { const b = (item.get(title(k)) || {}).labels || {}, v = l === 'zh' ? b['zh-tw'] || b['zh-hant'] || b.zh : b[l]; return v && v.value; };
  const english = new Map(), read = async (l, t) => { try { return await article(l, t); } catch (e) { console.log('   ', l, t, String(e.message || e)); return undefined; } finally { await sleep(60); } };
  if (own !== 'en') for (const k of keys) if (link(k, 'en')) english.set(k, await read('en', link(k, 'en')));
  for (const l of LANGS) { if (l === own) continue;
    const file = 'guide/t/' + c + '-' + l + '.json', prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { s: {} }, s = {}; let mine = 0;
    for (const k of keys) {
      const a = l === 'en' ? english.get(k) : link(k, l) ? await read(l, link(k, l)) : null;
      if (a) { s[k] = [plain(a.title), a.text, a.url]; mine++; continue; }
      if (a === undefined && prev.s[k]) { s[k] = prev.s[k]; continue; } // no answer this time: what we had stays
      const e = english.get(k), n = label(k, l) || (e && e.title) || label(k, 'en');
      if (e) s[k] = [plain(n), e.text, e.url]; else if (n) s[k] = [plain(n), '', '']; }
    console.log(c, l, keys.length, 'sights,', mine, 'articles in this language');
    if (!Object.keys(s).length || JSON.stringify(prev.s) === JSON.stringify(s)) continue;
    writeFileSync(file, JSON.stringify({ updated: new Date().toISOString(), s })); }
}
mkdirSync('guide/t', { recursive: true });
for (const c of process.argv.slice(2)) if (existsSync('guide/' + c + '.json')) await country(c).catch(e => { console.log('fail', c, String(e.message || e)); });

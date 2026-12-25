// Every public charging station per country, from the most official open source available.
// tr: EPDK Şarj@TR (official, no key, about one full download per day allowed)
// de: Bundesnetzagentur Ladesäulenregister (official, CC BY 4.0)
// fr: Base nationale des IRVE, data.gouv.fr (official, Licence Ouverte 2.0)
// nl: DOT-NL, NDW national access point (official, open under AFIR)
// en: the open data of MFG EV Power, char.gy and Clenergy EV (OCPI, Public Charge Point Regulations 2023), OpenStreetMap for the others
// us, ca: Alternative Fuels Data Center API at developer.nlr.gov (U.S. DOE; covers the US and Canada; key in NREL_API_KEY, DEMO_KEY otherwise),
//         OpenStreetMap when it does not answer.
// others: OpenStreetMap (ODbL), the whole country.
// Writes stations/<lang>.json: {d, src, url, lic, n, ops:[...], s:[[lat, lon, top kW, points, opIndex, name, DC points, top AC kW, pay?], ...], pay?}
// pay (only where the source says it): 1 = a bank card can be used at the charger (reader or contactless), 2 = it can be paid
// without an app or a charge card in another way (QR code or website, cash, free). File-level pay: 2 = the source says yes and no
// (Germany, France: a filter is fair), 1 = the source only marks some stations (Netherlands, US: a badge only).
// On any failure the previous file is kept.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import https from 'node:https';

const UA = 'evpark-stations/1.0 (https://evpark.si; info@vardan.systems)';
const OSM = { en: 'GB', es: 'ES', it: 'IT', pt: 'PT', nl: 'NL', pl: 'PL', ru: 'RU', ar: 'AE', us: 'US', ca: 'CA', au: 'AU', sg: 'SG', ko: 'KR', zh: 'TW', ja: 'JP',
  be: 'BE', lu: 'LU', at: 'AT', ch: 'CH', dk: 'DK' }; // the last five: countries that trips from our markets run through, not markets themselves
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
function kw(v, most = 1000) { const m = String(v || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kw|kva|w)?/i); if (!m) return 0; let n = parseFloat(m[1]); if ((m[2] || '').toLowerCase() === 'w' || (!m[2] && n > 1000)) n /= 1000; return n > 0 && n <= most ? n : 0; }

async function get(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(opt.timeout || 300000) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return r;
}
// Line by line: a few bad bytes in one row must not turn the whole file into "Ã©" text.
function text(buf) {
  const ok = new TextDecoder('utf-8', { fatal: true }), w = new TextDecoder('windows-1252'), out = [];
  let a = 0;
  for (let i = 0; i <= buf.length; i++) if (i === buf.length || buf[i] === 10) {
    const line = buf.subarray(a, i); try { out.push(ok.decode(line)); } catch (e) { out.push(w.decode(line)); } a = i + 1; }
  return out.join('\n');
}
// Repairs text that was UTF-8 read as Windows-1252 at the source ("PhocÃ©ens" -> "Phocéens").
const CP = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
// ... or read as Mac Roman ("R√©publique" -> "République").
const MAC = { '©': 'é', '®': 'è', '™': 'ê', '´': 'ë', '†': 'à', '¢': 'â', '\u00a0': 'à', 'ß': 'ç', 'Æ': 'î', 'Ø': 'ï', '¥': 'ô', 'π': 'ù', '∫': 'ú', 'ª': 'û', 'º': 'ü', '¶': 'ö' };
function unmoji(s) {
  s = String(s || '').replace(/√(.)/gu, (m, c) => MAC[c] || m).replace(/Ã(?=\s)/g, 'à').replace(/^Â\s+/, ''); if (!/[ÃÂ]/.test(s)) return s;
  const b = []; for (const ch of s) { const c = ch.codePointAt(0); if (c < 256) b.push(c); else if (CP[c]) b.push(CP[c]); else return s; }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(b)); } catch (e) { return s; }
}
// RFC 4180 CSV with a chosen separator; quoted fields may hold separators and line breaks.
function csv(s, sep) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const num = v => parseFloat(String(v || '').replace(',', '.'));
const okPos = (la, lo) => isFinite(la) && isFinite(lo) && Math.abs(la) > .1 && Math.abs(lo) > .01 && Math.abs(la) < 90 && Math.abs(lo) < 180;

// ---------- Which country a place is in. ----------
// Geofabrik's country files reach some kilometres over the border (Poland's had 84 stations of Görlitz, Zittau and Schwedt, which stood in
// Germany's file too), and the registers hold places abroad and slips of the pen: a station of Toulouse off Africa, one of Oregon in Canada.
// Left out is who stands in another country that has a file of its own, more than 300 m over the border, or 20 km from its own country.
// A neighbour without a file (Czechia, Ireland, San Marino) keeps its places near the border: no other list has them.
let LINES;
function abroad(lang) {
  if (LINES === undefined) { const f = '.github/scripts/borders.json'; LINES = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; if (LINES) for (const k in LINES) LINES[k] = LINES[k].map(l => { let w = 1e9, s = 1e9, e = -1e9, n = -1e9; for (let i = 0; i < l.length; i += 2) { w = Math.min(w, l[i]); e = Math.max(e, l[i]); s = Math.min(s, l[i + 1]); n = Math.max(n, l[i + 1]); } return { l, w, s, e, n }; }); }
  if (!LINES || !LINES[lang]) return () => '';
  const inside = (k, x, y) => LINES[k].some(({ l, w, s, e, n }) => { if (x < w || x > e || y < s || y > n) return false; let c = false; for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) if (l[i + 1] > y !== l[j + 1] > y && x < (l[j] - l[i]) * (y - l[i + 1]) / (l[j + 1] - l[i + 1]) + l[i]) c = !c; return c; });
  const km = (k, x, y) => { const kx = .1112 * Math.cos(y * Math.PI / 180000), ky = .1112; let best = 1e9; for (const { l, w, s, e, n } of LINES[k]) { if (Math.max((w - x) * kx, (x - e) * kx, (s - y) * ky, (y - n) * ky) > best) continue;
    for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) { const x1 = (l[j] - x) * kx, y1 = (l[j + 1] - y) * ky, dx = (l[i] - x) * kx - x1, dy = (l[i + 1] - y) * ky - y1, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / q)) : 0; best = Math.min(best, Math.hypot(x1 + t * dx, y1 + t * dy)); } } return best; };
  return (la, lo) => { const x = lo * 1000, y = la * 1000; if (inside(lang, x, y)) return ''; const d = km(lang, x, y); if (d <= .3) return ''; const k = Object.keys(LINES).find(o => o !== lang && inside(o, x, y)); return k || (d > 20 ? 'far' : ''); };
}
// The Antilles, Guyane, La Réunion, Mayotte, New Caledonia, Polynesia, Saint-Pierre: France, but not in its outline
const oversea = (a, o) => [[14, 18.6, -63.5, -60.5], [2, 6, -55, -51], [-21.6, -20.7, 55, 56], [-13.2, -12.5, 44.9, 45.4], [-23, -19, 163, 169], [-28, -7, -155, -134], [46.5, 47.3, -56.6, -56]].some(b => a > b[0] && a < b[1] && o > b[2] && o < b[3]);
function atHome(lang, d) { const f = abroad(lang), out = new Map(), s = d.s.filter(r => { if (lang === 'fr' ? oversea(r[0], r[1]) : lang === 'us' && r[0] < 19 && r[1] > -68) return true; // and Puerto Rico
    const k = f(r[0], r[1]); if (k) (out.get(k) || out.set(k, []).get(k)).push(r[5] + ' ' + r[0] + ',' + r[1]); return !k; });
  if (out.size) console.log('  ' + lang + ' abroad', [...out].map(([k, v]) => k + ' ' + v.length + ': ' + v.slice(0, 6).join(' | ')).join(' // '));
  if (s.length < d.s.length * .9) { console.log('  ' + lang + ' abroad: too many, all stay'); return d; } d.s = s; return d; }

// ---------- Names: what a driver reads in a list. Where the source gives a company or a code instead of a name, the street and the town say more. ----------
const tidy = s => String(s || '').replace(/[\s_]+/g, ' ').replace(/ \|(?=,)| (?=[,;])/g, '').replace(/,{2,}/g, ',').trim(), words = s => tidy(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// "Vattenfall Smarter Living GmbH", "Mercedes-Benz AG - Niederlassung Hamburg", "ubitricity Gesellschaft für ...": the words before the company form
const FORM = /,?\s+(?:g?GmbH|GMBH|gmbh|mbH|SASU?|SARL|EURL|AG|SE|KG|KGaA|OHG|GbR|UG|Ltd\.?|Limited|eG|eK|AöR|e\.\s?[GKV]\.|&\s*Co\.?\s*KG|(?:Aktieng|G)esellschaft(?: für)?|Anstalt des|B\.?V\.?|N\.?V\.?|S\.?r\.?l\.?|S\.?p\.?A\.?)(?=$|[\s,.&+/-]).*$/;
const firm = s => { s = tidy(s).replace(/(\p{L})- (?=\p{Lu})/gu, '$1-'); const t = s.replace(FORM, '').replace(/(..)\s+(?:Deutschland|Germany|France|Nederland|Netherlands|Benelux)$/i, '$1'); return t.length > 2 ? t : s; };
// A code ("Ecotap 744", "LFR3606EVCP02", "Freshmile France/GMKXTSAABQ", "OST23P0005_0122_1", "LP 3 DAE-NL-2000010"), only the operator again, or only the word for a charger
const CODE = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-|[A-Z]{2}\*|[^/]+\/(?:[A-Z0-9*-]{5,}|[0-9a-f-]{8,})$)/;
const PLAIN = /^(?:laad\p{L}+|oplaad\p{L}+|lader|locatie|location|station|ladestation|charger|charging|borne|bornes|recharge|parking|parkeerplaats)$/u;
const isCode = (n, op) => { const o = new Set(words(op)); return CODE.test(n) || (o.has(words(n)[0]) && firm(n) !== tidy(n)) || !(tidy(n).match(/[\p{L}\p{N}]+/gu) || []).some(w => /^\p{L}{3,}$/u.test(w) && (w.length > 3 || /\p{Ll}/u.test(w)) && !o.has(w.toLowerCase()) && !PLAIN.test(w.toLowerCase())); };
const up = s => s.replace(/^\p{Ll}/u, c => c.toUpperCase());
// Mostly capitals ("RELAIS LAGARDE CLERMONT-FERRAND") -> normal case
const ABBR = /^(?:[IVX]{2,}|ZA|ZI|ZAC|ZAE|RD|RN|TGV|SNCF|CNPE|PMR|DC|AC|SS|EDF|BMW|CHU|HLM|CCI|KFC|SDEY|NS|BV|OV)$/, SMALL = /^(?:DE|DU|DES|LA|LE|LES|ET|EN|AU|AUX|SUR|SOUS|LÈS|VAN|HET|AAN)$/;
const low = s => /[\u3040-\u9fff\uac00-\ud7af]/.test(s) || (s.match(/\p{Lu}/gu) || []).length <= (s.match(/\p{Ll}/gu) || []).length ? s : up(s.replace(/\p{Lu}{2,}(?![\p{Lu}\d])/gu, (w, i) => ABBR.test(w) ? w : i && SMALL.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()));
// The street with the town behind it, once
const inTown = (st, t) => up(!/[\p{L}\p{N}]/u.test(st) || st.toLowerCase() === t.toLowerCase() ? t : t && !(' ' + words(st).join(' ') + ' ').includes(' ' + words(t).join(' ') + ' ') ? st + ', ' + up(t) : st);
// "2 Mallorcastraat" -> "Mallorcastraat 2" (Germany and the Netherlands write the number behind the street); a house number 0 or "-" means none, and 45333 is a date that a spreadsheet made of "2-10"
const place = (street, no, town) => { const st = low(tidy(street).replace(/[,;\s]+$/, '')).replace(/^(\d+\s?[a-z]?)\s+(\D.*)$/i, '$2 $1'), h = tidy(no).replace(/^\d{5}$/, '');
  return inTown(st + (st && /[1-9a-z]/i.test(h) && !(' ' + st).endsWith(' ' + h) ? ' ' + h : ''), low(tidy(town))); };
// The better name of a row: its own (n), or its address (at) where the own one is a code, only a part of the address ("Norbartlaan", "Den Haag"),
// or shared by several addresses ("Gemeente Rotterdam - Openbare grond"). The address of a fast charger has a short operator name in
// front, because the list and the plan of a route show the name alone: "EnBW mobility+, Butzweilerstraße 49, Köln".
// An address given for places far apart is the company's office, not the station's.
const named = rows => { const m = new Map(), wide = new Map(), all = s => ' ' + words(s).join(' ') + ' ', addr = r => (r.kw >= 50 && r.op && r.op.length < 21 && !all(r.at).includes(' ' + words(r.op)[0] + ' ') ? r.op + ', ' : '') + r.at;
  for (const r of rows) if (r.at) (wide.get(r.at) || wide.set(r.at, new Set()).get(r.at)).add(Math.round(r.la * 10) + ',' + Math.round(r.lo * 10));
  for (const r of rows) if (r.at && r.at.includes(',') && wide.get(r.at).size > 4) r.at = '';
  for (const r of rows) { const code = isCode(r.n, r.op); r.n = up(low(tidy(r.n))); if (!/\p{L}{3}/u.test(r.at || '')) { r.at = ''; if (code) r.n = ''; continue; }
    if (code || all(r.at).includes(all(r.n))) r.n = addr(r); else (m.get(r.n) || m.set(r.n, new Set()).get(r.n)).add(r.at); }
  for (const r of rows) if (r.at && m.has(r.n) && m.get(r.n).size > 3) r.n = addr(r); return rows; };

// Names in capitals, as a third of Turkey's and more than half of America's are, are hard to read in a list: "PALEMON OTEL" -> "Palemon Otel".
// The names written normally in the same list tell which words stay as they are (AVM, OSB, UCLA) and how a capital I is meant in Turkish
// ("CITY" -> "City", "IHLAMUR" -> "Ihlamur"); a word without a vowel (GSM, BP) or with a digit stays.
function calm(list, lang) {
  const letters = s => s.replace(/[^\p{L}]/gu, ''), loc = lang === 'tr' ? 'tr' : 'en', shout = n => { const l = letters(n); return l.length > 4 && l === l.toLocaleUpperCase(loc) && l !== l.toLocaleLowerCase(loc); };
  const loud = list.filter(v => shout(v.n)), seen = new Map(), at = w => seen.get(w) || 0, W = /\p{L}[\p{L}'’]*/gu; if (loud.length < 20) return;
  const quiet = new Set(loud); for (const v of list) if (!quiet.has(v)) for (const w of v.n.match(W) || []) seen.set(w, at(w) + 1);
  const cap = w => w[0].toLocaleUpperCase(loc) + w.slice(1);
  for (const v of loud) v.n = v.n.replace(/[\p{L}\p{N}'’]+/gu, (w, i) => { if (/\d|^[IVX]{2,}$/.test(w) || w.length < 2) return w;
    const a = w[0] + w.slice(1).toLocaleLowerCase(loc), b = w[0] + w.slice(1).replace(/I/g, 'i').toLocaleLowerCase(loc), forms = [a, b].map(x => at(x) + at(x.toLocaleLowerCase(loc))), best = forms[1] > forms[0] ? 1 : 0;
    if (at(w) > forms[best] || (!forms[best] && !/[AEIİOÖUÜY]/.test(w))) return w;
    return i && /^(?:VE|İLE|OF|THE|AND|AT)$/.test(w) ? w.toLocaleLowerCase(loc) : cap([a, b][best]); }); }

// America's register names every device: "Adobe San Jose WT5 #1", "#2", "#3", "CCSCW DCFC 4", so all five rows of "near me" were one car park.
// The site is what stands before the device; two names of one site give what they share ("Adobe San Jose WT5").
const DEVICE = /(?:[\s,_/#(-]+(?:#?\d{1,3}[a-z]?|[a-z]\d{0,2}|no\.?|l[123]|dc(?:fc)?\d*|ac\d*|evse\d*|evcs?\d*|cp[ef]?\d*|ct\d*|cs\d*|ev|stations?|stn|sta|units?|chargers?|charging|ports?|pole|space|stall|level|lvl|left|right|handicap|ada|restricted)\)?)+$/i;
const TAIL = /[\s,_/#(-]+(?:(?:ev\s+)?charging\s+stations?|ev\s+stations?|ev|evse|evcs?|dc(?:fc)?|l[123]|cp[ef]|units?|chargers?|level|lvl|no\.?|b(?:ui)?ldg?(?:ing)?|#)?$/i;
const stem = n => n.replace(DEVICE, '').toLowerCase();
const COMMON = /^(?:the|city|city of|county|town|town of|village|university|hotel|north|south|east|west|main|new|public|visitor|guest|employee|building|bldg|parking|parking (?:garage|lot|level|deck)|garage|deck|lot|level|floor|charging|chargers?|stations?|tower|phase|site|zone)$/i;
function siteName(names, op) {
  const a = names[0]; let best = '';
  for (const b of names.slice(1)) { let i = 0; while (i < a.length && a[i] === b[i]) i++; let p = a.slice(0, i); const cut = x => x !== undefined && /[\p{L}\p{N}]/u.test(x);
    if (cut(a[i]) && cut(a[i - 1]) || cut(b[i]) && cut(b[i - 1])) p = p.replace(/[\p{L}\p{N}]+$/u, '');
    for (let q; (q = p.replace(TAIL, '')) !== p;) p = q; if (p.length > best.length && /\p{L}{3}/u.test(p) && p.toLowerCase() !== op.toLowerCase()) best = p; }
  return best.length > 3 && !COMMON.test(best) ? best : a;
}

// The registers list every device: "Ludwigstr. 6, Köln" stood in the list three times. For a driver the chargers of one operator with
// the same name or address, up to 150 m apart, are one station; without a name only what stands within 40 m. The strongest charger gives
// the place and the name. In America, where every device has a name of its own, one operator within 60 m is one station.
// "Talstraße 97" and "Talstr. 97" are one name, as are "Cc Equinocio" and "Cc. Equinocio"; Turkey's operators number their devices ("Shell Yeniköy-1", "-2", "... AC").
const spelt = (n, lang) => { let t = n.toLowerCase().replace(/i\u0307/g, 'i').replace(/stra(?:ß|ss)e(?![\p{L}])|str\./gu, 'str '); if (lang === 'tr') { const u = t.replace(/(?:[\s,_/#(–-]+(?:\d{1,2}|\d+\s?kw|ac|dc)\)?)+$/, ''); if (/\p{L}{3}/u.test(u)) t = u; } return words(t).join(' ') || t; };
function oneSite(list, america, lang) {
  const cell = new Map(), out = [], f = x => Math.floor(x * 500), nm = v => v.n && v.n !== v.op ? v.key ??= spelt(v.n, lang) : '', far = (a, b) => Math.hypot((a.la - b.la) * 111200, (a.lo - b.lo) * 111200 * Math.cos(a.la * Math.PI / 180));
  for (const v of [...list].sort((a, b) => b.kw - a.kw || b.p - a.p)) { let to = null; const w = Math.ceil(1 / Math.max(.2, Math.cos(v.la * Math.PI / 180)));
    for (let i = -1; i < 2 && !to; i++) for (let j = -w; j <= w && !to; j++) for (const g of cell.get((f(v.la) + i) + ',' + (f(v.lo) + j)) || []) if (g.op === v.op) { const same = nm(v) ? nm(g) === nm(v) || (v.at && g.at === v.at) || (america && v.op && stem(nm(g)) === stem(nm(v))) : v.at && g.at === v.at, d = far(g, v);
      if (d <= (same ? 150 : america && v.op ? 60 : nm(v) || nm(g) ? 0 : 40)) { to = g; break; } }
    if (to) { if (v.up != null) to.up = Math.max(to.up || 0, v.up); to.p += v.p; to.dp += v.dp; to.ak = Math.max(to.ak, v.ak); to.pay |= v.pay; to.ap = dear(to.ap, v.ap); to.dq = dear(to.dq, v.dq); if (!to.n) to.n = v.n; if (nm(v)) to.all.push(v.n); continue; }
    const g = { ...v, all: nm(v) ? [v.n] : [] }, k = f(v.la) + ',' + f(v.lo); out.push(g); (cell.get(k) || cell.set(k, []).get(k)).push(g); }
  if (america) for (const g of out) if (g.all.length > 1) g.n = siteName(g.all, g.op);
  if (lang === 'tr') for (const g of out) for (const n of g.all) if (n.length < g.n.length && spelt(n, lang) === g.key) g.n = n; // the site without the number of a device
  return out;
}
// One station that two companies report: the owner and the one who runs it, an old name and a new one ("AlterBase" is Seolis now, "Iberdrola" and
// "Iberdrola | bp pulse"). They stand on the very same spot with as many points of the same power, no other house number, and share the name of the
// operator or the words of the name or address. The one with the higher power stays: the other is the older report, or has none.
// Where the points say when they last reported (Netherlands), one of the two must have been silent for 30 days, and the other stays: 170 of
// Vattenfall's old reports stand beside Velian's live ones. Two live reports are two stations.
// Not in Turkey, where the state gives each operator's own chargers, and not in North America, where one row may hold two kinds.
const CLASS = v => v.kw >= 50 ? 2 : v.kw ? 1 : 0;
function twice(list) {
  const at = new Map(), gone = new Set(), k = v => v.la.toFixed(5) + ',' + v.lo.toFixed(5), bare = (t, a, b) => words(t).filter(w => /^\p{L}{3,}$/u.test(w) && !words(a.op).includes(w) && !words(b.op).includes(w)),
    akin = (x, y) => { const [a, b] = x.length < y.length ? [x, y] : [y, x]; return a.some(w => w.length > 3) && a.every(w => b.includes(w)); },
    house = v => words(v.at || v.n).filter(w => /^\d{1,4}\p{L}?$/u.test(w)).map(w => w.replace(/^0+(?=\d)/, '')), other = (x, y) => x.length && y.length && !x.some(w => y.includes(w)),
    like = (a, b) => { const [x, y] = [a, b].map(v => v.kw < 50 ? Math.min(v.kw, 22) : v.kw); return Math.min(x, y) >= Math.max(x, y) * .8; };
  for (const v of list) (at.get(k(v)) || at.set(k(v), []).get(k(v))).push(v);
  for (const l of at.values()) for (const a of l) for (const b of l) { if (a === b || a.op === b.op || gone.has(a) || gone.has(b) || a.p !== b.p || (CLASS(a) && CLASS(b) && CLASS(a) !== CLASS(b)) || other(house(a), house(b))) continue;
    const brand = akin(words(a.op), words(b.op)), dated = a.up != null && b.up != null; if (dated ? Math.abs(a.up - b.up) < 30 * 864e5 : a.kw && b.kw && !brand && !like(a, b)) continue;
    if (!(brand && a.kw === b.kw) && !akin(bare(a.n, a, b), bare(b.n, a, b)) && !(a.at && b.at && akin(bare(a.at, a, b), bare(b.at, a, b)))) continue;
    const [stay, go] = (dated ? b.up > a.up : b.kw > a.kw) ? [b, a] : [a, b]; stay.pay |= go.pay; stay.ap = stay.ap || go.ap; stay.dq = stay.dq || go.dq; stay.ak = stay.ak || go.ak; stay.dp = stay.dp || go.dp; if (!stay.n) stay.n = go.n; gone.add(go); }
  if (gone.size) console.log('  reported twice', gone.size, [...gone].slice(0, 5).map(v => v.op + ': ' + v.n).join(' | '));
  return list.filter(v => !gone.has(v));
}
// Merge rows that share a place and operator into one station. Where a station has a price of its own (Netherlands), the row ends with two numbers more:
// the place of its AC and of its DC price in the list "pr", from 1 on (0 = none); two prices at one place give the higher.
const dear = (a, b) => !a ? b || '' : !b || JSON.parse(a)[0] >= JSON.parse(b)[0] ? a : b;
function pack(rows, lang) {
  const by = new Map();
  for (const r of rows) { if (!okPos(r.la, r.lo)) continue;
    const key = r.id || (r.la.toFixed(4) + ',' + r.lo.toFixed(4) + ',' + r.op);
    const s = by.get(key); if (s) { s.kw = Math.max(s.kw, r.kw); s.p += r.p || 1; s.dp += r.dp || 0; s.ak = Math.max(s.ak, r.ak || 0); s.pay |= r.pay || 0; s.ap = dear(s.ap, r.ap); s.dq = dear(s.dq, r.dq); if (!s.n && r.n) s.n = r.n; if (r.up != null) s.up = Math.max(s.up || 0, r.up); } else by.set(key, { up: r.up, la: r.la, lo: r.lo, kw: r.kw || 0, p: r.p || 1, op: r.op || '', n: r.n || '', dp: r.dp || 0, ak: r.ak || 0, pay: r.pay || 0, ap: r.ap || '', dq: r.dq || '', at: (r.at || '').toLowerCase() }); }
  // An AC plug gives 22 kW (32 A) or, as a cable, 41 to 43 (63 A) and nothing between or above: 44 is the sum of two sockets, 36 the power of the grid connection
  for (const v of by.values()) { if (v.ak > 43.9 || (v.ak >= 23.5 && v.ak < 41)) { if (v.kw === v.ak) v.kw = 22; v.ak = 22; } }
  // "ELECTRA" and "Electra": the more frequent spelling
  const say = new Map(); for (const v of by.values()) { const k = v.op.toLowerCase(), m = say.get(k) || say.set(k, new Map()).get(k); m.set(v.op, (m.get(v.op) || 0) + 1); }
  for (const v of by.values()) { const m = say.get(v.op.toLowerCase()); if (m.size > 1) v.op = [...m].sort((a, b) => b[1] - a[1])[0][0]; }
  // "Heerlen, Netherlands": the list is one country's
  // and "Bump - Leroy Merlin -", "Hôtel Le Madrigal Hôtel Le Madrigal"
  for (const v of by.values()) v.n = v.n.replace(/,\s*(?:Netherlands|Nederland|Spain|España|Italy|Italia|France|Germany|Deutschland|Austria|Belgium|Denmark|Switzerland|Poland|Portugal|Japan)$/i, '').replace(/,(?:\s*,)+/g, ',').replace(/^[\s,;|–-]+(?=\p{L})|[\s,;|–-]+$/gu, '').replace(/^(.{6,}?)[\s,-]+\1$/u, '$1');
  // "Shell Recharge Shell Pettelaar", "Eneco eMobility Eneco Staven": the brand once
  for (const v of by.values()) { const b = v.op.split(' ')[0].toLowerCase(), w = v.n.split(' '); if (b.length > 2 && w.length > 3 && w[0].toLowerCase() === b && w[2].toLowerCase() === b) v.n = w.slice(2).join(' '); }
  calm([...by.values()], lang);
  const ops = [], oi = new Map(), s = [], america = lang === 'us' || lang === 'ca', sites = oneSite([...by.values()], america, lang), all = america || lang === 'tr' ? sites : twice(sites), used = new Map();
  for (const v of all) for (const p of [v.ap, v.dq]) if (p) used.set(p, (used.get(p) || 0) + 1);
  const pr = [...used].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]), at = new Map(pr.map((p, i) => [p, i + 1])); // the most used first: short numbers
  for (const v of all) { let i = oi.get(v.op); if (i === undefined) { i = ops.length; ops.push(v.op); oi.set(v.op, i); }
    const row = [+v.la.toFixed(5), +v.lo.toFixed(5), Math.round(v.kw), Math.min(v.p, 99), i, clip(v.n, 56), Math.min(v.dp, 99), Math.round(v.ak)], ac = at.get(v.ap) || 0, dc = at.get(v.dq) || 0;
    if (v.pay || ac || dc) row.push(v.pay || 0); if (ac || dc) row.push(ac); if (dc) row.push(dc); s.push(row); }
  s.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { ops, s, ...(pr.length ? { pr: pr.map(p => JSON.parse(p)) } : {}) };
}

// ---------- Turkey: EPDK. The service wants a GET with a JSON body, which fetch() cannot send. ----------
function epdk() {
  return new Promise((ok, no) => {
    const req = https.request({ host: 'apigateway.epdk.gov.tr', path: '/sarjIstasyonlari', method: 'GET', timeout: 180000, headers: { 'content-type': 'application/json', 'content-length': '2', accept: 'application/json', 'user-agent': UA } }, res => {
      const b = []; res.on('data', d => b.push(d)); res.on('end', () => res.statusCode === 200 ? ok(Buffer.concat(b)) : no(new Error('EPDK HTTP ' + res.statusCode + ' ' + Buffer.concat(b).toString().slice(0, 200)))); });
    req.on('timeout', () => req.destroy(new Error('EPDK timeout'))); req.on('error', no); req.end('{}');
  });
}
const BRAND = { zes: 'ZES', trugo: 'Trugo', esarj: 'Eşarj', 'e-şarj': 'Eşarj', 'eşarj': 'Eşarj', 'astorşarj': 'Astor Şarj', 'wat mobilite': 'WAT Mobilite', 'en yakit': 'Enyakıt', tesla: 'Tesla', voltrun: 'Voltrun', sharz: 'Sharz.net', astor: 'Astor Şarj', beefull: 'Beefull', enyakit: 'Enyakıt', wat: 'WAT Mobilite', otowatt: 'Otowatt' };
const brand = b => { const k = String(b || '').trim(); return BRAND[k.toLowerCase()] || k; };
async function tr() {
  console.log('  epdk'); const j = JSON.parse((process.env.EPDK_FILE ? readFileSync(process.env.EPDK_FILE) : await epdk()).toString('utf8')), rows = [];
  // Does the open feed carry free / busy per socket? Log the field names and any status-like values.
  const d0 = (j.data || []).find(r => (r.soketler || []).length) || {}, st = {};
  for (const r of j.data || []) for (const [o, p] of [[r, 'r.'], ...(r.soketler || []).map(s => [s, 's.'])]) for (const [k, v] of Object.entries(o)) if (/durum|status|musait|müsait|dolu|uygun|state|aktif/i.test(k) && typeof v !== 'object') { const x = st[p + k] ??= {}; x[v] = (x[v] || 0) + 1; }
  console.log('  epdk fields', Object.keys(d0).join('|'), '/ socket', Object.keys((d0.soketler || [])[0] || {}).join('|'), '/ status-like', JSON.stringify(st).slice(0, 1500));
  for (const r of j.data || []) { if (r.hizmetSekli && r.hizmetSekli !== 'HALKA_ACIK') continue;
    const so = r.soketler || [], isDc = x => /DC/i.test(x.soketTipi || x.soketTuru || '');
    rows.push({ id: r.sarjIstasyonuNo, la: r.enlem, lo: r.boylam, kw: Math.max(0, ...so.map(x => kw(x.soketGucu))), p: so.length || 1, op: brand(r.marka), n: r.sarjIstasyonuAdi,
      dp: so.filter(isDc).length, ak: Math.max(0, ...so.filter(x => !isDc(x)).map(x => kw(x.soketGucu))) }); }
  if (rows.length < 1000) throw new Error('EPDK: only ' + rows.length + ' rows');
  return { src: 'EPDK Şarj@TR', url: 'https://www.epdk.gov.tr', lic: 'EPDK, kamuya açık veri', ...pack(rows, 'tr') };
}

// ---------- Germany: Bundesnetzagentur register (CSV link scraped from the download page) ----------
// The register holds a few places that are wrong: a station of a town in Hesse stood in the middle of Berlin, others in the sea.
// A postcode's first three digits are an area of 20 to 50 km. Left out is who stands more than 75 km from its middle, unless another operator
// speaks for the place: with the same three digits within 40 km (158 goes from Berlin's south to the Oder), or in the same town within 20 km
// (then the postcode is wrong, not the place).
function astray(rows) {
  const by = new Map(), towns = new Map(), mid = v => { const a = v.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
  const town = r => String(r.at || '').split(', ').pop().toLowerCase().replace(/\(.*|[^\p{L}]/gu, ''), put = (m, k, r) => (m.get(k) || m.set(k, []).get(k)).push(r);
  const km = (r, la, lo) => Math.hypot((r.la - la) * 111.2, (r.lo - lo) * 111.2 * Math.cos(la * Math.PI / 180));
  for (const r of rows) { for (const k of r.z ? [r.z.slice(0, 3), r.z.slice(0, 2)] : []) put(by, k, r); put(towns, town(r).slice(0, 5), r); }
  const at = new Map([...by].filter(([, v]) => v.length > 4).map(([k, v]) => [k, [mid(v.map(r => r.la)), mid(v.map(r => r.lo))]]));
  const near = (r, v, d) => v.some(o => o.op !== r.op && km(o, r.la, r.lo) < d);
  return rows.filter(r => { const z = r.z.slice(0, 3), m = r.z && (at.get(z) || at.get(r.z.slice(0, 2))), t = town(r); return m && km(r, m[0], m[1]) > 75 && !near(r, by.get(z), 40)
    && !(t.length > 2 && near(r, towns.get(t.slice(0, 5)).filter(o => { const x = town(o); return x.length > 2 && (x.startsWith(t) || t.startsWith(x)); }), 20)); });
}
function sameEvse(rows) { const by = new Map(), dup = new Set(); for (const r of rows) if (r.ev) (by.get(r.ev) || by.set(r.ev, []).get(r.ev)).push(r);
  for (const l of by.values()) if (l.length > 1) { const best = l.find(r => r.shown) || l[0]; for (const r of l) if (r.op !== best.op && Math.hypot((r.la - best.la) * 111.2, (r.lo - best.lo) * 111.2 * Math.cos(r.la * Math.PI / 180)) < .3) dup.add(r); }
  return dup; }
async function de() {
  console.log('  bnetza page'); const page = await (await get('https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/DownloadundKontakt.html')).text();
  const href = [...page.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).find(h => /ladesaeulenregister/i.test(h) && /\.csv/i.test(h));
  if (!href) throw new Error('BNetzA: CSV link not found');
  const url = new URL(href, 'https://www.bundesnetzagentur.de/').href; console.log('  de csv', url);
  const t = text(new Uint8Array(await (await get(url)).arrayBuffer())), all = csv(t, ';');
  const h = all.findIndex(r => r.some(c => /Breitengrad/i.test(c))); if (h < 0) throw new Error('BNetzA: header not found');
  const H = all[h].map(c => c.trim()), col = re => H.findIndex(c => re.test(c));
  const cLa = col(/Breitengrad/i), cLo = col(/L.ngengrad/i), cOp = col(/^Betreiber/i), cKw = col(/Nennleistung Ladeeinrichtung|Anschlussleistung/i), cP = col(/Anzahl.*Ladepunkte/i), cSt = col(/^Status/i), cN = col(/Anzeigename/i), cStr = col(/^Stra(ß|ss)e/i), cNo = col(/^Hausnummer/i), cOrt = col(/^Ort$/i), cZip = col(/^Postleitzahl/i), cId = col(/Ladeeinrichtungs-ID/i), cArt = col(/Art der Lade/i), cPay = col(/^Bezahlsysteme/i), cSite = [col(/^Standortbezeichnung/i), col(/^Adresszusatz/i)], plugs = [1, 2, 3, 4, 5, 6].map(i => [col(new RegExp('^Steckertypen' + i + '$')), col(new RegExp('^Nennleistung Stecker' + i + '$'))]), cEv = [1, 2, 3, 4, 5, 6].map(i => col(new RegExp('^EVSE-ID' + i + '$'))).filter(c => c > -1);
  // Bezahlsysteme, e.g. "Kreditkarte (NFC), Onlinezahlungsverfahren, RFID-Karte" (RFID cards are charge cards: not counted).
  const payDe = v => (/kreditkarte|debitkarte|girocard|ec-karte/i.test(v) ? 1 : 0) | (/onlinezahlung|bargeld|(^|,)\s*kostenlos\s*(,|$)/i.test(v) ? 2 : 0);
  // One row is a device with up to six charge points; each point lists its plugs and their power ("DC CHAdeMO; AC Typ 2 Steckdose", "50; 43").
  // What a car gets is the plug's power: a device of 44 kW with two points gives 22 kW. An AC socket gives 22 kW at most, an AC cable 43.
  // Megawatt plugs (MCS) are for trucks; a car's plug (CCS) gives 600 kW at most, more is the whole device.
  let lorry = 0; const rows = [], dcOf = (x, w) => /MCS|Megawatt/i.test(x) ? 0 : w > 600 ? 400 : w;
  for (const r of all.slice(h + 1)) { if (r.length < H.length - 2) continue; if (cSt > -1 && r[cSt] && !/betrieb/i.test(r[cSt])) continue; if (cSite.some(c => c > -1 && TRUCK.test(r[c]) && !/\bpkw\b/i.test(r[c]))) { lorry++; continue; }
    const k = num(r[cKw]) || 0, p = parseInt(r[cP], 10) || 1, fast = cArt > -1 ? /schnell/i.test(r[cArt]) : k >= 50;
    const pts = plugs.map(([t, w]) => { const kws = String((w > -1 && r[w]) || '').split(';'); return String((t > -1 && r[t]) || '').split(';').map((x, i) => ({ dc: /^\s*DC/i.test(x), w: /^\s*DC/i.test(x) ? dcOf(x, num(kws[i]) || 0) : Math.min(num(kws[i]) || 0, /Steckdose/i.test(x) ? 22 : 43) })).filter(x => x.w); }).filter(l => l.length);
    const mcs = plugs.filter(([t]) => t > -1 && /MCS|Megawatt/i.test(r[t]) && !/\(CCS\)|Typ 2|CHAdeMO/i.test(r[t])).length; if (mcs && !pts.length) { lorry++; continue; }
    const top = dc => Math.max(0, ...pts.flat().filter(x => x.dc === dc).map(x => x.w)), one = pts.length ? { kw: Math.max(top(true), top(false)), dp: pts.filter(l => l.some(x => x.dc)).length, ak: top(false) } : fast ? { kw: k, dp: p, ak: 0 } : { kw: k / p, dp: 0, ak: k / p }, n = p - mcs;
    // The display name is the brand on the charger ("Aral Pulse" for BP Europa SE): the operator as a driver knows it. The place gives the name.
    // An abbreviation says less than a short company name: "Stadtwerke Stuttgart", not "SWS".
    const co = firm(r[cOp]), br = cN > -1 ? firm(r[cN]) : '', op = br && !(/^(?:\p{Lu}{2,5}|\p{Ll}{2,4})$/u.test(br) && co.length < 29 && !words(co).includes(br.toLowerCase())) ? br : co;
    rows.push({ la: num(r[cLa]), lo: num(r[cLo]), z: cZip > -1 && /^\s*\d{4,5}\s*$/.test(r[cZip]) ? r[cZip].trim().padStart(5, '0') : '', ...one, p: Math.max(1, n), op: clip(op, 40), n: '', at: cStr > -1 ? place(r[cStr], cNo > -1 ? r[cNo] : '', cOrt > -1 ? { Cologne: 'Köln', Munich: 'München' }[tidy(r[cOrt])] || r[cOrt] : '') : '', pay: cPay > -1 ? payDe(String(r[cPay] || '')) : 0,
      ev: cEv.map(c => String(r[c] || '').toUpperCase().replace(/[^A-Z\d]/g, '')).filter(x => x.length > 7).sort().join(), shown: !!br }); }
  // The house owner and the company that runs the chargers both report them (Vonovia and GLS Mobility): the same EVSE ids at the same place. The one with a display name stays.
  const dup = sameEvse(rows);
  const lost = new Set(astray(rows)); console.log('  de reported by two companies', dup.size); if (lost.size > rows.length / 200) { console.log('  de astray', lost.size, 'is too many: all stay'); lost.clear(); }
  console.log('  de rows', rows.length, 'for trucks only', lorry, 'far from their postcode', lost.size, [...new Set([...lost].map(r => r.z + ' ' + r.la + ',' + r.lo + ' ' + r.op + ', ' + r.at))].slice(0, 90).join(' | ')); if (rows.length < 5000) throw new Error('BNetzA: only ' + rows.length + ' rows');
  return { src: 'Bundesnetzagentur, Ladesäulenregister', url: 'https://www.bundesnetzagentur.de/ladesaeulenkarte', lic: 'CC BY 4.0', pay: cPay > -1 ? 2 : 0, ...pack(named(rows.filter(r => !lost.has(r) && !dup.has(r)))) };
}

// ---------- France: national IRVE base on data.gouv.fr (one row per charging point) ----------
// Commune code -> name (Paris, Lyon and Marseille count their districts); without it a few addresses stay without a town
async function communes() { const m = new Map();
  try { for (const c of await (await get('https://geo.api.gouv.fr/communes?fields=nom,code&type=commune-actuelle,arrondissement-municipal')).json()) m.set(c.code, c.nom.replace(/ \d+e?r? Arrondissement$/i, '')); } catch (e) { console.log('  communes', String(e.message || e)); }
  console.log('  communes', m.size); return m; }
async function fr() {
  let res = [];
  for (const id of ['685965d0ab901919e14a4a1b', '5448d3e0c751df01f85d0572']) {
    try { const j = await (await get('https://www.data.gouv.fr/api/1/datasets/' + id + '/')).json();
      res = (j.resources || []).filter(r => /csv/i.test(r.format || r.url) && /irve-statique/.test((r.schema && r.schema.name) || '') ).sort((a, b) => (b.filesize || 0) - (a.filesize || 0));
      if (res.length) break; } catch (e) { console.log('  fr dataset', id, String(e.message || e)); }
  }
  if (!res.length) throw new Error('IRVE: no CSV resource');
  console.log('  fr csv', res[0].title, res[0].url);
  const buf = new Uint8Array(await (await get(res[0].url)).arrayBuffer()); console.log('  fr bytes', buf.length);
  const all = csv(text(buf), ','); console.log('  fr rows', all.length);
  const H = all[0].map(c => c.trim()), col = n => H.indexOf(n);
  const cXY = col('coordonneesXY'), cOp = col('nom_operateur'), cEn = col('nom_enseigne'), cKw = col('puissance_nominale'), cCcs = col('prise_type_combo_ccs'), cCha = col('prise_type_chademo'), cId = col('id_station_itinerance'), cN = col('nom_station'), cAd = col('adresse_station'), cCb = col('paiement_cb'), cActe = col('paiement_acte');
  // paiement_cb: bank card at the charger; paiement_acte: pay per session without a subscription (QR code, website or card).
  const yes = v => /^(true|1|oui|vrai)$/i.test(String(v || '').trim());
  if (cXY < 0) throw new Error('IRVE: coordonneesXY missing');
  // "74 Corniche Sainte Rosalie 06000 Nice", "Rue Louis Renault, Balma 31130 France" -> the street and the town; the commune code gives the town where the address has none
  const cTown = col('code_insee_commune'), towns = cTown > -1 ? await communes() : new Map(), com = c => tidy(c).replace(/^\d{4}$/, '0$&'); // 1238 is 01238
  // A spreadsheet took the zero away ("177 Rue Lavoisier 1600 Massieux")
  const zero = (s, code) => { const c = com(code), t = towns.get(c); return t && c[0] === '0' ? s.replace(/([\p{L}\d][\s,]+)(\d{4})\s+(\p{L}.*)$/u, (x, a, z, rest) => z[0] === c[1] && key(rest).split(' ')[0] === key(t).split(' ')[0] ? a + '0' + z + ' ' + rest : x) : s; };
  // "Rn 6, Cc Bouchardes", "Rue Du 19 Mars", and the town as the state writes it: "Creches Sur Saone", "St Priest" -> "Crêches-sur-Saône", "Saint-Priest"
  const french = (s, code) => { let n = s.replace(/(?<![\p{L}\d])(?:(?:Rn|Rd|Cd)(?=\s?\d)|(?:Cc|Zi|Za|Zac|Zae)(?![\p{L}\d.'’]))/gu, w => w.toUpperCase()).replace(/(?<=\p{L}[\p{L}.'’-]* )(?:(?:Du|Des|De|Sur|Et|Aux)(?: (?:La|Les?)(?= )| L(?=['’]))?|D(?=['’]))(?=[ '’])/gu, w => w.toLowerCase());
    const t = towns.get(com(code)); if (!t || !key(t)) return n; const flat = [...n].map(c => c.length > 1 ? '__' : c.normalize('NFD')[0]).join('');
    const m = flat.match(new RegExp('(?<![\\p{L}\\d])' + key(t).split(' ').map(w => w === 'saint' ? '(?:saint|st\\.?)' : w === 'sainte' ? '(?:sainte|ste\\.?)' : w).join("[\\s'’-]+") + '(?![\\p{L}\\d])', 'iu'));
    return m ? n.slice(0, m.index) + t + n.slice(m.index + m[0].length) : n; };
  const at = (a, code) => { const s = zero(tidy(unmoji(a)), code).replace(/,\s*France(?=,)/gi, '').replace(/(?<!\ben)(?:\s*,\s*|\s+)France$/i, '').replace(/^(?:\d{5}|0+)[,\s]+(?=\p{L})/u, ''), k = s.match(/^(.+?)[,\s]+\d{5}[,\s]+(\D.*)$/) || s.match(/^(.+),\s*(.+?)[,\s]+\d{5}$/);
    return inTown(low(k ? k[1] : s.replace(/[,\s]*\d{5}$/, '')).replace(/[,\s]+$/, ''), low(k ? tidy(k[2]).replace(/[,\s]+\d{5}\b.*$/, '') : towns.get(com(code)) || '')); },
    key = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // A sign that stands at one or two stations only is the station's name ("Electra Troyes - Intermarché"), not the operator's.
  // TotalEnergies Marketing runs chargers of hotels and shops, which have other prices than TotalEnergies' own: the sign stays there.
  const signs = new Map(); for (const r of all.slice(1)) { const e = tidy(unmoji(r[cEn])); (signs.get(e) || signs.set(e, new Set()).get(e)).add(r[cId]); }
  // Some write the latitude first: a hundred chargers of Guadeloupe lay in the Southern Ocean
  const lost = new Set(), low0 = new Map(), inFr = (a, o) => (a > 41 && a < 51.6 && o > -5.6 && o < 9.9) || oversea(a, o);
  const rows = [];
  for (const r of all.slice(1)) { let m = String(r[cXY] || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/); if (!m || m[1] === m[2] || /(?<![\p{L}\d])test(?![\p{L}\d])/iu.test(r[cEn] + ' ' + r[cN])) continue; if (!inFr(+m[2], +m[1]) && inFr(+m[1], +m[2])) m = [m[0], m[2], m[1]];
    if (!inFr(+m[2], +m[1])) { lost.add(r[cN] + ' ' + m[2] + ',' + m[1]); continue; } // 3.77 for 43.77: off Africa
    // A wall box with CCS gives 24 or 30 kW and is DC all the same: a car's own charger does not count there
    let k = num(r[cKw]); if (k > 1000) k /= 1000; const dc = k >= 50 || (k > 22.3 && [cCcs, cCha].some(c => c > -1 && yes(r[c]))); if (!(k >= 1.5)) low0.set(r[cKw] + ' ' + r[cOp], (low0.get(r[cKw] + ' ' + r[cOp]) || 0) + 1);
    const en = tidy(unmoji(r[cEn])).replace(/^\d{5}\s\p{L}.*$/u, ''), co = tidy(unmoji(r[cOp])).split(' | ')[0], op = firm(!en || (co && (isCode(en, '') || (signs.get(en).size < 3 && words(en).length > 2 && !isCode(co, '') && !/^TotalEnergies Marketing/i.test(co)))) ? co || en : en).replace(/^50five\b.*$/i, '50five');
    let n = tidy(unmoji(r[cN])).replace(/^(?:(?!R[ND]\d)[A-Z]{2,5}\d{1,4}[A-Z]?\s-\s*(?=[\p{L}\d])|\d{5}(?:-[A-Z]\d{2})?\s+(?=\p{L}))/u, '').replace(/,\s*France$/i, '').replace(/\s-\s\d{4,}$/, '').replace(/\s\|\s/g, ', '); n = zero(n, r[cTown]); if (/\s\d{5}(?:\s+\p{L}|$)/u.test(n)) n = at(n, r[cTown]);
    if (/^50five-/i.test(n)) n = ''; // "50five-S FR Agen, Av. Du General De Gaulle": the address says the same
    if (n.toLowerCase().startsWith((op + ' ' + op.split(' ')[0] + ' ').toLowerCase())) n = n.slice(op.length + 1); // "Modulo Energies MODULO - SENONCHES"
    const tn = towns.get(com(r[cTown])); if (tn && n.includes(' - ')) n = n.split(' - ').map(x => x === x.toUpperCase() && key(x) === key(tn) ? tn : x).join(' - '); // "DEOLS - Place Lafayette" -> "Déols - Place Lafayette"
    if (low(n) === n) n = french(n, r[cTown]);
    if (/^partage ma borne$/i.test(op)) n = ''; // home chargers that people share: the name is often the owner's own
    rows.push({ id: r[cId] ? 'fr' + r[cId] : '', c: r[cTown], la: +m[2], lo: +m[1], kw: k || 0, p: 1, op: clip(op, 40), n, at: cAd > -1 ? french(at(r[cAd], r[cTown]), r[cTown]) : '', dp: dc ? 1 : 0, ak: dc ? 0 : k || 0,
      pay: (cCb > -1 && yes(r[cCb]) ? 1 : 0) | (cActe > -1 && yes(r[cActe]) ? 2 : 0) }); }
  console.log('  fr without a power', [...low0].sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x.join(' x ')).join(' | '));
  if (lost.size) console.log('  fr in the sea', lost.size, [...lost].slice(0, 12).join(' | '));
  if (rows.length < 5000) throw new Error('IRVE: only ' + rows.length + ' rows');
  return { src: 'Base nationale des IRVE, data.gouv.fr', url: 'https://www.data.gouv.fr/datasets/685965d0ab901919e14a4a1b', lic: 'Licence Ouverte 2.0', pay: cCb > -1 ? 2 : 0, ...pack(named(rows).map(r => ({ ...r, n: french(r.n, r.c) }))) };
}

// ---------- Everywhere else: OpenStreetMap, the whole country ----------
async function overpass(q, quiet) {
  let last;
  for (let round = 0; round < 3; round++) for (const ep of [...ENDPOINTS]) {
    try { const t0 = Date.now(); if (!quiet) console.log('  overpass', ep.split('/')[2]); const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA }, signal: AbortSignal.timeout(240000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); const t = await r.text(); if (t[0] !== '{') throw new Error('busy');
      const j = JSON.parse(t); if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(j.remark.slice(0, 120)); if (!quiet) console.log('  got', (j.elements || []).length, 'in', ((Date.now() - t0) / 1000).toFixed(0) + 's');
      if (ENDPOINTS[0] !== ep) { ENDPOINTS.splice(ENDPOINTS.indexOf(ep), 1); ENDPOINTS.unshift(ep); } return j.elements || []; }
    catch (e) { last = e; console.log('  ', ep.split('/')[2], String(e.message || e)); await sleep(10000); }
    await sleep(20000 * (round + 1)); }
  throw last;
}
// Places that charge something else: bicycles, telephones, the exchange batteries of Taiwan's scooters, buses, or sell hydrogen and LPG
const NOTCAR = /\b(?:e-?bikes?|bikes?|bike-energy|bici\p{L}*|fahrr[aä]d\p{L}*|v[eé]los?|fiets\p{L}*|cyk(?:el|ler)\p{L}*|elcyk\p{L}*|rower\p{L}*|e?-?scooters?|gogoro|gostation|ionex|phones?|magsafe|usb|handy|e-?bus\p{L}*|autobus\p{L}*|lpg)\b|換電|電池交換|手機|телефон|велосипед|самокат|수소|전기버스|전기자전거/iu;
const SOCKDC = /^(type[12]_combo|chademo|tesla_supercharger|ccs|gb_dc)/;
// No socket and no power on the map, but the name says it: "Salzburg AG Schnelllader Strobl", "Hypercharger", "Shell Recharge CCS (150kW)"
const FASTNAME = /schnell-?\s?lad|lynlad|snabb?ladd|snel-?\s?laad|hyper-?\s?charg|\b(?:HPC|CCS|DC)\b|fast[\s-]?charg|ultra[\s-]?fast|charge(?:ur)? rapide|recharge rapide|ricarica (?:rapida|veloce|ultra)|carga r[aá]pida|szybk\S* ładow|быстр\S* заряд|急速充電|급속충전/i;
// The power of a whole site or device ("93 kW" for 50 DC and 43 AC) -> what its strongest plug gives
const DCKW = [50, 60, 75, 80, 90, 100, 120, 125, 150, 160, 175, 180, 200, 225, 240, 250, 300, 320, 350, 360, 400];
const plugOf = w => w <= 50 ? w : [0, 22, 43, 44].map(a => w - a).find(x => DCKW.includes(x)) || DCKW.filter(x => x <= w).pop();
// ---------- Where a station of the map stands ----------
// From half to nine tenths of a country's stations have no name on the map, so five rows of "near me" read "GreenWay". The pieces that osm-cut.sh
// makes give the site around the station ("Strensham Services") or the street next to it, and the town.
function* features(f) { const b = readFileSync(f); for (let a = 0, i; a < b.length; a = i + 1) { i = b.indexOf(10, a); if (i < 0) i = b.length; const t = b.toString('utf8', a, i).replace(/^\x1e/, '').trim(); if (t) yield JSON.parse(t); } }
const DRIVE = { motorway: 40, trunk: 15, primary: 0, secondary: 0, tertiary: 0, unclassified: 0, residential: 0, living_street: 0, road: 0, pedestrian: 15, service: 70, motorway_link: 40, trunk_link: 15, primary_link: 5, secondary_link: 5, tertiary_link: 5 };
const LAT = 111200, inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
// How far a place reaches in km: from its people (1,400 on a square kilometre), without a number what its kind usually has. The weights are
// tried against the towns that mappers wrote on 2,000 stations.
const REACH = { city: 9, town: 4, village: .7 }, reach = p => { const n = parseInt(String(p.population || '').replace(/[\s.,]/g, ''), 10); return n > 100 ? Math.min(28, Math.max(REACH[p.place] / 2, Math.sqrt(n / 4500))) : REACH[p.place]; };
function around(rows, lang) {
  const near = process.env.OSM_NEAR, towns = process.env.OSM_PLACES; if (!near || !towns || !existsSync(near) || !existsSync(towns)) return false;
  const G = .002, cell = new Map(), say = p => tidy((lang === 'ar' && p['name:en']) || p.name || ''), put = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
  for (const r of rows) { r.cos = Math.cos(r.la * Math.PI / 180); r.road = null; r.site = null; put(cell, Math.floor(r.la / G) + ',' + Math.floor(r.lo / G), r); }
  const within = (w, s, e, n, f) => { for (let i = Math.floor(s / G); i <= Math.floor(n / G); i++) for (let j = Math.floor(w / G); j <= Math.floor(e / G); j++) for (const r of cell.get(i + ',' + j) || []) f(r); };
  const dist = (r, a, b) => { const kx = LAT * r.cos, x1 = (a[0] - r.lo) * kx, y1 = (a[1] - r.la) * LAT, x2 = (b[0] - r.lo) * kx, y2 = (b[1] - r.la) * LAT, dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / l)) : 0; return Math.hypot(x1 + t * dx, y1 + t * dy); };
  for (const g of features(near)) { const p = g.properties || {}, h = p.highway, c = g.geometry.coordinates, poly = /Polygon/.test(g.geometry.type);
    if (h && h in DRIVE) { if (poly) continue; const n = say(p) || (/^[A-Z]{1,3}[\s-]?\d/.test(p.ref || '') ? p.ref.split(';')[0].trim() : ''); if (!n) continue; const extra = DRIVE[h] + (p.name ? 0 : 30);
      for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i]; within(Math.min(a[0], b[0]) - G, Math.min(a[1], b[1]) - G * .7, Math.max(a[0], b[0]) + G, Math.max(a[1], b[1]) + G * .7, r => { const d = dist(r, a, b); if (d < 150 && (!r.road || d + extra < r.road.d)) r.road = { d: d + extra, n }; }); } continue; }
    if (h && !/^(services|rest_area)$/.test(h)) continue; if (p.amenity === 'fuel') continue; const n = say(p); if (!n) continue;
    const rest = !!h, far = rest ? 250 : 0;
    for (const ring of poly ? (g.geometry.type === 'Polygon' ? [c[0]] : c.map(x => x[0])) : rest && g.geometry.type === 'Point' ? [[c, c]] : []) { let w = 180, s = 90, e = -180, N = -90; for (const q of ring) { w = Math.min(w, q[0]); e = Math.max(e, q[0]); s = Math.min(s, q[1]); N = Math.max(N, q[1]); }
      const m = far ? .004 : 0, size = rest ? 0 : (e - w) * (N - s); // a service area says the most, then the smallest site
      within(w - m, s - m, e + m, N + m, r => { if (r.site && r.site.size <= size) return; if (inRing(r.lo, r.la, ring) || (far && ring.some((q, i) => i && dist(r, ring[i - 1], q) < far))) r.site = { size, n, rest }; }); } }
  const big = [], small = new Map(), sub = new Map(), K = .05, at = (la, lo) => Math.floor(la / K) + ',' + Math.floor(lo / K);
  for (const g of features(towns)) { const p = g.properties || {}, n = say(p), [lo, la] = g.geometry.coordinates; if (!n) continue; const v = { la, lo, n, p: p.place };
    if (p.place in REACH) { v.r = reach(p); if (v.r > 2.5) big.push(v); else put(small, at(la, lo), v); } else if (p.place === 'suburb' || p.place === 'quarter') put(sub, at(la, lo), v); }
  const km = (r, v) => Math.hypot((v.la - r.la) * 111.2, (v.lo - r.lo) * 111.2 * r.cos);
  for (const r of rows) { let best = null; const see = v => { const k = km(r, v), d = k / v.r; if (k < Math.max(8, v.r * 2) && (!best || d < best.d)) best = { d, v }; }; for (const v of big) see(v);
    const ring = (m, f) => { for (const i of [-1, 0, 1]) for (const j of [-2, -1, 0, 1, 2]) for (const v of m.get((Math.floor(r.la / K) + i) + ',' + (Math.floor(r.lo / K) + j)) || []) f(v); }; ring(small, see);
    r.town = best ? best.v.n : ''; r.part = ''; if (best && best.v.r > 7) { let q = 1.8; ring(sub, v => { const d = km(r, v); if (d < q) { q = d; r.part = v.n; } }); } }
  return true;
}
// "GMR-00009" says more with the operator in front, "OLH-?????" nothing; where the name is only the operator's, the street says more
function osmName(t, op, w) {
  const n = /\?{3}/.test(t.name || '') ? '' : t.name || '', st = t['addr:street'] ? tidy(t['addr:street'] + ' ' + (t['addr:housenumber'] || '')) + (t['addr:city'] ? ', ' + t['addr:city'] : '') : '';
  if (n && words(n).join(' ') !== words(op).join(' ')) return op && op.length < 24 && /^[A-Z]{3}-\d{5}\b/.test(n) ? op + ' ' + n : n;
  return st ? (n && w >= 50 && op.length < 21 ? op + ', ' : '') + st : n; }
function osmRow(e, lang) {
  const t = e.tags || {}, la = e.lat ?? (e.center && e.center.lat), lo = e.lon ?? (e.center && e.center.lon);
  if (/^(private|no|customers)$/.test(t.access || '')) return null;
  if (t.motorcar === 'no' || ((t.bicycle === 'yes' || t.scooter === 'yes' || t.motorcycle === 'yes') && t.motorcar !== 'yes')) return null;
  if (NOTCAR.test([t.name, t.brand, t.operator, t.network].join(' | ')) && t.motorcar !== 'yes' && !Object.keys(t).some(k => /^socket:(type[12]|chademo|ccs|tesla|gb_)/.test(k))) return null;
  const list = (v, m) => Math.max(0, ...String(v || '').split(/[;|]/).map(x => kw(x.replace(/^\s*\d+\s*[x×*]\s*/, ''), m))); // "60000;150000" (watts), "2 x 22 kW"
  let p = 0, dc = false, dp = 0, ak = 0, dk = 0;
  for (const k of Object.keys(t)) { const m = k.match(/^socket:([a-z0-9_]+)(:output)?$/); if (!m || m[1] === 'mcs') continue; const isD = SOCKDC.test(m[1]);
    if (m[2]) { const w = list(t[k]); if (isD || w >= 50) dk = Math.max(dk, w > 600 ? 400 : w); else ak = Math.max(ak, w); } else { const n = parseInt(t[k], 10); p += n > 0 ? n : 0; if (isD) { dc = true; dp += n > 0 ? n : 1; } } }
  let cap = parseInt(t.capacity, 10) || 0; if (/kw/i.test(t.capacity) || ((cap >= 120 || (p && cap >= 50)) && p < cap / 4)) cap = 0; // a power written as the number of points
  if (!p && t['socket:mcs']) return null; // trucks only
  p = cap || p || 1;
  // The station's own power is the sum of its devices, so it counts only where the sockets have none
  if (!dk && !ak) { const all = Math.max(...['charging_station:output', 'maxpower', 'output'].map(k => list(t[k], 9999))), refs = String(t.ref || '').split(';').filter(Boolean).length, one = plugOf(refs > 1 ? all / refs : all > 400 ? all / Math.ceil(p / 2) : all);
    if (one >= 50) dk = one; else if (dc) dk = one; else ak = Math.min(one, 22); }
  // A Supercharger without a power on the map: the slowest kind gives 150 kW, not 50
  if (!dk && !ak && /supercharger/i.test([t.name, t.brand, t.operator, t.network].join(' '))) dk = 150;
  const say = [t.name, t.brand, t.operator, t.network].join(' | ');
  if (!dk && !ak && !dc && FASTNAME.test(say)) dk = Math.min(400, Math.max(50, kw((say.match(/\d+\s?kW/i) || [])[0])));
  // 7 kW from a "CCS" socket, as on the lamp posts of Wenea in Britain: the mapper took the wrong plug, it is AC
  if (dk && dk < 20) { ak = Math.max(ak, dk); dk = 0; dc = false; dp = 0; }
  if (dc && !dk) dk = 50; if (dk && !dp) dp = p; // no car takes 50 kW AC
  const op = clip([lang === 'pt' && t.brand, t.operator, t.brand, t.network, /supercharger|\btesla\b|テスラ|特斯拉|테슬라/i.test(t.name) && 'Tesla'].map(x => tidy(String(x || '').split(';')[0]).replace(/,?\s+(?:Inc\.?|Ltd\.?|Limited|plc|g?GmbH(?:\s*&\s*Co\.?\s*KG)?|S\.?\s?[pr]\.?\s?[AlL]\.?|B\.?V\.?|N\.?V\.?|OÜ|Sp\.\s?z\s?o\.\s?o\.?|A\/S|ApS)$/, '').replace(/^(?:ПАО|ОАО|ЗАО|АО|ООО|ИП)\s+(?=[«"\p{L}])/u, '').replace(/^[«"]([^«»"]+)[»"]$/, '$1')).find(x => /[\p{L}\p{N}]{2}/u.test(x)) || '', 40); // Portugal: the brand on the charger ("Galp electric"), not the company
  return { id: 'o' + e.type[0] + e.id, la, lo, kw: Math.max(dk, ak), p, op,
    n: osmName(t, op, Math.max(dk, ak)), dp: Math.min(dp, p), ak, own: tidy((lang === 'ar' && t['name:en']) || t.name), ad: { st: t['addr:street'] || t['addr:place'] || '', no: t['addr:housenumber'] || '', town: t['addr:city'] || '' } };
}
// A whole country in one query times out on the public servers, so the country is read in boxes.
// [south, west, north, east, box size in degrees]
const BOX = { en: [49.8, -8.7, 60.9, 1.8, 2.5], es: [27.5, -18.3, 43.9, 4.4, 2.5], it: [35.4, 6.6, 47.1, 18.6, 2.5], pt: [32.6, -31.3, 42.2, -6.2, 3],
  nl: [50.7, 3.3, 53.6, 7.3, 1], pl: [49, 14.1, 54.9, 24.2, 2.5], ru: [41, 19.6, 70, 140, 6], ar: [22.6, 51.5, 26.1, 56.4, 2],
  us: [24.4, -125, 49.5, -66.9, 3], ca: [41.6, -141, 70, -52.6, 5],
  au: [-43.7, 113, -10.6, 153.7, 4], sg: [1.15, 103.6, 1.48, 104.1, .5], ko: [33.1, 124.6, 38.7, 131, 2], zh: [21.8, 119.3, 25.4, 122.1, 1.5], ja: [24, 122.9, 45.6, 146, 3],
  be: [49.4, 2.5, 51.6, 6.5, 1], lu: [49.4, 5.7, 50.2, 6.6, 1], at: [46.3, 9.5, 49.1, 17.2, 1.5], ch: [45.8, 5.9, 47.9, 10.6, 1.5], dk: [54.5, 8, 57.8, 15.3, 1.5] };
// Preferred: the country file from Geofabrik, filtered with osmium in the workflow (OSM_FILE, GeoJSON lines).
// osmium writes a closed way twice, as a line (w12) and as an area (a24, twice the way's number): a fifth of Portugal and Britain stood in the list twice.
function fromFile(f, lang) {
  const rows = [], seen = new Set();
  for (const line of readFileSync(f, 'utf8').split('\n')) { const t = line.replace(/^\x1e/, '').trim(); if (!t) continue;
    let g; try { g = JSON.parse(t); } catch (e) { continue; }
    const c = g.geometry && g.geometry.coordinates; if (!c) continue;
    let pt = c; while (Array.isArray(pt[0])) pt = pt[0]; // first point of a way or area is close enough
    const id = String(g.id || (g.properties && g.properties['@id']) || ''), n = id[0] === 'a' ? Math.floor(+id.slice(1) / 2) : +id.slice(1), type = id[0] === 'a' ? (+id.slice(1) % 2 ? 'relation' : 'way') : { n: 'node', w: 'way', r: 'relation' }[id[0]] || 'node';
    if (seen.has(type + n)) continue; seen.add(type + n);
    const r = osmRow({ type, id: n, lat: pt[1], lon: pt[0], tags: g.properties || {} }, lang); if (r) rows.push(r); }
  return rows;
}
// The words for a charger itself: a name of only these, the operator and numbers says nothing about the place
const MERE = new Set(('charge charger chargers charging point points station stations post posts electric electrical vehicle vehicles car cars ev evs evse rapid fast quick slow ultra high speed hpc public supercharger superchargers destination network hub power dc ac ccs chademo type kw kwh the for of and only free e kfz ' +
  'park parking carpark multi storey yard customer customers visitor visitors staff permit garage parkhaus tiefgarage parkdeck parkplatz kundenparkplatz besucherparkplatz gästeparkplatz parkeerplaats parkeergarage parkering parkeringshus clientèle parcheggio clienti settore aparcamiento aparcament estacionamiento estacionamento parque clientes sector parter ' +
  'stazione stazioni di ricarica ricariche rapida veloce colonnina colonnine punto punti per auto veicoli veicolo elettrici elettrico elettrica elettriche presa ' +
  'stacja stacje ładowania ładowarka ładowarki punkt punkty pojazdów samochodów elektrycznych elektryczne aut dla szybka szybkiego ' +
  'ladestation ladestationen ladesäule ladesäulen schnellladestation schnelllader schnellladesäule ladepunkt tankstelle elektrotankstelle stromtankstelle hypercharger elektroauto elektroautos elektrofahrzeuge für autos pkw öffentliche ' +
  'laadpaal laadpalen laadpunt laadstation snellader oplaadpunt oplaadpaal elektrische voor borne bornes de recharge rapide véhicules électriques électrique voiture voitures pour ' +
  'ladestander ladestandere lynlader lynladere hurtiglader hurtigladere lynladestation elbil elbiler opladning til og posto postos carregador carregamento rápido elétrico veículos recarga cargador ' +
  'эзс электрозарядная электрозаправка зарядная зарядки зарядка станция для электромобилей электромобиля быстрая محطة شحن السيارات الكهربائية سيارات كهربائية').split(' '));
const ASIAN = /電気自動車用?|電動車|電動汽車|急速|普通|超級|快充|慢充|充電(?:器|スタンド|スポット|設備|ステーション|クイック|站|樁)?|給電スタンド|クイック|전기(?:자동)?차|급속|완속|충전(?:소|기)?|슈퍼차저|수퍼차저|테슬라|(?:공영|제\d)?주차장|(?:お客様)?(?:専用)?駐車場|停車場|ｅｖ|ev/giu;
const flat = s => words(s).join('');
const mere = (n, op) => { if (!n || /\?{3}/.test(n) || CODE.test(n) || /^(?:[A-Z]{3}-\d{5}\b|[A-Z]{2,4}-\d{3,}[\d…/, -]*$|[A-Z]\d{2,}[A-Z]{1,3}\d{3,}$)/.test(n)) return true; const o = new Set(words(op));
  const rest = words(n.replace(ASIAN, ' ')).filter(w => !o.has(w) && !MERE.has(w) && !/^\d+\p{L}{0,2}$|^\p{L}\d+$/u.test(w) && (w.length > 1 || /[\u3040-\u9fff\uac00-\ud7af]/.test(w))).join('');
  return !rest || (rest.length > 3 && flat(op).startsWith(rest)); }; // "Green Way" of GreenWay, "ecar" of ecarNI
// A station's own name where it says a place; one that several share gets the address behind it ("Tesco Extra, Bath Road, Slough"). Otherwise the
// address, with the operator in front of a fast one, as in the registers above. A list row holds 56 characters.
const fits = l => { const t = l.filter(Boolean).reduce((a, b) => inTown(a, b), ''); return t.length <= 56 ? t : ''; }, half = x => x.split(' - ')[0]; // "Kalterer Straße - Via Caldaro"
// The second language of a street only where there is room for it: "Rue de la Montagne - Bergstraat, Bruxelles - Brussel" fills five lines of a phone's list
const inRow = (front, st, part, town) => { if ((st + town).length > 30) { st = half(st); town = half(town); } const f = l => { const t = fits(l); return !front || !t ? t : (front + ', ' + t).length <= 56 ? front + ', ' + t : ''; }; return f([st, part, town]) || f([st, town]) || fits([st, town]) || tidy([st, town].filter(Boolean).join(', ')); };
function placed(rows, lang) {
  if (!around(rows, lang)) return rows;
  const ops = new Map(), key = r => words(r.own).join(' '), shared = new Map(), said = new Map(); for (const r of rows) if (r.op) said.set(r.op, (said.get(r.op) || 0) + 1);
  for (const [o] of [...said].sort((a, b) => a[1] - b[1])) ops.set(words(o).join(' '), o); // the more frequent spelling: "mer" is Mer
  for (const r of rows) { r.op = r.op ? ops.get(words(r.op).join(' ')) || r.op : ops.get(key(r)) || ''; // "GreenWay" as the name and no operator
    const site = r.site && !mere(r.site.n, '') ? r.site.n : '', st = site || (r.ad.st ? place(r.ad.st, r.ad.no, '') : r.road ? r.road.n : ''), town = tidy(r.ad.town) || r.town;
    r.w = [st || r.part, st && !site ? r.part : '', town, site]; r.at = inRow('', r.w[0], '', town); r.mere = mere(r.own, r.op); if (!r.mere) (shared.get(key(r)) || shared.set(key(r), new Set()).get(key(r))).add(r.at); }
  const all = s => ' ' + words(s).join(' ') + ' ', name = (r, part) => { const n = full(r, part); return n.length > 56 && r.w[3] ? r.w[0] : n; }, full = (r, part) => { const [st, , town] = r.w; // a long service area without the town
    if (!r.mere) return shared.get(key(r)).size > 2 ? inRow(r.own, st, part, town) : r.own;
    return r.at ? inRow(r.kw >= 50 && r.op && r.op.length < 21 && !all(r.at).includes(' ' + words(r.op)[0] + ' ') ? r.op : '', st, part, town) : r.n; };
  // The suburb only where one city has the same street twice: "Church Road, Barnes, London"
  const twin = new Map(); for (const r of rows) { r.n = name(r, ''); if (r.w[1]) (twin.get(r.n) || twin.set(r.n, []).get(r.n)).push(r); }
  for (const v of twin.values()) { const span = k => Math.max(...v.map(r => r[k])) - Math.min(...v.map(r => r[k])); if (v.length > 1 && Math.hypot(span('la') * 111.2, span('lo') * 111.2 * v[0].cos) > 1.2) for (const r of v) r.n = name(r, r.w[1]); }
  return rows;
}
async function osm(lang) {
  if (process.env.OSM_FILE && existsSync(process.env.OSM_FILE)) { const rows = placed(fromFile(process.env.OSM_FILE, lang), lang); console.log('  file rows', rows.length);
    if (rows.length >= 50) return { src: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', lic: 'ODbL, © OpenStreetMap contributors', ...pack(rows) }; }
  const [S, W, N, E, d] = BOX[lang], seen = new Map(); let boxes = 0;
  for (let a = S; a < N; a += d) for (let o = W; o < E; o += d) {
    const bb = [a, o, Math.min(a + d, N), Math.min(o + d, E)].map(v => +v.toFixed(3)).join(',');
    const els = await overpass('[out:json][timeout:180];area["ISO3166-1"="' + OSM[lang] + '"][admin_level=2]->.a;nwr["amenity"="charging_station"](' + bb + ')(area.a);out center tags;', true);
    for (const e of els) seen.set(e.type + e.id, e); boxes++; await sleep(1200); }
  console.log('  ' + boxes + ' boxes, ' + seen.size + ' elements');
  const rows = [...seen.values()].map(e => osmRow(e, lang)).filter(Boolean);
  if (rows.length < 50) throw new Error('OSM: only ' + rows.length + ' stations');
  return { src: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', lic: 'ODbL, © OpenStreetMap contributors', ...pack(rows) };
}

// ---------- Netherlands: DOT-NL, the national access point run by NDW (OCPI locations, open under AFIR) ----------
const fromGz = async f => { const { gunzipSync } = await import('node:zlib'); let b = Buffer.from(await (await get('https://opendata.ndw.nu/' + f)).arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); const j = JSON.parse(b.toString('utf8')); return Array.isArray(j) ? j : j.data || []; };
// Power: the feed's own figure in W (some write mW). More than a quarter of the stations have none (all of Allego's, nearly all of Velian's): there the
// amperes tell it. AC by the amperes alone, because the volts are written per phase, between the phases or as 260; DC is volts x amperes, at the usual size next to it.
const PHASE = { AC_1_PHASE: .23, AC_2_PHASE: .46, AC_2_PHASE_SPLIT: .46, AC_3_PHASE: .69 }, SIZES = [20, 25, 30, 40, 50, 60, 75, 80, 90, 100, 120, 150, 160, 175, 180, 200, 240, 250, 300, 320, 350, 360, 400];
const ocpiKw = x => { const k = (+x.max_electric_power || 0) / 1000, A = +x.max_amperage || 0; if (k > 0) return k > 2000 ? k / 1000 : k;
  if (!/DC/.test(x.power_type || '')) return Math.min(x.format === 'SOCKET' ? 22 : 43, A * (PHASE[x.power_type] || 0));
  const w = A === 125 ? 50 : Math.min(400, (+x.max_voltage || 0) * A / 1000); return SIZES.find(v => Math.abs(w / v - 1) < .04) || Math.round(w); };
// What a charge costs at this socket, with VAT: [highest price per kWh of the week, lowest, start fee, fee per minute, from which minute, 1 = also while it charges],
// without the zeros at the end. A price without a VAT rate is written with the VAT in it (Fastned, Tesla). Less than 10 cents or more than 1.50 a kWh is a slip.
const EUR = (v, n) => +v.toFixed(n);
function ocpiPrice(t, day, cur = 'EUR', vat = 0) {
  if (!t || (t.currency && t.currency !== cur) || /PROFILE|REGULAR_|RESERV/.test(t.type || '')) return null; const E = []; let s = 0, time = null, park = null;
  for (const e of t.elements || []) { const r = e.restrictions || {}; if (r.reservation || (r.start_date && r.start_date > day) || (r.end_date && (r.end_date === r.start_date ? r.end_date < day : r.end_date <= day))) continue;
    for (const c of e.price_components || []) { const v = (+c.price || 0) * (1 + (+(c.vat ?? vat) || 0) / 100); if (!(v > 0)) continue;
      if (c.type === 'ENERGY') { if (v >= .1 && v <= 1.5) E.push(v); } else if (c.type === 'FLAT') { if (v < 25) s = Math.max(s, v); }
      else { const f = [v / 60, Math.round((+r.min_duration || 0) / 60)]; if (f[0] < .002 || f[0] > 2) continue; if (c.type === 'TIME') { if (!time || f[0] > time[0]) time = f; } else if (c.type === 'PARKING_TIME' && (!park || f[0] > park[0])) park = f; } } }
  if (!E.length) return null; const f = time || park || [0, 0], out = [EUR(Math.max(...E), 3), EUR(Math.min(...E), 3), EUR(s, 2), EUR(f[0], 4), f[1], time ? 1 : 0];
  if (out[1] === out[0]) out[1] = 0; while (!out[out.length - 1]) out.pop(); return out;
}
const often = l => { const m = new Map(); for (const x of l) if (x) m.set(x, (m.get(x) || 0) + 1); return m.size ? [...m].sort((a, b) => b[1] - a[1])[0][0] : ''; };
async function nl() {
  const rows = [], day = new Date(Date.now() + 36e5).toISOString().slice(0, 10), tar = new Map();
  try { for (const t of await fromGz('charging_point_tariffs_ocpi.json.gz')) { const p = ocpiPrice(t, day); if (p) tar.set((t.country_code || '') + (t.party_id || '') + '|' + t.id, JSON.stringify(p)); } console.log('  tariffs with a price', tar.size); }
  catch (e) { console.log('  no prices today:', String(e.message || e)); }
  for (const l of await fromGz('charging_point_locations_ocpi.json.gz')) { const c = l.coordinates || {}, ev = (l.evses || []).filter(e => !/REMOVED|PLANNED/.test(e.status || ''));
    if (!ev.length || !(c.latitude > 50.7 && c.latitude < 53.7 && c.longitude > 3.2 && c.longitude < 7.3) || (c.latitude > 52.6 && c.longitude < 4.6)) continue; // a few stand in Vietnam and in Kansas, five of Alphen aan den Rijn in the North Sea
    const pr = [[], []], con = ev.map(e => { const cs = e.connectors || [], w = Math.max(0, ...cs.map(ocpiKw)), dc = cs.some(x => /DC/.test(x.power_type || '')) || w >= 50;
      for (const x of cs) for (const id of x.tariff_ids || []) { const p = tar.get((l.country_code || '') + (l.party_id || '') + '|' + id); if (p) pr[/DC/.test(x.power_type || '') || (dc && cs.length < 2) ? 1 : 0].push(p); } return { w, dc }; });
    // OCPI capabilities: only some operators report card terminals, so a missing one does not mean "no card".
    const card = ev.some(e => (e.capabilities || []).some(x => /^(CREDIT_CARD_PAYABLE|DEBIT_CARD_PAYABLE|CONTACTLESS_CARD_SUPPORT|PED_TERMINAL)$/.test(x)));
    // "NL, Willibrorduslaan 29, 2171 VB, Sassenheim", "TNLP005749 - Mallorcastraat 2, Almere", "LDL-0176 Meerpaal 308": without the code and the postcode
    const op = firm((l.operator && l.operator.name) || l.party_id), dutch = x => tidy(x).replace(/(^|[\s,])['`´’]?s[\s-]+(?=(?:Hertogen|Graven|Heeren)\p{Ll})/giu, "$1's-"),
      n = dutch(l.name).replace(/^(?:(?=\S*\d)[A-Z\d]+(?:-[A-Z\d]+){2,}\s+(?:&\s+)?)+(?=\p{L})/u, '').replace(/^NLD?(?=[,\s])[,\s]*(?=[\p{L}'])/u, '').replace(/(^|\s)[A-Z]{2,8}-?\d{3,}[A-Z]?(?:\s*[-,]\s*(?=[\p{L}'\d])|\s+(?=[\p{L}']))/u, '$1').replace(/[,\s]+\d{4}\s?[A-Z]{2}\b[,\s]*/, ', ').replace(/[,\s]+$/, '');
    rows.push({ id: 'nl' + (l.party_id || '') + (l.id || ''), la: num(c.latitude), lo: num(c.longitude), kw: Math.max(0, ...con.map(x => x.w)), p: ev.length, op: clip(op, 40), n, at: place(dutch(l.address), '', dutch(l.city)), z: (/^\s*(\d{4})\s?[A-Z]{2}\s*$/i.exec(l.postal_code || '') || [])[1] || '',
      dp: con.filter(x => x.dc).length, ak: Math.max(0, ...con.filter(x => !x.dc).map(x => x.w)), pay: card ? 1 : 0, ap: often(pr[0]), dq: often(pr[1]),
      up: Math.max(0, ...ev.filter(e => e.status !== 'UNKNOWN').map(e => Date.parse(e.last_updated) || 0)) }); } // when a point last said how it is
  if (rows.length < 5000) throw new Error('DOT-NL: only ' + rows.length + ' locations');
  const off = new Set(astray(rows)); if (off.size > rows.length / 200) off.clear(); console.log('  nl far from their postcode', off.size, [...off].slice(0, 12).map(r => r.z + ' ' + r.la + ',' + r.lo + ' ' + r.op + ', ' + r.at).join(' | '));
  return { src: 'NDW DOT-NL', url: 'https://docs.ndw.nu/en/faq/DOT-NL/', lic: 'Open data (AFIR)', pay: 1, ...pack(named(rows.filter(r => !off.has(r)))) };
}

// ---------- United States and Canada: NREL Alternative Fuels Data Center (public domain, U.S. DOE) ----------
const NETN = { 'Non-Networked': '', 'NON_NETWORKED': '', 'EVGO': 'EVgo', 'eVgo Network': 'EVgo', 'ChargePoint Network': 'ChargePoint', 'CHARGEPOINT': 'ChargePoint', 'Blink Network': 'Blink', 'BLINK': 'Blink',
  'ELECTRIFY_AMERICA': 'Electrify America', 'ELECTRIFY_CANADA': 'Electrify Canada', 'CIRCUIT_ELECTRIQUE': 'Circuit électrique', 'BCHYDRO': 'BC Hydro', 'FLO': 'FLO', 'IONNA': 'IONNA', 'TESLA': 'Tesla', 'TESLA_DESTINATION': 'Tesla Destination', 'PETROCAN': 'Petro-Canada' };
const netName = x => { const s = String(x || '').trim(); return s in NETN ? NETN[s] : s.replace(/_/g, ' ').replace(/\s+Network$/i, ''); };
// The best plug of a station: DC from the units marked so and from CCS and CHAdeMO, AC from the others. J1772 gives 19 kW at most (80 A at 240 V).
// Without this split a fast charger with no power in the feed took the 12 kW of the AC post beside it, and an AC post's "40" (two sockets) stood as it was.
function plugsUs(units) { let dc = 0, ac = 0, n = 0;
  for (const u of Array.isArray(units) ? units : []) { let fast = 0; for (const [k, c] of Object.entries((u && u.connectors) || {})) { const w = +(c && c.power_kw) || 0; if (!(w > 0 && w <= 1000)) continue;
    if (w >= 20 && (/COMBO|CHADEMO/i.test(k) || /dc/i.test(u.charging_level || '') || (w >= 100 && !/destination/i.test(u.network || '')))) { dc = Math.max(dc, w); fast = 1; } else ac = Math.max(ac, w > 22 ? 19 : w); } n += fast; }
  return { dc, ac, n }; }
async function nrel(lang) {
  const cc = OSM[lang], key = process.env.NREL_API_KEY || 'DEMO_KEY';
  try { console.log('  nrel', cc);
    const j = await (await get('https://developer.nlr.gov/api/alt-fuel-stations/v1.json?fuel_type=ELEC&status=E&access=public&country=' + cc + '&limit=all&api_key=' + key, { timeout: 900000 })).json(), rows = [];
    for (const r of j.fuel_stations || []) { if (r.country && r.country !== cc) continue;
      const w = plugsUs(r.ev_charging_units), all = ['ev_dc_fast_num', 'ev_level2_evse_num', 'ev_level1_evse_num'].reduce((n, k) => n + (parseInt(r[k], 10) || 0), 0), dc = parseInt(r.ev_dc_fast_num, 10) || Math.min(w.n, all), top = dc ? w.dc : w.ac;
      // cards_accepted: A, D, M, V (card brands), Debit, CREDIT, APPLE_PAY, ANDROID_PAY ... (filled for about one station in nine).
      const card = lang === 'us' && /(^|\s)(A|D|M|V|Debit|CREDIT|APPLE_PAY|ANDROID_PAY)(\s|$)/.test(String(r.cards_accepted || ''));
      rows.push({ id: 'n' + r.id, la: num(r.latitude), lo: num(r.longitude), kw: top || (dc ? 50 : 0), p: all || 1, op: clip(netName(r.ev_network), 40), n: unmoji(r.station_name), dp: dc, ak: 0, pay: card ? 1 : 0 }); }
    if (rows.length < 1000) throw new Error('only ' + rows.length + ' stations');
    return { src: 'NREL Alternative Fuels Data Center', url: 'https://afdc.energy.gov/stations', lic: 'Public domain, U.S. Department of Energy', pay: lang === 'us' ? 1 : 0, ...pack(rows, lang) };
  } catch (e) { console.log('  nrel', String(e.message || e), '- using OpenStreetMap'); return osm(lang); }
}

// ---------- Spain: the ministry's register of public charging points, on the traffic authority's access point (DATEX II, once a day) ----------
// It lacks some places (a third of Zunder's, for example), so OpenStreetMap fills in where the register has nothing within 200 m.
const ESURL = ['nap', 'infocar'].map(h => 'https://' + h + '.dgt.es/datex2/v3/miterd/EnergyInfrastructureTablePublication/electrolineras.xml');
// The brand on the charger instead of the company in the register
const ESBRAND = [[/^charging together/i, 'Iberdrola | bp pulse'], [/^iberdrola/i, 'Iberdrola'], [/^endesa/i, 'Endesa X Way'], [/^repsol/i, 'Repsol'], [/easychargar/i, 'Zunder'], [/^cepsa/i, 'Moeve'], [/^plenoil/i, 'Plenergy'],
  [/^edp\b/i, 'EDP'], [/^etecnic/i, 'Etecnic'], [/^wenea/i, 'Wenea'], [/^totalenergies/i, 'TotalEnergies'], [/^fen[ií]e/i, 'Feníe Energía'], [/^barcelona de serveis/i, 'Endolla Barcelona'], [/^galp/i, 'Galp'], [/^acciona/i, 'ACCIONA'],
  [/^centros comerciales carrefour/i, 'Carrefour'], [/^ionity/i, 'IONITY'], [/electra spain/i, 'Electra'], [/^eranovum/i, 'Eranovum'], [/^remo\b/i, 'Remo'], [/^emovili/i, 'Emovili'], [/^prio\b/i, 'Prio'], [/^instavolt/i, 'InstaVolt'], [/^apk\b/i, 'APK Electric'], [/^powergo/i, 'PowerGo']];
const esOp = o => { const b = ESBRAND.find(x => x[0].test(o)); if (b) return b[1];
  let s = tidy(o), t; do { t = s; s = s.replace(/[\s,]+(?:S\.?\s?(?:[LA]\.?\s?(?:[UPL]\.?)?|C\.?(?:\s?C?\.?L\.?)?|R\.?L\.?|M\.?E\.?)|España|Espana|Spain|Iberia)$/i, ''); } while (s !== t); return low(s); };
// "Eliana, l'" -> "L'Eliana", "Coruña, A" -> "A Coruña", "Elx/Elche" -> "Elche" (in Navarre the Spanish name stands first)
const esTown = (t, prov) => { const k = tidy(t).split('/'); return tidy(k.length > 1 && !/navarra/i.test(prov) ? k[1] : k[0]).replace(/^(.+), (\p{L}{1,3}'?)$/u, (x, n, a) => up(a) + (a.endsWith("'") ? '' : ' ') + n); };
// "C. Jerónimo Sta. Fe, 41, 30800 Lorca, Murcia" -> "C. Jerónimo Sta. Fe 41, Lorca"; "Cr N-Ii , P.K. 21" -> "Ctra. N-II, P.K. 21"; no house number is written "0", "S/N" or "null"
const ESSMALL = /(?<=\s)(?:De|Del|Dels|Des|Do|Da|Dos|Das|Y|(?<=\sDe\s)(?:La|Las|Los|El|Les|Els)(?!\s(?:Palmas|Rioja|Habana|Mancha|Laguna|Línea|Coruña)))(?=\s)/gi;
const esAt = (a, town, prov) => { const is = (x, y) => words(x).join(' ') === words(y).join(' '); let t = esTown(town, prov), s = tidy(a).replace(/^[\s.,\-–]+(?=\p{L})/u, '').replace(/(?<=\p{L})-\.-(?=,)|\s*\|(?=\s*(?:,|$))/gu, '').replace(/^(?:[0-9A-Z]{4}\+[0-9A-Z]{2,3}|\d{5})[\s,]+/i, '').replace(/\([^)]*\)?|"/g, ' ').replace(/\bN[º°]\s?(?=\d)|,\s*s\/n(?=,)/gi, '');
  const z = s.match(/^(.*?\p{L}.*?)[,\s]+\d{5}(?:[,\s]+(\p{L}[^,]*))?(?:,.*)?$/u); if (z) { s = z[1]; if (z[2] && z[2].length > 3 && !is(z[2], prov) && !(words(t).join(' ') + ' ').startsWith(words(z[2]).join(' ') + ' ') && !/\s(?:de|del|la|las|los|el)$/i.test(z[2])) t = esTown(z[2], ''); } // Endesa cuts it: "35010 Las Palmas De"
  for (let o; o !== s;) { o = s; s = tidy(s).replace(/[,.|\s-]+(?:s[/.\s]{0,2}n[º°.]?|n\/a|null|0)?$|,\s*(?:España|Spain)$/i, ''); // then the province and the town at the end
    for (const x of [prov, town, t, ...tidy(town).split('/')]) { const h = s.slice(0, -x.length); if (x && h.length > 3 && is(s.slice(-x.length), x) && /[\s,]$/.test(h) && !/\b(?:de|del|a|la|el)\s$/i.test(h)) s = h; } }
  s = low(s).replace(/^(?:Cl|C)\b[./]?\s*(?=\p{L})/u, 'C/ ').replace(/^(?:Cr|Ctra|Carr)\b\.?\s*/, 'Ctra. ').replace(ESSMALL, w => w.toLowerCase()).replace(/\b(?:\p{L}{1,2}-(?:\d+\p{L}?|[ivx]+)|[IVX][ivx]+)\b/gu, w => w.toUpperCase()).replace(/^((?:Nacional |Ctra\. )?(?:\p{L}{1,3}-)?\d+\p{L}?)\s*,\s*(?=\d+(?:$|,))/u, '$1 km ')
    .replace(/(?<=\p{L})\s*,\s*(?=\d+\s?\p{L}?(?:\s?[-/]\s?\d+)?(?:$|,))/u, ' ');
  return inTown(s, low(t).replace(ESSMALL, w => w.toLowerCase())); };
// The register's own codes and prefixes: "VRS-00015/16", "NA-MurilloElCuende-001", "Repsol ES, CRED El Marin", "US_003_Arganda_del_Rey", "9078-Igualada", "Cunit - SELBA EdRSR 3 Biblioteca"
const esName = n => tidy(n).replace(/^[A-Z]{2,4}-(?:\d{5}(?:\/\d+)?|\?+)$/, '').replace(/^(?:E-)?\p{Lu}\p{L}{0,2}-.+-\d{2,3}(?:-\d)?$/u, '').replace(/^Repsol(?: ES)?, (?:CRED |DA |DC - )?/i, 'Repsol ').replace(/^ES BP /i, 'BP ').replace(/^(?:JV|SMAP|PR|US \d{3}|PUNTO DE RECARGA(?: DE)?) /i, '').replace(/^\d{4}\s?-\s?(?=\p{L})/u, '')
  .replace(/[\s-]*(?:(?:SELBA|INGETEAM|CIRCUTOR) )?EdRS?R \d+/i, '').replace(/[,\s]+\d{5}\s\D+\sESP$|[,\s]+Spain$/i, '').replace(/(?:\s-\s?\d|\s?-\s?0\d|[\s-]+0\d{1,2})$/, '').replace(ESSMALL, w => w.toLowerCase());
// Endesa's names are codes, but its addresses begin with the place: "5 - Sercotel Plaza Feria - Av. De La Diag." -> "Sercotel Plaza Feria", "Av. De La Diag."
const ESPLACE = /^(?:\d+ - )?(.*\p{L}{3}.*?)(?:\s+-\s+|,\s+)((?:c|cl|calle|carrer|av|avd|avda|avenida|avinguda|pl|pla?za|plaça|ctra|cr|carretera|pg|pº|paseo|passeig|rda|ronda|r[uú]a|cam[ií]|camino|urb|pol|pol[ií]gono|n|a|ap|km|\p{L}{1,3}-\d+)(?=[.,/\s-]).*)$/iu;
const esWhere = (nm, a, town, prov) => { const n = esName(nm), q = /\p{Ll}{3}|\s/u.test(n) ? null : tidy(a).match(ESPLACE); return q ? { n: inTown(low(q[1]).replace(ESSMALL, w => w.toLowerCase()), low(esTown(town, prov))), at: esAt(q[2], town, prov) } : { n, at: esAt(a, town, prov) }; };
async function es() {
  let x = ''; for (const u of ESURL) try { x = await (await get(u)).text(); if (x.includes('energyInfrastructureSite ')) break; } catch (e) { console.log('  es', String(e.message || e)); }
  const ent = s => s.replace(/&(?:amp|lt|gt|quot|apos|#(\d+));/g, (m, d) => d ? String.fromCodePoint(+d) : { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }[m]), one = (b, re) => ent((b.match(re) || [])[1] || ''), rows = [];
  for (const b of x.split('<egi:energyInfrastructureSite ').slice(1)) { const line = l => one(b, new RegExp('>' + l + ': ?([^<]*)<')), nm = one(b.split('<egi:energyInfrastructureStation ')[0], /<fac:name>\s*<com:values>\s*<com:value [^>]*>([^<]*)</);
    if (/pr[oó]ximamente/i.test(nm)) continue; // not open yet
    const pts = b.split('<egi:refillPoint ').slice(1).map(p => p.split('<egi:connector>').slice(1).map(c => ({ w: Math.min(num(one(c, /<egi:maxPowerAtSocket>([^<]*)</)) / 1000 || 0, 500), dc: /<egi:chargingMode>mode4DC|COMBO<|chademo</.test(c) })).map(c => ({ w: c.w, dc: c.dc || c.w >= 50 }))); if (!pts.length) continue;
    const max = f => Math.max(0, ...pts.flat().filter(f).map(c => c.w));
    rows.push({ la: num(one(b, /<loc:latitude>([^<]*)</)), lo: num(one(b, /<loc:longitude>([^<]*)</)), kw: max(() => 1), p: pts.length, op: clip(esOp(one(b, /<fac:operator[\s\S]*?<com:value [^>]*>([^<]*)</)), 40), ...esWhere(nm, line('Dirección'), line('Municipio'), line('Provincia')),
      dp: pts.filter(p => p.some(c => c.dc)).length, ak: max(c => !c.dc), pay: /Methods>(?:creditCard|debitCard|pinpad)</.test(b) ? 1 : 0 }); }
  if (rows.length < 5000) throw new Error('MITECO: only ' + rows.length + ' sites');
  const d = pack(named(rows)), m = await osm('es'), cell = new Map(), at = (a, b) => Math.floor(a * 100) + ',' + Math.floor(b * 100); let more = 0;
  for (const r of d.s) (cell.get(at(r[0], r[1])) || cell.set(at(r[0], r[1]), []).get(at(r[0], r[1]))).push(r);
  for (const r of m.s) { const k = Math.cos(r[0] * Math.PI / 180); let near = false;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const q of cell.get(at(r[0] + i / 100, r[1] + j / 100)) || []) near ||= Math.hypot((q[0] - r[0]) * 111200, (q[1] - r[1]) * 111200 * k) < 200;
    if (near) continue; const op = m.ops[r[4]]; let i = d.ops.indexOf(op); if (i < 0) i = d.ops.push(op) - 1; d.s.push([...r.slice(0, 4), i, ...r.slice(5)]); more++; }
  console.log('  es register', d.s.length - more, 'and OpenStreetMap', more); d.s.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { src: 'MITECO, OpenStreetMap', url: 'https://nap.dgt.es/en/dataset/puntos-de-recarga-electrica-para-vehiculos', lic: 'ODbL, © OpenStreetMap contributors; MITECO data CC BY 4.0', pay: 1, ...d };
}

// ---------- United Kingdom: the operators' own open data where it needs no key, OpenStreetMap for everybody else ----------
// The Public Charge Point Regulations 2023 make every operator publish its points and prices (OCPI). There is no national collection since the registry
// closed in November 2024, and most ask for a form or a contract first (bp pulse, Shell and ubitricity, InstaVolt, Gridserve, Osprey, Ionity).
// These three do not: 608 fast hubs of MFG, of which OpenStreetMap knew 53, and 7,700 lamp posts and car parks of char.gy and Clenergy.
const UKOPEN = [['MFG EV Power', 'https://opendata.motorfuelgroup.net/', /\bmfg\b|^motor fuel group/i], ['char.gy', 'https://char.gy/open-ocpi/', /^char\.?gy/i],
  ['Clenergy EV', 'https://api.clenergy.online/development/pcpr/', /^clenergy/i]];
// char.gy gives 50 places a page and closes the door for minutes after some hundred requests in five: one page every three seconds, seven minutes in all
async function ocpiAll(url) { const out = [];
  for (let n = 0, bad = 0; n < 300; n++) { let r; try { r = await get(url + '?limit=1000&offset=' + out.length, { timeout: 90000, headers: { 'user-agent': 'evpark-stations/1.0 (https://evpark.si)' } }); }
    catch (e) { if (!out.length || ++bad > 2) throw e; await sleep(310000); continue; }
    const j = await r.json(), a = Array.isArray(j) ? j : j.data || []; out.push(...a);
    if (!a.length || out.length >= (+r.headers.get('x-total-count') || 0)) break; await sleep(3200); }
  return out; }
// Slips of the feeds, put right or left out: latitude and longitude the wrong way round; a longitude without its minus sign (one bay of a car park in Leeds
// stood in the North Sea, its nine neighbours in Leeds); places outside the UK (Dublin, St Lucia); and a place far from its postcode: more than 75 km from
// the middle of its postcode area ("LS2 9JT" -> LS) with no other place of that area within 40 km (LL goes from Wrexham to Holyhead).
function ukPlaces(all) {
  const area = r => (/^([A-Z]{1,2})\d[A-Z\d]?\s*\d[A-Z]{2}$/.exec(String(r.z || '').trim().toUpperCase()) || [])[1] || '', by = new Map(), n = new Map(), mid = v => v.sort((x, y) => x - y)[v.length >> 1], at = (r, f = 1) => r.la.toFixed(3) + ',' + (r.lo * f).toFixed(3);
  for (const r of all) if (r.lo > 49.8 && r.lo < 60.9 && Math.abs(r.la) < 9) [r.la, r.lo] = [r.lo, r.la];
  const here = r => r.la > 49.8 && r.la < 60.9 && r.lo > -8.2 && r.lo < 1.8 && !(r.la > 51.3 && r.la < 55.25 && r.lo < -5.42 && area(r) !== 'BT'), km = (r, m) => Math.hypot((r.la - m.la) * 111.2, (r.lo - m.lo) * 111.2 * Math.cos(r.la * Math.PI / 180));
  for (const r of all) n.set(at(r), (n.get(at(r)) || 0) + 1);
  for (const r of all) if (Math.abs(r.lo) > .02 && (n.get(at(r, -1)) || 0) > n.get(at(r))) { console.log('  turned', r.n, r.at); r.lo = -r.lo; }
  const rows = all.filter(here); for (const r of rows) if (area(r)) (by.get(area(r)) || by.set(area(r), []).get(area(r))).push(r);
  const out = rows.filter(r => { const v = by.get(area(r)) || []; if (v.length < 5) return true; const c = { la: mid(v.map(x => x.la)), lo: mid(v.map(x => x.lo)) }, t = { ...r, lo: -r.lo };
    if (km(r, c) <= 75 || v.some(x => km(x, r) > .5 && km(x, r) < 40)) return true; if (km(t, c) < 40) { console.log('  turned', r.n, r.at); r.lo = -r.lo; return true; } console.log('  astray', r.op, r.n, r.at, r.z); return false; });
  console.log('  uk places', out.length, 'of', all.length); return out;
}
// Clenergy names every device ("Neath MSCP - 7", "UoL Cavendish Road 2", "Block B (socket 1)", "(BAY 4) - Cooper's Square Car Park - VPP001177"): codes, and
// a number after a dash or in brackets, go; a plain number at the end goes where a neighbour with the same postcode has the same name.
const PART = '(?:(?:ev )?charger|socket|unit|bay|post|connector|charge ?point)', NO = '(?:\\d{1,2}|one|two|three|four|five|six)';
const CUTS = [/^\(\d+ ?kW\)\s*/i, new RegExp('^\\(' + PART + '\\s*\\w{1,3}\\)\\s*-?\\s*', 'i'), /^[A-Z]{1,4}\d{3,}\s*-?\s*(?=\p{L})/u, /[\s-]+[A-Z]{2,5}\d{4,}$/, /\s+\d{5,}$/, new RegExp('\\s*\\(' + PART + '\\s*\\w{1,3}\\)$', 'i'), new RegExp('\\s*-\\s*(?:' + PART + '\\s*)?' + NO + '$', 'i'), new RegExp('\\s+' + PART + '\\s+#?' + NO + '$', 'i')];
function ukNames(rows) { const keep = (n, m) => /\p{L}{3}/u.test(m) ? m : n, cut = n => CUTS.reduce((a, re) => keep(a, a.replace(re, '')), n), bare = n => keep(n, n.replace(new RegExp('\\s+#?' + NO + '$', 'i'), '')), k = r => bare(r.n).toLowerCase() + '|' + (r.z || r.at), seen = new Map();
  for (const r of rows) { r.n = cut(r.n); seen.set(k(r), (seen.get(k(r)) || 0) + 1); }
  for (const r of rows) if (seen.get(k(r)) > 1) r.n = bare(r.n); return rows; }
// "Lanchester Road, adjacent to 49 Middlemarch Road - b": the street is enough for a lamp post
const street = a => { const b = a.replace(/[\s,(-]*\b(?:adj(?:acent)?|opp(?:osite)?|outside|o\/s|corner (?:with|of)|near|behind|junction (?:with|of)|side of)\b.*$/i, ''); return /\p{L}{3}/u.test(b) ? b : a; };
async function en() {
  const m = await osm('en'), day = new Date().toISOString().slice(0, 10), rows = [], own = [], file = 'stations/en.json', was = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { s: [], ops: [], src: '' };
  for (const [op, base, is] of UKOPEN) { let mine = [];
    try { const tar = new Map();
      for (const t of await ocpiAll(base + 'tariffs')) { const p = ocpiPrice(t, day, 'GBP', 20); if (p) tar.set(t.id, JSON.stringify(p)); }
      for (const l of await ocpiAll(base + 'locations')) { const c = l.coordinates || {}, ev = (l.evses || []).filter(e => !/REMOVED|PLANNED/.test(e.status || '')), la = num(c.latitude), lo = num(c.longitude);
        if (l.publish === false || !ev.some(e => e.status !== 'INOPERATIVE') || !okPos(la, lo)) continue; // all inoperative: not open yet
        const pr = [[], []], con = ev.map(e => { const cs = e.connectors || [], w = Math.max(0, ...cs.map(ocpiKw)), dc = cs.some(x => /DC/.test(x.power_type || '')) || w >= 50;
          for (const x of cs) for (const id of x.tariff_ids || []) if (tar.has(id)) pr[/DC/.test(x.power_type || '') || (dc && cs.length < 2) ? 1 : 0].push(tar.get(id)); return { w, dc }; });
        // A lamp post is named "Opposite 25 Grovelands Road": the street stands for all of them in it
        mine.push({ id: op + l.id, la, lo, z: String(l.postal_code || ''), kw: Math.max(0, ...con.map(x => x.w)), p: ev.length, op, n: op === 'char.gy' ? '' : tidy(l.name), at: inTown(low(op === 'char.gy' ? street(tidy(l.address)) : tidy(l.address)), low(tidy(l.city))),
          dp: con.filter(x => x.dc).length, ak: Math.max(0, ...con.filter(x => !x.dc).map(x => x.w)), pay: 0, ap: often(pr[0]), dq: often(pr[1]) }); }
      console.log('  ' + op, 'prices', tar.size, 'locations', mine.length); if (mine.length < 100) throw new Error('only ' + mine.length + ' locations'); }
    catch (e) { // a feed that fails keeps yesterday's rows; before its first day the map speaks for it
      const pr = i => i ? JSON.stringify(was.pr[i - 1]) : ''; mine = was.src.includes(op) ? was.s.filter(x => was.ops[x[4]] === op).map(x => ({ la: x[0], lo: x[1], kw: x[2], p: x[3], op, n: x[5], dp: x[6], ak: x[7], pay: 0, ap: pr(x[9]), dq: pr(x[10]) })) : [];
      console.log('  ' + op + ':', mine.length ? mine.length + ' rows of the previous file' : 'as in OpenStreetMap today', String(e.message || e)); }
    if (mine.length) { rows.push(...mine); own.push([op, is]); } }
  if (!own.length) return m;
  // An operator whose own data is here needs no second row from the map, nor does a place on the map without an operator right beside one of theirs
  const d = pack(named(ukNames(ukPlaces(rows))), 'en'), cell = new Set(d.s.flatMap(r => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => (Math.round(r[0] * 2000) + i) + ',' + (Math.round(r[1] * 1200) + j))))); let more = 0;
  for (const r of m.s) { const op = m.ops[r[4]]; if (own.some(x => x[1].test(op || '')) || (!op && cell.has(Math.round(r[0] * 2000) + ',' + Math.round(r[1] * 1200)))) continue;
    let i = d.ops.indexOf(op); if (i < 0) i = d.ops.push(op) - 1; d.s.push([...r.slice(0, 4), i, ...r.slice(5)]); more++; }
  console.log('  en operators', d.s.length - more, 'and OpenStreetMap', more, 'of', m.s.length); d.s.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { ...m, src: own.map(x => x[0]).join(', ') + ', OpenStreetMap', lic: 'ODbL, © OpenStreetMap contributors; operators\' open data (Public Charge Point Regulations 2023)', ...d };
}

const SRC = { tr, de, fr, nl, es, en, us: nrel, ca: nrel };
// Places for trucks only (Milence, "Trucks Only" on the motorway, truck makers' yards): no car is sent there. Not in North America, where a
// "Ford Truck Center" sells cars
const TRUCK = /^milence\b|\be-?trucks?\b|\btrucks? (?:only|charge|charging|parking|& bus)\b|\s-\s*trucks?\s*-\s|ładowania autobus|\b(?:best|uno-x|ford|volvo|daimler|man|scania|iveco|renault) trucks?\b|^[\p{L}\d&-]+ trucks?$|\bpark your truck\b|\b(?:e-)?lkw\b|\bpoids.?lourds?\b|\bvrachtwagens?\b/iu;
const forCars = (lang, d) => { if (lang !== 'us' && lang !== 'ca') d.s = d.s.filter(x => ![x[5], d.ops[x[4]]].some(t => TRUCK.test(t || '') && !/\bpkw\b/i.test(t))); return d; };

// The ground around the stations, as rectangles that do not overlap: the workflow cuts these out of the country file to find the streets
// and sites next to a station (node fetch-stations.mjs --spots stations.geojsonseq spots.geojson). A cell is 111 m high and 80 to 160 m wide.
const CELL = [.001, .0015];
function spots(from, to) {
  const rows = new Map();
  for (const r of fromFile(from, 'x')) { const i = Math.floor(r.la / CELL[0]), j = Math.floor(r.lo / CELL[1]);
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) (rows.get(i + a) || rows.set(i + a, new Set()).get(i + a)).add(j + b); }
  const box = [];
  for (const [i, set] of rows) { const l = [...set].sort((x, y) => x - y); let a = l[0];
    l.forEach((j, k) => { if (l[k + 1] === j + 1) return; const [s, n] = [i, i + 1].map(v => +(v * CELL[0]).toFixed(4)), [w, e] = [a, j + 1].map(v => +(v * CELL[1]).toFixed(4)); box.push([[[w, s], [e, s], [e, n], [w, n], [w, s]]]); a = l[k + 1]; }); }
  writeFileSync(to, JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: box } })); console.log('  spots', box.length);
}

async function main() {
  if (process.argv[2] === '--spots') return spots(process.argv[3], process.argv[4]);
  mkdirSync('stations', { recursive: true });
  const langs = process.argv.slice(2).filter(l => SRC[l] || OSM[l]);
  for (const lang of langs.length ? langs : ['tr', 'de', 'fr', ...Object.keys(OSM)]) {
    const file = 'stations/' + lang + '.json';
    try { const t0 = Date.now(), d = atHome(lang, forCars(lang, await (SRC[lang] || osm)(lang)));
      const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
      const had = prev ? oneSite(prev.s.filter(x => !OSM[lang] || SRC[lang] || !NOTCAR.test(x[5] + ' | ' + prev.ops[x[4]])).map(x => ({ la: x[0], lo: x[1], kw: x[2], p: x[3], op: prev.ops[x[4]], n: x[5], dp: x[6], ak: x[7], pay: 0 }))).length : 0;
      if (had > 500 && d.s.length < had * .7) throw new Error('only ' + d.s.length + ' stations, previous file had ' + had + '; keeping it');
      if (prev && JSON.stringify([prev.s, prev.ops, prev.pr]) === JSON.stringify([d.s, d.ops, d.pr])) { console.log(lang, 'unchanged', d.s.length); continue; }
      writeFileSync(file, JSON.stringify({ d: new Date().toISOString(), src: d.src, url: d.url, lic: d.lic, n: d.s.length, ...(d.pay ? { pay: d.pay } : {}), ...(d.pr ? { pr: d.pr } : {}), ops: d.ops, s: d.s }));
      console.log(lang, d.s.length, 'stations', ((Date.now() - t0) / 1000).toFixed(0) + 's');
    } catch (e) { console.log('::warning::' + lang + ' stations kept from the previous run: ' + String(e.message || e)); }
    await sleep(5000);
  }
}
main();

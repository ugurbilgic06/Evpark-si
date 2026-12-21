// TEMPORARY (21 Dec 2026, removed after one run): how much of each station source says how you can pay
// (bank card, contactless, no app) and when it is open. Prints counts only; writes nothing.
import { gunzipSync } from 'node:zlib';
const UA = 'evpark-stations/1.0 (https://evpark.si)';
const get = async (url, opt = {}) => { const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(opt.timeout || 900000) }); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r; };
function csv(t, sep) { const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c; }
  if (f || row.length) { row.push(f); rows.push(row); } return rows; }
const tally = (m, k, n = 1) => { m[k] = (m[k] || 0) + n; };
const top = (m, n = 25) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';

async function de() {
  const page = await (await get('https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/DownloadundKontakt.html')).text();
  const href = [...page.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).find(h => /ladesaeulenregister/i.test(h) && /\.csv/i.test(h));
  const t = new TextDecoder('utf-8').decode(new Uint8Array(await (await get(new URL(href, 'https://www.bundesnetzagentur.de/').href)).arrayBuffer()));
  const all = csv(t, ';'), h = all.findIndex(r => r.some(c => /Breitengrad/i.test(c))), H = all[h].map(c => c.trim());
  console.log('DE columns:', H.join(' | '));
  const pc = H.map((c, i) => [c, i]).filter(([c]) => /bezahl|zahl|payment|authentif|zugang|öffnungs|oeffnungs|zeiten/i.test(c));
  console.log('DE payment/hours-like columns:', pc.map(x => x[0]).join(' | ') || '(none)');
  const cSt = H.findIndex(c => /^Status/i.test(c)), cArt = H.findIndex(c => /Art der Lade/i.test(c));
  let n = 0, fast = 0; const has = {}, fastHas = {}, val = {}, card = { all: 0, fast: 0 };
  for (const r of all.slice(h + 1)) { if (r.length < H.length - 2) continue; if (cSt > -1 && r[cSt] && !/betrieb/i.test(r[cSt])) continue;
    n++; const f = cArt > -1 && /schnell/i.test(r[cArt]); if (f) fast++; let c = false;
    for (const [name, i] of pc) { const v = String(r[i] || '').trim(); if (!v) continue; tally(has, name); if (f) tally(fastHas, name);
      for (const x of v.split(/[,;]/)) { const y = x.trim(); if (y) tally(val, name + ': ' + y); }
      if (/bezahl/i.test(name) && /kreditkarte|debitkarte|girocard|ec-karte|kontaktlos|contactless/i.test(v)) c = true;
      if (/bezahl/i.test(name) && /onlinezahl/i.test(v)) tally(card, f ? 'onlineFast' : 'onlineSlow');
      if (/bezahl/i.test(name) && /kreditkarte|debitkarte|onlinezahl|kostenlos$|bargeld/i.test(v)) tally(card, f ? 'noAppFast' : 'noAppSlow'); }
    if (c) { card.all++; if (f) card.fast++; } }
  console.log('DE ad hoc online (QR/web):', (card.onlineFast || 0) + (card.onlineSlow || 0), '| fast', card.onlineFast || 0, '| any no-app way (bank card, online, free, cash):', (card.noAppFast || 0) + (card.noAppSlow || 0), pct((card.noAppFast || 0) + (card.noAppSlow || 0), n), '| fast', card.noAppFast || 0, pct(card.noAppFast || 0, fast));
  console.log('DE in operation', n, 'fast', fast, '| with a value:', JSON.stringify(has), '| fast with a value:', JSON.stringify(fastHas));
  console.log('DE bank card (credit/debit, reader or NFC):', card.all, pct(card.all, n), '| fast:', card.fast, pct(card.fast, fast));
  console.log('DE values', JSON.stringify(top(val, 45)));
}

async function fr() {
  let res = [];
  for (const id of ['685965d0ab901919e14a4a1b', '5448d3e0c751df01f85d0572']) { try { const j = await (await get('https://www.data.gouv.fr/api/1/datasets/' + id + '/')).json();
    res = (j.resources || []).filter(r => /csv/i.test(r.format || r.url) && /irve-statique/.test((r.schema && r.schema.name) || '')).sort((a, b) => (b.filesize || 0) - (a.filesize || 0)); if (res.length) break; } catch (e) { console.log('fr dataset', id, String(e.message || e)); } }
  const t = new TextDecoder('utf-8').decode(new Uint8Array(await (await get(res[0].url)).arrayBuffer())), all = csv(t, ','), H = all[0].map(c => c.trim());
  console.log('FR columns:', H.join(' | '));
  const cols = ['paiement_acte', 'paiement_cb', 'paiement_autre', 'gratuit', 'condition_acces', 'horaires'].map(n => [n, H.indexOf(n)]).filter(x => x[1] > -1);
  const cKw = H.indexOf('puissance_nominale'), cId = H.indexOf('id_station_itinerance'), st = new Map();
  let i = 0; for (const r of all.slice(1)) { if (r.length < H.length - 2) continue; let k = parseFloat(String(r[cKw]).replace(',', '.')) || 0; if (k > 1000) k /= 1000;
    const id = r[cId] || 'row' + (i++), o = st.get(id) || { fast: false, v: {} }; if (k >= 50) o.fast = true;
    for (const [n, j] of cols) { const v = String(r[j] || '').trim(); if (!v) continue; const l = v.toLowerCase(); o.v[n] = n === 'horaires' ? (/24\/7/.test(v) ? '24/7' : 'other hours') : (o.v[n] === 'true' ? 'true' : l); } st.set(id, o); }
  const out = {}; let fast = 0; for (const o of st.values()) { if (o.fast) fast++; for (const [n] of cols) { tally(out, n + '=' + (o.v[n] || '(empty)')); if (o.fast) tally(out, 'FAST ' + n + '=' + (o.v[n] || '(empty)')); } }
  console.log('FR stations', st.size, 'fast', fast); for (const [k, v] of top(out, 80)) console.log('  FR', k, v, pct(v, k.startsWith('FAST') ? fast : st.size));
}

async function nl() {
  let buf = Buffer.from(await (await get('https://opendata.ndw.nu/charging_point_locations_ocpi.json.gz')).arrayBuffer()); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
  const j = JSON.parse(buf.toString('utf8')), L = Array.isArray(j) ? j : j.data || [];
  const cap = {}, capFast = {}, keys = {}, evk = {}, oh = {}; let n = 0, fast = 0, pay = 0, fastPay = 0;
  for (const l of L) { const ev = (l.evses || []).filter(e => !/REMOVED|PLANNED/.test(e.status || '')); if (!ev.length) continue; n++;
    for (const k of Object.keys(l)) tally(keys, k); for (const e of ev) for (const k of Object.keys(e)) tally(evk, k);
    const f = ev.some(e => (e.connectors || []).some(x => /DC/.test(x.power_type || '') || (x.max_electric_power || 0) >= 50000)); if (f) fast++;
    const cs = new Set(ev.flatMap(e => e.capabilities || [])); for (const c of cs) { tally(cap, c); if (f) tally(capFast, c); }
    if ([...cs].some(c => /CREDIT_CARD|DEBIT_CARD|CONTACTLESS|PED_TERMINAL/.test(c))) { pay++; if (f) fastPay++; }
    tally(oh, l.opening_times ? (l.opening_times.twentyfourseven ? '24/7' : 'hours') : '(none)'); }
  console.log('NL locations', n, 'fast', fast, '| card or contactless capability:', pay, pct(pay, n), '| fast:', fastPay, pct(fastPay, fast));
  console.log('NL capabilities', JSON.stringify(top(cap, 30))); console.log('NL fast capabilities', JSON.stringify(top(capFast, 30)));
  console.log('NL location keys', JSON.stringify(top(keys, 40))); console.log('NL evse keys', JSON.stringify(top(evk, 40))); console.log('NL opening_times', JSON.stringify(oh));
}

async function us() {
  const key = process.env.NREL_API_KEY || 'DEMO_KEY';
  const j = await (await get('https://developer.nlr.gov/api/alt-fuel-stations/v1.json?fuel_type=ELEC&status=E&access=public&country=US&limit=all&api_key=' + key, { timeout: 900000 })).json(), F = j.fuel_stations || [];
  const cards = {}, has = { cards: 0, pricing: 0, hours: 0, fastCards: 0 }; let fast = 0;
  for (const s of F) { const f = (s.ev_dc_fast_num || 0) > 0; if (f) fast++; const c = String(s.cards_accepted || '').trim();
    if (c) { has.cards++; if (f) has.fastCards++; for (const x of c.split(/\s+/)) tally(cards, x); } if (s.ev_pricing) has.pricing++; if (s.access_days_time) has.hours++; }
  console.log('US stations', F.length, 'fast', fast, '| cards_accepted filled:', has.cards, pct(has.cards, F.length), '| fast:', has.fastCards, pct(has.fastCards, fast), '| ev_pricing:', has.pricing, '| hours:', has.hours);
  console.log('US cards_accepted codes', JSON.stringify(top(cards, 20)));
}

async function osm() {
  for (const [cc, name] of [['GB', 'United Kingdom'], ['ES', 'Spain'], ['IT', 'Italy']]) {
    const q = `[out:json][timeout:300];area["ISO3166-1"="${cc}"][admin_level=2]->.a;` + ['', '["payment:credit_cards"="yes"]', '["payment:debit_cards"="yes"]', '["payment:contactless"="yes"]', '["payment:app"="yes"]', '["authentication:none"="yes"]', '["opening_hours"]', '["opening_hours"="24/7"]']
      .map(t => `nwr["amenity"="charging_station"]${t}(area.a);out count;`).join('');
    for (const ep of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) { try {
      const j = await (await get(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded' }, timeout: 400000 })).json();
      const c = (j.elements || []).map(e => +(e.tags && e.tags.total) || 0);
      console.log('OSM', name, 'charging stations', c[0], '| credit card yes', c[1], pct(c[1], c[0]), '| debit', c[2], '| contactless', c[3], pct(c[3], c[0]), '| app yes', c[4], '| no sign-in needed', c[5], '| opening_hours', c[6], pct(c[6], c[0]), '| of which 24/7', c[7]); break;
    } catch (e) { console.log('OSM', name, ep, String(e.message || e)); } } }
}
async function gb() {
  const { readFileSync } = await import('node:fs'); const t = readFileSync(process.env.OSM_FILE, 'utf8').split('\n').filter(Boolean), m = {}; let n = 0;
  for (const line of t) { let j; try { j = JSON.parse(line.replace(/^\x1e/, '')); } catch (e) { continue; } const g = j.properties || {}; if (g.amenity !== 'charging_station') continue; n++;
    for (const k of ['payment:credit_cards', 'payment:debit_cards', 'payment:contactless', 'payment:app', 'payment:cash', 'authentication:none', 'authentication:contactless', 'authentication:app', 'opening_hours', 'fee']) if (g[k] != null) tally(m, k + '=' + (k === 'opening_hours' ? (g[k] === '24/7' ? '24/7' : 'other') : g[k])); }
  console.log('OSM GB charging stations', n); for (const [k, v] of top(m, 40)) console.log('  OSM GB', k, v, pct(v, n));
}
const part = process.argv[2]; await ({ de, fr, nl, us, osm, gb })[part]();

// Branch only: which address and site name fields the official station files of Germany, the Netherlands and France carry, and how full they are.
import { gunzipSync } from 'node:zlib';
const UA = 'evpark-stations/1.0 (https://evpark.si; info@vardan.systems)';
const get = async u => { const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r; };
function csv(s, sep, max = 1e9) { const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length && rows.length < max; i++) { const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c; }
  return rows; }
const some = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
const full = (rows, H) => H.map((h, i) => h + ' ' + Math.round(rows.filter(r => String(r[i] || '').trim()).length / rows.length * 100) + '%').join(' | ');
async function de() {
  const page = await (await get('https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/DownloadundKontakt.html')).text();
  const href = [...page.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).find(h => /ladesaeulenregister/i.test(h) && /\.csv/i.test(h));
  const b = new Uint8Array(await (await get(new URL(href, 'https://www.bundesnetzagentur.de/').href)).arrayBuffer());
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); }
  const all = csv(t, ';'), h = all.findIndex(r => r.some(c => /Breitengrad/i.test(c))), H = all[h].map(c => c.trim()), rows = all.slice(h + 1).filter(r => r.length >= H.length - 2);
  console.log('DE', rows.length, full(rows, H.slice(0, 24)));
  const col = re => H.findIndex(c => re.test(c)), pick = [/^Betreiber/i, /Anzeigename/i, /^Stra/i, /^Hausnummer/i, /^Adresszusatz/i, /^Ort$/i, /Standortbezeichnung/i].map(col); console.log('cols', pick.join(','));
  for (const r of some(rows, 40)) console.log('  ', pick.map(i => i < 0 ? '-' : r[i]).join(' | ')); }
async function nl() {
  let b = Buffer.from(await (await get('https://opendata.ndw.nu/charging_point_locations_ocpi.json.gz')).arrayBuffer()); if (b[0] === 0x1f) b = gunzipSync(b);
  const j = JSON.parse(b.toString('utf8')), a = Array.isArray(j) ? j : j.data, k = ['name', 'address', 'postal_code', 'city', 'operator', 'suboperator', 'owner', 'directions', 'parking_type'];
  console.log('NL', a.length, k.map(x => x + ' ' + Math.round(a.filter(l => l[x]).length / a.length * 100) + '%').join(' | '));
  const code = a.filter(l => l.name && !/[^\W\d_]{3}/.test(l.name.replace(new RegExp((l.operator?.name || '-').split(/\W+/)[0] || '-', 'i'), '')));
  for (const l of [...some(a, 22), null, ...some(code, 14)]) console.log('  ', l ? [l.operator?.name, l.name, l.address, l.city].join(' | ') : '-- code names ' + code.length); }
async function fr() {
  const j = await (await get('https://www.data.gouv.fr/api/1/datasets/685965d0ab901919e14a4a1b/')).json();
  const res = j.resources.filter(r => /csv/i.test(r.format || r.url) && /irve-statique/.test(r.schema?.name || '')).sort((x, y) => (y.filesize || 0) - (x.filesize || 0))[0];
  const all = csv(new TextDecoder().decode(await (await get(res.url)).arrayBuffer()), ','), H = all[0].map(c => c.trim()), rows = all.slice(1), c = n => H.indexOf(n);
  console.log('FR', rows.length, full(rows, H.slice(0, 20)));
  const p = ['nom_operateur', 'nom_enseigne', 'nom_station', 'adresse_station', 'consolidated_commune'].map(c); const code = rows.filter(r => /[*/]|[0-9a-f]{12}|\d{5}/.test(r[p[2]] || ''));
  for (const r of [...some(rows, 22), null, ...some(code, 14)]) console.log('  ', r ? p.map(i => i < 0 ? '-' : r[i]).join(' | ') : '-- code names ' + code.length); }
for (const f of [de, nl, fr]) try { await f(); } catch (e) { console.log('::warning::' + f.name + ' ' + (e.message || e)); }

// Branch only: which columns does the German register have, and what stands in the ones we do not read yet?
import { readFileSync } from 'node:fs';
const src = readFileSync('.github/scripts/fetch-stations.mjs', 'utf8'), page = await (await fetch('https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/DownloadundKontakt.html')).text();
const href = [...page.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).find(h => /ladesaeulenregister/i.test(h) && /\.csv/i.test(h));
const buf = Buffer.from(await (await fetch(new URL(href, 'https://www.bundesnetzagentur.de/').href)).arrayBuffer()); let t = buf.toString('utf8'); if (t.includes('�')) t = buf.toString('latin1');
const csv = new Function('return ' + src.slice(src.indexOf('function csv('), src.indexOf('const num =')))(), all = csv(t, ';'), h = all.findIndex(r => r.some(c => /Breitengrad/i.test(c))), H = all[h].map(c => c.trim()), rows = all.slice(h + 1).filter(r => r.length >= H.length - 2);
console.log('COLUMNS', H.join(' | ')); console.log('ROWS', rows.length);
const top = (i, n) => { const m = new Map(); for (const r of rows) { const k = String(r[i] || '').trim(); m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => (x[0] || '(empty)').slice(0, 60) + ' ' + x[1]).join(' | '); };
H.forEach((c, i) => { if (!/public key|evse|straße|hausnummer|postleit|grad|datum|-id/i.test(c)) console.log('-', c, '::', top(i, 14)); });
for (let i = 0; i < 10; i++) { const r = rows[(i * 7919 + 13) % rows.length]; console.log('ROW', H.map((c, j) => r[j] && !/public key/i.test(c) ? c + '=' + r[j] : '').filter(Boolean).join('; ').slice(0, 900)); }

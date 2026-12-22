// Prints what the French static file says about prices ("tarification", free text). Keeps nothing. Run by store-kit-probe.yml ("frhead").
import { readFileSync } from 'node:fs';
const src = readFileSync('.github/scripts/fetch-stations.mjs', 'utf8'), csv = new Function('return ' + src.slice(src.indexOf('function csv('), src.indexOf('const num =')))();
const UA = { 'User-Agent': 'evpark-stations/1.0 (https://evpark.si)' };
const j = await (await fetch('https://www.data.gouv.fr/api/1/datasets/685965d0ab901919e14a4a1b/', { headers: UA })).json();
for (const r of j.resources || []) console.log('resource', r.title, '|', r.format, '|', r.schema && r.schema.name, '|', r.filesize, '|', r.last_modified);
const res = (j.resources || []).filter(r => /csv/i.test(r.format || r.url) && /irve-statique/.test((r.schema && r.schema.name) || '')).sort((a, b) => (b.filesize || 0) - (a.filesize || 0))[0];
const all = csv(new TextDecoder().decode(await (await fetch(res.url, { headers: UA })).arrayBuffer()), ','), H = all[0].map(c => c.trim()); console.log('columns', H.join(' | '));
const col = n => H.indexOf(n), T = col('tarification'), O = col('nom_operateur'), E = col('nom_enseigne'), K = col('puissance_nominale'), count = (m, k) => m.set(k, (m.get(k) || 0) + 1);
const rows = all.slice(1), full = new Map(), by = new Map(), tot = new Map(), text = new Map();
for (const r of rows) { const t = String(r[T] || '').replace(/\s+/g, ' ').trim(), o = String(r[E] || r[O] || '?').trim(); count(tot, o); if (!t) continue; const money = /\d+[.,]\d+|€|ct/i.test(t); count(full, money ? 'with a figure' : 'words only'); count(text, t.slice(0, 220)); if (money) { if (!by.has(o)) by.set(o, new Map()); count(by.get(o), t.slice(0, 160)); } }
console.log('rows', rows.length, [...full].join(' '));
console.log('most used'); for (const [t, n] of [...text].sort((a, b) => b[1] - a[1]).slice(0, 45)) console.log(' ', n, t);
console.log('by sign'); for (const [o, m] of [...by].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y, 0) - [...a[1].values()].reduce((x, y) => x + y, 0)).slice(0, 45)) console.log(' ', o, [...m.values()].reduce((x, y) => x + y, 0) + '/' + tot.get(o), m.size + ' texts', [...m].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => v + '× ' + k).join(' ;; '));
console.log('biggest signs without a figure', [...tot].filter(([o]) => !by.has(o)).sort((a, b) => b[1] - a[1]).slice(0, 40).map(x => x.join(' ')).join(' ; '));
const fast = new Map(), fastAll = new Map(); for (const r of rows) { let k = parseFloat(String(r[K]).replace(',', '.')); if (k > 1000) k /= 1000; if (!(k >= 50)) continue; const o = String(r[E] || r[O] || '?').trim(); count(fastAll, o); if (/\d+[.,]\d+/.test(r[T] || '')) count(fast, o); }
console.log('fast points with a figure', [...fast.values()].reduce((a, b) => a + b, 0), 'of', [...fastAll.values()].reduce((a, b) => a + b, 0), [...fast].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([o, n]) => o + ' ' + n + '/' + fastAll.get(o)).join(' ; '));

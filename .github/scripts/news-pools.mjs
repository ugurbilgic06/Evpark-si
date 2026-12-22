import { found, Q } from './fetch-news.mjs';
for (const l of Object.keys(Q)) { const f = await found(l); f.forEach((rows, i) => { for (let k = 0; k < rows.length; k += 20) console.log('POOL ' + l + ' ' + i + ' ' + JSON.stringify(rows.slice(k, k + 20).map(r => [r.t, r.s, r.u.slice(-60), r.d]))); }); }

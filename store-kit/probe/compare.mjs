// Branch only: station files before and after a change in fetch-stations.mjs. Same prices, size, and what a driver reads.
// node store-kit/probe/compare.mjs <old folder> <new folder> de nl fr
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const [A, B, ...langs] = process.argv.slice(2), html = readFileSync('index.html', 'utf8'), T = JSON.parse(readFileSync('tariffs.json', 'utf8')), C = T.c || T.countries || T;
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return html.slice(i, j); };
const netIs = new Function(cut('function netWords(', 'function netUrl(') + '\nreturn netIs;')();
let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n, pick = (a, n) => Array.from({ length: Math.min(n, a.length) }, () => a[rnd(a.length)]);
for (const l of langs) {
  const ra = readFileSync(A + '/' + l + '.json'), rb = readFileSync(B + '/' + l + '.json'), a = JSON.parse(ra), b = JSON.parse(rb), nets = ((C[l] || {}).nets || []).map(n => n[0]), memo = new Map();
  const net = op => { if (!memo.has(op)) memo.set(op, nets.filter(n => netIs(op, n))[0] || ''); return memo.get(op); };
  const at = x => x[0] + ',' + x[1], old = new Map(); for (const x of a.s) { const k = at(x); old.set(k, old.has(k) ? null : x); }
  let same = 0, seen = 0; const diff = {}, ren = [];
  for (const x of b.s) { const o = old.get(at(x)); if (!o) continue; seen++; const p = a.ops[o[4]], q = b.ops[x[4]], n1 = net(p), n2 = net(q);
    if (n1 === n2) same++; else { const k = p + ' [' + n1 + '] -> ' + q + ' [' + n2 + ']'; diff[k] = (diff[k] || 0) + 1; }
    if (o[5] !== x[5]) ren.push((o[5] || '(' + p + ')') + '  ->  ' + x[5] + '  /  ' + q); }
  const stat = d => { const t = { stations: d.s.length, noName: 0, nameIsOperator: 0, capitals: 0, over40: 0, letters: 0 }; for (const x of d.s) { const n = x[5] || ''; if (!n) t.noName++; else if (n === d.ops[x[4]]) t.nameIsOperator++; if (n && !/\p{Ll}/u.test(n)) t.capitals++; if (n.length > 40) t.over40++; t.letters += n.length; } return JSON.stringify(t) + ' operators ' + d.ops.length; };
  console.log('\n===== ' + l); console.log('before', stat(a), 'bytes', ra.length, 'gz', gzipSync(ra).length); console.log('after ', stat(b), 'bytes', rb.length, 'gz', gzipSync(rb).length);
  const pw = d => { const m = new Map(); for (const x of d.s) m.set(x[2], (m.get(x[2]) || 0) + 1); return [...m].sort((p, q) => q[1] - p[1]).slice(0, 14).map(x => x.join(' kW ')).join(' | '); }, fast = d => d.s.filter(x => x[2] >= 50).length + ' fast, ' + d.s.filter(x => x[2] >= 50 && x[6] === 0).length + ' of them without DC';
  console.log('power before', fast(a), '::', pw(a)); console.log('power after ', fast(b), '::', pw(b));
  // One operator twice under one name within 150 m, power above 400 kW, AC above 43 kW: nothing a driver should see
  const twice = d => { const m = new Map(); let n = 0; for (const x of d.s) { const k = x[4] + '|' + (x[5] || '').toLowerCase(); (m.get(k) || m.set(k, []).get(k)).push(x); } for (const [k, v] of m) if (v.length > 1 && v.length < 400) v.forEach((x, i) => { if (v.slice(0, i).some(y => Math.hypot((x[0] - y[0]) * 111200, (x[1] - y[1]) * 111200 * Math.cos(x[0] * Math.PI / 180)) < (k.endsWith('|') ? 40 : 150))) n++; }); return n; };
  const odd = d => 'twice ' + twice(d) + ', above 400 kW ' + d.s.filter(x => x[2] > 400).length + ', above 600 kW ' + d.s.filter(x => x[2] > 600).length + ', AC above 43 kW ' + d.s.filter(x => x[7] > 43).length + ', 99 points ' + d.s.filter(x => x[3] >= 99).length + ', points ' + d.s.reduce((n, x) => n + x[3], 0) + ', no power ' + d.s.filter(x => !x[2]).length;
  console.log('odd before', odd(a)); console.log('odd after ', odd(b));
  console.log('same place', seen, 'same price list', same, 'renamed', ren.length); for (const [k, n] of Object.entries(diff).sort((p, q) => q[1] - p[1]).slice(0, 12)) console.log('  PRICE', n, k);
  console.log('-- renamed'); for (const r of pick(ren, 34)) console.log('  ' + r);
  console.log('-- any'); for (const x of pick(b.s, 14)) console.log('  ' + x[5] + '  /  ' + b.ops[x[4]]);
  const f = new Map(), o = new Map(); for (const x of b.s) { f.set(x[5], (f.get(x[5]) || 0) + 1); o.set(x[4], (o.get(x[4]) || 0) + 1); }
  console.log('-- most used names', [...f].sort((p, q) => q[1] - p[1]).slice(0, 14).map(x => x[0] + ' ' + x[1]).join(' | '));
  console.log('-- biggest operators', [...o].sort((p, q) => q[1] - p[1]).slice(0, 22).map(x => b.ops[x[0]] + ' ' + x[1]).join(' | '));
  console.log('-- no town', b.s.filter(x => !/,| - /.test(x[5] || '')).length, pick(b.s.filter(x => !/,| - /.test(x[5] || '')), 16).map(x => x[5] + ' / ' + b.ops[x[4]]).join(' | '));
  console.log('-- capitals', pick(b.s.filter(x => x[5] && !/\p{Ll}/u.test(x[5])), 10).map(x => x[5]).join(' | ')); console.log('-- long', pick(b.s.filter(x => (x[5] || '').length > 40), 8).map(x => x[5]).join(' | '));
}

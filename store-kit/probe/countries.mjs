// Which country a place is in: index.html, CarPlay.swift and CarData.java hold the same line of points. This checks that the three are equal
// and that every station falls to its own country: in the app by the nearest point, on the car screens among the two nearest countries.
// node store-kit/probe/countries.mjs [another index.html to compare with]
import { readFileSync, readdirSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), text = p => readFileSync(join(ROOT, p), 'utf8');
const LINE = /(['"])(tr -?\d[\d.]* [^'"]*\|ja [^'"]*)\1/, find = (s, w) => { const m = LINE.exec(s); if (!m) throw Error('no table in ' + w); return m[2]; };
const web = find(text('index.html'), 'index.html'), ios = find(text('store-kit/ios/App/App/CarPlay.swift'), 'CarPlay.swift'), and = find(text('store-kit/android/app/src/main/java/si/evpark/app/car/CarData.java'), 'CarData.java');
const parse = l => Object.fromEntries(l.split('|').map(p => { const a = p.split(' '), o = []; for (let i = 1; i < a.length; i += 2) o.push([+a[i], +a[i + 1]]); return [a[0], o]; }));
const km = (a, b) => { const p = Math.PI / 180, x = (b[1] - a[1]) * p * Math.cos((a[0] + b[0]) * p / 2), y = (b[0] - a[0]) * p; return Math.sqrt(x * x + y * y) * 6371; };
const S = parse(web), keys = Object.keys(S), files = readdirSync(join(ROOT, 'stations')).filter(f => /^[a-z]{2}\.json$/.test(f)).map(f => f.slice(0, 2)); let bad = 0; const say = (ok, m) => { console.log((ok ? 'ok   ' : 'FAIL ') + m); if (!ok) bad++; };
say(web === ios && web === and, 'the same line in the app, on CarPlay and on Android Auto (' + web.length + ' characters)');
say(files.every(f => S[f]) && keys.every(k => files.includes(k)), 'a set of points for each of the ' + files.length + ' station files');
say(Object.values(S).flat().every(p => p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180), 'every point is a place');
let n = 0, one = 0, two = 0; const worst = [];
for (const c of files) { const s = JSON.parse(text('stations/' + c + '.json')).s; let w1 = 0, w2 = 0;
  for (const x of s) { let a = '', b = '', da = 1e9, db = 1e9; for (const k of keys) { let d = 1e9; for (const p of S[k]) { const y = km(p, x); if (y < d) d = y; } if (d < da) { b = a; db = da; a = k; da = d; } else if (d < db) { b = k; db = d; } } if (a !== c) { w1++; if (b !== c) w2++; } }
  n += s.length; one += w1; two += w2; worst.push([c, w1 / s.length * 100, w2]); }
// Belgium, Luxembourg, Austria, Switzerland and Denmark lie between the others, so more places are near a border: the page keeps the country it shows within 12 km of one
say(one / n < .009, (one / n * 100).toFixed(2) + '% of ' + n + ' stations fall to a neighbour in the app'); say(two / n < .0004, two + ' stations are outside the two nearest countries on the car screens');
// Poland's file reaches over the border: its 87 stations in Zittau, Görlitz and Schwedt do stand in Germany
say(worst.every(x => x[1] < 4), 'the most in one country: ' + worst.sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0] + ' ' + x[1].toFixed(1) + '%').join(', ')); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);

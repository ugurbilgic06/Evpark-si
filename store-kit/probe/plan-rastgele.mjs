// Random trips on real chargers, always the same ones (fixed seed): is every charging plan possible, and is "no plan" true?
// The checks are worked out here, not with the page's own energy code. 2,000 trips take about 4 s, 20,000 about 40 s.
// node store-kit/probe/plan-rastgele.mjs [index.html] [trips] [seed]
import { readFileSync, readdirSync } from 'node:fs';
const HERE = new URL('../../', import.meta.url).pathname, html = readFileSync(process.argv[2] || HERE + 'index.html', 'utf8'), COUNT = +process.argv[3] || 2000, SEED = +process.argv[4] || 20261225;
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('index.html has no ' + a); return html.slice(i, j); };
const page = (car, start, wx, driving) => new Function('myCar', '$', 'wx', 'cockpit',
  [cut('function rtPlan(out, d', '\n/* The network'), cut('function dcTab(', '\nfunction chargeMin('), cut('function siSlow(', '\nfunction siCalc('), cut('function factor(', '\nfunction ')].join('\n') + '\nreturn {rtPlan, factor};')(car, () => ({ value: String(start) }), wx, driving ? { entered: () => true } : null);
let seed = SEED; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = l => l[Math.floor(rnd() * l.length)], between = (a, b) => a + rnd() * (b - a);
const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const line = s => { const c = []; let i = 0, la = 0, lo = 0; const next = () => { let v = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << sh; sh += 5; } while (b >= 32); return v & 1 ? ~(v >> 1) : v >> 1; }; while (i < s.length) { la += next(); lo += next(); c.push([la / 1e4, lo / 1e4]); } return c; };
const COUNTRIES = readdirSync(HERE + 'stations').filter(f => /^[a-z]{2}\.json$/.test(f)).map(f => f.slice(0, 2)), DATA = {};
for (const c of COUNTRIES) { const d = JSON.parse(readFileSync(HERE + 'stations/' + c + '.json', 'utf8')); DATA[c] = d.s.filter(x => x[2] >= 50).map(x => ({ x, op: d.ops?.[x[4]] || '' })); }
const GRID = {}, cell = (la, lo) => Math.floor(la * 20) + ',' + Math.floor(lo * 10); for (const c of COUNTRIES) for (const s of DATA[c]) (GRID[cell(s.x[0], s.x[1])] ||= []).push(s);
// The chargers near a line, as in rtAlong: [km on the way, charger, network]
const along = (pts, reach) => { const best = new Map(), seen = new Set(), out = []; for (const p of pts) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of GRID[cell(p[0] + a * .05, p[1] + b * .1)] || []) { const n = km(p, s.x); if (n <= reach && n < (best.get(s)?.[0] ?? 9)) best.set(s, [n, p[2]]); }
  for (const [s, [, at]] of best) { const key = (s.x[5] || '') + Math.round(at); if (!seen.has(key)) { seen.add(key); out.push([at, s.x, s.op]); } } return out.sort((a, b) => a[0] - b[0]); };
const walk = (list, stretch) => { const pts = []; let at = 0; list.forEach((q, i) => { if (!i) return pts.push([q[0], q[1], 0]); const p = list[i - 1], D = km(p, q) * stretch, n = Math.max(1, Math.ceil(D / .8)); for (let j = 1; j <= n; j++) pts.push([p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n, at + D * j / n]); at += D; }); return pts; };
const REAL = Object.entries(JSON.parse(readFileSync(HERE + 'store-kit/probe/routes.json', 'utf8'))).map(([name, r]) => { const pts = walk(line(r.line), 1); return { name, km: pts.at(-1)[2], out: along(pts, 1.5) }; });
const CARS = JSON.parse(readFileSync(HERE + 'cars.json', 'utf8')).makes.flatMap(([make, l]) => l.map(e => [make + ' ' + e[0], ...e.slice(1, 6)]));
const trip = () => { if (rnd() < .5) { const r = pick(REAL), a = rnd() < .3 ? 0 : between(0, r.km * .6), b = between(a + 20, r.km); return { name: r.name + ' ' + Math.round(a) + '-' + Math.round(b), km: b - a, out: r.out.filter(o => o[0] >= a && o[0] <= b).map(o => [o[0] - a, ...o.slice(1)]) }; }
  for (;;) { const c = pick(COUNTRIES), a = pick(DATA[c]).x, b = pick(DATA[c]).x, D = km(a, b); if (D < 30 || D > 1100) continue; const pts = walk([a, b], 1.2); return { name: c + ' ' + a.slice(0, 2) + ' > ' + b.slice(0, 2), km: pts.at(-1)[2], out: along(pts, 3) }; } };
const kinds = {}, fault = (kind, text) => { (kinds[kind] ||= []).push(text); };
let plans = 0, enough = 0, none = 0, stops = 0, slow = 0, total = 0, close = 0;
for (let i = 0; i < COUNT; i++) {
  const t = trip(), car = pick(CARS), start = Math.round(between(8, 100)), warm = rnd() < .2 ? null : Math.round(between(-25, 45)), sf = +between(.62, 1.02).toFixed(2), d = { km: t.km, sf }, driving = rnd() < .25;
  const f = page(car, start, warm == null ? null : { live: 1, t: warm }, driving);
  // While driving: the car's level from the plan, and only stops the driver has accepted, however near
  if (driving) { d.level = start; const keep = 1 + Math.floor(rnd() * 12); t.out = t.out.map(o => [rnd(), o]).sort((a, b) => a[0] - b[0]).slice(0, keep).map(o => o[1]).sort((a, b) => a[0] - b[0]); }
  if (rnd() < .5) { const n = 2 + Math.floor(rnd() * 14); d.wx = { seg: Array.from({ length: n }, (_, j) => [t.km * j / n, j < n - 1 ? t.km * (j + 1) / n : Infinity, between(.85, 2.1), Math.round(between(-25, 42))]) }; }
  const range = car[2] * sf, flat = warm == null ? 1 : 1 / f.factor(warm), upTo = x => (d.wx ? d.wx.seg.reduce((s, g) => s + Math.max(0, Math.min(x, g[1]) - g[0]) * g[2], 0) : x * flat) / range * 100;
  const say = '#' + i + ' ' + t.name + ', ' + car[0] + ', ' + start + '%, ' + (d.wx ? 'weather' : warm + '°') + (driving ? ', driving' : ''), before = performance.now(); let p;
  try { p = driving ? f.rtPlan(t.out, d, true) : f.rtPlan(t.out, d); } catch (e) { fault('error', say + ': ' + e.message); continue; }
  const ms = performance.now() - before; total += ms; slow = Math.max(slow, ms); if (ms > 400) fault('slow', say + ': ' + Math.round(ms) + ' ms');
  const all = upTo(t.km); if (!p) { enough++; if (start - all < 10 - 1e-6) fault('no plan shown though needed', say); continue; } if (p.no) continue;
  let at = 0, level = start; const seen = new Set(); stops += p.stops.length;
  p.stops.forEach((s, n) => { const u = upTo(s.o[0]), arr = level - (u - at), id = s.o[1][0] + ',' + s.o[1][1];
    if (n && s.o[0] < p.stops[n - 1].o[0]) fault('order', say); if (arr < 10 - 1e-6) fault('arrives under 10%', say + ': stop ' + (n + 1) + ' at ' + arr.toFixed(2)); if (Math.abs(arr - s.arr) > .02) fault('wrong arrival shown', say + ': ' + s.arr + ' / ' + arr);
    if (seen.has(id)) fault('same charger twice', say); seen.add(id); if (n && s.o[0] - p.stops[n - 1].o[0] < 3) close++;
    if (!(s.to > s.arr) || s.to > 80) fault('charge target', say + ': ' + s.arr + ' > ' + s.to); if (!(s.min > 0) || !isFinite(s.min)) fault('charging minutes', say + ': ' + s.min); at = u; level = s.to; });
  if (p.fail) { none++; // Can any choice of these chargers do it? Leave each at 80%; less than 1% more is no stop.
    const l = t.out.filter(o => driving || o[0] >= 5).map(o => upTo(o[0])), top = l.map(u => start - u); let can = false; for (let a = 0; a < l.length; a++) { if (top[a] < 10) continue; const go = top[a] > 79 ? top[a] : 80; if (go - (all - l[a]) >= 10) { can = true; break; } for (let b = a + 1; b < l.length; b++) top[b] = Math.max(top[b], go - (l[b] - l[a])); }
    if (can) fault('says no plan though one exists', say + ' (' + Math.round(t.km) + ' km, ' + l.length + ' chargers)'); }
  else { plans++; if (level - (all - at) < 10 - 1e-6) fault('ends under 10%', say + ': ' + (level - (all - at)).toFixed(2)); if (Math.abs(level - (all - at) - p.left) > .02) fault('wrong charge left shown', say); }
}
// A thousand chargers and then 450 km without one: "no plan" has to come at once too
{ const car = CARS.find(c => c[2] > 380 && c[2] < 420), out = Array.from({ length: 1000 }, (_, i) => [5 + .75 * i, [40 + i / 1e3, 30, [50, 120, 150, 180, 300][i % 5], 4, 0, 's' + i, 4, 0], 'op']), f = page(car, 80, null, false), before = performance.now(), p = f.rtPlan(out, { km: 1200, sf: .8 }), ms = performance.now() - before;
  if (!p?.fail) fault('a plan over 450 km without a charger', car[0]); if (ms > 400) fault('slow', 'dense route without a plan: ' + Math.round(ms) + ' ms'); console.log('dense route without a plan: ' + Math.round(ms) + ' ms'); }
console.log({ trips: COUNT, seed: SEED, enoughCharge: enough, plans, noPlan: none, stops, stopsWithin3km: close, msMean: +(total / COUNT).toFixed(2), msMax: Math.round(slow) });
for (const k in kinds) { console.log('kaldı ' + kinds[k].length + ' ' + k); kinds[k].slice(0, 6).forEach(x => console.log('   ', x)); }
if (Object.keys(kinds).length) process.exit(1); console.log('geçti');

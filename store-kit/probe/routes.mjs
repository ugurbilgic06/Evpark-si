// Fetches real car routes once (the public OSRM server the app falls back to) and keeps them small in store-kit/probe/routes.json, so that the
// charging plan can be tried on real motorways: {name: {km, min, line}}, the line as an encoded polyline with 4 decimals, within 120 m.
// node store-kit/probe/routes.mjs
import { writeFileSync } from 'node:fs';
const P = { 'Köln': [6.96, 50.94], 'Hamburg': [9.99, 53.55], 'Berlin': [13.3757, 52.5008], 'München': [11.58, 48.14], 'Düsseldorf': [6.78, 51.23], 'Stuttgart': [9.18, 48.78], 'Lille': [3.06, 50.63], 'Lyon': [4.84, 45.76],
  'Strasbourg': [7.75, 48.58], 'Paris': [2.35, 48.86], 'Nice': [7.26, 43.7], 'Bordeaux': [-.58, 44.84], 'Sevilla': [-5.98, 37.39], 'Madrid': [-3.7038, 40.4168], 'Barcelona': [2.17, 41.39], 'Amsterdam': [4.9, 52.37], 'Maastricht': [5.69, 50.85],
  'Groningen': [6.57, 53.22], 'Vlissingen': [3.57, 51.45], 'İstanbul': [28.9784, 41.0082], 'Ankara': [32.8597, 39.9334], 'Antalya': [30.7, 36.9], 'Trabzon': [39.7, 41], 'Frankfurt': [8.68, 50.11], 'Milano': [9.19, 45.46], 'Porto': [-8.61, 41.15], 'Marseille': [5.37, 43.3], 'Valencia': [-.38, 39.47], 'Bilbao': [-2.93, 43.26], 'İzmir': [27.14, 38.42], 'Detroit': [-83.05, 42.33], 'Toronto': [-79.38, 43.65] };
const R = ['Köln–Hamburg', 'Berlin–München', 'Düsseldorf–Stuttgart', 'Lille–Lyon', 'Strasbourg–Paris', 'Nice–Paris', 'Paris–Bordeaux', 'Sevilla–Madrid', 'Madrid–Barcelona', 'Amsterdam–Maastricht', 'Groningen–Vlissingen', 'İstanbul–Ankara', 'İstanbul–Antalya', 'Ankara–Trabzon',
  'Berlin–Hamburg', 'Hamburg–Berlin', 'München–Köln', 'Lyon–Paris', 'Paris–Marseille', 'Bordeaux–Lille', 'Barcelona–Valencia', 'Bilbao–Madrid', 'Maastricht–Groningen', 'İzmir–İstanbul', 'Ankara–Antalya',
  'Amsterdam–Frankfurt', 'Köln–Paris', 'Nice–Milano', 'Porto–Madrid', 'Detroit–Toronto'];
const thin = c => { const keep = new Uint8Array(c.length), st = [[0, c.length - 1]]; keep[0] = keep[c.length - 1] = 1; const k = Math.cos(c[0][1] * Math.PI / 180);
  while (st.length) { const [a, b] = st.pop(); let m = 0, at = -1; const ax = c[a][0] * k, ay = c[a][1], dx = c[b][0] * k - ax, dy = c[b][1] - ay, L = dx * dx + dy * dy || 1e-12;
    for (let i = a + 1; i < b; i++) { const px = c[i][0] * k - ax, py = c[i][1] - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / L)), d = Math.hypot(px - t * dx, py - t * dy) * 111195; if (d > m) { m = d; at = i; } }
    if (m > 120) { keep[at] = 1; st.push([a, at], [at, b]); } } return c.filter((_, i) => keep[i]); };
const enc = c => { let o = '', la = 0, lo = 0; const w = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } o += String.fromCharCode(v + 63); };
  for (const [x, y] of c) { const a = Math.round(y * 1e4), b = Math.round(x * 1e4); w(a - la); w(b - lo); la = a; lo = b; } return o; };
const out = {};
for (const r of R) { const [a, b] = r.split('–').map(x => P[x]), t = Date.now();
  try { const q = await fetch('https://router.project-osrm.org/route/v1/driving/' + a + ';' + b + '?overview=full&geometries=geojson', { headers: { 'user-agent': 'evpark-probe/1.0 (https://evpark.si)' }, signal: AbortSignal.timeout(20000) }), j = await q.json(), x = j.routes[0];
    const c = thin(x.geometry.coordinates); out[r] = { km: +(x.distance / 1000).toFixed(1), min: Math.round(x.duration / 60), line: enc(c) }; console.log(r, out[r].km + ' km', out[r].min + ' min', x.geometry.coordinates.length + ' → ' + c.length + ' points'); }
  catch (e) { console.log(r, 'failed:', String(e.message || e).slice(0, 120)); }
  await new Promise(ok => setTimeout(ok, Math.max(0, 1100 - (Date.now() - t)))); }
if (Object.keys(out).length) writeFileSync(new URL('routes.json', import.meta.url), JSON.stringify(out, null, 0).replace(/},"/g, '},\n"') + '\n'); console.log(Object.keys(out).length + ' of ' + R.length + ' routes');

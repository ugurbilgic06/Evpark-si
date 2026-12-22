// The app's DC charging time against measured charging curves (kW at 10, 20 … 100%, from evkx.net, December 2026) at four sizes of charger that
// give 95% of their sign.   node store-kit/probe/curve.mjs [another index.html]
import { readFileSync } from 'node:fs';
const h = readFileSync(process.argv[2] || new URL('../../index.html', import.meta.url), 'utf8'), a = h.indexOf('function dcTab('), b = h.indexOf('\nfunction fmtMin(', a);
const { chargeMin } = new Function(h.slice(a, b) + '\nreturn { chargeMin };')();
// name, usable kWh, the DC peak in cars.json, the curve
const C = [['VW ID.4 Pro (2025)', 77, 135, [136, 138, 137, 130, 126, 127, 110, 73, 31, 20]], ['Tesla Model Y LR RWD', 75, 170, [250, 183, 154, 128, 105, 84, 71, 60, 39, 13]], ['BMW i4 eDrive40', 81.3, 207, [200, 197, 168, 144, 126, 102, 87, 67, 52, 20]], ['BYD Dolphin 60', 60, 88, [85, 87, 87, 88, 58, 59, 59, 59, 33, 20]],
  ['Renault Scenic 87', 87, 150, [143, 128, 130, 118, 93, 95, 87, 62, 37, 8]], ['Hyundai Ioniq 5 LR', 77, 220, [221, 224, 226, 232, 186, 185, 184, 158, 63, 12]], ['Audi Q4 40', 77, 125, [125, 125, 125, 119, 100, 80, 65, 65, 42, 28]], ['Skoda Enyaq 80', 77, 135, [125, 125, 125, 119, 100, 80, 65, 65, 42, 28]]];
const at = (c, s) => { const i = Math.max(0, Math.min(8, Math.floor(s / 10) - 1)); return s <= 10 ? c[0] : c[i] + (c[i + 1] - c[i]) * (s - (i + 1) * 10) / 10; }, real = (c, f, t, kw) => { let m = 0; for (let s = f; s < t; s++) m += c[1] * .6 / Math.min(kw * .95, at(c[3], s + .5)); return m; };
let off = 0, bias = 0, n = 0; for (const c of C) { const o = []; for (const kw of [50, 100, 150, 300]) for (const [f, t] of [[10, 80], [20, 60], [40, 80], [10, 50]]) { const r = real(c, f, t, kw), m = chargeMin(c[1], f, t, c[2], true, kw); off += Math.abs(m - r) / r; bias += (m - r) / r; n++; if (t === 80 && f === 10) o.push(kw + ' kW: ' + Math.round(r) + ' → ' + Math.round(m) + ' min'); } console.log(c[0].padEnd(22), '10–80%, measured → app  ', o.join('  |  ')); }
const p = x => (x / n * 100).toFixed(1) + '%'; console.log('average difference ' + p(off) + ', bias ' + p(bias)); process.exit(off / n < .09 && Math.abs(bias / n) < .06 ? 0 : 1);

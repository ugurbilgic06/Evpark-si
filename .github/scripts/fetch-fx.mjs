// Daily euro rates from the European Central Bank (one euro = x of each currency) -> data/fx.json.
// The dirham is pegged to the dollar; the rouble and the Taiwan dollar are not published by the ECB and keep their last value.
import fs from 'node:fs';
const out = 'data/fx.json', old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : { rates: {} };
const xml = await (await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml')).text();
const day = (xml.match(/time=['"](\d{4}-\d\d-\d\d)['"]/) || [])[1], r = {};
for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) r[m[1]] = +m[2];
if (!day || !r.USD) { console.log('no rates, keeping the old file'); process.exit(0); }
const map = { '$': r.USD, '£': r.GBP, '₺': r.TRY, 'zł': r.PLN, '¥': r.JPY, '₩': r.KRW, 'CA$': r.CAD, 'A$': r.AUD, 'S$': r.SGD, 'د.إ': +(r.USD * 3.6725).toFixed(4) };
const rates = { ...old.rates, '€': 1 };
for (const [k, v] of Object.entries(map)) if (v) rates[k] = v;
fs.writeFileSync(out, JSON.stringify({ day, src: 'European Central Bank', rates }));
console.log(day, rates);

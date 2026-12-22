// Branch only: how do mappers write the power of a charging station? node store-kit/probe/osm-head.mjs (reads OSM_FILE, GeoJSON lines)
import { readFileSync } from 'node:fs';
const all = readFileSync(process.env.OSM_FILE, 'utf8').split('\n').map(l => l.replace(/^\x1e/, '').trim()).filter(Boolean).map(l => JSON.parse(l)), kind = {}, one = new Map();
for (const g of all) { const id = String(g.id), n = +id.slice(1), a = id[0] === 'a'; kind[id[0]] = (kind[id[0]] || 0) + 1; one.set(a ? (n % 2 ? 'r' : 'w') + Math.floor(n / 2) : id, g.properties || {}); }
console.log('LINES', all.length, JSON.stringify(kind), 'different', one.size);
const T = [...one.values()], keys = {}; for (const t of T) for (const k of Object.keys(t)) if (/output|power|capacity|socket|voltage|amper/i.test(k)) keys[k] = (keys[k] || 0) + 1;
console.log('KEYS', Object.entries(keys).sort((a, b) => b[1] - a[1]).slice(0, 60).map(x => x.join(' ')).join(' | '));
const show = t => Object.entries(t).filter(([k]) => /output|power|capacity|socket|^name$|^operator$|^brand$|^ref/i.test(k)).map(x => x.join('=')).join('; ').slice(0, 420);
const kw = v => { const m = String(v || '').replace(',', '.').match(/(\d+(?:\.\d+)?)\s*(kw|kva|w)?/i); let n = m ? parseFloat(m[1]) : 0; if (m && ((m[2] || '').toLowerCase() === 'w' || n > 1000)) n /= 1000; return n; };
const groups = { 'total and per socket': t => t['charging_station:output'] && Object.keys(t).some(k => /^socket:.*:output$/.test(k)), 'total only': t => t['charging_station:output'] && !Object.keys(t).some(k => /^socket:.*:output$/.test(k)),
  'AC socket above 43': t => Object.entries(t).some(([k, v]) => /^socket:(type2|type2_cable|schuko|type1|cee_\w+):output$/.test(k) && kw(v) > 43), 'DC socket above 400': t => Object.entries(t).some(([k, v]) => /^socket:(type2_combo|chademo|tesla_supercharger\w*):output$/.test(k) && kw(v) > 400), 'maxpower or output': t => t.maxpower || t.output, 'lists': t => Object.entries(t).some(([k, v]) => /:output$/.test(k) && /[;,/x*+]/.test(v)) };
for (const [n, f] of Object.entries(groups)) { const l = T.filter(f); console.log('\n== ' + n, l.length); for (let i = 0; i < Math.min(22, l.length); i++) console.log('  ' + show(l[Math.floor(i * l.length / Math.min(22, l.length))])); }

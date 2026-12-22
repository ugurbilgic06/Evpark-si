// Branch only: what is in the Spanish station file? Counts tags and values and prints a short copy of every site (gzip, base64) to the log.
// node store-kit/probe/es-raw.mjs /tmp/es.xml
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const s = readFileSync(process.argv[2], 'utf8'), count = re => { const m = new Map(); for (const x of s.matchAll(re)) { const k = x.slice(1).join('='); m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
console.log('TAGS', count(/<([a-z]+:\w+)/g).map(x => x.join(' ')).join(' | '));
for (const t of ['connectorType', 'chargingMode', 'typeOfSite', 'authenticationAndIdentificationMethods', 'connectorFormat']) console.log(t.toUpperCase(), count(new RegExp('<egi:' + t + '>([^<]*)<', 'g')).map(x => x.join(' ')).join(' | '));
console.log('LABELS', count(/<com:value lang="\w+">([^<:]{2,40}): /g).slice(0, 20).map(x => x.join(' ')).join(' | '));
console.log('LANGS', count(/<com:value lang="(\w+)">/g).map(x => x.join(' ')).join(' | '));
const one = (b, re) => (b.match(re) || [])[1] || '', val = (b, tag) => { const i = b.indexOf('<' + tag); if (i < 0) return ''; return one(b.slice(i, i + 1500), /<com:value\s[^>]*>([^<]*)</); };
const out = s.split('<egi:energyInfrastructureSite ').slice(1).map(b => { const head = b.split('<egi:energyInfrastructureStation ')[0], line = l => one(b, new RegExp('>' + l + ': ?([^<]*)<'));
  return [one(b, /^id="([^"]*)"/), val(head, 'fac:name'), val(b, 'fac:operator'), one(b, /<fac:operator[^>]* id="([^"]*)"/), line('Dirección'), line('Municipio'), line('Provincia'), one(b, /<loc:latitude>([^<]*)</), one(b, /<loc:longitude>([^<]*)</), one(b, /<egi:typeOfSite>([^<]*)</),
    [...new Set([...b.matchAll(/<egi:authenticationAndIdentificationMethods>([^<]*)</g)].map(x => x[1]))].join(','), one(b, /<fac:lastUpdated>([^<]{10})/), (b.match(/<egi:energyInfrastructureStation /g) || []).length,
    b.split('<egi:refillPoint ').slice(1).map(p => [...p.matchAll(/<egi:connector>([\s\S]*?)<\/egi:connector>/g)].map(c => [one(c[1], /<egi:connectorType>([^<]*)</), one(c[1], /<egi:chargingMode>([^<]*)</), +one(c[1], /<egi:maxPowerAtSocket>([^<]*)</)].join('/')).join(';')).join('|')]; });
const z = gzipSync(JSON.stringify(out), { level: 9 }).toString('base64'); console.log('SITES', out.length, 'base64', z.length);
for (let i = 0; i < z.length; i += 8000) console.log('B64 ' + z.slice(i, i + 8000));

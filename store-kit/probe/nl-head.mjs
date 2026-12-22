// Prints how the Dutch national access point (DOT-NL, OCPI 2.2.1) writes power and prices. Keeps nothing. Run by store-kit-probe.yml ("nlhead").
import { gunzipSync } from 'node:zlib';
const UA = { 'User-Agent': 'evpark-stations/1.0 (https://evpark.si)' }, BASE = 'https://opendata.ndw.nu/';
const load = async (name) => { const r = await fetch(BASE + name, { headers: UA }); if (!r.ok) throw new Error(name + ' ' + r.status);
  let b = Buffer.from(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipSync(b); const j = JSON.parse(b.toString('utf8')); return Array.isArray(j) ? j : j.data || j.locations || j.tariffs || []; };
const count = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n), top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => k + ' ×' + v).join(' ; ');

const index = await fetch(BASE, { headers: UA }).then(r => r.text()).catch(e => String(e));
const files = [...new Set(index.match(/charging[\w.-]*/g) || [])]; console.log('files', files.join(' '));
const loc = await load('charging_point_locations_ocpi.json.gz');
console.log('locations', loc.length, 'fields', Object.keys(loc[0] || {}).join(','));
console.log('one evse', JSON.stringify((loc.find(l => (l.evses || []).length) || {}).evses?.[0]).slice(0, 900));

const noneBy = new Map(), allBy = new Map(), noneKind = new Map(), known = new Map(), other = new Map();
for (const l of loc) { const op = (l.operator && l.operator.name) || l.party_id || '?';
  for (const e of l.evses || []) for (const c of e.connectors || []) { count(allBy, op);
    const kind = [c.power_type, c.max_voltage ?? c.voltage, c.max_amperage ?? c.amperage].join('|');
    if (c.max_electric_power > 0) { if (!known.has(kind)) known.set(kind, new Map()); count(known.get(kind), Math.round(c.max_electric_power / 100) / 10); }
    else { count(noneBy, op); if (!noneKind.has(op)) noneKind.set(op, new Map()); count(noneKind.get(op), kind + '|' + c.standard); if (other.size < 8) other.set(op + ' ' + JSON.stringify(c).slice(0, 500), 1); } } }
console.log('no power by operator', top(noneBy, 25));
for (const [op] of [...noneBy].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(' ', op, noneBy.get(op) + '/' + allBy.get(op), top(noneKind.get(op), 9));
console.log('examples'); for (const k of other.keys()) console.log(' ', k);
console.log('with power: type|volt|ampere -> kW');
for (const [k, m] of [...known].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y, 0) - [...a[1].values()].reduce((x, y) => x + y, 0)).slice(0, 45)) console.log(' ', k, '->', top(m, 5));

const tf = files.find(f => /tariff/.test(f) && /json/.test(f)) || 'charging_point_tariffs_ocpi.json.gz';
try { const tar = await load(tf); console.log(tf, tar.length, 'fields', Object.keys(tar[0] || {}).join(','));
  for (const t of tar.slice(0, 5)) console.log(' ', JSON.stringify(t).slice(0, 700));
  const byId = new Map(tar.map(t => [(t.country_code || '') + (t.party_id || '') + t.id, t])), kinds = new Map(), cur = new Map(); let ids = 0, hit = 0, con = 0, withId = 0;
  for (const t of tar) { count(cur, t.currency + ' ' + (t.type || 'no type')); for (const e of t.elements || []) for (const p of e.price_components || []) count(kinds, p.type + (p.vat === undefined ? ' no vat' : ' vat ' + p.vat) + (e.restrictions ? ' restricted' : '')); }
  console.log('currency', top(cur, 8)); console.log('components', top(kinds, 16));
  const price = new Map();
  for (const l of loc) { const op = (l.operator && l.operator.name) || l.party_id || '?';
    for (const e of l.evses || []) for (const c of e.connectors || []) { con++; const li = c.tariff_ids || (c.tariff_id ? [c.tariff_id] : []); if (li.length) withId++;
      for (const id of li) { ids++; const t = byId.get((l.country_code || '') + (l.party_id || '') + id); if (!t) continue; hit++;
        const en = (t.elements || []).flatMap(x => x.price_components || []).filter(p => p.type === 'ENERGY').map(p => Math.round(p.price * (1 + (p.vat || 0) / 100) * 1000) / 1000);
        if (!price.has(op)) price.set(op, new Map()); count(price.get(op), (/DC/.test(c.power_type || '') ? 'DC ' : 'AC ') + (t.type || '') + ' ' + [...new Set(en)].slice(0, 4).join('/')); } } }
  console.log('connectors', con, 'with a tariff', withId, 'ids', ids, 'found', hit);
  for (const [op, m] of [...price].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y, 0) - [...a[1].values()].reduce((x, y) => x + y, 0)).slice(0, 40)) console.log(' ', op, '->', top(m, 7));
} catch (e) { console.log('tariffs', String(e)); }

// The UK's three open feeds as they are, one line per place, to try the rules of fetch-stations.mjs without asking the operators again:
// prints only; run with {"langs": ["enhead"]} in .probe-run and read the lines that begin with RAW and TAR in the job's log.
// (What the others publish, and where: run 51078486964 of 22 December 2026.)
const UA = { 'user-agent': 'evpark-stations/1.0 (https://evpark.si)', accept: 'application/json' }, sleep = ms => new Promise(r => setTimeout(r, ms));
const FEEDS = { MFG: 'https://opendata.motorfuelgroup.net/', Clenergy: 'https://api.clenergy.online/development/pcpr/', 'char.gy': 'https://char.gy/open-ocpi/' };
async function all(url) { const out = [];
  for (let n = 0, bad = 0; n < 300;) { const r = await fetch(url + '?limit=1000&offset=' + out.length, { headers: UA, signal: AbortSignal.timeout(90000) });
    if (!r.ok) { console.log('  page', n, 'HTTP', r.status, JSON.stringify(Object.fromEntries([...r.headers].filter(([k]) => /retry|rate|cf-|server/i.test(k))))); if (++bad > 2) break; await sleep(65000); continue; }
    const j = await r.json(), a = Array.isArray(j) ? j : j.data || []; out.push(...a); n++; if (!a.length || out.length >= (+r.headers.get('x-total-count') || 0)) break; await sleep(700); }
  return out; }
await Promise.all(Object.entries(FEEDS).map(async ([n, base]) => { try {
  const t = await all(base + 'tariffs'), l = await all(base + 'locations'), o = [];
  for (const x of t) o.push('TAR|' + n + '|' + JSON.stringify([x.id, x.currency, (x.elements || []).map(e => [(e.price_components || []).map(c => [c.type, c.price, c.vat ?? null]), e.restrictions || 0]), x.type || 0]));
  for (const x of l) o.push('RAW|' + n + '|' + JSON.stringify([x.id, x.name, x.address, x.city, x.postal_code, +x.coordinates?.latitude, +x.coordinates?.longitude, x.publish, (x.evses || []).map(e => [e.status, (e.connectors || []).map(c => [c.standard, c.format, c.power_type, c.max_electric_power, c.max_voltage, c.max_amperage, c.tariff_ids || []])])]));
  console.log(n, 'tariffs', t.length, 'locations', l.length); for (let i = 0; i < o.length; i += 200) console.log(o.slice(i, i + 200).join('\n'));
} catch (e) { console.log(n, 'failed', String(e.cause?.code || e.message)); } }));

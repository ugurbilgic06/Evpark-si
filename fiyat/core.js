// The app, static page and push worker use the same evidence. Never compare
// successive downloads or git revisions to infer a change.
const positive = n => Number.isFinite(n) && n > 0 && n <= 100000;
const range = v => Array.isArray(v) && v.length === 2 && v.every(positive) && v[0] <= v[1];
const same = (a,b) => a[0] === b[0] && a[1] === b[1];
const day = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
function link(value) {
  try {
    const u = new URL(value);
    if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
  } catch {}
  return '';
}

function approved(e, now) {
  if (!e || e.kind !== 'price' || e.confirmed !== true || !link(e.source) ||
      !day(e.effective) || !day(e.verified) || !range(e.from) || !range(e.to) || same(e.from,e.to)) return false;
  if (typeof e.published !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(e.published)) return false;
  const timestamp = Date.parse(e.published), date = e.published.slice(0,10);
  return timestamp <= now && day(date) && e.effective <= date && e.verified <= date;
}

function history(changes, country, name, type, current, now) {
  const records = new Map();
  for (const e of changes) {
    if (e?.country !== country || e.network !== name || e.type !== type || !approved(e,now)) continue;
    // Ambiguous records for the same tariff/day are withheld for review.
    if (records.has(e.effective)) records.set(e.effective,null);
    else records.set(e.effective,e);
  }
  const rows = [...records.values()].filter(Boolean).sort((a,b) => b.effective.localeCompare(a.effective));
  // Match the entire range, never a change in which end the price table uses.
  // A stale feed, a missing interval or a correction must not bridge a gap.
  const out = [];
  let expected = current;
  for (const row of rows) {
    if (!same(row.to,expected)) break;
    if (row.from[0] === row.from[1] && row.to[0] !== row.to[1] &&
        row.from[0] >= row.to[0] && row.from[0] <= row.to[1]) break;
    out.push(row);
    expected = row.from;
  }
  return out;
}

export function networks(tariffs, feed, country, now = Date.now()) {
  const t = tariffs?.countries?.[country];
  if (!/^[a-z]{2}$/.test(country) || !t?.cur || !Array.isArray(t.nets)) return [];
  const today = new Date(now).toISOString().slice(0,10);
  const checked = day(tariffs.checked) && tariffs.checked <= today ? tariffs.checked : '';
  const changes = Array.isArray(feed?.changes) ? feed.changes : [];
  const out = [];
  for (const net of t.nets) {
    if (!Array.isArray(net) || typeof net[0] !== 'string' || !net[0]) continue;
    const name = net[0], info = feed?.networks?.[country]?.[name];
    const n = {country, name, cur:t.cur, link:link(t.links?.[name]) || link(info?.link), checked};
    for (const type of ['ac','dc']) {
      const value = net[type === 'ac' ? 1 : 2];
      if (!positive(value)) continue;
      const pair = info?.[type];
      const matches = range(pair) && (pair.includes(value) || (info[type+'Ref'] === value && pair[0] < value && value < pair[1]));
      const prices = matches ? pair : [value,value];
      const pending = info?.pending === true;
      const rows = pending ? [] : history(changes,country,name,type,prices,now);
      const verified = [matches && info.verified,rows[0]?.verified].filter(d => day(d) && d <= today).sort().pop();
      n[type] = {prices, rows, verified, pending};
    }
    if (n.ac || n.dc) out.push(n);
  }
  return out;
}

// kWh and per-kWh amounts are kept at their input precision until display.
export function energy(value) {
  const s = String(value ?? '').trim().replace(',','.');
  return /^\d{1,4}(?:\.\d{1,3})?$/.test(s) && +s > 0 && +s <= 1000 ? +s : null;
}
export function carEnergy(capacity, from, to) {
  if (!positive(capacity) || !(from >= 0 && from < to && to <= 100)) return null;
  return energy((capacity * (to-from) / 100).toFixed(3));
}
export function cost(prices, kwh) {
  return prices.map(p => p*kwh);
}
// The two stations can each apply any price in their own interval.
export function difference(a,b,kwh) {
  return [(b[0]-a[1])*kwh,(b[1]-a[0])*kwh];
}

export function shareURL({country,lang,type,network,other,kwh}) {
  const hash = new URLSearchParams({c:country,l:lang,t:type,a:network});
  if (other) hash.set('b',other);
  if (energy(kwh)) hash.set('k',energy(kwh));
  return 'https://evpark.si/fiyat/#' + hash;
}
export function selection(params,nets) {
  const first = nets.find(n => n.name === params.network);
  let type = params.type === 'ac' ? 'ac' : 'dc';
  if (!(first ? first[type] : nets.some(n => n[type]))) type = type === 'dc' ? 'ac' : 'dc';
  const available = nets.filter(n => n[type]);
  const a = first || available[0], others = available.filter(n => n !== a);
  const b = others.find(n => n.name === params.other) || others[0];
  return {type,available,a,b};
}

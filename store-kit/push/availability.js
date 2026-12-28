// The only status input is the same official snapshot read by lvGet in the app.
// There is no public status or send endpoint, and no device-specific record.
import {bucket, topic, snapshot, state, FULL, FREE, MAX_AGE} from '../../bosalinca/core.js';
import {LANGS} from './texts.js';

export const AVAILABILITY = /^av_(fr|nl)_\d{4}_[0-9a-f]{16}$/;
const LIVE = 'https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/';
const countries = ['fr', 'nl'];

async function read(url) {
  const r = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(8000)});
  if (!r.ok) throw Error('feed ' + r.status);
  return r.json();
}

// Match a single official pin. Never merge a neighbouring station, or treat
// duplicate rows for the same pin as independent observations.
async function observations(country, bases, hex16, cached) {
  const feed = cached || await read(LIVE + country + '.json?t=' + Math.floor(Date.now()/240000));
  const at = snapshot(feed, Date.now());
  if (!at) throw Error('stale feed');
  const hints = new Set([...bases].map(b => b.slice(6,10))), matches = new Map();
  for (const p of feed.p) {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !hints.has(bucket(p))) continue;
    const b = await topic(country, p, hex16);
    if (bases.has(b)) matches.set(b, matches.has(b) ? null : p);
  }
  return {at, matches, feed};
}

// Validate every language against the same public observations, without
// looking up followers. Reuse one public country file for closely spaced
// requests, independent of pin and language. Polling always fetches afresh.
let recent;
export async function seedAvailability(env, pairs, hex16) {
  const writes = [];
  for (const country of countries) {
    const group = pairs.filter(([b]) => b.slice(3,5) === country);
    if (!group.length) continue;
    const bases = new Set(group.map(([b]) => b)), now = Date.now();
    const cached = recent?.country === country && now < recent.until && recent.feed;
    const {at, matches, feed} = await observations(country,bases,hex16,cached);
    for (const [b,l] of group) {
      const v = state(matches.get(b));
      if (!v) return null;
      // A renewal must not swallow an unprocessed full-to-free transition.
      writes.push(env.DB.prepare('INSERT INTO sent (k,t,v) VALUES (?1,?2,?3) ON CONFLICT(k) DO UPDATE SET t=excluded.t, v=excluded.v WHERE sent.t < ?4')
        .bind(b + '_' + l, at, v, at - MAX_AGE));
    }
    if (!cached) recent = {country,feed,until:Math.min(at+MAX_AGE,now+30000)};
  }
  return writes;
}

// Look up the display name only on a release, from the public register.
// The subscription never supplies text for another person's notification.
async function names(country, pending) {
  const result = new Map();
  try {
    const list = await read('https://evpark.si/stations/' + country + '.json');
    for (const {b, point} of pending) {
      if (result.has(b)) continue;
      const stations = list.s.filter(p => p[0] === point[0] && p[1] === point[1]);
      if (stations.length !== 1) continue;
      const name = stations[0][5] || list.ops?.[stations[0][4]];
      if (typeof name === 'string' && name.trim()) result.set(b, name.trim().slice(0,60) + ' · ');
    }
  } catch {} // A missing label must not cost the driver the alert.
  return result;
}

async function pollCountry(env, country, day, hex16, sendAll) {
  // Oldest first. Bound work per run, including messages to different
  // languages. Leave overflow unclaimed for the next fresh check.
  const {results} = await env.DB.prepare("SELECT s.b,s.l,x.t,x.v FROM subs s LEFT JOIN sent x ON x.k = s.b || '_' || s.l WHERE s.b GLOB ?1 AND s.seen >= ?2 ORDER BY x.t LIMIT 100")
    .bind('av_' + country + '_*', day - 60).all();
  const rows = results.filter(r => AVAILABILITY.test(r.b) && LANGS.includes(r.l));
  if (!rows.length) return;
  let batch;
  try { batch = await observations(country, new Set(rows.map(r => r.b)), hex16); }
  catch { return; } // A failed or stale file for FR must not block NL.
  const {at, matches} = batch;
  const writes = [], pending = [];
  for (const {b,l,t,v} of rows) {
    if (t >= at) continue;
    const k = b + '_' + l, point = matches.get(b), next = state(point);
    if (v === FULL && next === FREE && at - t <= MAX_AGE) {
      if (pending.length >= LANGS.length) continue;
      pending.push({b,l,k,t,v,point,index:writes.length});
    }
    // Compare and set before sending. A concurrent poll which read the same
    // baseline must not send again. Missing/unknown pins break the sequence.
    writes.push(t == null
      ? env.DB.prepare('INSERT OR IGNORE INTO sent (k,t,v) VALUES (?1,?2,?3)').bind(k,at,next)
      : env.DB.prepare('UPDATE sent SET t=?2, v=?3 WHERE k=?1 AND t=?4').bind(k,at,next,t));
  }
  if (!writes.length) return;
  const changes = await env.DB.batch(writes);
  const claimed = pending.filter(r => changes[r.index].meta.changes);
  if (!claimed.length) return;
  const labels = await names(country, claimed);
  for (const r of claimed) {
    const ttl = Math.min(600, Math.floor((at + MAX_AGE - Date.now()) / 1000));
    if (ttl <= 0) continue;
    let sent = 0;
    try {
      sent = await sendAll(env,r.b,[r.l],'available',{s:labels.get(r.b) || ''},{t:'av',b:r.b},ttl);
    } catch {}
    if (!sent) {
      // Retry only the failed language, and never undo a newer reading.
      await env.DB.prepare('UPDATE sent SET t=?2, v=?3 WHERE k=?1 AND t=?4').bind(r.k,r.t,r.v,at).run();
    }
  }
}

export async function availability(env, day, hex16, sendAll) {
  if (!env.FCM_SA) return;
  for (const country of countries) await pollCountry(env,country,day,hex16,sendAll);
}

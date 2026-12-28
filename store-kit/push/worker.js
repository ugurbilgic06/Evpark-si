// Evpark push: alerts a phone asked for, sent through Firebase Cloud Messaging (FCM) topics. The server keeps no device
// list: a phone that wants an alert subscribes itself to a topic in the app's language, and tells us only that the topic
// has a follower in that language (so we send in the languages that are followed, and not at all when nobody follows).
//   st_<16 hex>_<lang>        a favourite station: SHA-256 of "country|place" (the station report key), first 16 hex
//   av_<fr|nl>_<4 digits>_<16 hex>_<lang>  a charge point came free at this station (bosalinca/core.js)
//   cold_<lat>_<lon>_<lang>   cold nights at a place rounded to 0.1° (about 10 km)
//   cm_<comment id>_<lang>    replies to one's own comment in the Community tab
//   pr_<country>_<16 hex>_<lang>  a network's verified price changes, SHA-256 of "country|network", first 16 hex
//   sq_<page code>_<resident>_<lang>  "your turn" at a shared charger page (store-kit/queue), for one resident's place in its queue
// Cloudflare Worker "evpark-push" at https://evpark-push.vardan.systems (workers.dev off, logs off).
// Bundle texts.js, availability.js and the shared fiyat/core.js and bosalinca/core.js.
//   BOSALINCA  set to "1" only when official FR/NL availability alerts are enabled
//   FIYAT  set to "1" only when operator price alerts are enabled
//   RADAR  set to "1" only with RDB bound to the existing station report database (SELECT only)
//   DB  the D1 database "evpark-push-db" (schema.sql): followed topics by language, and what was last sent
//   WX  a service binding to the weather Worker "evpark-wx" (MET Norway's forecast)
//   RL  a rate limit per address for POST /sub and GET /radar
//   FCM_SA (secret) the Firebase service account's JSON key, with the role "Firebase Cloud Messaging API Admin"
// Public:
//   GET /radar?c=tr  -> {"s":[[place, "queue"|"broken", [minutes...]], ...]} for repeated reports only
//   POST /sub {"s":[["st_0123456789abcdef","tr"], ["cold_39.9_32.9","tr"], ...]}  -> 204   (1 to 20 topics)
// Only through a service binding (the URL's host is push.internal; requests from the internet never have it):
//   POST /st {"c":"tr","k":"41.0123,28.9876","s":"broken"|"queue"}  -> {"n":sent}   (evpark-report, after a report)
//   POST /cm {"top":123,"i":"news id"}                               -> {"n":sent}   (evpark-community, after a reply)
//   POST /sq {"b":"sq_K7P2QXM_ab3d","n":"page name","u":2}            -> {"n":sent}   (evpark-queue, a point came free)
// Cron every 10 minutes: places where it is about 17:00-19:00 get tonight's forecast once a day; a night at or below 0 °C
// sends the alert, again only after three days or when the night is at least 3 °C colder than the last one sent.
// Every day at 03:00 UTC, topics nobody renewed for 60 days and send records older than 30 days are deleted.
import { LANGS, TX, factor, deg } from './texts.js';
import { networks } from '../../fiyat/core.js';
import { AVAILABILITY, seedAvailability, availability } from './availability.js';

const OPEN = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const TOPIC = /^(st_[0-9a-f]{16}|cold_-?\d{1,2}\.\d_-?\d{1,3}\.\d|cm_\d{1,12}|sq_[2-9A-HJKMNP-Z]{7}_[a-km-np-z2-9]{4})$/;
const DAY = 86400000, HOUR = 3600000;
const PRICE = /^pr_[a-z]{2}_[0-9a-f]{16}$/;
const none = (status) => new Response(null, { status, headers: OPEN });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...OPEN, 'Content-Type': 'application/json' } });

const fill = (s, o) => s.replace(/\{(\w)\}/g, (m, k) => o[k] != null ? String(o[k]) : m);

const enc = new TextEncoder();
const b64u = (b) => { let s = ''; const a = b instanceof Uint8Array ? b : enc.encode(b); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
async function hex16(s) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); return [...d.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); }

// FCM: an OAuth access token from the service account key (kept for about 55 minutes in this isolate), then one message per topic
let TOK = null;
async function token(env) {
  if (TOK && TOK.exp > Date.now() + 60000) return TOK;
  const sa = JSON.parse(env.FCM_SA), now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), claim = b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + claim)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + b64u(sig) });
  if (!r.ok) throw new Error('token ' + r.status);
  const j = await r.json();
  TOK = { v: j.access_token, exp: Date.now() + (Math.min(+j.expires_in || 3600, 3600) - 300) * 1000, p: sa.project_id };
  return TOK;
}
// One alert to each followed language. kind: broken | queue | cold | reply | turn | price | available; tag groups the alert on the phone (one per
// station, place or comment); ttl: seconds the alert is still worth delivering.
async function sendAll(env, base, langs, kind, o, data, ttl) {
  if (!env.FCM_SA || !langs.length) return 0;
  const tk = await token(env), tag = (kind === 'price' ? base + '_' + data.type : base).slice(0, 60);
  const res = await Promise.all(langs.map(l => {
    const t = TX[kind][l] || TX[kind].en, v = { t: o.t != null ? deg(l, o.t) : null, p: o.p, u: o.u, s: o.s };
    const msg = { topic: base + '_' + l, notification: { title: fill(t[0], v), body: fill(t[1], v) },
      data: { ...data, kind },
      android: { priority: 'HIGH', ttl: ttl + 's', collapse_key: tag, notification: { channel_id: 'alerts', tag } },
      apns: { headers: { 'apns-priority': '10', 'apns-collapse-id': tag, 'apns-expiration': String(Math.floor(Date.now() / 1000) + ttl) }, payload: { aps: { sound: 'default', 'thread-id': tag } } } };
    return fetch('https://fcm.googleapis.com/v1/projects/' + tk.p + '/messages:send', { method: 'POST', headers: { Authorization: 'Bearer ' + tk.v, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: msg }) })
      .then(r => r.ok ? 1 : 0, () => 0);
  }));
  return res.reduce((a, b) => a + b, 0);
}
const followed = async (env, base, day) => {
  const r = await env.DB.prepare('SELECT GROUP_CONCAT(l) AS ls FROM subs WHERE b = ?1 AND seen >= ?2').bind(base, day - 60).first();
  return r && r.ls ? r.ls.split(',').filter(l => LANGS.includes(l)) : [];
};

// A station report: "out of order" or "queue" at a station someone follows, at most once every 3 hours per station and kind
async function station(env, b, now) {
  const c = String(b.c || ''), k = String(b.k || ''), s = String(b.s || '');
  if (!/^[a-z]{2}$/.test(c) || !/^-?\d{1,2}\.\d{4},-?\d{1,3}\.\d{4}$/.test(k) || (s !== 'broken' && s !== 'queue')) return { n: 0, why: 'bad' };
  const base = 'st_' + await hex16(c + '|' + k), key = base + ':' + s;
  const langs = await followed(env, base, Math.floor(now / DAY));
  if (!langs.length) return { n: 0, why: 'nobody' };
  const last = await env.DB.prepare('SELECT t FROM sent WHERE k = ?1').bind(key).first();
  if (last && now - last.t < 3 * HOUR) return { n: 0, why: 'recent' };
  await env.DB.prepare('INSERT INTO sent (k, t) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET t = excluded.t').bind(key, now).run();
  return { n: await sendAll(env, base, langs, s, {}, { t: 'st', c, k }, 3 * 3600) };
}
// A reply under a comment whose author follows it, at most once every 10 minutes per comment
async function reply(env, b, now) {
  const top = Number(b.top), i = String(b.i || '');
  if (!Number.isInteger(top) || top < 1 || top > 999999999999 || !/^[0-9a-f]{16}$/.test(i)) return { n: 0, why: 'bad' };
  const base = 'cm_' + top, langs = await followed(env, base, Math.floor(now / DAY));
  if (!langs.length) return { n: 0, why: 'nobody' };
  const last = await env.DB.prepare('SELECT t FROM sent WHERE k = ?1').bind(base).first();
  if (last && now - last.t < 10 * 60000) return { n: 0, why: 'recent' };
  await env.DB.prepare('INSERT INTO sent (k, t) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET t = excluded.t').bind(base, now).run();
  return { n: await sendAll(env, base, langs, 'reply', {}, { t: 'cm', i, c: String(top) }, 86400) };
}
// A shared charge point came free and the first in its queue follows their place: "your turn", at most once in 5 minutes
// per resident (two points coming free together send one alert). The page's name is the residents' own text.
async function turn(env, b, now) {
  const base = String(b.b || ''), u = Number(b.u), name = String(b.n || '').slice(0, 40);
  if (!/^sq_[2-9A-HJKMNP-Z]{7}_[a-km-np-z2-9]{4}$/.test(base) || !Number.isInteger(u) || u < 1 || u > 12 || !name) return { n: 0, why: 'bad' };
  const langs = await followed(env, base, Math.floor(now / DAY));
  if (!langs.length) return { n: 0, why: 'nobody' };
  const last = await env.DB.prepare('SELECT t FROM sent WHERE k = ?1').bind(base).first();
  if (last && now - last.t < 5 * 60000) return { n: 0, why: 'recent' };
  await env.DB.prepare('INSERT INTO sent (k, t) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET t = excluded.t').bind(base, now).run();
  return { n: await sendAll(env, base, langs, 'turn', { u, s: name }, { t: 'sq', s: base.slice(3, 10) }, 2 * 3600) };
}

// Cold nights: places where it is about 17:00-19:00 now (the longitude's hours, as the weather Worker counts them),
// each checked once a local day, at most MAX_COLD (default 12) places a run so a run stays within Workers' subrequest limit
async function cold(env, now) {
  const day = Math.floor(now / DAY), max = +env.MAX_COLD || 12, sec = Math.floor(now / 1000);
  const rows = (await env.DB.prepare("SELECT s.b AS b, GROUP_CONCAT(s.l) AS ls, x.t AS t, x.v AS v, x.c AS c FROM subs s LEFT JOIN sent x ON x.k = s.b WHERE s.b LIKE 'cold!_%' ESCAPE '!' AND s.seen >= ?1 GROUP BY s.b ORDER BY COALESCE(x.c, 0), s.b").bind(day - 60).all()).results || [];
  const due = [];
  for (const r of rows) {
    const m = r.b.match(/^cold_(-?[\d.]+)_(-?[\d.]+)$/); if (!m) continue;
    const la = +m[1], lo = +m[2], z = Math.round(lo / 15), lsec = sec + z * 3600, h = Math.floor((lsec % 86400 + 86400) % 86400 / 3600), lday = Math.floor(lsec / 86400);
    if (h < 17 || h > 18 || r.c === lday) continue;
    due.push({ ...r, la, lo, z, lday });
    if (due.length >= max) break;
  }
  const out = [], writes = [];
  for (const d of due) {
    let j = null;
    try { const r = await (env.WX ? env.WX.fetch('https://evpark-wx.vardan.systems/w?la=' + d.la.toFixed(2) + '&lo=' + d.lo.toFixed(2)) : fetch('https://evpark-wx.vardan.systems/w?la=' + d.la.toFixed(2) + '&lo=' + d.lo.toFixed(2))); if (r.ok) j = await r.json(); } catch (e) {}
    if (!j || !Array.isArray(j.h)) { out.push({ b: d.b, why: 'no forecast' }); continue; }
    const z = Number.isFinite(+j.z) ? +j.z : d.z, mid = Math.floor((sec + z * 3600) / 86400) * 86400 - z * 3600, from = mid + 22 * 3600, to = mid + 32 * 3600;
    const night = j.h.filter(x => x[0] >= from && x[0] <= to).map(x => +x[1]).filter(Number.isFinite);
    writes.push(env.DB.prepare('INSERT INTO sent (k, c) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET c = excluded.c').bind(d.b, d.lday));
    if (night.length < 4) { out.push({ b: d.b, why: 'short' }); continue; }
    const t = Math.min(...night), langs = String(d.ls || '').split(',').filter(l => LANGS.includes(l));
    const go = t <= 0 && (!d.t || now - d.t > 72 * HOUR || d.v == null || t <= d.v - 3);
    if (!go || !langs.length) { out.push({ b: d.b, t, why: t > 0 ? 'mild' : 'recent' }); continue; }
    const p = Math.max(5, Math.round((1 - factor(t)) * 100 / 5) * 5);
    const n = await sendAll(env, d.b, langs, 'cold', { t, p }, { t: 'cold', b: d.b }, 14 * 3600);
    if (n) writes.push(env.DB.prepare('UPDATE sent SET t = ?2, v = ?3 WHERE k = ?1').bind(d.b, now, t));
    out.push({ b: d.b, t, p, n });
  }
  if (writes.length) await env.DB.batch(writes);
  return out;
}
async function priceData(path) {
  const r = await fetch('https://evpark.si/' + path, {redirect:'error',signal:AbortSignal.timeout(8000)});
  if (!r.ok) throw Error('price data ' + r.status);
  return r.json();
}

// Use the same tariff and topic derivation for opt-in, renewal and dispatch.
async function priceTopics(countries, feed, now) {
  const tariffs = await priceData('tariffs.json');
  if (!tariffs?.countries) throw Error('missing tariffs');
  const topics = new Map();
  for (const country of countries) {
    for (const net of networks(tariffs,feed,country,now)) {
      if (feed && !net.ac?.rows.length && !net.dc?.rows.length) continue;
      topics.set('pr_' + country + '_' + await hex16(country + '|' + net.name),net);
    }
  }
  return topics;
}

async function prices(env, now) {
  if (!env.FCM_SA) return;
  const oldest = Math.floor(now / DAY) - 60;
  if (!await env.DB.prepare("SELECT 1 FROM subs WHERE b GLOB 'pr_*' AND seen >= ?1 LIMIT 1").bind(oldest).first()) return;
  const feed = await priceData('data/fiyat.json');
  if (!Array.isArray(feed?.changes) || !feed.changes.length) return;
  const topics = await priceTopics(new Set(feed.changes.map(e=>e?.country).filter(c=>/^[a-z]{2}$/.test(c))),feed,now);
  const due = [];
  for (const [base,net] of topics) {
    for (const type of ['dc','ac']) {
      const latest = net[type]?.rows[0];
      if (latest && now - Date.parse(latest.effective) <= 3 * DAY)
        due.push([base,type,Date.parse(latest.published)]);
    }
  }
  if (!due.length) return;

  // One page per run. Seek into subs(b,l) only for verified changes. Successful
  // claims advance the page on the next run without offsets or a device list.
  // Existing single-cutoff rows use v for both types until the first claim.
  const {results} = await env.DB.prepare(`
    SELECT s.b, s.l, json_extract(e.value,'$[1]') AS type,
           json_extract(e.value,'$[2]') AS published, x.v, COALESCE(x.c,x.v) AS ac
    FROM json_each(?1) e
    CROSS JOIN subs s ON s.b = json_extract(e.value,'$[0]')
    CROSS JOIN sent x ON x.k = s.b || '_' || s.l
    WHERE s.seen >= ?2 AND CASE json_extract(e.value,'$[1]')
      WHEN 'dc' THEN x.v ELSE COALESCE(x.c,x.v) END < json_extract(e.value,'$[2]')
    LIMIT 6`).bind(JSON.stringify(due),oldest).all();
  for (const {b:base,l,type,published,v,ac} of results) {
    if (!LANGS.includes(l)) continue;
    const key = base + '_' + l, dc = type === 'dc', previous = dc ? v : ac;
    const claim = await env.DB.prepare(dc
      ? 'UPDATE sent SET c=COALESCE(c,v), v=?1, t=?2 WHERE k=?3 AND v=?4'
      : 'UPDATE sent SET c=?1, t=?2 WHERE k=?3 AND COALESCE(c,v)=?4')
      .bind(published,now,key,previous).run();
    if (!claim.meta.changes) continue;
    let sent = 0;
    try {
      sent = await sendAll(env,base,[l],'price',{s:topics.get(base).name},{t:'pr',b:base,type},86400);
    } finally {
      if (!sent) await env.DB.prepare(dc
        ? 'UPDATE sent SET v=?1 WHERE k=?2 AND v=?3'
        : 'UPDATE sent SET c=?1 WHERE k=?2 AND c=?3').bind(previous,key,published).run();
    }
  }
}
async function tidy(env, now) {
  const oldest = Math.floor(now / DAY) - 60;
  await env.DB.batch([env.DB.prepare("DELETE FROM sent WHERE k IN (SELECT b || '_' || l FROM subs WHERE (b GLOB 'av_*' OR b GLOB 'pr_*') AND seen < ?1)").bind(oldest),
    env.DB.prepare('DELETE FROM subs WHERE seen < ?1').bind(oldest),
    env.DB.prepare("DELETE FROM sent WHERE CASE WHEN k GLOB 'pr_*' THEN t < ?3 ELSE COALESCE(t, 0) < ?1 AND (c IS NULL OR c < ?2) END").bind(now - 30 * DAY, Math.floor(now / DAY) - 30, now - 60 * DAY)]);
}

// The existing /r summary gives a count and the newest minute. Only groups
// with multiple reports need extra times for offline expiry. No push subscriptions.
async function radar(req, url, env, now) {
  const headers = { ...OPEN, 'Access-Control-Allow-Methods': 'GET' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'GET') return none(405);
  const country = url.searchParams.get('c');
  if (country !== 'tr' && country !== 'au') return none(400);
  if (!env.RDB || !env.RL) return none(503);
  if (!(await env.RL.limit({key:req.headers.get('CF-Connecting-IP') || '-'})).success) return none(429);
  const minute = Math.floor(now / 60000);
  const {results} = await env.RDB.prepare(
    "SELECT k, s, json_group_array(t) AS times FROM reports WHERE c=?1 AND s IN ('queue','broken') " +
    "AND t>?2 AND t<=?3 GROUP BY k,s HAVING count(*)>1"
  ).bind(country,minute-1440,minute).all();
  headers['Cache-Control'] = 'public, max-age=60';
  return Response.json({ s: results.map(r => [r.k, r.s, JSON.parse(r.times)]) }, { headers });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), now = Date.now();
    if (url.hostname === 'push.internal') {
      if (req.method !== 'POST') return none(405);
      let b; try { b = JSON.parse(await req.text()); } catch (e) { return none(400); }
      if (!b || typeof b !== 'object') return none(400);
      try {
        if (url.pathname === '/st') return json(await station(env, b, now));
        if (url.pathname === '/cm') return json(await reply(env, b, now));
        if (url.pathname === '/sq') return json(await turn(env, b, now));
      } catch (e) { return json({ n: 0, why: 'error' }, 500); }
      return none(404);
    }
    if (url.pathname === '/radar' && env.RADAR === '1') return radar(req,url,env,now);
    if (url.pathname !== '/sub') return new Response('Not found', { status: 404, headers: OPEN });
    if (req.method === 'OPTIONS') return none(204);
    if (req.method !== 'POST') return none(405);
    if (env.RL) { const { success } = await env.RL.limit({ key: req.headers.get('CF-Connecting-IP') || '-' }); if (!success) return none(429); }
    const t = await req.text();
    if (t.length > 2000) return none(413);
    let b; try { b = JSON.parse(t); } catch (e) { return none(400); }
    const s = b && Array.isArray(b.s) ? b.s : null;
    if (!s || !s.length || s.length > 20 || !s.every(x => Array.isArray(x) && x.length === 2 &&
      typeof x[0] === 'string' && (TOPIC.test(x[0]) || (env.FIYAT === '1' && PRICE.test(x[0])) ||
        (env.BOSALINCA === '1' && AVAILABILITY.test(x[0]))) && LANGS.includes(x[1]))) return none(400);
    const day = Math.floor(now / DAY);
    const writes = s.map(([b,l]) => env.DB.prepare('INSERT INTO subs (b, l, seen) VALUES (?1, ?2, ?3) ON CONFLICT(b, l) DO UPDATE SET seen = excluded.seen').bind(b,l,day));
    const alerts = s.filter(([b]) => AVAILABILITY.test(b));
    if (alerts.length) {
      if (!env.FCM_SA) return none(503);
      try {
        const seeds = await seedAvailability(env,alerts,hex16);
        if (!seeds) return none(400);
        writes.push(...seeds);
      } catch { return none(503); }
    }
    const pricePairs = s.filter(([b]) => PRICE.test(b));
    if (pricePairs.length) {
      let valid;
      try { valid = await priceTopics(new Set(pricePairs.map(([b])=>b.slice(3,5))),null,now); }
      catch { return none(503); }
      for (const [base,l] of pricePairs) {
        if (!valid.has(base)) return none(400);
        writes.push(env.DB.prepare('INSERT INTO sent (k,t,v,c) VALUES (?1,?2,?2,?2) ON CONFLICT(k) DO UPDATE SET t=excluded.t').bind(base + '_' + l,now));
      }
    }
    await env.DB.batch(writes);
    return none(204);
  },
  async scheduled(ev, env, ctx) {
    const now = ev && ev.scheduledTime || Date.now(), d = new Date(now);
    const tasks = [(async () => {
      if (d.getUTCHours() === 3 && d.getUTCMinutes() < 10) await tidy(env, now);
      await cold(env, now);
      if (env.FIYAT === '1' && d.getUTCMinutes() < 10) await prices(env, now);
    })()];
    if (env.BOSALINCA === '1') tasks.push(availability(env, Math.floor(now / DAY), hex16, sendAll));
    ctx.waitUntil(Promise.all(tasks));
  }
};

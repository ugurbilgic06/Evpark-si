// Evpark station reports: one tap on a station ("working", "out of order", "queue", "price differs") or a speed camera
// where the driver is. No name, account, device ID or IP address is stored: only the country file, the place
// (4 decimals, about 11 m), the kind of report and the minute. Rows older than 30 days are deleted: every day by the
// Cron Trigger (scheduled below, "17 3 * * *"), and now and then after a report.
// Deployed as the Cloudflare Worker "evpark-report" at https://evpark-report.vardan.systems (workers.dev off, logs off),
// with the D1 database "evpark-report-db" bound as DB (schema.sql) and an in-memory rate limit per address bound as RL.
// Optional service binding PUSH to the Worker "evpark-push" (store-kit/push): station alerts for phones that asked for them.
//   POST /r {"c":"tr","k":"41.0123,28.9876","s":"ok"}  ->  204
//   GET  /r?c=tr  ->  {"now":minute, "s":[[place, kind, count, lastMinute], ...], "cam":[[lat, lon, count, lastMinute], ...]}
// Station reports count for 24 hours; a reported camera shows once two reports in different minutes agree, for 30 days.
const KIND = new Set(['ok', 'broken', 'queue', 'price', 'cam']);
const CC = /^[a-z]{2}$/;
const KEY = /^-?\d{1,2}\.\d{4},-?\d{1,3}\.\d{4}$/;
const OPEN = { 'Access-Control-Allow-Origin': '*' };
// The countries that have a station file; a place must be on the globe
const HERE = new Set('tr de fr nl es en us ca it pt pl ru ar au sg ko zh ja be lu at ch dk'.split(' '));
const real = k => { const [la, lo] = k.split(',').map(Number); return Math.abs(la) <= 90 && Math.abs(lo) <= 180; };
const HOST = 'https://evpark-report.vardan.systems', MAXS = 5000, MAXCAM = 5000;
// The address a limit counts: an IPv6 customer holds a whole /64 (and can change the rest at will), so its first half is the key
const who = req => { const a = req.headers.get('CF-Connecting-IP') || '-'; if (!a.includes(':')) return a;
  const [h, t] = a.toLowerCase().split('::'), H = h ? h.split(':') : [], T = t ? t.split(':') : [], full = t === undefined ? H : [...H, ...Array(Math.max(0, 8 - H.length - T.length)).fill('0'), ...T];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64'; };
// A body that says it is too long is not read at all
const long = (req, max) => +(req.headers.get('Content-Length') || 0) > max * 4;
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== '/r') return new Response('Not found', { status: 404 });
    const now = Math.floor(Date.now() / 60000);
    if (req.method === 'GET') {
      const c = url.searchParams.get('c') || '';
      if (!CC.test(c) || !HERE.has(c)) return new Response(null, { status: 400, headers: OPEN });
      // Cache-Control alone caches nothing for a Worker: without this every request read the country's rows of 30 days
      const cache = typeof caches === 'undefined' ? null : caches.default, key = new Request(HOST + '/r?c=' + c), hit = cache && await cache.match(key);
      if (hit) return hit;
      const s = await env.DB.prepare("SELECT k, s, COUNT(*) AS n, MAX(t) AS t FROM reports WHERE c = ?1 AND s != 'cam' AND t > ?2 GROUP BY k, s ORDER BY n DESC, t DESC LIMIT " + MAXS).bind(c, now - 1440).all();
      const cam = await env.DB.prepare("SELECT k, COUNT(*) AS n, MAX(t) AS t FROM reports WHERE c = ?1 AND s = 'cam' AND t > ?2 GROUP BY k HAVING COUNT(*) >= 2 ORDER BY n DESC, t DESC LIMIT " + MAXCAM).bind(c, now - 43200).all();
      const body = JSON.stringify({
        now,
        s: s.results.map(r => [r.k, r.s, r.n, r.t]),
        cam: cam.results.map(r => { const p = r.k.split(','); return [+p[0], +p[1], r.n, r.t]; })
      });
      const res = new Response(body, { headers: { ...OPEN, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } });
      if (cache) ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    }
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: OPEN });
    if (env.RL) {
      const { success } = await env.RL.limit({ key: who(req) });
      if (!success) return new Response(null, { status: 429, headers: OPEN });
    }
    if (long(req, 200)) return new Response(null, { status: 413, headers: OPEN });
    const t = await req.text();
    if (t.length > 200) return new Response(null, { status: 413, headers: OPEN });
    let b; try { b = JSON.parse(t); } catch (e) { return new Response(null, { status: 400, headers: OPEN }); }
    const c = String(b && b.c || ''), k = String(b && b.k || ''), s = String(b && b.s || '');
    if (!CC.test(c) || !HERE.has(c) || !KEY.test(k) || !real(k) || !KIND.has(s)) return new Response(null, { status: 400, headers: OPEN });
    // The same place and kind twice in one minute counts once.
    await env.DB.prepare('INSERT OR IGNORE INTO reports (c, k, s, t) VALUES (?1, ?2, ?3, ?4)').bind(c, k, s, now).run();
    // "Out of order" and "queue" go on to the push Worker, which alerts the phones that follow this station, if any
    // (service binding PUSH; it keeps no device list and sends at most once in 3 hours per station and kind).
    if (env.PUSH && (s === 'broken' || s === 'queue')) ctx.waitUntil(env.PUSH.fetch('https://push.internal/st', { method: 'POST', body: JSON.stringify({ c, k, s }) }).catch(() => {}));
    if (Math.random() < 0.02) ctx.waitUntil(env.DB.prepare('DELETE FROM reports WHERE t < ?1').bind(now - 43200).run());
    return new Response(null, { status: 204, headers: OPEN });
  },
  // Once a day: rows older than 30 days go even when few reports come in.
  async scheduled(ev, env) {
    await env.DB.prepare('DELETE FROM reports WHERE t < ?1').bind(Math.floor(Date.now() / 60000) - 43200).run();
  }
};

// Evpark weather: the forecast for the weather page and for the road ahead on a route, and the long-term sunshine for the
// solar estimate. Forecasts come from MET Norway (api.met.no, Locationforecast 2.0, CC BY 4.0) and sunshine from NASA POWER
// (no restrictions on use); both allow an app that sells subscriptions, unlike Open-Meteo's free service used before.
// The phone asks only us. We pass on the place rounded to about a kilometre (sunshine: about 10 km) and nothing else, and
// one answer serves everyone near the same place until MET renews its forecast (Cloudflare's cache). No logs, nothing stored.
// Deployed as the Cloudflare Worker "evpark-wx" at https://evpark-wx.vardan.systems (workers.dev off, logs off), with a rate
// limit per address bound as RL that only counts requests the cache cannot answer.
//   GET /w?la=41.01&lo=28.97  ->  {"u":updated, "z":hours, "h":[[time, °C, wind m/s, wind from °, rain mm/h, code], ...],
//                                  "d":[[max °C, min °C, code], ...]}
//       h: every hour from the current one, up to 60 hours (MET's hourly range); time in Unix seconds (UTC).
//       d: today and the next four days, local days taken from the longitude (z = the hours added to UTC).
//       code: the WMO weather code the app draws (0 clear, 1-3 cloud, 45 fog, 61-65 rain, 66-67 sleet, 71-75 snow,
//       80-82 rain showers, 85-86 snow showers, 95 thunder).
//   GET /s?la=41.0&lo=29.0  ->  {"g":[12 monthly averages, kWh/m² a day], "f":[the diffuse part of each, or null], "r":"2001-2025"}
const UA = 'Evpark/1.0 (+https://evpark.si)';
const OPEN = { 'Access-Control-Allow-Origin': '*' };
const HOST = 'https://evpark-wx.vardan.systems';
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// The address a limit counts: an IPv6 customer holds a whole /64 (and can change the rest at will), so its first half is the key
const who = req => { const a = req.headers.get('CF-Connecting-IP') || '-'; if (!a.includes(':')) return a;
  const [h, t] = a.toLowerCase().split('::'), H = h ? h.split(':') : [], T = t ? t.split(':') : [], full = t === undefined ? H : [...H, ...Array(Math.max(0, 8 - H.length - T.length)).fill('0'), ...T];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64'; };
const r1 = x => Math.round(x * 10) / 10;
const none = (status, extra) => new Response(null, { status, headers: { ...OPEN, 'Cache-Control': 'no-store', ...extra } });

// MET's symbol ("lightrainshowers_day", "heavysnowandthunder", ...) as the WMO code the app draws
function wmo(s) {
  s = String(s || '').replace(/_(day|night|polartwilight)$/, '');
  const light = /^lights?(?=[a-z])/.test(s), heavy = /^heavy/.test(s), lvl = (a, b, c) => light ? a : heavy ? c : b;
  if (/snow/.test(s)) return /showers/.test(s) ? (heavy ? 86 : 85) : lvl(71, 73, 75);
  if (/thunder/.test(s)) return 95;
  if (/sleet/.test(s)) return heavy ? 67 : 66;
  if (/rain/.test(s)) return /showers/.test(s) ? lvl(80, 81, 82) : lvl(61, 63, 65);
  if (s === 'fog') return 45;
  return { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3 }[s] ?? 3;
}

// MET's timeseries made small: the hourly part, and five local days with the weather nearest to the early afternoon
function forecast(j, lo, now) {
  const ts = (j && j.properties && j.properties.timeseries) || [], z = Math.round(lo / 15), h = [], days = new Map();
  const dayOf = t => Math.floor((t + z * 3600) / 86400), today = dayOf(now);
  for (const x of ts) {
    const t = Date.parse(x.time) / 1000, d0 = x.data || {}, i = (d0.instant && d0.instant.details) || {}, n1 = d0.next_1_hours, n6 = d0.next_6_hours;
    if (!(t + 3600 > now)) continue;
    if (n1 && h.length < 60 && i.air_temperature != null)
      h.push([t, r1(i.air_temperature), r1(i.wind_speed || 0), Math.round(i.wind_from_direction || 0), r1((n1.details && n1.details.precipitation_amount) || 0), wmo(n1.summary && n1.summary.symbol_code)]);
    const k = dayOf(t); if (k < today || k > today + 4) continue;
    let d = days.get(k); if (!d) days.set(k, d = { hi: -Infinity, lo: Infinity, sym: '', off: Infinity });
    const add = v => { if (typeof v === 'number') { d.hi = Math.max(d.hi, v); d.lo = Math.min(d.lo, v); } };
    add(i.air_temperature);
    if (n6 && n6.details && dayOf(t + 6 * 3600 - 1) === k) { add(n6.details.air_temperature_max); add(n6.details.air_temperature_min); }
    const lh = ((t + z * 3600) % 86400 + 86400) % 86400 / 3600, w = n6 || n1, mid = lh + (n6 ? 3 : .5);
    if (w && w.summary && w.summary.symbol_code && Math.abs(mid - 13) < d.off) { d.off = Math.abs(mid - 13); d.sym = w.summary.symbol_code; }
  }
  const out = [];
  for (let k = today; k <= today + 4; k++) { const d = days.get(k); if (!d || !(d.hi > -Infinity)) break; out.push([r1(d.hi), r1(d.lo), wmo(d.sym)]); }
  const u = Date.parse((j && j.properties && j.properties.meta && j.properties.meta.updated_at) || '') / 1000;
  return { u: u > 0 ? Math.round(u) : 0, z, h, d: out };
}

function place(url, dp) {
  const a = url.searchParams.get('la'), b = url.searchParams.get('lo'), la = Number(a), lo = Number(b);
  if (!a || !b || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return [Number(la.toFixed(dp)) + 0, Number(lo.toFixed(dp)) + 0];
}

async function answer(key, ctx, env, req, make) {
  const cache = caches.default, hit = await cache.match(key);
  if (hit) return hit;
  if (env.RL) {
    const { success } = await env.RL.limit({ key: who(req) });
    if (!success) return none(429);
  }
  // Everyone together, forecast and sunshine apart, when bound as RLALL: MET Norway shuts out an app that asks more than 20 times a second
  if (env.RLALL) { const { success } = await env.RLALL.limit({ key: new URL(key.url).pathname }); if (!success) return none(503, { 'Retry-After': '10' }); }
  let made; try { made = await make(); } catch (e) { made = null; }
  if (!made) return none(502);
  const res = new Response(JSON.stringify(made.body), { headers: { ...OPEN, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + made.ttl } });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== '/w' && url.pathname !== '/s') return new Response('Not found', { status: 404, headers: OPEN });
    if (req.method !== 'GET') return none(405, { Allow: 'GET' });
    if (url.pathname === '/w') {
      const p = place(url, 2); if (!p) return none(400);
      return answer(new Request(HOST + '/w?la=' + p[0] + '&lo=' + p[1]), ctx, env, req, async () => {
        const r = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=' + p[0] + '&lon=' + p[1], { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
        if (r.status !== 200 && r.status !== 203) return null;
        const now = Date.now() / 1000, body = forecast(await r.json(), p[1], now);
        if (!body.h.length) return null;
        const exp = Date.parse(r.headers.get('Expires') || '') / 1000;
        return { body, ttl: Math.max(300, Math.min(3600, Math.round((exp > now ? exp : now + 1800) - now))) };
      });
    }
    const p = place(url, 1); if (!p) return none(400);
    return answer(new Request(HOST + '/s?la=' + p[0] + '&lo=' + p[1]), ctx, env, req, async () => {
      const r = await fetch('https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF&community=RE&longitude=' + p[1] + '&latitude=' + p[0] + '&format=JSON', { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
      if (!r.ok) return null;
      const j = await r.json(), par = (j.properties && j.properties.parameter) || {}, units = ((j.parameters && j.parameters.ALLSKY_SFC_SW_DWN) || {}).units || '';
      const k = /MJ/i.test(units) ? 1 / 3.6 : 1, ok = a => a.every(v => typeof v === 'number' && v >= 0);
      const g = MON.map(m => (par.ALLSKY_SFC_SW_DWN || {})[m]), f = MON.map(m => (par.ALLSKY_SFC_SW_DIFF || {})[m]);
      if (!ok(g)) return null;
      const yr = String((j.header && j.header.range) || '').match(/(\d{4})\D+(\d{4})/), n = v => Math.round(v * k * 1000) / 1000;
      return { body: { g: g.map(n), f: ok(f) ? f.map(n) : null, r: yr ? yr[1] + '-' + yr[2] : '' }, ttl: 2592000 };
    });
  }
};

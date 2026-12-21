// Local test of the Evpark weather Worker (node --no-warnings store-kit/weather/test.mjs, Node 22+, no packages):
// fake MET Norway and NASA POWER answers in their real shapes, Cloudflare's cache as a Map, a rate limit we can close.
const W = (await import(new URL('./worker.js', import.meta.url))).default;
const H = 3600, T0 = Math.floor(Date.UTC(2026, 11, 21, 15, 20) / 1000 / H) * H, NOW = T0 + 1234;
Date.now = () => NOW * 1000;
const iso = t => new Date(t * 1000).toISOString().replace('.000Z', 'Z');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// MET Norway Locationforecast 2.0 "complete": hourly for 60 hours, then every 6 hours for 9 days
const SYM = ['clearsky_day', 'fair_night', 'partlycloudy_day', 'cloudy', 'fog', 'lightrain', 'rain', 'heavyrain', 'lightrainshowers_day', 'rainshowers_night',
  'heavyrainshowers_day', 'lightsleet', 'heavysleet', 'sleetshowers_day', 'lightsnow', 'snow', 'heavysnow', 'snowshowers_polartwilight', 'heavysnowshowers_night',
  'rainandthunder', 'lightssleetshowersandthunder_day', 'lightssnowshowersandthunder_day', 'heavyrainshowersandthunder_night'];
const WMO = [0, 1, 2, 3, 45, 61, 63, 65, 80, 81, 82, 66, 67, 66, 71, 73, 75, 85, 86, 95, 95, 85, 95];
const temp = (t, lo) => 5 + 6 * Math.sin(2 * Math.PI * (((t / H + lo / 15) % 24) - 9) / 24);
function met(lo) {
  const ts = [];
  for (let k = -1; k < 60; k++) { const t = T0 + k * H;
    ts.push({ time: iso(t), data: { instant: { details: { air_pressure_at_sea_level: 1012, air_temperature: temp(t, lo), wind_from_direction: 270.4, wind_speed: 5.24 } },
      next_12_hours: { summary: { symbol_code: 'cloudy' }, details: {} },
      next_1_hours: { summary: { symbol_code: SYM[k] || (k > 40 ? 'snow' : 'cloudy') }, details: { precipitation_amount: k === 3 ? 1.26 : 0 } },
      next_6_hours: { summary: { symbol_code: k >= 24 && k < 48 ? 'rain' : 'partlycloudy_day' }, details: { air_temperature_max: temp(t, lo) + 1, air_temperature_min: temp(t, lo) - 1, precipitation_amount: 0 } } } }); }
  for (let t = Math.ceil((T0 + 60 * H) / (6 * H)) * 6 * H; t < T0 + 9 * 24 * H; t += 6 * H)
    ts.push({ time: iso(t), data: { instant: { details: { air_temperature: temp(t, lo), wind_from_direction: 90, wind_speed: 2 } }, next_12_hours: { summary: { symbol_code: 'fair_day' }, details: {} },
      next_6_hours: { summary: { symbol_code: 'lightsnow' }, details: { air_temperature_max: temp(t, lo) + 2, air_temperature_min: temp(t, lo) - 2, precipitation_amount: 0.4 } } } });
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [lo, 41, 60] }, properties: { meta: { updated_at: iso(T0 - 1800), units: {} }, timeseries: ts } };
}
// NASA POWER climatology (Istanbul, 41.0, 29.0, as the service answered on 21 Dec 2026)
const POW = { type: 'Feature', geometry: { type: 'Point', coordinates: [29, 41, 59.56] },
  properties: { parameter: {
    ALLSKY_SFC_SW_DIFF: { JAN: 0.7961, FEB: 1.1712, MAR: 1.6745, APR: 2.2099, MAY: 2.5598, JUN: 2.4523, JUL: 2.2039, AUG: 2.04, SEP: 1.7851, OCT: 1.3164, NOV: 0.9214, DEC: 0.6862, ANN: 1.6529 },
    ALLSKY_SFC_SW_DWN: { JAN: 1.4494, FEB: 2.117, MAR: 3.4279, APR: 4.8142, MAY: 6.0876, JUN: 6.9598, JUL: 7.0848, AUG: 6.1152, SEP: 4.4767, OCT: 2.8834, NOV: 1.8, DEC: 1.2866, ANN: 4.0512 } } },
  header: { title: 'NASA/POWER Source Native Resolution Climatology Climatologies', fill_value: -999, range: '25-year Meteorological and Solar Monthly & Annual Climatologies (January 2001 - December 2025)', sources: ['SYN1DEG'] },
  messages: [], parameters: { ALLSKY_SFC_SW_DIFF: { units: 'kW-hr/m^2/day' }, ALLSKY_SFC_SW_DWN: { units: 'kW-hr/m^2/day' } } };

let UP = 'ok', POWX = POW; const calls = [];
globalThis.fetch = async (url, o = {}) => { url = String(url); calls.push({ url, ua: (o.headers || {})['User-Agent'] });
  if (UP === 'down') return new Response('busy', { status: 503 });
  if (url.startsWith('https://api.met.no/weatherapi/locationforecast/2.0/complete?')) { const lo = +new URL(url).searchParams.get('lon');
    return new Response(JSON.stringify(met(lo)), { headers: { 'Content-Type': 'application/json', Expires: new Date((NOW + 1500) * 1000).toUTCString() } }); }
  if (url.startsWith('https://power.larc.nasa.gov/api/temporal/climatology/point?')) return new Response(JSON.stringify(POWX), { headers: { 'Content-Type': 'application/json' } });
  return new Response('?', { status: 404 }); };
const store = new Map();
globalThis.caches = { default: { match: async q => { const v = store.get(q.url); return v ? v.clone() : undefined; }, put: async (q, r) => { store.set(q.url, r); } } };
let OPENRL = true; const env = { RL: { limit: async () => ({ success: OPENRL }) } };
async function get(path, method = 'GET') { const wait = []; const r = await W.fetch(new Request('https://evpark-wx.vardan.systems' + path, { method, headers: { 'CF-Connecting-IP': '203.0.113.9' } }), env, { waitUntil: p => wait.push(p) });
  await Promise.all(wait); let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j, h: r.headers }; }

// Routing and input
ok((await get('/x')).s === 404, 'unknown path 404');
ok((await get('/w?la=41&lo=29', 'POST')).s === 405, 'POST 405');
ok((await get('/w?la=abc&lo=29')).s === 400 && (await get('/w?la=91&lo=29')).s === 400 && (await get('/w?la=41&lo=181')).s === 400 && (await get('/w?lo=29')).s === 400, 'bad places 400');
ok(calls.length === 0, 'nothing asked upstream for bad requests');

// Forecast
let r = await get('/w?la=41.0123&lo=28.9789');
ok(r.s === 200 && calls.length === 1, '/w 200, one upstream call');
ok(calls[0].url === 'https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=41.01&lon=28.98', 'MET asked with the place rounded to 2 decimals: ' + calls[0].url);
ok(/^Evpark\/1\.0 \(\+https:\/\/evpark\.si\)$/.test(calls[0].ua), 'identifying User-Agent');
ok(r.h.get('access-control-allow-origin') === '*' && /max-age=1500/.test(r.h.get('cache-control')), 'CORS and cache until MET expires: ' + r.h.get('cache-control'));
const j = r.j;
ok(j.z === 2 && j.u === T0 - 1800, 'z from the longitude, updated time');
ok(j.h.length === 60 && j.h[0][0] === T0 && j.h[59][0] === T0 + 59 * H, 'hourly from the current hour for 60 hours');
ok(j.h[0][2] === 5.2 && j.h[0][3] === 270 && j.h[3][4] === 1.3 && j.h[2][4] === 0, 'wind m/s, wind from °, rain mm/h');
ok(Math.abs(j.h[0][1] - Math.round(temp(T0, 28.98) * 10) / 10) < 1e-9, 'temperature °C');
const got = SYM.map((_, k) => j.h[k][5]), want = WMO;
ok(JSON.stringify(got) === JSON.stringify(want), 'MET symbols as WMO codes ' + JSON.stringify(got));
ok(j.d.length === 5 && j.d.every(d => d[0] >= d[1]), 'five days, max >= min ' + JSON.stringify(j.d));
ok(j.d[0][2] === 2 && j.d[1][2] === 2 && j.d[2][2] === 63 && j.d[4][2] === 71, 'day weather from the summary nearest early afternoon ' + JSON.stringify(j.d.map(d => d[2])));
const tomorrowTemps = []; for (let t = T0; t < T0 + 60 * H; t += H) { const lt = t + 2 * H; if (Math.floor(lt / 86400) === Math.floor((NOW + 2 * H) / 86400) + 1) tomorrowTemps.push(temp(t, 28.98)); }
ok(Math.abs(j.d[1][0] - Math.round((Math.max(...tomorrowTemps) + 1) * 10) / 10) < 0.11 && Math.abs(j.d[1][1] - Math.round((Math.min(...tomorrowTemps) - 1) * 10) / 10) < 0.11, 'tomorrow max/min from MET\'s 6-hour max/min ' + JSON.stringify(j.d[1]));

// Cache: the same kilometre answers from Cloudflare's cache, and the rate limit counts only misses
OPENRL = false;
r = await get('/w?la=41.009&lo=28.981');
ok(r.s === 200 && calls.length === 1 && r.j.h.length === 60, 'same rounded place from the cache, no upstream call, rate limit not counted');
r = await get('/w?la=40.5&lo=31.6');
ok(r.s === 429 && calls.length === 1, 'a miss over the rate limit: 429, nothing asked upstream');
OPENRL = true;

// Upstream down: 502, not cached
UP = 'down'; r = await get('/w?la=40.74&lo=31.61'); ok(r.s === 502 && /no-store/.test(r.h.get('cache-control')), 'MET down: 502 no-store');
UP = 'ok'; r = await get('/w?la=40.74&lo=31.61'); ok(r.s === 200 && calls.filter(c => /lat=40.74/.test(c.url)).length === 2, 'after a failure the next request asks again');

// Sunshine
r = await get('/s?la=41.04&lo=28.97');
const sc = calls[calls.length - 1];
ok(r.s === 200 && sc.url === 'https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF&community=RE&longitude=29&latitude=41&format=JSON', '/s asks NASA POWER at 1 decimal: ' + sc.url);
ok(r.j.g.length === 12 && r.j.g[0] === 1.449 && r.j.g[6] === 7.085 && r.j.f[11] === 0.686 && r.j.r === '2001-2025', 'monthly sunshine, diffuse part, years ' + JSON.stringify(r.j));
ok(/max-age=2592000/.test(r.h.get('cache-control')), 'sunshine cached for 30 days');
const n0 = calls.length; r = await get('/s?la=40.96&lo=29.04'); ok(r.s === 200 && calls.length === n0, 'nearby sunshine from the cache');
POWX = JSON.parse(JSON.stringify(POW)); POWX.parameters.ALLSKY_SFC_SW_DWN.units = 'MJ/m^2/day'; delete POWX.properties.parameter.ALLSKY_SFC_SW_DIFF;
r = await get('/s?la=52.4&lo=4.9'); ok(r.s === 200 && Math.abs(r.j.g[0] - Math.round(1.4494 / 3.6 * 1000) / 1000) < 1e-9 && r.j.f === null, 'MJ converted to kWh, missing diffuse as null');
POWX = JSON.parse(JSON.stringify(POW)); POWX.properties.parameter.ALLSKY_SFC_SW_DWN.MAR = -999;
r = await get('/s?la=-33.9&lo=151.2'); ok(r.s === 502, 'fill values: 502');
r = await get('/s?la=-33.9&lo=151.2'); ok(r.s === 502 && calls.filter(c => /latitude=-33.9/.test(c.url)).length === 2, 'a failed answer is not cached');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

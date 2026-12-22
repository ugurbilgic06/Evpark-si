// App Store and Google Play screenshots of the app as it ships (the feature flags come from .shots-run), taken from the app's own content in app mode (the same `native` class the iOS/Android
// app adds), with live map tiles, routes and weather and a located user who drives part of the way.
// Needs internet for the map, the routes and the weather. Run: npm run web && npx playwright install chromium && node scripts/store-shots.mjs
// (the store-kit-branch workflow writes the flags into app-flags.json before npm run web).
// Output: store/screenshots/<store>/<device>/<lang>/NN-name.png and store/screenshots/android/feature-graphic-<lang>.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../www/', import.meta.url).pathname, OUT = new URL('../store/screenshots/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => { try { const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/+/, '') || 'index.html'; const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8790);

// [store, folder, CSS width, CSS height, pixel ratio, phone]: iPhone 6.9" (1320x2868), iPhone 6.3" (1206x2622, App Store Connect asks
// for it too), iPad 13" (2064x2752), Android phone (1080x1920: Google Play refuses screenshots whose long side is more than twice the
// short side, and recommends 9:16). SHOTS_ONLY=android (or ios) limits the run to one store; "langs", "devices" and "jpeg" in
// .shots-run limit it to those languages and devices and save JPEGs (the screens that store-frames.mjs puts under a headline).
const RUN = (() => { try { return JSON.parse(readFileSync(new URL('../.shots-run', import.meta.url), 'utf8')); } catch { return {}; } })();
const DEVICES = [['ios', 'iphone-6.9', 440, 956, 3, true], ['ios', 'iphone-6.3', 402, 874, 3, true], ['ios', 'ipad-13', 1032, 1376, 2, false], ['android', 'phone', 360, 640, 3, true]]
  .filter(([store, dev]) => (!process.env.SHOTS_ONLY || process.env.SHOTS_ONLY === store) && (!RUN.devices || RUN.devices.includes(dev)));
// [store language, country setting, car, where the user stands, the speed cameras there, battery at the start, a long trip (route),
// a drive (navigation; null where Evpark's own navigation does not reach), the clock in the shots (UTC), operators whose fast chargers make a good station sheet,
// browser language, time zone]. English stands in Amsterdam: Evpark's own navigation covers the Netherlands and
// Türkiye, and "Stations near me" switches the map to the Dutch stations while the app stays in English (Amsterdam Zuidoost, by
// Fastned Tafelbergweg: most chargers in the Dutch open data are named by a code, and the nearest ones in the centre are slow).
const LANGS = [
  ['tr', 'tr', 'BMW|i5 eDrive40|2025', { latitude: 41.0662, longitude: 29.0153 }, 'tr', 80,
    { q: 'Ankara', n: 'Ankara', la: 39.9208, lo: 32.8541 }, { q: 'Sabiha Gökçen Havalimanı', n: 'Sabiha Gökçen Havalimanı', la: 40.9061, lo: 29.3092 }, '07:20', ['ZES', 'Trugo', 'Eşarj'], 'tr-TR', 'Europe/Istanbul'],
  ['en', 'en', 'Tesla|Model Y Long Range RWD|2025', { latitude: 52.2925, longitude: 4.945 }, 'nl', 30,
    { q: 'Maastricht', n: 'Maastricht', la: 50.8514, lo: 5.691 }, { q: 'Utrecht Centraal', n: 'Utrecht Centraal', la: 52.0894, lo: 5.1101 }, '09:20', ['Fastned', 'Shell Recharge', 'IONITY', 'Allego', 'bp pulse'], 'en-GB', 'Europe/Amsterdam'],
  ['de', 'de', 'Volkswagen|ID.4 PRO|2025', { latitude: 52.5008, longitude: 13.3757 }, 'de', 60,
    { q: 'Hamburg', n: 'Hamburg', la: 53.5511, lo: 9.9937 }, null, '09:20', ['Aral Pulse', 'EnBW mobility+', 'Allego', 'IONITY'], 'de-DE', 'Europe/Berlin'],
  ['fr', 'fr', 'Renault|Scenic E-Tech 87 kWh|2025', { latitude: 45.7202, longitude: 4.92999 }, 'fr', 70,
    { q: 'Paris', n: 'Paris', la: 48.8566, lo: 2.3522 }, null, '09:20', ['Electra', 'IZIVIA', 'ENGIE Vianeo', 'Allego', 'Bump', 'Tesla'], 'fr-FR', 'Europe/Paris'],
  ['nl', 'nl', 'Volvo|EX30 Single Motor Extended Range|2025', { latitude: 52.2925, longitude: 4.945 }, 'nl', 40,
    { q: 'Maastricht', n: 'Maastricht', la: 50.8514, lo: 5.691 }, { q: 'Utrecht Centraal', n: 'Utrecht Centraal', la: 52.0894, lo: 5.1101 }, '09:20', ['Fastned', 'Shell Recharge', 'IONITY', 'Allego', 'bp pulse'], 'nl-NL', 'Europe/Amsterdam']]
  .filter(([lang]) => !RUN.langs || RUN.langs.includes(lang));
// Store purchases as the app sees them once the plans load (no subscription): the Plus parts show as Plus, the way a new user sees them
const PURCHASES = () => { const pkg = (t, id, p) => ({ packageType: t, product: { identifier: id, priceString: p, price: parseFloat(p.slice(1)), currencyCode: 'USD', title: 'Evpark Plus', introPrice: null } });
  return { configure: () => Promise.resolve(), addCustomerInfoUpdateListener: f => { window.shotPlus = on => f({ entitlements: { active: on ? { plus: { productIdentifier: 'evpark_plus_yearly', willRenew: true } } : {} } }); return Promise.resolve('l'); }, getCustomerInfo: () => Promise.resolve({ customerInfo: { entitlements: { active: {} } } }),
    getOfferings: () => Promise.resolve({ current: { availablePackages: [pkg('ANNUAL', 'evpark_plus_yearly', '$24.99'), pkg('MONTHLY', 'evpark_plus_monthly', '$2.99')] } }),
    checkTrialOrIntroductoryPriceEligibility: () => Promise.resolve({}) }; };

// The route the app's navigation drives, along the line, measured the way the app measures it
const nvM = (a, b) => { const x = (b[0] - a[0]) * Math.cos((a[1] + b[1]) * Math.PI / 360), y = b[1] - a[1]; return Math.sqrt(x * x + y * y) * 111195; };
const poly6 = s => { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { for (const k of [0, 1]) { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } out.push([lo / 1e6, la / 1e6]); } return out; };
const line = g => { const co = typeof g === 'string' ? poly6(g) : g.coordinates, cum = [0]; for (let i = 1; i < co.length; i++) cum.push(cum[i - 1] + nvM(co[i - 1], co[i])); return { co, cum, tot: cum[cum.length - 1] }; };
const pointAt = ({ co, cum }, at) => { let i = 0; while (i < co.length - 2 && cum[i + 1] < at) i++; const t = cum[i + 1] > cum[i] ? Math.max(0, Math.min(1, (at - cum[i]) / (cum[i + 1] - cum[i]))) : 0;
  return [co[i][0] + t * (co[i + 1][0] - co[i][0]), co[i][1] + t * (co[i + 1][1] - co[i][1])]; };
// The speed cameras the app warns about on that route: its own camera data, within 25 m of the line (as navCamsFit)
const camsOn = ({ co, cum }, l) => { let list = []; try { list = JSON.parse(readFileSync(join(ROOT, 'cams', l + '.json'), 'utf8')).c || []; } catch {}
  const b = co.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [180, 90, -180, -90]), out = [];
  for (const e of list) { const q = [e[1], e[0]]; if (q[0] < b[0] - .01 || q[0] > b[2] + .01 || q[1] < b[1] - .01 || q[1] > b[3] + .01) continue;
    const kx = Math.cos(q[1] * Math.PI / 180) * 111195; let best = 1e9, at = 0;
    for (let i = 0; i < co.length - 1; i++) { const A = co[i], B = co[i + 1];
      if (Math.min(A[0], B[0]) - q[0] > .004 || q[0] - Math.max(A[0], B[0]) > .004 || Math.min(A[1], B[1]) - q[1] > .003 || q[1] - Math.max(A[1], B[1]) > .003) continue;
      const ax = (A[0] - q[0]) * kx, ay = (A[1] - q[1]) * 111195, dx = (B[0] - A[0]) * kx, dy = (B[1] - A[1]) * 111195, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0,
        d = Math.hypot(ax + t * dx, ay + t * dy); if (d < best) { best = d; at = cum[i] + t * (cum[i + 1] - cum[i]); } }
    if (best < 25) out.push({ at, ms: e.length === 3 ? String(e[2] || '') : '' }); }
  return out.sort((x, y) => x.at - y.at); };

const go = (p, h) => p.evaluate(h => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); location.hash = h; window.scrollTo(0, 0); }, h);
const blur = p => p.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
// Plan a trip in the Route tab: the app draws it on the map with the distance, the time, the battery on arrival and the chargers on the way
const plan = async (p, to, pct) => { await go(p, '#trip'); await p.waitForTimeout(1200);
  await p.evaluate(pct => { const s = document.getElementById('car-start'); if (s && pct) { s.value = pct; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); } }, pct);
  await p.fill('#rp-b', to.q); await blur(p); await p.evaluate(() => { const f = document.getElementById('rp'); f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); });
  await p.waitForFunction(() => /·/.test(document.getElementById('rt-m')?.textContent || ''), null, { timeout: 30000 }).catch(() => console.log('  no route line'));
};
const SHOTS = (ctx, me, camc, pct, trip, drive, ops) => [
  // The map whole under the header, the nearest stations below it: headless Chromium leaves the part of a WebGL map that was
  // scrolled above the window blank at the bottom of the map in a screenshot (the app on a phone draws it whole)
  ['01-map', async p => { await go(p, '#locations'); await p.waitForTimeout(1500); await p.click('#st-near'); await p.waitForTimeout(4000);
    await p.waitForFunction(() => document.querySelectorAll('#st-list a, #st-list button').length > 2, null, { timeout: 20000 }).catch(() => console.log('  no stations near'));
    await p.waitForTimeout(5000); await p.evaluate(() => { const m = document.getElementById('map3d'), h = document.querySelector('header')?.getBoundingClientRect().bottom || 56;
      if (m) window.scrollTo(0, Math.max(0, m.getBoundingClientRect().top + window.scrollY - h)); }); await p.waitForTimeout(3000); }],
  // A fast charger near you from a well-known network, with a name rather than a code
  ['04-station', async p => { const n = await p.evaluate(ops => { const rows = [...document.querySelectorAll('#st-list .st-row')], op = r => (r.querySelector('small')?.textContent || '').split(' · ')[0],
      named = r => /[a-zçğışöü] |[a-zçğışöü]{3}/.test(r.querySelector('b')?.textContent || ''), dc = rows.filter(r => r.querySelector('.kw.dc'));
    const r = ops.map(o => dc.find(r => op(r) === o && named(r))).find(Boolean) || dc.find(named) || dc[0] || rows[0]; if (r) r.click(); return r && r.textContent; }, ops);
    console.log('  station', (n || '').slice(0, 60)); await p.waitForTimeout(3500); }],
  ['03-route', async p => { await p.keyboard.press('Escape'); await plan(p, trip, pct);
    await p.waitForFunction(() => (document.getElementById('rt-al')?.textContent || '').length > 20, null, { timeout: 30000 }).catch(() => console.log('  no chargers on the way'));
    await p.waitForTimeout(6000); }],
  // The charging plan of the same trip as a Plus user sees it: where to stop, for how long, what is left on arrival (the headline over it names Evpark Plus)
  ['07-plan', async p => { await p.evaluate(() => window.shotPlus && window.shotPlus(true)); await plan(p, trip, pct);
    await p.waitForFunction(() => document.querySelector('#rt-al .rt-plan li.end'), null, { timeout: 30000 }).catch(() => console.log('  no charging plan'));
    await p.waitForTimeout(6000); await p.evaluate(() => { const el = document.querySelector('#rt-al .rt-plan'), h = document.querySelector('header')?.getBoundingClientRect().bottom || 56; if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - h - 14)); });
    console.log('  plan', await p.evaluate(() => (document.querySelector('#rt-al .rt-plan')?.innerText || '').replace(/\s+/g, ' ').slice(0, 260))); await p.waitForTimeout(1500); }],
  ['02-navigation', async p => { await p.evaluate(() => window.shotPlus && window.shotPlus(false)); await plan(p, drive, 80); await p.waitForTimeout(1500);
    const resp = p.waitForResponse(r => r.url().startsWith('https://route.vardan.systems/route'), { timeout: 30000 }).catch(() => null);
    await p.click('#rt-go'); const r = await resp; let rt = null; try { const j = r && await r.json(); rt = j && j.routes && j.routes[0] && line(j.routes[0].geometry); } catch {}
    if (!rt) { console.log('  no navigation route'); await p.waitForTimeout(5000); return; }
    // Drive the last stretch before the first speed camera on the way (at its limit), or a few km in when the route passes none
    const cams = camsOn(rt, camc), c = cams.find(x => x.at > 1500 && x.at < rt.tot - 800);
    const v = c && +c.ms ? Math.min(27, +c.ms / 3.6 * .93) : 13.5, end = c ? c.at - 290 : Math.min(4000, rt.tot / 3), n = 12;
    console.log('  camera', c ? Math.round(c.at) + ' m, ' + (c.ms || 'no limit') : 'none', 'of', cams.length);
    await p.waitForTimeout(2500);
    for (let k = 0; k <= n; k++) { const [lo, la] = pointAt(rt, end - (n - k) * v); await ctx.setGeolocation({ latitude: la, longitude: lo, accuracy: 8 }); await p.waitForTimeout(1000); }
    await p.waitForTimeout(4500); }],
  ['05-tools', async p => { await p.evaluate(() => document.getElementById('nav-x')?.click()); await p.waitForTimeout(800); await ctx.setGeolocation(me);
    await go(p, '#pricing'); await p.waitForTimeout(2500); await p.evaluate(() => { const s = document.querySelector('#pricing details summary, #pricing [aria-expanded=false]'); if (s) s.click(); }); await p.waitForTimeout(3000); }],
  // The city guide under the map: what to see while the car charges, with photos
  ['06-city-guide', async p => { await go(p, '#weather'); await p.waitForTimeout(7000); }],
];

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [store, dev, w, h, dpr, phone] of DEVICES) for (const [lang, ctry, car, geo, camc, pct, trip, drive, utc, ops, locale, timezoneId] of LANGS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce', isMobile: phone, hasTouch: true, geolocation: geo, permissions: ['geolocation'], locale, timezoneId });
  // The page's clock reads late morning (UTC time of the entry above, today), so the arrival time in the navigation reads like a day drive
  const t = new Date(), off = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), ...utc.split(':').map(Number)) - t.getTime();
  await ctx.addInitScript(([c, car, P, off]) => { localStorage.setItem('evpark-lang', c); localStorage.setItem('evpark-car', car); localStorage.setItem('evpark-onb', '1'); localStorage.setItem('evpark-nav-voice', '0');
    const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: n => n === 'Purchases', Plugins: { Purchases: (0, eval)('(' + P + ')')() } }; document.documentElement?.classList.add('native'); }, [ctry, car, PURCHASES.toString(), off]);
  // Place search answers from here (the same places every run), and no usage counts from screenshot runs
  await ctx.route('https://photon.komoot.io/**', r => { const q = new URL(r.request().url()).searchParams.get('q') || '', t = [trip, drive].find(x => x && x.q === q) || trip;
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [t.lo, t.la] }, properties: { name: t.n } }] }) }); });
  await ctx.route('https://evpark-count.vardan.systems/**', r => r.fulfill({ status: 204, body: '' }));
  // The page's clock is moved (above), so the time in the live status files moves along; the numbers stay the real ones
  await ctx.route('https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/**', async r => { try { const a = await r.fetch(), j = await a.json(); if (j.d) j.d = new Date(Date.parse(j.d) + off).toISOString(); await r.fulfill({ response: a, json: j }); } catch { await r.abort().catch(() => {}); } });
  // "local" in .shots-run: data (a folder or a file) the site does not have yet comes from this branch instead of evpark.si
  if (RUN.local) await ctx.route(u => u.hostname === 'evpark.si' && RUN.local.some(d => u.pathname === '/' + d || u.pathname.startsWith('/' + d + '/')), r => r.fulfill({ path: join(ROOT, new URL(r.request().url()).pathname), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }));
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('  page error', String(e.stack || e).slice(0, 300)));
  await p.goto('http://localhost:8790/index.html'); await p.waitForTimeout(4000);
  // "only" in .shots-run ({"tr": ["07-plan"]}) takes just those screens of a language and keeps its other files
  const only = RUN.only && RUN.only[lang], dir = join(OUT, store, dev, lang); if (!only) await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
  for (const [name, step] of SHOTS(ctx, geo, camc, pct, trip, drive, ops)) { if ((!drive && name === '02-navigation') || (only && !only.includes(name))) continue;
    await step(p); await blur(p); await p.waitForTimeout(800); await p.screenshot(RUN.jpeg ? { path: join(dir, name + '.jpg'), type: 'jpeg', quality: 92 } : { path: join(dir, name + '.png') }); console.log(' ', store, dev, lang, name); }
  await ctx.close(); console.log('done', store, dev, lang);
}
// Google Play feature graphic, 1024 x 500, one per listing language
if (!process.env.SHOTS_ONLY || process.env.SHOTS_ONLY === 'android') for (const [lang, line] of [['en', 'Every charger. Your car\u2019s time and cost.'], ['tr', 'Tüm şarj noktaları. Aracınıza göre süre ve tutar.']]) {
  const fg = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await fg.setContent(`<body style="margin:0;width:1024px;height:500px;background:#0B0D10;display:flex;align-items:center;gap:44px;padding:0 70px;box-sizing:border-box;font-family:system-ui,sans-serif;color:#fff">
<svg width="170" height="170" viewBox="0 0 512 512" style="flex:none"><rect width="512" height="512" rx="110" fill="#F5B800"/><path d="M293 65 268 230h102L218 447l25-166H141z" fill="#0B0D10"/></svg>
<div><div style="font-size:64px;font-weight:800;letter-spacing:-1px">evpark.si</div><div style="font-size:30px;line-height:1.25;color:#F5B800;margin-top:10px">${line}</div></div></body>`);
  await mkdir(join(OUT, 'android'), { recursive: true }); await fg.screenshot({ path: join(OUT, 'android', `feature-graphic-${lang}.png`) }); await fg.close();
}
await browser.close(); server.close();

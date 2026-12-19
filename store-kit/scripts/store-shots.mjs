// App Store and Google Play screenshots taken from the app's own content in app mode (the same
// `native` class the iOS/Android app adds), with live map tiles, weather and a located user.
// Needs internet for the map and weather. Run: npm run web && npx playwright install chromium && node scripts/store-shots.mjs
// Output: store/screenshots/<store>/<device>/<lang>/NN-name.png and store/screenshots/android/feature-graphic-<lang>.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../www/', import.meta.url).pathname, OUT = new URL('../store/screenshots/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => { try { const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/+/, '') || 'index.html'; const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8790);

// [store, folder, CSS width, CSS height, pixel ratio, phone]: iPhone 6.9" (1320x2868), iPad 13" (2064x2752), Android phone (1080x1920:
// Google Play refuses screenshots whose long side is more than twice the short side, and recommends 9:16).
// SHOTS_ONLY=android (or ios) limits the run to one store.
const DEVICES = [['ios', 'iphone-6.9', 440, 956, 3, true], ['ios', 'ipad-13', 1032, 1376, 2, false], ['android', 'phone', 360, 640, 3, true]]
  .filter(([store]) => !process.env.SHOTS_ONLY || process.env.SHOTS_ONLY === store);
// [store language, country setting, car, where the user stands]
const LANGS = [['tr', 'tr', 'BMW|i5 eDrive40|2025', { latitude: 41.0662, longitude: 29.0153 }], ['en', 'en', 'Tesla|Model Y Long Range|2025', { latitude: 51.5079, longitude: -0.1281 }]];
const go = (p, h) => p.evaluate(h => { const d = document.querySelector('dialog[open]'); if (d) d.close(); location.hash = h; window.scrollTo(0, 0); }, h);
const SHOTS = [
  ['01-map', async p => { await go(p, '#locations'); await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById('st-near')?.click()); await p.waitForTimeout(3500);
    await p.evaluate(() => { const m = document.getElementById('map3d'); if (m) window.scrollTo(0, m.getBoundingClientRect().top + window.scrollY - 70); }); await p.waitForTimeout(6000); }],
  ['02-station', async p => { await p.evaluate(() => { const l = document.getElementById('st-list'); const a = l && l.querySelector('a,button,li,[role=button]'); if (a) a.click(); }); await p.waitForTimeout(2500); }],
  ['03-route', async p => { await p.keyboard.press('Escape'); await go(p, '#locations'); await p.waitForTimeout(2500); }],
  ['04-prices', async p => { await go(p, '#pricing'); await p.waitForTimeout(3000); }],
  ['05-city-guide', async p => { await go(p, '#weather'); await p.waitForTimeout(6000); }],
  ['06-home-charging', async p => { await go(p, '#invest'); await p.waitForTimeout(3000); }],
];
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [store, dev, w, h, dpr, phone] of DEVICES) for (const [lang, ctry, car, geo] of LANGS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce', isMobile: phone, hasTouch: true, geolocation: geo, permissions: ['geolocation'], locale: lang === 'tr' ? 'tr-TR' : 'en-GB', timezoneId: lang === 'tr' ? 'Europe/Istanbul' : 'Europe/London' });
  await ctx.addInitScript(([c, car]) => { localStorage.setItem('evpark-lang', c); localStorage.setItem('evpark-car', car); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} }; document.documentElement.classList.add('native'); }, [ctry, car]);
  const p = await ctx.newPage(); await p.goto('http://localhost:8790/index.html'); await p.waitForTimeout(4000);
  const dir = join(OUT, store, dev, lang); await mkdir(dir, { recursive: true });
  for (const [name, step] of SHOTS) { await step(p); await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(800); await p.screenshot({ path: join(dir, name + '.png') }); }
  await ctx.close(); console.log('done', store, dev, lang);
}
// Google Play feature graphic, 1024 x 500, one per listing language
for (const [lang, line] of [['en', 'Every charger. Your car\u2019s time and cost.'], ['tr', 'Tüm şarj noktaları. Aracınıza göre süre ve tutar.']]) {
  const fg = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await fg.setContent(`<body style="margin:0;width:1024px;height:500px;background:#0B0D10;display:flex;align-items:center;gap:44px;padding:0 70px;box-sizing:border-box;font-family:system-ui,sans-serif;color:#fff">
<svg width="170" height="170" viewBox="0 0 512 512" style="flex:none"><rect width="512" height="512" rx="110" fill="#F5B800"/><path d="M293 65 268 230h102L218 447l25-166H141z" fill="#0B0D10"/></svg>
<div><div style="font-size:64px;font-weight:800;letter-spacing:-1px">evpark.si</div><div style="font-size:30px;line-height:1.25;color:#F5B800;margin-top:10px">${line}</div></div></body>`);
  await mkdir(join(OUT, 'android'), { recursive: true }); await fg.screenshot({ path: join(OUT, 'android', `feature-graphic-${lang}.png`) }); await fg.close();
}
await browser.close(); server.close();

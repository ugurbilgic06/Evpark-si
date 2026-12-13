// Store screenshots from the app's own web content, at the sizes the stores ask for.
// Run: npm run web && npx playwright install chromium && npm run screenshots
// Output: store/screenshots/<store>/<lang>/NN-name.png  (+ store/screenshots/android/feature-graphic.png)
// PW_CHROMIUM=/path/to/chrome uses an existing Chrome instead of the downloaded one.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../www/', import.meta.url).pathname, OUT = new URL('../store/screenshots/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => { try { const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/+/, '') || 'index.html'; const b = await readFile(join(ROOT, p)); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8790);

// [store, folder, CSS width, CSS height, pixel ratio]: iPhone 6.9", iPad 13", Android phone
const DEVICES = [['ios', 'iphone-6.9', 440, 956, 3], ['ios', 'ipad-13', 1032, 1376, 2], ['android', 'phone', 360, 800, 3]];
const LANGS = [['tr', 'BMW|i5 eDrive40|2025'], ['en', 'Tesla|Model Y Long Range|2025']];
const SHOTS = [
  ['01-home', async p => { await p.evaluate(() => { location.hash = '#home'; }); }],
  ['02-station', async p => { await p.evaluate(() => { location.hash = '#locations'; }); await p.waitForTimeout(2500);
    await p.evaluate(() => { const m = document.querySelector('.loc.mini .lm-open, .loc.mini'); if (m) m.click(); });
    await p.waitForTimeout(400); await p.evaluate(() => { const b = document.querySelector('.loc.mini.open .lm-open'); if (b) b.click(); }); }],
  ['03-prices', async p => { await p.evaluate(() => { location.hash = '#pricing'; }); }],
  ['04-weather-range', async p => { await p.evaluate(() => { location.hash = '#weather'; }); }],
  ['05-map', async p => { await p.evaluate(() => { location.hash = '#locations'; }); await p.waitForTimeout(3000); }],
];
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [store, dev, w, h, dpr] of DEVICES) for (const [lang, car] of LANGS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce', isMobile: store !== 'ios' || dev !== 'ipad-13', hasTouch: true });
  await ctx.addInitScript(([l, c]) => { localStorage.setItem('evpark-lang', l); localStorage.setItem('evpark-car', c); document.documentElement.classList.add('native'); }, [lang, car]);
  // The app hides the for-sale parts; the screenshots must show the app, so add the same class the app adds.
  await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, Plugins: {} }; });
  const p = await ctx.newPage(); await p.goto('http://localhost:8790/index.html'); await p.waitForTimeout(2500);
  const dir = join(OUT, store, dev, lang); await mkdir(dir, { recursive: true });
  for (const [name, go] of SHOTS) { await p.evaluate(() => { const d = document.getElementById('site'); if (d && d.open) d.close(); document.activeElement && document.activeElement.blur(); }); await go(p); await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.waitForTimeout(1800); await p.screenshot({ path: join(dir, name + '.jpg'), type: 'jpeg', quality: 90 }); }
  await ctx.close(); console.log('done', store, dev, lang);
}
// Google Play feature graphic, 1024 x 500
const fg = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await fg.setContent(`<body style="margin:0;width:1024px;height:500px;background:#0B0D10;display:flex;align-items:center;gap:44px;padding:0 70px;box-sizing:border-box;font-family:system-ui,sans-serif;color:#fff">
<svg width="170" height="170" viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="#F5B800"/><path d="M293 65 268 230h102L218 447l25-166H141z" fill="#0B0D10"/></svg>
<div><div style="font-size:64px;font-weight:800;letter-spacing:-1px">evpark.si</div><div style="font-size:30px;color:#F5B800;margin-top:10px">Every charger. Your car's time and cost.</div></div></body>`);
await mkdir(join(OUT, 'android'), { recursive: true }); await fg.screenshot({ path: join(OUT, 'android', 'feature-graphic.png') });
await browser.close(); server.close();

// Screenshots of the live site for review: car park free spaces on the map where open data exists.
// Run by .github/workflows/shots.yml; images go to the "shots" branch.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const SHOTS = [
  ['de-dresden', 'de', 51.0503, 13.7375], ['de-stuttgart', 'de', 48.7758, 9.1829], ['nl-amsterdam', 'nl', 52.3676, 4.9041], ['nl-nijmegen', 'nl', 51.8426, 5.8546],
];
mkdirSync('shots', { recursive: true });
const b = await chromium.launch();
for (const [name, lang, la, lo] of SHOTS) {
  const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, geolocation: { latitude: la, longitude: lo, accuracy: 20 }, permissions: ['geolocation'] });
  await ctx.addInitScript(l => { try { localStorage.setItem('evpark-lang', l); } catch (e) {} }, lang);
  const p = await ctx.newPage();
  await p.goto('https://evpark.si/#locations', { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(6000);
  await p.click('#st-near').catch(() => {});
  await p.waitForTimeout(9000);
  const map = await p.$('#map3d');
  if (map) { await map.scrollIntoViewIfNeeded(); await p.waitForTimeout(3000); await map.screenshot({ path: 'shots/' + name + '-map.png' }); }
  const pk = await p.$('.maplibregl-canvas');
  if (pk) { const bx = await pk.boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.waitForTimeout(1500); }
  await p.screenshot({ path: 'shots/' + name + '-page.png' });
  console.log(name, await p.evaluate(() => (document.getElementById('st-meta') || {}).innerText));
  await ctx.close();
}
await b.close();

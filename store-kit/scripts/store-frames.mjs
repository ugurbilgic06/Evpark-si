// Store pictures with a headline: puts each app screen from store/screenshots/{ios,android}/<device>/<lang>/ into a device outline under a
// short caption, in the app's own font and colours, at the exact size App Store Connect and Google Play ask for. store/captions.json holds the captions per
// language, in the order of the store page (a language leaves out what its country does not have, such as Evpark's own navigation).
// Run: node scripts/store-frames.mjs [lang ...]. Output: store/screenshots/framed/<device>/<lang>/N-name.jpg, and Google Play's feature
// graphic (1024 x 500) as store/screenshots/framed/android-phone/<lang>/feature.jpg
import { chromium } from 'playwright';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const KIT = new URL('../', import.meta.url).pathname, SRC = join(KIT, 'store/screenshots'), OUT = join(KIT, 'store/screenshots/framed');
const CAP = JSON.parse(await readFile(join(KIT, 'store/captions.json'), 'utf8')), FONTS = join(KIT, '../fonts');
// A screen of one phone size serves the other one too (the same shape), so a language needs only one iPhone set
const screen = (dev, lang, name) => (dev === 'android-phone' ? ['android/phone'] : ['ios/' + dev, dev.startsWith('iphone') && 'ios/iphone-6.9']).filter(Boolean).flatMap(d => ['png', 'jpg'].map(e => join(SRC, d, lang, `${name}.${e}`))).find(existsSync);
const b64 = async f => (await readFile(f)).toString('base64');
const FACE = (await Promise.all([['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122'], ['latin-ext', 'U+0100-02BA,U+1E00-1E9F,U+20A0-20AB']].map(async ([n, r]) =>
  `@font-face{font-family:Geist;font-weight:700;src:url(data:font/woff2;base64,${await b64(join(FONTS, `geist-${n}-700-normal.woff2`))}) format("woff2");unicode-range:${r}}`))).join('');
// [folder, CSS width, CSS height, pixel ratio, caption size, caption area, device width, corner radius, phone, strip above the screen]
const DEVICES = [['iphone-6.9', 440, 956, 3, 40, 150, 330, 50, true, 50], ['iphone-6.3', 402, 874, 3, 36.5, 137, 301, 46, true, 50], ['ipad-13', 1032, 1376, 2, 62, 190, 800, 34, false, 26],
  ['android-phone', 360, 640, 3, 27, 90, 274, 30, true, 28]];
// What a phone shows above the app: Apple's island, signal and battery; on Android a round camera, Wi-Fi, signal and battery
const BARS = { ios: ['9:41', '0 0 44 12', '<path d="M0 8h2.6v4H0zM4 5.6h2.6V12H4zM8 3h2.6v9H8zM12 .4h2.6V12H12z"/><path d="M20.5 0h17A2.5 2.5 0 0 1 40 2.5v7A2.5 2.5 0 0 1 37.5 12h-17A2.5 2.5 0 0 1 18 9.5v-7A2.5 2.5 0 0 1 20.5 0zM41.2 4v4a2 2 0 0 0 0-4z"/>'],
  android: ['9:30', '0 0 44 14', '<path d="M8 13 .8 4.2a11.6 11.6 0 0 1 14.4 0z"/><path d="M32 13H19L32 0z"/><path d="M38.2 1.6h1.4V.2h2v1.4H43a.9.9 0 0 1 .9.9v9.6a.9.9 0 0 1-.9.9h-4.8a.9.9 0 0 1-.9-.9V2.5a.9.9 0 0 1 .9-.9z"/>'] };
// The line on the feature graphic, next to the map
const FEATURE = { en: 'Every charger, with the time and cost for your car', tr: 'Tüm istasyonlar, aracınıza göre süre ve tutar', de: 'Alle Ladesäulen, mit Ladezeit und Kosten für Ihr Auto', fr: 'Toutes les bornes, avec le temps et le coût pour votre voiture', nl: 'Alle laadpalen, met laadtijd en kosten voor jouw auto' };
const only = process.argv.slice(2), browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
for (const [dev, W, H, dpr, size, top, dw, rad, phone, bar] of DEVICES) {
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  for (const lang of Object.keys(CAP).filter(l => (!only.length || only.includes(l)) && CAP[l].some(([n]) => screen(dev, l, n)))) {
    const dir = join(OUT, dev, lang); await rm(dir, { recursive: true, force: true }); await mkdir(dir, { recursive: true });
    for (const [i, [name, cap]] of CAP[lang].entries()) { const f = screen(dev, lang, name); if (!f) { console.log('::warning::no screen', dev, lang, name); continue; }
      const k = dw / W, sh = (H + bar) * k, first = !i, droid = dev === 'android-phone', [clock, box, signs] = BARS[droid ? 'android' : 'ios'];
      await p.setContent(`<!doctype html><meta charset="utf-8"><style>${FACE}*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:Geist,sans-serif;font-weight:700;background:${first ? '#F5B800' : '#0B0D10'};color:${first ? '#0B0D10' : '#fff'}}
h1{height:${top}px;display:flex;align-items:center;justify-content:center;text-align:center;padding:${phone ? 14 : 20}px ${phone ? 26 : 90}px 0;font-size:${size}px;line-height:1.08;letter-spacing:-.025em}h1 span{text-wrap:balance}
.d{width:${dw + 14}px;height:${sh + 14}px;margin:0 auto;padding:7px;border-radius:${rad}px;background:#15181d;box-shadow:0 0 0 1.5px ${first ? '#2b2f36' : '#4a515b'},0 24px 60px -18px rgba(0,0,0,.65)}
.s{position:relative;width:${dw}px;height:${sh}px;border-radius:${rad - 7}px;overflow:hidden;background:#fff}
.b{height:${bar * k}px;display:flex;align-items:center;justify-content:space-between;padding:0 ${droid ? 16 : phone ? 26 : 18}px;font-size:${droid ? 10.5 : phone ? 13 : 11}px}
.b i{position:absolute;left:50%;top:${droid ? 5.5 : 9}px;width:${droid ? 11 : 88}px;height:${droid ? 11 : 25}px;transform:translateX(-50%);border-radius:14px;background:#000;display:${phone ? 'block' : 'none'}}
.b svg{height:${droid ? 9 : phone ? 11 : 10}px;width:auto;fill:currentColor}
img{display:block;width:${dw}px;height:${H * k}px}</style><h1><span>${cap}</span></h1><div class="d"><div class="s"><div class="b"><span>${clock}</span><i></i>
<svg viewBox="${box}">${signs}</svg></div>
<img src="data:image/${f.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${await b64(f)}"></div></div>`);
      // The strip above the screen takes the colour of the screen's own first row, and dark or light figures to suit it
      await p.evaluate(async () => { await document.fonts.ready; const i = document.querySelector('img'); await i.decode(); const c = document.createElement('canvas'); c.width = 1; c.height = 1; const x = c.getContext('2d');
        x.drawImage(i, Math.round(i.naturalWidth / 2), 2, 1, 1, 0, 0, 1, 1); const [r, g, b] = x.getImageData(0, 0, 1, 1).data, el = document.querySelector('.b');
        el.style.background = `rgb(${r},${g},${b})`; el.style.color = r * .3 + g * .59 + b * .11 < 120 ? '#fff' : '#0B0D10'; });
      const fit = await p.evaluate(() => { const h = document.querySelector('h1'), s = h.firstElementChild, n = Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)); return [n, s.scrollWidth <= h.clientWidth && s.getBoundingClientRect().height <= h.clientHeight]; });
      if (fit[0] > 2 || !fit[1]) console.log('::warning::caption too long', dev, lang, name, fit.join(' '));
      await p.screenshot({ path: join(dir, (i + 1) + name.slice(2) + '.jpg'), type: 'jpeg', quality: 90 }); }
    // Google Play's feature graphic: the name, one line and the map screen, which runs out of the picture at the bottom
    const map = dev === 'android-phone' && screen(dev, lang, '01-map');
    if (map) { const g = await browser.newPage({ viewport: { width: 1024, height: 500 } });
      await g.setContent(`<!doctype html><meta charset="utf-8"><style>${FACE}*{box-sizing:border-box;margin:0}
body{width:1024px;height:500px;overflow:hidden;font-family:Geist,sans-serif;font-weight:700;background:#F5B800;color:#0B0D10;display:flex;align-items:center;padding:0 64px}
.t{width:520px}.n{display:flex;align-items:center;gap:20px;font-size:68px;letter-spacing:-.035em}.n svg{width:84px;height:84px}p{margin-top:26px;font-size:36px;line-height:1.16;letter-spacing:-.02em;text-wrap:balance}
.d{position:absolute;right:76px;top:52px;width:324px;padding:8px;border-radius:38px;background:#15181d;box-shadow:0 0 0 1.5px #2b2f36,0 24px 60px -18px rgba(0,0,0,.6);transform:rotate(4deg);transform-origin:50% 0}.d img{display:block;width:308px;border-radius:30px}</style>
<div class="t"><div class="n"><svg viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="#0B0D10"/><path d="M293 65 268 230h102L218 447l25-166H141z" fill="#F5B800"/></svg>Evpark</div><p>${FEATURE[lang]}</p></div><div class="d"><img src="data:image/jpeg;base64,${await b64(map)}"></div>`);
      await g.evaluate(async () => { await document.fonts.ready; await document.querySelector('img').decode(); });
      if (await g.evaluate(() => document.querySelector('p').getBoundingClientRect().height > 36 * 1.16 * 3 + 2)) console.log('::warning::feature line too long', lang);
      await g.screenshot({ path: join(dir, 'feature.jpg'), type: 'jpeg', quality: 92 }); await g.close(); }
    console.log('framed', dev, lang); }
  await p.close(); }
await browser.close();

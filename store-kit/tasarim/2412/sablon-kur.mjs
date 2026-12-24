// Evpark "sinema" şablonu. Tek kaynak: parçalar ve ekranlar buradan üretilir.
//   node kur.mjs        -> parca/*.html ve ekran/*.html
// Ekranlar yalnız bu dosyadaki parçalardan kurulur; bir parçayı değiştirip yeniden üretin.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = dirname(fileURLToPath(import.meta.url));

// Lucide (ISC) ikon yolları.
const IKON = {
  igne: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  simsek: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
  para: '<rect width="20" height="12" x="2" y="6" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" />',
  pil: '<path d="m11 7-3 5h4l-3 5" /><path d="M14.856 6H16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.935" /><path d="M22 14v-4" /><path d="M5.14 18H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2.936" />',
  yon: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"/>',
  ara: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  saat: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
};
const ikon = (ad, boy = 22, dolu = false) =>
  `<svg class="ikon" width="${boy}" height="${boy}" viewBox="0 0 24 24" fill="${dolu ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${dolu ? 1 : 1.5}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[ad]}</svg>`;

// ---------- Ortak değerler ----------
export const TEMEL = `
@font-face{font-family:Onest;src:url(../font/onest-latin.woff2) format("woff2-variations");font-weight:100 900;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F}
@font-face{font-family:Onest;src:url(../font/onest-latin-ext.woff2) format("woff2-variations");font-weight:100 900;unicode-range:U+0100-02BA,U+1E00-1E9F,U+20A0-20C0}
:root{--gece:#0a0e14;--yazi:#f2f4f7;--soluk:#a9b0bb;--kehribar:#ffab24;--kehribar-acik:#ffdca0;
  --cam:linear-gradient(180deg,rgba(62,72,88,.50),rgba(20,26,36,.60));--cam-cizgi:rgba(255,255,255,.14)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Onest,system-ui,sans-serif;color:var(--yazi);background:var(--gece);-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
button:focus-visible{outline:2px solid var(--kehribar-acik);outline-offset:2px}
.ikon{flex:none;display:block}
.cam{background:var(--cam);border:1px solid var(--cam-cizgi);-webkit-backdrop-filter:blur(14px) saturate(125%);backdrop-filter:blur(14px) saturate(125%);box-shadow:inset 0 1px 0 rgba(255,255,255,.07),0 10px 30px rgba(0,0,0,.35)}
`;

// ---------- Parçalar ----------
export const PARCA = {
  'istasyon-basligi': {
    ad: ['İstasyon başlığı', 'Station header'], tur: 'data.lists.detail-row',
    css: `.ist-bas{display:flex;align-items:flex-start;gap:12px;width:100%}
.ist-bas>.ikon{margin-top:6px}
.ist-bas h2{font-size:25px;font-weight:400;line-height:1.2}
.ist-bas p{font-size:16px;font-weight:300;color:var(--soluk)}
.ist-bas .uzak{margin-left:auto;display:flex;align-items:center;gap:10px;border-left:1px solid rgba(255,255,255,.38);padding-left:18px;font-size:17px;font-weight:300;min-height:34px;white-space:nowrap}`,
    html: ({ ad = 'Kıyı Parkı', bos = '2 / 4 boş', uzaklik = '1,2 km' } = {}) =>
      `<div class="ist-bas">${ikon('igne', 24)}<div><h2>${ad}</h2><p>${bos}</p></div><div class="uzak">${ikon('yon', 19)}<span>${uzaklik}</span></div></div>`,
  },
  'olcu-cipi': {
    ad: ['Ölçü çipi', 'Metric chip'], tur: 'feedback.status.status-panel',
    css: `.cip{display:flex;flex-direction:column;align-items:center;gap:8px;border-radius:14px;padding:12px 6px 11px;font-size:14px;font-weight:300;white-space:nowrap;min-width:0}`,
    html: ({ simge = 'simsek', deger = '150 kW', sinif = '' } = {}) =>
      `<div class="cip cam ${sinif}">${ikon(simge, 20)}<span>${deger}</span></div>`,
  },
  'halka-gosterge': {
    ad: ['Halka gösterge', 'Ring gauge'], tur: 'feedback.progress.percentage-gauge',
    css: `.halka{--boy:178px;position:relative;width:var(--boy);height:var(--boy);border-radius:50%;background:radial-gradient(circle,rgba(16,21,30,.86) 58%,rgba(48,58,74,.55) 100%);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 0 0 1px var(--cam-cizgi),0 14px 40px rgba(0,0,0,.45);flex:none}
.halka svg.yay{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
.halka .ic{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}
.halka .ic .ikon{color:var(--kehribar);filter:drop-shadow(0 0 6px rgba(255,171,36,.7))}
.halka .deger{font-size:calc(var(--boy)*.125);font-weight:300;white-space:nowrap}
.halka.iri .deger{font-size:calc(var(--boy)*.225);line-height:1.05;font-variant-numeric:tabular-nums}
.halka .alt{font-size:15px;font-weight:300;color:var(--soluk)}`,
    html: ({ yuzde = 38, deger = 'Pil %38', alt = '', iri = false } = {}) =>
      `<div class="halka${iri ? ' iri' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${yuzde}" aria-label="Pil">
<svg class="yay" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.13)" stroke-width="6"/><circle cx="50" cy="50" r="44" fill="none" stroke="#ffab24" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="${yuzde} 100" style="filter:drop-shadow(0 0 3px rgba(255,171,36,.85))"/></svg>
<div class="ic">${ikon('simsek', 26, true)}<span class="deger">${deger}</span>${alt ? `<span class="alt">${alt}</span>` : ''}</div></div>`,
  },
  'ana-dugme': {
    ad: ['Kehribar ana düğme', 'Amber primary button'], tur: 'control.buttons.action-button',
    css: `.ana{display:flex;align-items:center;justify-content:center;width:100%;min-height:62px;flex:none;border-radius:999px;font-size:21px;font-weight:400;color:var(--kehribar-acik);
background:linear-gradient(180deg,#b9781f,#86521a 55%,#9a5f17);border:1px solid #ffc466;box-shadow:inset 0 -3px 7px -1px rgba(255,205,110,.95),inset 0 0 20px rgba(255,171,36,.45),0 0 28px rgba(255,160,30,.5);color:#fff0cf}
.ana:active{transform:scale(.98)}`,
    html: ({ yazi = 'Şarjı başlat' } = {}) => `<button class="ana" type="button">${yazi}</button>`,
  },
  'sekme-cubugu': {
    ad: ['Cam sekme çubuğu', 'Glass tab bar'], tur: 'navigation.bars.bottom-bar',
    css: `.sekme{display:grid;grid-template-columns:repeat(3,1fr);width:100%;height:72px;flex:none;border-radius:30px;padding:0 10px}
.sekme button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:300;color:var(--soluk);position:relative}
.sekme button[aria-current]{color:var(--kehribar);background:radial-gradient(ellipse at 50% 0,rgba(255,171,36,.34),rgba(255,171,36,.08) 72%);border-radius:22px;margin:6px 4px}
.sekme button[aria-current]::before{content:"";position:absolute;top:0;left:30%;right:30%;height:2px;border-radius:2px;background:var(--kehribar);box-shadow:0 0 10px 1px var(--kehribar)}`,
    html: ({ secili = 'Şarj' } = {}) =>
      `<nav class="sekme cam" aria-label="Sekmeler">${[['Harita', 'igne'], ['Şarj', 'simsek'], ['Geçmiş', 'saat']]
        .map(([ad, s]) => `<button type="button"${ad === secili ? ' aria-current="page"' : ''}>${ikon(s, 23, ad === secili && s === 'simsek')}<span>${ad}</span></button>`).join('')}</nav>`,
  },
  'arama-kutusu': {
    ad: ['Cam arama kutusu', 'Glass search field'], tur: 'navigation.bars.search-bar',
    css: `.ara{display:flex;align-items:center;gap:16px;width:100%;height:50px;flex:none;border-radius:16px;padding:0 20px;color:var(--soluk)}
.ara input{flex:1;min-width:0;background:none;border:0;outline:0;font:inherit;font-size:18px;font-weight:300;color:var(--yazi)}
.ara input::placeholder{color:var(--soluk)}
.ara:focus-within{border-color:var(--kehribar)}`,
    html: ({ ipucu = 'İstasyon ara' } = {}) =>
      `<label class="ara cam">${ikon('ara', 22)}<input type="search" placeholder="${ipucu}" aria-label="${ipucu}"></label>`,
  },
  'harita-ignesi': {
    ad: ['Doluluk etiketli harita iğnesi', 'Map pin with availability label'], tur: 'map.markers.charger-pin',
    css: `.igne{display:flex;flex-direction:column;align-items:center;gap:2px;width:84px}
.igne b{font-size:15px;font-weight:400;padding:1px 14px;border-radius:999px;background:rgba(14,18,26,.82);border:1px solid rgba(255,190,90,.45);white-space:nowrap}
.igne svg{filter:drop-shadow(0 0 6px rgba(255,171,36,.95));position:relative;z-index:1}
.igne b{position:relative;margin-bottom:5px}
.igne b::after{content:"";position:absolute;left:50%;bottom:-5px;width:8px;height:8px;margin-left:-4px;transform:rotate(45deg);background:rgb(14,18,26);border:solid rgba(255,190,90,.6);border-width:0 1px 1px 0}
.igne::after{content:"";width:46px;height:14px;margin-top:-10px;border-radius:50%;border:1px solid rgba(255,190,90,.6);background:radial-gradient(ellipse,rgba(255,171,36,.6),rgba(255,171,36,0) 70%)}
.igne.secili::after{width:74px;height:22px;margin-top:-15px;box-shadow:0 0 16px rgba(255,171,36,.6)}
.igne.secili b{border-color:var(--kehribar);box-shadow:0 0 14px rgba(255,171,36,.55);font-size:17px}`,
    html: ({ doluluk = '2 / 4', secili = false } = {}) =>
      `<div class="igne${secili ? ' secili' : ''}"><b>${doluluk}</b><svg width="${secili ? 38 : 26}" height="${secili ? 47 : 32}" viewBox="0 0 30 37" aria-hidden="true"><path d="M15 35C9 27 3 21 3 14a12 12 0 0 1 24 0c0 7-6 13-12 21z" fill="rgba(16,18,24,.85)" stroke="#ffb53d" stroke-width="1.5"/><path d="M17.500 6.500 10.500 15.500H15L12.800 22 19.800 12.800H15.300z" fill="#ffd27a"/></svg></div>`,
  },
  'istasyon-karti': {
    ad: ['İstasyon kartı', 'Station card'], tur: 'data.cards.station-card', icinde: ['ana-dugme'],
    css: `.ist-kart{width:100%;border-radius:22px;padding:18px 18px 18px;display:flex;flex-direction:column;gap:14px;flex:none}
.ist-kart header{display:flex;gap:14px;align-items:flex-start}
.ist-kart header .ikon{margin-top:4px}
.ist-kart h2{font-size:23px;font-weight:400;line-height:1.2}
.ist-kart header p{font-size:15px;font-weight:300;color:var(--soluk)}
.ist-kart ul{list-style:none;display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--cam-cizgi);padding-top:14px;font-size:16px;font-weight:300}
.ist-kart li{display:flex;align-items:center;gap:12px;padding-left:6px;white-space:nowrap}
.ist-kart li+li{border-left:1px solid var(--cam-cizgi);padding-left:20px}`,
    html: ({ ad = 'Kıyı Parkı', meta = '2 / 4 boş · 1,2 km', guc = '150 kW', fiyat = '8,50 ₺/kWh', dugme = 'Yol tarifi al' } = {}) =>
      `<article class="ist-kart cam"><header>${ikon('igne', 24)}<div><h2>${ad}</h2><p>${meta}</p></div></header><ul><li>${ikon('simsek', 20)}${guc}</li><li>${ikon('para', 20)}${fiyat}</li></ul>${PARCA['ana-dugme'].html({ yazi: dugme })}</article>`,
  },
  'cubuk-grafik': {
    ad: ['Kehribar çubuk grafik', 'Amber bar chart'], tur: 'data.charts.bar-chart',
    css: `.grafik{display:flex;align-items:flex-end;gap:6px;height:108px;width:100%;border-bottom:1px solid rgba(255,171,36,.8);box-shadow:0 6px 8px -7px var(--kehribar)}
.grafik i{flex:1;border-radius:3px 3px 0 0;background:linear-gradient(180deg,#ffbe4d,rgba(190,112,20,.65));box-shadow:0 0 8px rgba(255,171,36,.45)}`,
    html: ({ degerler = [34, 46, 33, 21, 31, 39, 63, 32, 17, 48, 71, 32, 46, 56, 70, 45, 97, 73], etiket = 'Günlük harcama' } = {}) =>
      `<div class="grafik" role="img" aria-label="${etiket}">${degerler.map((d) => `<i style="height:${d}%"></i>`).join('')}</div>`,
  },
  'ozet-karti': {
    ad: ['Aylık özet kartı', 'Monthly summary card'], tur: 'data.cards.summary-card', icinde: ['cubuk-grafik'],
    css: `.ozet{width:100%;border-radius:24px;padding:18px 26px 24px;text-align:center;flex:none}
.ozet p{font-size:16px;font-weight:300;color:var(--soluk)}
.ozet strong{display:block;font-size:40px;font-weight:400;margin:2px 0}
.ozet .grafik{margin-top:14px}`,
    html: ({ baslik = 'Bu ay', tutar = '1.284,35 ₺', enerji = '151,1 kWh' } = {}) =>
      `<section class="ozet cam"><p>${baslik}</p><strong>${tutar}</strong><p>${enerji}</p>${PARCA['cubuk-grafik'].html()}</section>`,
  },
  'oturum-satiri': {
    ad: ['Şarj oturumu satırı', 'Charging session row'], tur: 'data.tables.charging-log',
    css: `.satir{display:flex;align-items:center;gap:14px;width:100%;height:70px;flex:none;border-radius:16px;padding:0 10px 0 16px}
.satir>.ikon{color:var(--soluk)}
.satir div{border-left:1px solid var(--cam-cizgi);padding-left:14px;min-width:0}
.satir h3{font-size:18px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.satir small{font-size:14px;font-weight:300;color:var(--soluk);display:block}
.satir b{margin-left:auto;font-size:15px;font-weight:400;color:var(--kehribar-acik);border:1px solid rgba(255,190,90,.6);border-radius:999px;padding:5px 12px;white-space:nowrap;box-shadow:inset 0 0 10px rgba(255,171,36,.3)}`,
    html: ({ yer = 'Kıyı Parkı', tarih = '24 Ara', tutar = '209,10 ₺' } = {}) =>
      `<article class="satir cam">${ikon('igne', 22)}<div><h3>${yer}</h3><small>${tarih}</small></div><b>${tutar}</b></article>`,
  },
};

// ---------- Ekranlar ----------
const p = (ad, o) => PARCA[ad].html(o);
const katman = (ad, sinif = '') => `<img class="katman ${sinif}" src="../gorsel/${ad}.webp" alt="">`;
const sahne = (ic, sinif) => `<svg class="katman ${sinif}" viewBox="0 0 1376 2988" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${ic}</svg>`;
const ARAC_ZEMINI = sahne(`<defs><filter id="bulanik" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter><filter id="su"><feGaussianBlur stdDeviation="5 9"/></filter>
<linearGradient id="sonme" gradientUnits="userSpaceOnUse" x1="0" y1="1370" x2="0" y2="1700"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="yansima" maskUnits="userSpaceOnUse" x="0" y="0" width="1376" height="2988"><rect x="0" y="1340" width="1376" height="380" fill="url(#sonme)"/></mask></defs>
<g mask="url(#yansima)"><image href="../gorsel/arac.webp" width="1376" height="2988" transform="translate(0 2868) scale(1 -1)" filter="url(#su)"/></g>
<g fill="#000" filter="url(#bulanik)"><path d="M140 1360 560 1400 1010 1330 990 1370 640 1455 220 1425z" opacity=".8"/><ellipse cx="212" cy="1420" rx="75" ry="20"/><ellipse cx="626" cy="1444" rx="85" ry="22"/><ellipse cx="970" cy="1372" rx="65" ry="18"/><ellipse cx="1180" cy="1352" rx="90" ry="14" opacity=".7"/></g>`, 'zemin-efekt');
const SARJ_GIRISI = sahne(`<defs><radialGradient id="giris"><stop offset="0" stop-color="#ffc25a" stop-opacity=".95"/><stop offset=".45" stop-color="#ffab24" stop-opacity=".45"/><stop offset="1" stop-color="#ffab24" stop-opacity="0"/></radialGradient></defs><ellipse cx="980" cy="1116" rx="48" ry="58" fill="url(#giris)" style="mix-blend-mode:screen"/><rect x="964" y="1093" width="30" height="46" rx="13" fill="none" stroke="#ffc25a" stroke-width="5"/>`, 'giris-isigi');
const DURUM = `<div class="durum" aria-hidden="true"><span>22:41</span><svg width="74" height="14" viewBox="0 0 74 14" fill="#fff"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M33 2c3 0 6 1 8 3l-2 2c-3.500-3-8.500-3-12 0l-2-2c2-2 5-3 8-3zm0 5c1.500 0 3 .600 4 1.600L33 13l-4-4.400c1-1 2.500-1.600 4-1.600z"/><rect x="50" y="1.500" width="20" height="11" rx="3" fill="none" stroke="#fff" opacity=".5"/><rect x="52" y="3.500" width="16" height="7" rx="1.500"/><path d="M71.500 5v4c2-.500 2-3.500 0-4z"/></svg></div>`;

export const EKRAN = {
  sarj: {
    ad: ['Şarj ana ekranı', 'Charge home screen'], tur: 'screen.layout.home-screen',
    parcalar: ['istasyon-basligi', 'olcu-cipi', 'halka-gosterge', 'ana-dugme', 'sekme-cubugu'],
    gorseller: ['sarj-zemin', 'arac', 'sarj-unitesi'],
    arka: katman('sarj-zemin') + ARAC_ZEMINI + katman('arac') + SARJ_GIRISI + katman('sarj-unitesi'),
    css: `.marka{text-align:center;font-size:23px;font-weight:300;letter-spacing:.01em;margin:6px 0 20px}
.gosterge{display:flex;align-items:center;justify-content:center;margin:auto 0 18px;flex:none}
.gosterge .cip{width:112px;flex:0 1 112px}
.gosterge .sol{margin-right:-16px;padding-right:18px}
.gosterge .sag{margin-left:-16px;padding-left:18px}
.gosterge .halka{z-index:1}
.ekran .ana{margin:0 14px 24px;width:auto}
@media (max-height:720px){.ekran .katman{transform:translateY(-52px);height:calc(100% + 52px)}.marka{margin:0 0 8px}.halka{--boy:144px}.gosterge{margin-bottom:10px}.ekran .ana{min-height:56px;margin-bottom:10px}}`,
    govde: `<h1 class="marka">Evpark</h1>${p('istasyon-basligi')}<div class="gosterge">${p('olcu-cipi', { sinif: 'sol' })}${p('halka-gosterge')}${p('olcu-cipi', { simge: 'para', deger: '8,50 ₺/kWh', sinif: 'sag' })}</div>${p('ana-dugme')}${p('sekme-cubugu')}`,
  },
  harita: {
    ad: ['Harita ekranı', 'Map screen'], tur: 'screen.driving.nearby-stations',
    parcalar: ['arama-kutusu', 'harita-ignesi', 'istasyon-karti', 'ana-dugme', 'sekme-cubugu'],
    gorseller: ['harita-zemin'],
    arka: katman('harita-zemin'),
    css: `.igneler{position:absolute;inset:0;pointer-events:none}
.igneler .igne{position:absolute;transform:translate(-50%,-92%)}
.ekran .ist-kart{margin:auto 0 22px}
@media (max-height:720px){.ist-kart{gap:8px;padding:12px}.ekran .ist-kart{margin-bottom:10px}.ist-kart .ana{min-height:52px}.ist-kart ul{padding-top:8px}}`,
    // İğneler yalnız örnek: gerçek uygulamada harita katmanı koordinattan yerleştirir.
    sahne: `<div class="igneler">${[['19%', '29%', '0 / 2', false], ['50%', '41.5%', '2 / 4', true], ['78%', '56%', '3 / 6', false]]
      .map(([x, y, d, s]) => p('harita-ignesi', { doluluk: d, secili: s }).replace('<div class="igne', `<div style="left:${x};top:${y}" class="igne`)).join('')}</div>`,
    govde: `${p('arama-kutusu')}${p('istasyon-karti')}${p('sekme-cubugu', { secili: 'Harita' })}`,
  },
  oturum: {
    ad: ['Süren şarj ekranı', 'Active charging screen'], tur: 'screen.driving.charge-tracking',
    parcalar: ['halka-gosterge', 'olcu-cipi', 'ana-dugme', 'sekme-cubugu'],
    gorseller: ['oturum-zemin'],
    arka: katman('oturum-zemin'),
    css: `.bas{text-align:center}
.bas h1{font-size:30px;font-weight:300}
.bas p{display:flex;justify-content:center;align-items:center;gap:10px;margin-top:4px;font-size:18px;font-weight:300;color:var(--soluk)}
.orta{display:flex;justify-content:center;margin:auto 0 18px}
.orta .halka{--boy:236px}
.uclu{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:22px}
.ekran .ana{margin:0 14px 24px;width:auto}
@media (max-height:720px){.orta{margin-bottom:10px}.orta .halka{--boy:178px}.uclu{margin-bottom:10px}.ekran .ana{min-height:56px;margin-bottom:10px}}`,
    govde: `<header class="bas"><h1>Şarj sürüyor</h1><p>${ikon('igne', 20)}Kıyı Parkı</p></header><div class="orta">${p('halka-gosterge', { yuzde: 64, deger: '%64', alt: 'Kalan 18 dk', iri: true })}</div><div class="uclu">${p('olcu-cipi', { simge: 'pil', deger: '24,6 kWh' })}${p('olcu-cipi', { deger: '92 kW' })}${p('olcu-cipi', { simge: 'para', deger: '209,10 ₺' })}</div>${p('ana-dugme', { yazi: 'Şarjı bitir' })}${p('sekme-cubugu')}`,
  },
  gecmis: {
    ad: ['Geçmiş ekranı', 'History screen'], tur: 'screen.driving.charge-summary',
    parcalar: ['ozet-karti', 'cubuk-grafik', 'oturum-satiri', 'sekme-cubugu'],
    gorseller: ['gecmis-zemin'],
    arka: katman('gecmis-zemin'),
    css: `h1{text-align:center;font-size:25px;font-weight:300;margin:12px 0 104px;flex:none}
.liste{display:flex;flex-direction:column;gap:10px;margin:14px 0;overflow:auto;min-height:0;flex:1}
@media (max-height:720px){h1{margin:0 0 10px}.ozet{padding:10px 20px 14px}.ozet .grafik{height:64px;margin-top:8px}.ozet strong{font-size:32px}}`,
    govde: `<h1>Geçmiş</h1>${p('ozet-karti')}<div class="liste">${p('oturum-satiri')}${p('oturum-satiri', { yer: 'Merkez Otopark', tarih: '19 Ara', tutar: '312,80 ₺' })}${p('oturum-satiri', { yer: 'Liman', tarih: '12 Ara', tutar: '176,40 ₺' })}</div>${p('sekme-cubugu', { secili: 'Geçmiş' })}`,
  },
};

const EKRAN_CSS = `
html,body{height:100%}
.ekran{position:relative;height:100vh;height:100dvh;overflow:hidden;max-width:480px;margin:0 auto}
.katman{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;pointer-events:none}
.icerik{position:relative;z-index:1;height:100%;display:flex;flex-direction:column;padding:0 14px max(14px,env(safe-area-inset-bottom))}
.durum{display:flex;justify-content:space-between;align-items:center;height:44px;padding:0 10px;font-size:15px;font-weight:500;flex:none}
.icerik>.ist-bas{padding:0 14px 0 20px}`;

const cssOf = (adlar) => adlar.map((a) => PARCA[a].css).join('\n');
const sayfa = (baslik, css, govde) => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${baslik}</title>
<style>${TEMEL}${css}</style></head><body>
${govde}
</body></html>
`;

mkdirSync(join(KOK, 'parca'), { recursive: true });
mkdirSync(join(KOK, 'ekran'), { recursive: true });
for (const [ad, e] of Object.entries(EKRAN)) {
  writeFileSync(join(KOK, 'ekran', `${ad}.html`), sayfa(`Evpark · ${e.ad[0]}`, `${cssOf(e.parcalar)}${EKRAN_CSS}\n${e.css}`,
    `<main class="ekran">${e.arka}${e.sahne || ''}<div class="icerik">${DURUM}${e.govde}</div></main>`));
}
// Tek başına parça sayfaları: kodu kopyalayan yalnız o parçanın stilini alır.
const ORNEK = {
  'olcu-cipi': () => `<div style="width:112px">${p('olcu-cipi')}</div>`,
  'halka-gosterge': () => p('halka-gosterge'),
  'harita-ignesi': () => p('harita-ignesi', { secili: true }),
};
for (const [ad, x] of Object.entries(PARCA)) {
  const sar = ORNEK[ad] ? ORNEK[ad]() : x.html();
  writeFileSync(join(KOK, 'parca', `${ad}.html`), sayfa(x.ad[0], `${cssOf([...(x.icinde || []), ad])}
.sahne{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(circle at 50% 30%,#22303f,#0a0e14 70%)}
.sahne>*{max-width:362px}`, `<div class="sahne" data-parca="${ad}">${sar}</div>`));
}
console.log(Object.keys(PARCA).length, 'parça,', Object.keys(EKRAN).length, 'ekran');

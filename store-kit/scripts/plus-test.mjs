// Evpark Plus from the first tap to the renewal, in the real page with an imitation of the store plugin (no store, no RevenueCat, no
// network). The imitation keeps to what RevenueCat documents and its SDK does: a cached customer first and the fresh one through the
// listener, three days of tolerance after the last answer, the error codes, "already owned" (code 6 on Android, a cancel on the iPhone).
// The car screen is a small copy of CarNav.swift and CarState.java; the test checks that both files still say what the copy does.
// npm run test:plus    KOK=<folder> tests the page of another checkout, SADECE=<word> runs the tests with that word in the name.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appHtml } from './app-html.mjs';

const KOK = resolve(process.env.KOK || fileURLToPath(new URL('../../', import.meta.url))), read = f => readFileSync(join(KOK, f), 'utf8');
const GUN = 864e5, SAAT = 36e5, T0 = Date.parse('2026-12-25T09:00:00Z');
const flags = { rep: 1, nav: 1, design: 1, comm: 1, car: 1, rwx: 1, push: 1, bq: 1, voicePacks: 'https://packs.invalid/v1' };
const kanca = `window.plusDeneme = {get durum(){ return {on:PLUS.on, hazir:PLUS.ready, kilit:plusGate(), mesgul:PLUS.busy, bitis:navPlusUntil(), ses:navPackActive()}; },
  ac:function(c, t){ plusOpen(c, t); }, don:function(tur){ freshen({type:tur}); }, dil:function(l){ setLang(null, l); }, yukle:function(){ return plusLoad(); }};\n`;
const eklenti = 'function plusP(){', sayfa = appHtml(flags, read('index.html'));
assert.equal(sayfa.split(eklenti).length, 2);
const html = sayfa.replace(eklenti, () => kanca + eklenti);
const tur = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((q, r) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(KOK, p);
  if (p === '/') { r.writeHead(200, { 'content-type': tur['.html'] }); return r.end(html); }
  if (!f.startsWith(KOK) || !tur[extname(f)] || !existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': tur[extname(f)] }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const adres = `http://127.0.0.1:${server.address().port}/`;

// ---- in the page: the store account, RevenueCat's record of this installation and the plugin ----
function magazaKur(ilk) {
  const GUN = 864e5, eski = JSON.parse(localStorage.getItem('magaza') || 'null');
  const M = eski || { platform: 'ios', ag: 1, rc: 1, hesap: [], bagli: 0, onbellek: null, teklifOnbellek: 0, bos: 0, deneme: 1, sonraki: [], kasa: [], cagri: [], yillik: '€29,99', aylik: '€2,99', ...ilk };
  const yaz = () => localStorage.setItem('magaza', JSON.stringify(M)), iso = t => new Date(t).toISOString(), bekle = ms => new Promise(ok => setTimeout(ok, ms)), dinleyen = [];
  const bilgi = o => { const all = {}, active = {};
    for (const s of o.hesap) { const n = Date.now(), an = n - o.istek <= 3 * GUN ? o.istek : Math.max(o.istek, n);
      const e = { identifier: 'plus', isActive: s.bitis > an, willRenew: !s.iptal && !s.sorun, periodType: 'NORMAL', expirationDate: iso(s.bitis), productIdentifier: s.urun, unsubscribeDetectedAt: s.iptal ? iso(s.iptal) : null, billingIssueDetectedAt: s.sorun ? iso(s.sorun) : null };
      all.plus = e; if (e.isActive) active.plus = e; }
    return { entitlements: { all, active }, requestDate: iso(o.istek), activeSubscriptions: Object.values(active).map(e => e.productIdentifier), managementURL: o.hesap.length ? 'https://magaza.invalid/yonet' : null }; };
  if (M.sus || M.hizli) { const z = window.setTimeout; window.setTimeout = (f, ms, ...a) => z(f, ms >= 5000 ? ms / 50 : ms, ...a); } // long waits pass quickly
  // gec: a call that answers late, with what was true when it was asked; 0 never answers
  const gecik = async (ad, v) => { if (!M.gec || !(ad in M.gec)) return v; await (M.gec[ad] ? bekle(M.gec[ad]) : new Promise(() => {})); return v; };
  const hata = (code, more) => Promise.reject(Object.assign(new Error('code ' + code), { code: String(code), ...more }));
  const cek = () => { if (!M.ag || !M.rc) return hata(10); M.onbellek = { hesap: M.bagli ? structuredClone(M.hesap) : [], istek: Date.now() }; yaz(); return Promise.resolve(M.onbellek); };
  const duyur = () => { const i = bilgi(M.onbellek); dinleyen.forEach(f => f(i)); };
  const ode = urun => { M.kasa.push(urun); M.hesap.push({ urun, bitis: Date.now() + (/year/.test(urun) ? 365 : 30) * GUN }); M.bagli = 1; yaz(); };
  const urun = (id, yil) => ({ identifier: id, price: yil ? 29.99 : 2.99, priceString: yil ? M.yillik : M.aylik, pricePerMonthString: yil ? '€2,50' : M.aylik,
    introPrice: yil && M.gun ? { price: 0, periodUnit: 'DAY', periodNumberOfUnits: M.gun, cycles: 1 } :
      yil && (M.platform === 'ios' || M.deneme) ? { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 } : null });
  const Purchases = {
    async configure() { M.cagri.push('kur'); if (M.kurma) return hata(23); },
    async addCustomerInfoUpdateListener(f) { dinleyen.push(f); },
    async getCustomerInfo() { await bekle(5); M.cagri.push('bilgi'); if (M.sus) return new Promise(() => {});
      if (!M.onbellek) return gecik('bilgi', { customerInfo: bilgi(await cek()) });
      const o = bilgi(M.onbellek); setTimeout(() => cek().then(duyur, () => {}), 30); return { customerInfo: o }; },
    async getOfferings() { await bekle(5); if (M.sus) return new Promise(() => {}); if ((!M.ag || !M.rc) && !M.teklifOnbellek) return hata(35); M.cagri.push('teklif');
      return gecik('teklif', { current: M.bos ? null : { availablePackages: [{ packageType: 'MONTHLY', product: urun('evpark_plus_monthly', false) }, { packageType: 'ANNUAL', product: urun('evpark_plus_yearly', true) }] } }); },
    async checkTrialOrIntroductoryPriceEligibility() { return gecik('hak', { evpark_plus_yearly: { status: M.platform !== 'ios' ? 0 : M.deneme ? 2 : 1 }, evpark_plus_monthly: { status: 3 } }); },
    async purchasePackage({ aPackage }) { const u = aPackage.product.identifier, n = M.sonraki.shift(), var_ = M.hesap.filter(s => s.bitis > Date.now()); M.cagri.push('al ' + u); yaz(); await bekle(40);
      if (n === 'iptal') return hata(1, { userCancelled: true });
      if (n === 'askida') { M.askida = u; yaz(); return hata(20); }
      if (n === 'yanitsiz') { ode(u); M.bagli = 0; M.rc = 0; yaz(); return hata(10); } // the store took the money, RevenueCat did not answer
      if (n) return hata(n);
      if (!M.ag) return hata(35);
      if (var_.some(s => s.urun === u) || var_.length && M.platform === 'ios') return M.platform === 'ios' ? hata(1, { userCancelled: true }) : hata(6);
      ode(u); await cek(); duyur(); return gecik('al', { productIdentifier: u, customerInfo: bilgi(M.onbellek) }); },
    async restorePurchases() { M.cagri.push('geri'); await bekle(20); if (!M.ag || !M.rc) return hata(10); M.bagli = 1; if (M.gec && M.gec.eskiGeri){ await cek(); return gecik('eskiGeri', { customerInfo: bilgi(M.onbellek) }); }
      await gecik('geri'); await cek(); duyur(); return { customerInfo: bilgi(M.onbellek) }; },
    async syncPurchases() { M.cagri.push('esitle'); await bekle(20); await gecik('esitle'); if (!M.ag || !M.rc) return hata(10); M.bagli = 1; await cek(); duyur(); }
  };
  window.magaza = { M, yaz, ode, duyur, onayla() { ode(M.askida); M.askida = null; return cek().then(duyur); }, yenile: () => cek().then(duyur) };
  // The car screen: what the phone sends is kept key by key, as both native sides do
  window.arac = { get plus() { const s = JSON.parse(localStorage.getItem('arac') || '{}'); return !!s.plus && (!(s.until > 0) || Date.now() < s.until + 7 * GUN); }, get kayit() { return JSON.parse(localStorage.getItem('arac') || '{}'); } };
  const EvparkCar = { async state(o) { const s = JSON.parse(localStorage.getItem('arac') || '{}'), y = JSON.parse(JSON.stringify(o)); for (const k of ['plus', 'until', 'pack', 'packUntil']) if (k in y) s[k] = y[k]; localStorage.setItem('arac', JSON.stringify(s)); (window.gonderilen ||= []).push(y); return {}; },
    async navigate() { return {}; }, addListener() {}, async prompt() {}, async voicePack() { return { ready: true }; } };
  const Plugins = { Purchases, EvparkCar, FirebaseMessaging: { addListener() {}, checkPermissions: async () => ({ receive: 'denied' }) } };
  window.Capacitor = { Plugins, isNativePlatform: () => true, getPlatform: () => M.platform, isPluginAvailable: k => !!Plugins[k] };
  for (const [k, v] of [['evpark-lang', 'tr'], ['evpark-onb', '1'], ['evpark-car', 'BMW|i5 eDrive40|2025']]) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
  const ac = window.open; window.open = (...a) => { (window.acilan ||= []).push(a[0]); return null; }; void ac;
  addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[target=_blank]'); if (a) { e.preventDefault(); (window.acilan ||= []).push(a.href); } }, true);
}

const { chromium } = await import('playwright');
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
let gecti = 0, kaldi = 0; const denemeler = [];
const dene = (ad, ilk, is) => denemeler.push([ad, ilk, is]);
async function ac(ilk) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.route(u => u.hostname !== '127.0.0.1', r => r.abort());
  const page = await context.newPage(), hatalar = []; page.setDefaultTimeout(5000); page.on('pageerror', e => hatalar.push(e.message));
  await page.clock.setFixedTime(new Date(T0)); await page.addInitScript(magazaKur, ilk);
  const s = { page, hatalar, context,
    durum: () => page.evaluate(() => plusDeneme.durum), M: () => page.evaluate(() => magaza.M), js: (f, a) => page.evaluate(f, a),
    bekle: ms => new Promise(ok => setTimeout(ok, ms)),
    async ac(baglam = '') { await page.evaluate(b => plusDeneme.ac(b, () => { window.sonra = (window.sonra || 0) + 1; }), baglam); await s.bekle(120); },
    acik: () => page.evaluate(() => !!document.querySelector('#plus[open]')),
    yazi: k => page.evaluate(k => (document.querySelector(k)?.innerText || '').replace(/\s+/g, ' ').trim(), k),
    ileti: () => s.yazi('#plus-body .plus-msg'), dugme: () => s.yazi('#plus-go'),
    bas: k => page.evaluate(k => { const b = document.querySelector(k); if (!b) return 'yok'; if (b.disabled) return 'kapali'; b.click(); return 'basildi'; }, k),
    async saat(t) { await page.clock.setFixedTime(new Date(t)); },
    async baslat() { await page.goto(adres, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.plusDeneme && magaza.M.cagri.includes('kur')); await s.bekle(150); } };
  await s.baslat(); return s; }
const yil = (g, more = {}) => ({ urun: 'evpark_plus_yearly', bitis: T0 + g * GUN, ...more }), ay = (g, more = {}) => ({ ...yil(g, more), urun: 'evpark_plus_monthly' });
const TR = { hosgeldin: "Evpark Plus'a hoş geldiniz.", onay: 'Onay bekleniyor. Ödeme onaylanınca Plus hemen başlar.', olmadi: 'Satın alma tamamlanamadı. Lütfen yeniden deneyin.', etkin: 'Evpark Plus yeniden etkin.', yok: /bulunamadı/, geri: 'Geri yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.', dogrula: /^Ödeme doğrulanamadı\. .*Satın alımları geri yükle/, an: 'Bir saniye…' };
const ikisi = (ad, ilk, is) => ['ios', 'android'].forEach(p => dene(`${ad} (${p})`, { ...ilk, platform: p }, is));

// ---- first purchase, price, trial, links ----
ikisi('ilk satın alma: fiyat mağazadan, tek ödeme, yarım kalan iş sürer', { yillik: '₺1.234,56', aylik: '₺98,76' }, async s => {
  assert.deepEqual([(await s.durum()).kilit, await s.js(() => arac.plus)], [true, false]); await s.ac('fav'); assert(await s.acik());
  const y = await s.yazi('#plus-body'); assert.match(y, /₺1\.234,56/); assert.match(y, /₺98,76/); assert.match(y, /7 gün ücretsiz, sonra yılda ₺1\.234,56/); assert.equal(await s.dugme(), '7 gün ücretsiz dene');
  assert.equal(await s.bas('#plus-go'), 'basildi'); await s.bekle(150); assert.equal(await s.ileti(), TR.hosgeldin); await s.bekle(900);
  assert(!await s.acik()); assert.equal(await s.js(() => window.sonra), 1); assert.deepEqual((await s.M()).kasa, ['evpark_plus_yearly']); const d = await s.durum(); assert(d.on && !d.kilit && d.ses);
  assert.equal(await s.js(() => arac.plus), true); assert.equal(await s.yazi('#mc-plus-s'), 'Etkin'); });
ikisi('deneme hakkı olmayana ücretsiz denmez', { deneme: 0 }, async s => { await s.ac(); assert.match(await s.dugme(), /^Yıllık €29,99 ile abone ol$/); assert.doesNotMatch(await s.yazi('#plus-body'), /ücretsiz/); });
ikisi('deneme hakkı ve fiyat, günlerce açık kalan uygulamada yeniden sorulur', {}, async s => { await s.ac(); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); await s.bas('#plus-x');
  await s.js(() => { magaza.M.deneme = 0; magaza.M.yillik = '€31,99'; }); await s.saat(T0 + 9 * GUN); await s.ac(); assert.match(await s.dugme(), /^Yıllık €31,99 ile abone ol$/); });
dene('koşullar, gizlilik, geri yükleme, yenilenme ve iptal yolu satın alma ekranında', {}, async s => { await s.ac(); const a = await s.js(() => [...document.querySelectorAll('.plus-f a')].map(x => x.getAttribute('href')));
  assert.deepEqual(a, ['https://www.apple.com/legal/internet-services/itunes/dev/stdeula/', 'privacy.html#plus']); assert.equal(await s.yazi('#plus-rs'), 'Satın alımları geri yükle');
  assert.match(await s.yazi('.plus-d'), /24 saat önce iptal/); assert.match(read('privacy.html'), /id="plus"/); });
dene('Android koşulları kendi sayfamızda', { platform: 'android' }, async s => { await s.ac(); assert.equal(await s.js(() => document.getElementById('plus-tos').getAttribute('href')), 'legal.html#plus'); assert.match(read('legal.html'), /id="plus"/); assert.match(await s.yazi('.plus-d'), /Google Play/); });
dene('etkin abone satış ekranı değil yönetim sayfası görür', { hesap: [yil(300)], bagli: 1 }, async s => { assert.equal(await s.bas('#mc-plus'), 'basildi'); await s.bekle(50); assert(!await s.acik()); assert.deepEqual(await s.js(() => window.acilan), ['https://magaza.invalid/yonet']); });
dene('planlar yüklenemezse telefonda hiçbir şey kilitlenmez', { bos: 1 }, async s => { const d = await s.durum(); assert(!d.hazir && !d.kilit); });

dene('mağaza hiç yanıt vermiyor: "Planlar yükleniyor" yazısı takılmaz, yeniden denenince planlar gelir', { sus: 1 }, async s => { await s.bekle(900); assert(!(await s.durum()).kilit); await s.ac(); await s.bekle(500); assert.equal(await s.yazi('#plus-re'), 'Yeniden dene');
  await s.js(() => { magaza.M.sus = 0; }); await s.bas('#plus-re'); await s.bekle(200); assert.match(await s.dugme(), /ücretsiz dene/); });

ikisi('planlar geç gelir: Plus yine görünür, açık kart kendiliğinden yenilenir', { hizli: 1, gec: { teklif: 800 } }, async s => { await s.ac(); await s.bekle(350); assert.equal(await s.yazi('#plus-re'), 'Yeniden dene'); await s.bekle(700); const d = await s.durum(); assert(d.hazir, 'geç gelen planlar kullanılmadı'); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); assert(!await s.js(() => document.getElementById('mc-plus').hidden)); });
dene('deneme hakkı geç gelir: planlar bekletilmez, açık kart sonra yenilenir', { hizli: 1, gec: { hak: 900 } }, async s => { await s.bekle(350); await s.ac(); assert.match(await s.dugme(), /^Yıllık €29,99 ile abone ol$/); await s.bekle(700); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); assert.equal(await s.yazi('#mc-plus-s'), await s.dugme()); });
ikisi('abonelik yanıtı geç gelir: planlar onu beklemez, abone yanıt gelince Plus olur', { hizli: 1, gec: { bilgi: 900 }, hesap: [yil(200)], bagli: 1 }, async s => { await s.bekle(400); assert((await s.durum()).hazir, 'planlar yüklenmedi'); await s.bekle(700); const d = await s.durum(); assert(d.on && !d.kilit, 'geç gelen abonelik yanıtı kullanılmadı'); assert.equal(await s.yazi('#mc-plus-s'), 'Etkin'); });
dene('satın almadan önce sorulmuş eski yanıt sonradan gelince Plus kapanmaz', { hizli: 1, gec: { bilgi: 1200 } }, async s => { await s.bekle(300); await s.ac(); await s.bas('#plus-go'); await s.bekle(200); assert((await s.durum()).on); await s.bekle(1000); assert((await s.durum()).on, 'eski yanıt Plus\'ı kapattı'); });
for (const [ad, gec] of [['planlar yenilenirken', { teklif: 0 }], ['deneme hakkı yeniden sorulup yanıt gelmeyince', { hak: 0 }]]) dene(ad + ' "7 gün ücretsiz dene" kaybolmaz', { hizli: 1 }, async s => { await s.ac(); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); await s.bas('#plus-x');
  await s.js(g => { magaza.M.gec = g; }, gec); await s.saat(T0 + 2 * SAAT); await s.ac(); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); await s.bekle(700); assert.equal(await s.dugme(), '7 gün ücretsiz dene'); });

// The row opens the plan it describes, including after a different plan was selected.
for (const [name, ilk, row] of [
  ['iPhone, hak var', { platform: 'ios', gun: 7 }, '7 gün ücretsiz dene'],
  ['iPhone, hak bitmiş', { platform: 'ios', gun: 7, deneme: 0 }, ''],
  ['Android, mağaza veriyor', { platform: 'android', gun: 14 }, '14 gün ücretsiz dene'],
  ['Android, mağaza vermiyor', { platform: 'android', deneme: 0 }, ''],
  ['ürün yok', { platform: 'ios', rc: 0 }, null]
]) dene('Arabam satırı/' + name, ilk, async s => {
  const { page } = s;
  await s.js(() => { location.hash = '#home'; });
  await page.waitForSelector('#home.on');
  assert.equal(await page.locator('#mc-plus').isVisible(), row !== null);
  if (row === null) return;
  const checkRow = async () => {
    assert.equal(await s.yazi('#mc-plus-s'), row);
    await page.click('#mc-plus');
    assert.equal(await page.locator('.plus-p[data-i="0"]').getAttribute('aria-checked'), 'true');
    if (row) assert.equal(await s.dugme(), row);
    else assert.match(await s.dugme(), /^Yıllık/);
  };
  await checkRow();
  await page.click('.plus-p[data-i="1"]');
  assert.notEqual(await s.dugme(), row);
  await page.click('#plus-x');
  await checkRow();
  assert.equal(await s.yazi('.plus-s > .plus-d'), 'Şarj bulma, fiyatlar, rotalar ve şehir rehberleri ücretsizdir ve hesap gerektirmez.');
  await s.js(() => plusDeneme.dil('de'));
  assert.equal(await s.yazi('.plus-s > .plus-d'), 'Ladestationen, Preise, Routen und Stadtführer sind kostenlos und ohne Konto.');
  assert.equal(await s.yazi('#mc-plus-s'), row && ilk.gun + ' Tage kostenlos testen');
  await s.js(() => plusDeneme.dil('tr'));
  await page.click('#plus-go');
  await page.waitForFunction(() => plusDeneme.durum.on);
  assert.equal(await s.yazi('#mc-plus-s'), 'Etkin');
});

// ---- one tap, one payment ----
ikisi('çift dokunma tek ödeme', {}, async s => { await s.ac(); await s.js(() => { const b = document.getElementById('plus-go'); b.click(); b.click(); document.getElementById('plus-go').click(); }); await s.bekle(200); assert.equal((await s.M()).kasa.length, 1); });
dene('satın almanın hemen ardından gelen dokunuş ikinci aboneliği başlatmaz', { platform: 'android' }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(150); assert.equal(await s.ileti(), TR.hosgeldin);
  await s.bas('.plus-p[data-i="1"]'); await s.bas('#plus-go'); await s.bekle(200); assert.deepEqual((await s.M()).kasa, ['evpark_plus_yearly']); });
dene('Plus açıldıktan sonra ekranda kalan teklif satış ekranı açmaz, işi yapar', { platform: 'android' }, async s => {
  await s.js(() => { document.getElementById('rt-al').innerHTML = '<button type="button" id="rt-plus">Plus</button>'; }); await s.js(() => magaza.ode('evpark_plus_yearly')); await s.js(() => magaza.yenile()); assert((await s.durum()).on);
  await s.bas('#rt-plus'); await s.bekle(80); assert(!await s.acik(), 'satış ekranı aboneye açıldı'); await s.ac('fav'); assert(!await s.acik()); assert.equal(await s.js(() => window.sonra), 1); });

// ---- cancelled, already owned, pending, no answer ----
ikisi('vazgeçme: ileti yok, kilit aynı', { sonraki: ['iptal'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert.equal(await s.ileti(), ''); assert(await s.acik()); const d = await s.durum(); assert(d.kilit && !d.mesgul); assert.equal((await s.M()).kasa.length, 0); });
dene('silip kurma, yeni telefon: Android "zaten sahip" (6) deyince Plus açılır', { platform: 'android', hesap: [yil(200)] }, async s => { assert(!(await s.durum()).on); await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert.equal(await s.ileti(), TR.etkin); assert((await s.durum()).on); assert.equal((await s.M()).kasa.length, 0); });
dene('silip kurma, yeni telefon: iPhone sahip olunan aboneliği vazgeçme gibi bildirince Plus açılır', { hesap: [yil(200)] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert((await s.durum()).on); assert.equal((await s.M()).kasa.length, 0); });
dene('makbuz başka kimlikte (7) deyince eşitlenir, ikinci ödeme istenmez', { platform: 'android', hesap: [yil(200)], sonraki: ['7'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert.equal(await s.ileti(), TR.etkin); assert((await s.durum()).on); });
dene('"zaten sahip" ama eşitlenemiyor: yeniden satın al denmez', { platform: 'android', sonraki: ['6'] }, async s => { await s.ac(); await s.js(() => { magaza.M.rc = 0; }); await s.bas('#plus-go'); await s.bekle(300); assert.equal(await s.ileti(), TR.geri); assert(!(await s.durum()).mesgul); });
ikisi('askıda ödeme: onay bekler, ekran yeniden açılınca da söyler, onayla başlar', { sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); assert.equal(await s.ileti(), TR.onay); assert(!(await s.durum()).on);
  await s.bas('#plus-x'); await s.ac('fav'); assert.equal(await s.ileti(), TR.onay); await s.js(() => magaza.onayla()); await s.bekle(100); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.hosgeldin); await s.bekle(900); assert(!await s.acik()); assert.equal((await s.M()).kasa.length, 1); });
dene('askıda ödeme uygulama kapalıyken onaylanınca açılışta başlar', { sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); await s.js(() => { magaza.ode(magaza.M.askida); }); await s.baslat(); await s.bekle(100); assert((await s.durum()).on); });
dene('askıda ödeme reddedilince Plus başlamaz, yeniden denenebilir', { platform: 'android', sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); await s.baslat(); assert((await s.durum()).kilit); await s.ac(); assert.equal(await s.ileti(), ''); await s.bas('#plus-go'); await s.bekle(150); assert((await s.durum()).on); assert.equal((await s.M()).kasa.length, 1); });
dene('askıda ödeme bekleyende ileti, kendiliğinden yapılan sorgularla silinmez', { platform: 'android', sonraki: ['askida', '2'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); assert.equal(await s.ileti(), TR.onay); await s.saat(T0 + 23 * SAAT); await s.js(() => plusDeneme.don('online')); await s.bekle(150);
  await s.bas('#plus-x'); await s.ac(); assert.equal(await s.ileti(), TR.onay); await s.bas('#plus-go'); await s.bekle(250); assert.equal(await s.ileti(), TR.olmadi); await s.bas('#plus-x'); await s.ac(); assert.equal(await s.ileti(), TR.onay); });
ikisi('askıda ödeme reddedildi, uygulama açık kaldı: onay iletisi en geç bir günde kalkar', { sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); assert.equal(await s.ileti(), TR.onay); await s.bas('#plus-x'); await s.saat(T0 + 24 * SAAT + 1000); await s.ac(); assert.equal(await s.ileti(), ''); });
dene('onay iletisi, bir gün açık bırakılmış ekrandan da uygulamaya dönünce kalkar', { sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); await s.saat(T0 + 25 * SAAT); assert.equal(await s.ileti(), TR.onay); await s.js(() => plusDeneme.don('visibilitychange')); await s.bekle(120); assert.equal(await s.ileti(), ''); });
ikisi('askıda ödeme sürerken geri yükleme bir şey bulamaz: onay iletisi yine de durur', { sonraki: ['askida'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(120); await s.bas('#plus-rs'); await s.bekle(120); assert.match(await s.ileti(), TR.yok); await s.bas('#plus-x'); await s.ac(); assert.equal(await s.ileti(), TR.onay); });
ikisi('para alındı, RevenueCat yanıt vermedi: "yeniden deneyin" denmez, geri yükleme açar', { sonraki: ['yanitsiz'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(250); assert.match(await s.ileti(), TR.dogrula); assert(!(await s.durum()).mesgul);
  await s.js(() => { magaza.M.rc = 1; magaza.yaz(); }); await s.bas('#plus-rs'); await s.bekle(120); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.etkin); assert.equal((await s.M()).kasa.length, 1); });
ikisi('doğrulanamayan ödeme: uyarı plan değişince ve ekran yeniden açılınca kalır', { sonraki: ['yanitsiz'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(250); assert.match(await s.ileti(), TR.dogrula); await s.bas('.plus-p[data-i="1"]'); assert.match(await s.ileti(), TR.dogrula);
  await s.bas('#plus-x'); await s.ac('fav'); assert.match(await s.ileti(), TR.dogrula); await s.js(() => plusDeneme.don('online')); await s.bekle(150); await s.bas('#plus-x'); await s.ac(); assert.match(await s.ileti(), TR.dogrula); });
dene('doğrulanamayan ödeme: öteki plana dokununca önce mağazaya sorulur, ödeme bulununca ikinci abonelik satılmaz', { platform: 'android', sonraki: ['yanitsiz'] }, async s => { await s.ac('fav'); await s.bas('#plus-go'); await s.bekle(250);
  await s.js(() => { magaza.M.rc = 1; magaza.yaz(); }); await s.bas('.plus-p[data-i="1"]'); await s.bas('#plus-go'); await s.bekle(300); assert.deepEqual((await s.M()).kasa, ['evpark_plus_yearly']); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.hosgeldin); await s.bekle(900); assert(!await s.acik()); assert.equal(await s.js(() => window.sonra), 1); });
dene('doğrulanamayan ödeme: mağazaya yine sorulamıyorsa satılmaz, uyarı kalır', { platform: 'android', sonraki: ['yanitsiz'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(250); await s.bas('.plus-p[data-i="1"]'); await s.bas('#plus-go'); await s.bekle(250);
  assert.deepEqual((await s.M()).cagri.filter(c => /^al/.test(c)), ['al evpark_plus_yearly']); assert.match(await s.ileti(), TR.dogrula); assert(!(await s.durum()).mesgul); });
ikisi('doğrulanamayan ödeme alınmamışsa bağlantı dönünce aynı dokunuşla satın alınır', { sonraki: ['10'] }, async s => { await s.ac(); await s.js(() => { magaza.M.ag = 0; }); await s.bas('#plus-go'); await s.bekle(250); assert.match(await s.ileti(), TR.dogrula); await s.js(() => { magaza.M.ag = 1; }); await s.bas('#plus-go'); await s.bekle(300); assert((await s.durum()).on); assert.equal((await s.M()).kasa.length, 1); await s.bekle(900); assert(!await s.acik()); });
dene('doğrulanamayan ödeme sorulurken ekran kapatılırsa ya da plan değişirse satın alma başlamaz', { platform: 'android', sonraki: ['10'] }, async s => { await s.ac(); await s.js(() => { magaza.M.ag = 0; }); await s.bas('#plus-go'); await s.bekle(250); await s.js(() => { magaza.M.ag = 1; magaza.M.gec = { esitle: 200 }; }); await s.bas('#plus-go'); await s.bas('#plus-x'); await s.bekle(400);
  assert.equal((await s.M()).kasa.length, 0); assert(!(await s.durum()).mesgul); await s.ac(); assert.equal(await s.ileti(), '');
  await s.js(() => { magaza.M.ag = 0; magaza.M.sonraki = ['10']; }); await s.bas('#plus-go'); await s.bekle(450); assert.match(await s.ileti(), TR.dogrula); await s.js(() => { magaza.M.ag = 1; }); await s.bas('#plus-go'); await s.bas('.plus-p[data-i="1"]'); await s.bekle(400); assert.equal((await s.M()).kasa.length, 0); assert.match(await s.dugme(), /^Aylık/); });
dene('"zaten sahip" ama eşitlenemedi: öteki plan da satılmaz', { platform: 'android', hesap: [yil(200)] }, async s => { await s.ac(); await s.js(() => { magaza.M.rc = 0; }); await s.bas('#plus-go'); await s.bekle(250); assert.equal(await s.ileti(), TR.geri); await s.bas('.plus-p[data-i="1"]'); assert.equal(await s.ileti(), TR.geri);
  await s.js(() => { magaza.M.rc = 1; }); await s.bas('#plus-go'); await s.bekle(300); assert.equal((await s.M()).kasa.length, 0); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.etkin); });
dene('para alındı, bağlantı hemen döndü: Plus kendiliğinden açılır', { platform: 'android', hesap: [yil(365)], sonraki: ['10'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert((await s.durum()).on); assert.equal((await s.M()).kasa.length, 0); });
for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) dene(`ödeme iletisi kaydırmadan görünür ${w}x${h}`, { platform: 'android', sonraki: ['askida'] }, async s => { await s.page.setViewportSize({ width: w, height: h }); const gorunur = () => s.js(() => { const m = document.querySelector('.plus-msg')?.getBoundingClientRect(), k = document.getElementById('plus').getBoundingClientRect(); return !!m && m.top >= k.top && m.bottom <= Math.min(k.bottom, innerHeight) + 1; });
  await s.ac('fav'); await s.bas('#plus-go'); await s.bekle(150); assert.equal(await s.ileti(), TR.onay); assert(await gorunur(), 'ileti ekranın altında kaldı'); await s.bas('#plus-x'); await s.ac(); assert(await gorunur(), 'yeniden açılınca ileti görünmüyor'); });
dene('mağaza hatası, para alınmadı: yeniden deneyin', { sonraki: ['2'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert.equal(await s.ileti(), TR.olmadi); assert(!(await s.durum()).mesgul); await s.bas('#plus-go'); await s.bekle(150); assert.equal((await s.M()).kasa.length, 1); });
dene('çevrimdışı satın alma: ödeme yok, bağlantı söylenir', { teklifOnbellek: 1 }, async s => { await s.ac(); await s.js(() => { magaza.M.ag = 0; }); await s.bas('#plus-go'); await s.bekle(300); assert.match(await s.ileti(), TR.dogrula); assert.equal((await s.M()).kasa.length, 0); assert(!(await s.durum()).mesgul); });
dene('satın alma sürüyor (15), ödeme alınmış: Plus açılır', { platform: 'android', hesap: [yil(365)], sonraki: ['15'] }, async s => { await s.ac(); await s.bas('#plus-go'); await s.bekle(300); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.hosgeldin); });
for (const rc of [1, 0]) dene('satın alma sürüyor (15), ödeme görünmüyor' + (rc ? '' : ', RevenueCat yanıt vermiyor') + ': "Bir saniye…" yazısı takılmaz, "yeniden deneyin" denmez', { platform: 'android', sonraki: ['15'] }, async s => { await s.ac(); await s.js(v => { magaza.M.rc = v; }, rc); await s.bas('#plus-go'); await s.bekle(300); assert.match(await s.ileti(), TR.dogrula); assert((await s.M()).cagri.includes('esitle')); assert(!(await s.durum()).mesgul); });
dene('mağaza onayladı ama yetki gelmedi: Plus açılmaz, onay beklenir', {}, async s => { await s.ac(); await s.js(() => { Capacitor.Plugins.Purchases.purchasePackage = async () => ({ customerInfo: { entitlements: { all: {}, active: {} }, requestDate: new Date().toISOString() } }); }); await s.bas('#plus-go'); await s.bekle(120); assert(!(await s.durum()).on); assert.equal(await s.ileti(), TR.onay); assert(!await s.js(() => arac.plus)); });

// ---- restore ----
ikisi('geri yükleme: abonelik bulunur', { hesap: [ay(20)] }, async s => { await s.ac(); await s.bas('#plus-rs'); await s.bekle(100); assert.equal(await s.ileti(), TR.etkin); assert((await s.durum()).on); });
dene('geri yükleme: abonelik yok', {}, async s => { await s.ac(); await s.bas('#plus-rs'); await s.bekle(100); assert.match(await s.ileti(), TR.yok); assert((await s.durum()).kilit); });
dene('geri yükleme: bağlantı yok', {}, async s => { await s.ac(); await s.js(() => { magaza.M.ag = 0; }); await s.bas('#plus-rs'); await s.bekle(100); assert.equal(await s.ileti(), TR.geri); assert(!(await s.durum()).mesgul); });

ikisi('geri yükleme yanıtsız: ekran bir dakikada açılır, geç gelen yanıt yine Plus’ı açar', { hizli: 1, gec: { geri: 1900 }, hesap: [ay(20)] }, async s => { await s.ac('fav'); await s.bas('#plus-rs'); await s.bekle(600); assert((await s.durum()).mesgul, 'giriş penceresine zaman kalmadı'); await s.bekle(850); assert(!(await s.durum()).mesgul, 'ekran kilitli kaldı'); assert.equal(await s.ileti(), TR.geri);
  await s.bekle(800); assert((await s.durum()).on); assert(await s.ileti()); await s.bekle(900); assert(!await s.acik()); assert.equal(await s.js(() => window.sonra), 1); });
ikisi('geri yükleme yanıtsız, alıcı bu arada satın aldı: geç gelen "abonelik yok" yanıtı Plus’ı kapatmaz', { hizli: 1, gec: { eskiGeri: 1900 } }, async s => { await s.ac(); await s.bas('#plus-rs'); await s.bekle(1450); assert(!(await s.durum()).mesgul); await s.bas('#plus-go'); await s.bekle(200); assert((await s.durum()).on); await s.bekle(700);
  assert((await s.durum()).on, 'eski yanıt Plus’ı kapattı'); assert.equal(await s.js(() => arac.plus), true); });
dene('geri yükleme yanıtsız, sonraki ödeme doğrulanamadı: geç gelen "abonelik yok" yanıtı uyarıyı silmez, ikinci abonelik satılmaz', { platform: 'android', hizli: 1, gec: { eskiGeri: 1900 }, sonraki: ['yanitsiz'] }, async s => { await s.ac(); await s.bas('#plus-rs'); await s.bekle(1450); await s.bas('#plus-go'); await s.bekle(200); assert.match(await s.ileti(), TR.dogrula);
  await s.bekle(700); await s.bas('.plus-p[data-i="1"]'); assert.match(await s.ileti(), TR.dogrula); await s.bas('#plus-go'); await s.bekle(300); assert.equal((await s.M()).kasa.length, 1); });
ikisi('satın alma çağrısı yanıtsız, mağaza "Plus açık" dedi: ekran kapanır, yarım kalan iş sürer', { gec: { al: 0 } }, async s => { await s.ac('fav'); await s.bas('#plus-go'); await s.bekle(200); assert((await s.durum()).on); assert.equal(await s.ileti(), TR.hosgeldin); assert(!(await s.durum()).mesgul); await s.bekle(900); assert(!await s.acik()); assert.equal(await s.js(() => window.sonra), 1); assert.equal((await s.M()).kasa.length, 1); });

// ---- renewal, end, refund ----
ikisi('yenileme uygulama kapalıyken: açılışta Plus sürer, araç da', { hesap: [ay(2)], bagli: 1 }, async s => { assert((await s.durum()).on); await s.js(g => { magaza.M.hesap[0].bitis += 30 * g; magaza.yaz(); }, GUN); await s.saat(T0 + 3 * GUN); await s.baslat(); await s.bekle(100); const d = await s.durum(); assert(d.on && d.ses); assert.equal(await s.js(() => arac.plus), true); });
dene('yenileme boşluğu: mağaza yenilemeyi geç bildirince Plus 6 saat sürer, sonra kapanır', { platform: 'android', hesap: [ay(1)], bagli: 1 }, async s => {
  await s.saat(T0 + GUN + 2 * SAAT); await s.js(() => magaza.yenile()); let d = await s.durum(); assert(d.on && !d.kilit, 'ödeyen abone boşlukta kilitlendi'); assert(d.ses); assert.equal(await s.js(() => arac.plus), true); assert.equal(await s.js(() => arac.kayit.until), T0 + GUN);
  await s.saat(T0 + GUN + 7 * SAAT); await s.js(() => magaza.yenile()); d = await s.durum(); assert(!d.on && d.kilit); assert.equal(await s.js(() => arac.plus), false); });
dene('iptal edilmiş abonelik dönem sonunda kapanır, boşluk payı almaz', { hesap: [ay(1, { iptal: T0 - GUN })], bagli: 1 }, async s => { assert((await s.durum()).on); await s.saat(T0 + GUN + SAAT); await s.js(() => magaza.yenile()); assert((await s.durum()).kilit); assert.equal(await s.js(() => arac.plus), false); });
dene('ödeme sorunu: ek süre boyunca açık, askıya alınınca kapalı', { platform: 'android', hesap: [ay(3, { sorun: T0 - GUN })], bagli: 1 }, async s => { assert((await s.durum()).on); await s.saat(T0 + 3 * GUN + SAAT); await s.js(() => magaza.yenile()); assert((await s.durum()).kilit); });
dene('iade: Plus kapanır, araç da', { hesap: [yil(300)], bagli: 1 }, async s => { assert((await s.durum()).on); await s.js(t => { magaza.M.hesap = [{ urun: 'evpark_plus_yearly', bitis: t - 1000, iptal: t - 1000 }]; }, T0); await s.js(() => magaza.yenile()); assert((await s.durum()).kilit); assert.equal(await s.js(() => arac.plus), false); });

// ---- no network, other clock ----
dene('çevrimdışı açılış (kapalı otopark): abone Plus’ta kalır', { hesap: [yil(200)], bagli: 1 }, async s => { await s.js(() => { magaza.M.ag = 0; magaza.yaz(); }); await s.baslat(); const d = await s.durum(); assert(d.on && d.ses && !d.kilit); assert.equal(await s.js(() => arac.plus), true); });
dene('uzun süre çevrimdışı, abonelik bu arada yenilendi: abone kilitlenmez', { platform: 'android', teklifOnbellek: 1, hesap: [ay(1)], bagli: 1 }, async s => { await s.js(g => { magaza.M.ag = 0; magaza.M.hesap[0].bitis += 30 * g; magaza.yaz(); }, GUN); await s.saat(T0 + 5 * GUN); await s.baslat();
  let d = await s.durum(); assert(d.hazir && d.on && !d.kilit, 'ödeyen abone kilitlendi'); assert.equal(await s.js(() => arac.plus), true); });
for (const planlar of [0, 1]) dene('bağlantı dönünce abonelik yeniden sorulur, planlar ' + (planlar ? 'önceden yüklü' : 'yeni geliyor'), { platform: 'android', teklifOnbellek: planlar, hesap: [ay(1)], bagli: 1 }, async s => { await s.js(g => { magaza.M.ag = 0; magaza.M.hesap[0].bitis += 30 * g; magaza.yaz(); }, GUN); await s.saat(T0 + 20 * GUN); await s.baslat(); assert(!(await s.durum()).on);
  await s.js(() => { magaza.M.ag = 1; magaza.yaz(); }); await s.saat(T0 + 20 * GUN + SAAT); await s.js(() => plusDeneme.don('online')); await s.bekle(200); const d = await s.durum(); assert(d.hazir && d.on && !d.kilit, 'planlar geldi, abone kilitli kaldı'); });
dene('RevenueCat yanıt vermiyor, planlar yüklendi: son bilinen abone kilitlenmez', { platform: 'android', teklifOnbellek: 1, hesap: [yil(200)], bagli: 1 }, async s => { await s.js(() => { magaza.M.rc = 0; magaza.M.onbellek = null; magaza.yaz(); }); await s.baslat(); let d = await s.durum(); assert(d.hazir && d.on && !d.kilit); assert.equal(await s.yazi('#mc-plus-s'), 'Etkin');
  await s.saat(T0 + 201 * GUN); await s.baslat(); d = await s.durum(); assert(d.kilit, 'dönem bitince son bilinen durum geçmez'); });
dene('mağaza yanıt vermeden araca "Plus yok" denmez', { hesap: [yil(200)], bagli: 1 }, async s => { assert.equal(await s.js(() => arac.plus), true); await s.js(() => { magaza.M.kurma = 1; magaza.yaz(); }); await s.baslat(); await s.js(() => plusDeneme.dil('de')); assert.equal(await s.js(() => arac.plus), true);
  assert(await s.js(() => gonderilen.length > 0 && gonderilen.every(o => !('plus' in o) || o.plus))); });
dene('ilk kurulum: araca Plus verilmez', {}, async s => { assert.equal(await s.js(() => arac.plus), false); assert(await s.js(() => gonderilen.every(o => !o.plus))); });
dene('telefon saati yanlışken biten abonelik bitmiş kalır', { hesap: [ay(1)], bagli: 1 }, async s => { await s.saat(T0 + 3 * GUN); await s.js(() => magaza.yenile()); assert((await s.durum()).kilit); await s.js(() => { magaza.M.onbellek.istek += 1; magaza.M.ag = 0; magaza.yaz(); }); await s.saat(T0 - 5 * GUN); await s.js(() => magaza.duyur()); assert((await s.durum()).kilit); });

// ---- files ----
dene('araç kodu taklitle aynı kuralı söylüyor (iki dosya okundu)', null, async () => { const swift = read('store-kit/ios/App/App/CarNav.swift'), java = read('store-kit/android/app/src/carnav/java/si/evpark/app/car/CarState.java');
  assert.match(swift, /if let v = o\["plus"\] as\? Bool/); assert.match(swift, /return until <= 0 \|\| Date\(\)\.timeIntervalSince1970 < until \+ 7 \* 86400/);
  assert.match(java, /if \(o\.has\("plus"\)\)/); assert.match(java, /return until <= 0 \|\| System\.currentTimeMillis\(\) < until \+ 7 \* 86400000L/); });
dene('Android: bankanın onayı için uygulamadan çıkan alıcının satın alması kesilmez (launchMode)', null, async () => { const m = read('store-kit/android/app/src/main/AndroidManifest.xml').match(/android:name="\.MainActivity"[\s\S]*?android:launchMode="(\w+)"/); assert(m && /^(standard|singleTop)$/.test(m[1]), m && m[1]); });
dene('yeni uyarı 13 dilde', null, async () => { const i = read('i18n.js').match(/"Couldn't confirm the payment\.[^"]*": (\[[^\]]*\])/); assert(i, 'metin yok'); const l = JSON.parse(i[1]); assert.equal(l.length, 13); assert.equal(new Set(l).size, 13); });

const sec = denemeler.filter(([ad]) => !process.env.SADECE || ad.includes(process.env.SADECE));
const sira = sec.map(([ad, ilk, is], n) => async () => { let s; try { s = ilk && await ac(ilk); await is(s); if (s && s.hatalar.length) throw Error('sayfa hatası: ' + s.hatalar[0]); return [n, 1, ad]; } catch (e) { return [n, 0, ad, String(e.message || e).split('\n').filter(Boolean).slice(0, 4).join(' ').slice(0, 260)]; } finally { await s?.context.close().catch(() => {}); } });
const sonuc = []; await Promise.all([0, 1, 2].map(async () => { for (let is; (is = sira.shift());) sonuc.push(await is()); }));
for (const [, ok, ad, neden] of sonuc.sort((a, b) => a[0] - b[0])) { ok ? gecti++ : kaldi++; console.log((ok ? 'geçti  ' : 'KALDI  ') + ad + (neden ? '\n         ' + neden : '')); }
console.log(`Toplam ${gecti + kaldi}: ${gecti} geçti, ${kaldi} kaldı`);
await browser.close(); server.close(); process.exit(kaldi ? 1 : 0);

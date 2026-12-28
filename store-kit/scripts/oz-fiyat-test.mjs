// node store-kit/scripts/oz-fiyat-test.mjs
// check-browser intercepts **/* and WebSockets before creating the page.
// All files come from the checkout. No browser request is passed through.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {open,deadline,report} from './check-browser.mjs';
import './oz-fiyat-core-test.mjs';

const host = 'http://127.0.0.1:8127';
const data = JSON.parse(readFileSync(new URL('../../data/fiyat.json', import.meta.url)));
const change = {country:'tr',network:'Trugo',type:'dc',kind:'price',confirmed:true,
  from:[11,13.98],to:[12,14.98],effective:'2026-12-20',verified:'2026-12-21',published:'2026-12-21T12:00:00Z',
  source:'https://example.invalid/test-only'};
const allow = {'access-control-allow-origin':'*'};
const mock = `<script>
window.mockPrice = {permission:'denied',listeners:{},sub:[],off:[],shared:[]};
{
 const m = mockPrice, p = Capacitor.Plugins;
 p.Share = {share:async o=>m.shared.push(o)};
 p.FirebaseMessaging = {
  addListener(k,f){m.listeners[k]=f;},
  isAvailable:async()=>({isAvailable:true}), createChannel:async()=>{},
  checkPermissions:async()=>({receive:m.permission}),
  register:async()=>{m.listeners.registered({});}, unregister:async()=>{},
  subscribeToTopic:async o=>{m.sub.push(o.topic);},unsubscribeFromTopic:async o=>{m.off.push(o.topic);}
 };
}
</script>`;
const build = (fiyat,push=1) => (flags,html) => appHtml({...flags,fiyat,push},html)
  .replace('<script src="i18n.js">',mock+'<script src="i18n.js">');

async function singleLine(page,selector,text) {
  const el=page.locator(selector);
  assert.equal(await el.innerText(),text);
  assert.ok(await el.evaluate(async node=>{
    await document.fonts.ready;
    const range=document.createRange();
    range.selectNodeContents(node);
    const rect=node.getBoundingClientRect(), ink=range.getBoundingClientRect();
    return range.getClientRects().length===1 && ink.left>=rect.left-1 && ink.right<=rect.right+1 &&
      rect.width>=44 && rect.height>=44 && rect.left>=0 && rect.right<=innerWidth;
  }),selector);
}
async function geometry(page, selector) {
  await page.evaluate(()=>document.fonts.ready);
  const result = await page.locator(selector).evaluate(root => {
    const controls = [...root.querySelectorAll('button,input,select,a')].filter(el=>el.getClientRects().length);
    const main = controls.filter(el=>el.classList.contains('primary'));
    const small = controls.filter(el=>el.getBoundingClientRect().height<43.9 || el.getBoundingClientRect().width<43.9);
    return {overflow:root.scrollWidth>root.clientWidth+1 || document.documentElement.scrollWidth>innerWidth+1,
      small:small.map(el=>el.id || el.innerText),count:main.length,
      visible:main.length===1 && main[0].getBoundingClientRect().bottom<=innerHeight+1};
  });
  assert.deepEqual(result,{overflow:false,small:[],count:1,visible:true});
}
async function sheet(page) {
  await page.evaluate(()=>{fixture.lockPlus();fixture.view('pricing');});
  await page.click('#fiyat-open');
  await page.waitForSelector('#fp-a');
}
async function close(page) {
  await page.evaluate(()=>window.evpBack());
  await page.waitForSelector('#fiyat-dialog',{state:'detached'});
}
async function scenario(browser, title, options, test) {
  const s = await open(browser,options);
  try {
    await test(s.page);
    assert.deepEqual(s.errors,[]);
    report(title,true,1);
  } finally { await deadline(s.context.close(),5000); }
}
async function checks(browser) {
  await scenario(browser,'bayrak kapalı',{build:build(0)},async p=>{
    await p.evaluate(()=>fixture.view('pricing'));
    assert.equal(await p.locator('#fiyat-open,[data-fiyat],#fiyat-dialog').count(),0);
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/fiyat'))),false);
    await p.goto(host+'/fiyat/index.html#c=tr&k=40',{waitUntil:'domcontentloaded'});
    await p.waitForURL(host+'/#pricing');
    assert.equal(await p.locator('#fp-a').count(),0);
  });
  let link;
  await scenario(browser,'araç, takip, izin, paylaşım, bildirim ve geri',{size:[360,640],build:build(1)},async p=>{
    const calls = [];
    await p.route('https://evpark-push.vardan.systems/sub',route=>{
      calls.push(route.request().postDataJSON());
      return route.fulfill({status:204,headers:allow});
    });
    await sheet(p);
    assert.equal(await p.inputValue('#fp-kwh'),'48,72');
    assert.match(await p.innerText('#fp-car'),/BMW.*%20.*%80/);
    assert.equal(await p.locator('#plus[open]').count(),0);
    await geometry(p,'#fiyat-dialog');
    await p.fill('#fp-kwh','40');
    assert.match(await p.innerText('#fp-compare'),/₺480,00 – ₺599,20/);
    await p.selectOption('#fp-a','ZES');
    assert.match(await p.innerText('#fp-price'),/12,99.*16,49/);
    assert.match(await p.innerText('#fp-price'),/17\.12\.2026.*Teyit/);
    assert.match(await p.innerText('#fp-compare'),/₺140,00/);
    assert.equal(await p.locator('.fp-change').count(),0);
    assert.equal(await p.getAttribute('#fp-price a','href'),'https://zes.net/tr/fiyatlandirma');
    await p.click('#fp-follow');
    await p.waitForFunction(()=>document.querySelector('#fp-status').textContent.includes('kapalı'));
    assert.equal(calls.length,0);
    await p.evaluate(()=>mockPrice.permission='granted');
    await p.click('#fp-follow');
    await p.waitForSelector('#fp-follow[aria-pressed=true]');
    const [topic] = await p.evaluate(()=>mockPrice.sub);
    assert.match(topic,/^pr_tr_[0-9a-f]{16}_tr$/);
    const base = topic.slice(0,-3);
    assert.deepEqual(calls[0],{s:[[base,'tr']]});
    await p.click('#fp-share');
    link = await p.evaluate(()=>mockPrice.shared[0].url);
    assert.equal(link,'https://evpark.si/fiyat/#c=tr&l=tr&t=dc&a=ZES&b=Trugo&k=40');
    await close(p);
    await p.evaluate(()=>fixture.view('mycar'));
    await p.click('#mc-push');
    await singleLine(p,'#push-list [data-px^=pr_]','Kaldır');
    await p.click('#push-c');
    await p.evaluate(()=>fixture.view('pricing'));
    await p.evaluate(b=>mockPrice.listeners.notificationActionPerformed({notification:{data:{t:'pr',b,type:'dc'}}}),base);
    await p.waitForSelector('#fp-follow[aria-pressed=true]');
    assert.equal(await p.inputValue('#fp-a'),'ZES');
    await p.click('#fp-follow');
    await p.waitForSelector('#fp-follow[aria-pressed=false]');
    assert.deepEqual(await p.evaluate(()=>mockPrice.off),[topic]);
    await close(p);
    await p.click('[data-detail="pr-code"]');
    await p.click('[data-fiyat="Trugo"]');
    await p.waitForSelector('#fp-a');
    assert.equal(await p.inputValue('#fp-a'),'Trugo');
  });
  await scenario(browser,'cihazda takip, güncelleme, AC/DC, uyumsuz kayıt',{size:[360,640],theme:'gece',build:build(1,0)},async p=>{
    await sheet(p);
    await p.click('#fp-follow');
    await p.waitForSelector('#fp-follow[aria-pressed=true]');
    assert.match(await p.innerText('#fp-status'),/Araçlar/);
    assert.deepEqual(await p.evaluate(()=>mockPrice.sub),[]);
    await close(p);
    // A change after the opt-in, not a diff of tariff snapshots.
    await p.evaluate(()=>{
      const a = JSON.parse(localStorage.getItem('evpark-fiyat'));
      a[0].since = Date.parse('2026-12-18T12:00:00Z');
      localStorage.setItem('evpark-fiyat',JSON.stringify(a));
    });
    await p.route('**/data/fiyat.json',r=>r.fulfill({headers:allow,json:{...data,changes:[change,{...change,kind:'correction',network:'ZES'}]}}));
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.fixture?.ready(false));
    await p.evaluate(()=>fixture.view('pricing'));
    await p.waitForFunction(()=>document.querySelector('#fiyat-open')?.textContent.includes('Trugo'));
    await p.click('#fiyat-open');
    await p.waitForSelector('.fp-change');
    assert.equal(await p.locator('.fp-change').count(),1);
    await p.fill('#fp-kwh','40');
    assert.match(await p.innerText('#fp-history'),/\+₺40,00/);
    await p.selectOption('#fp-type','ac');
    assert.equal(await p.locator('.fp-change').count(),0);
    await p.fill('#fp-kwh','-10');
    assert.ok(await p.isDisabled('#fp-share'));
    await p.click('#fp-follow');
    await p.waitForSelector('#fp-follow[aria-pressed=false]');
    await close(p);
    for (const l of ['de','ar','ja']) {
      await p.evaluate(l=>fixture.language(l),l);
      await sheet(p);
      assert.equal(await p.getAttribute('html','dir'),l==='ar'?'rtl':'ltr');
      await geometry(p,'#fiyat-dialog');
      await close(p);
    }
  });
  await scenario(browser,'paylaşılan sayfa, 14 dil, ülke ve geçersiz bağlantı',{kind:'site',size:[360,640]},async p=>{
    await p.route('**/store-kit/app-flags.json',r=>r.fulfill({json:{fiyat:1}}));
    await p.goto(host+'/fiyat/index.html'+new URL(link).hash,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#fp-a');
    assert.equal(await p.inputValue('#fp-a'),'ZES');
    assert.equal(await p.inputValue('#fp-b'),'Trugo');
    assert.equal(await p.inputValue('#fp-kwh'),'40');
    assert.equal(await p.locator('#fp-follow:visible').count(),0);
    assert.match(await p.innerText('#fp-compare'),/₺140,00/);
    for (const l of 'tr en de fr es it pt nl pl ru ar ko zh ja'.split(' ')) {
      await p.selectOption('#fp-lang',l);
      assert.doesNotMatch(await p.innerText('.fp'),/undefined|NaN|Invalid Date/);
      await geometry(p,'.fp-site');
      await singleLine(p,'.fp-site header a','Evpark');
    }
    await p.emulateMedia({colorScheme:'dark'});
    await p.selectOption('#fp-country','de');
    assert.match(await p.innerText('#fp-price'),/€/);
    await p.setViewportSize({width:820,height:1180});
    await geometry(p,'.fp-site');
    await p.goto(host+'/fiyat/index.html?invalid#c=tr&a=%3Cb%3Ex%3C/b%3E&k=-3',{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#fp-a');
    assert.equal(await p.inputValue('#fp-kwh'),'');
    assert.equal(await p.locator('#fp-price b').count(),0);
  });
}
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.PW_CHROMIUM || undefined,timeout:20000,
    args:['--disable-background-networking','--disable-sync','--disable-component-update','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),100000);
} catch (e) { report('fiyat',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
}

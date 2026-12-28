// node store-kit/scripts/oz-defter-test.mjs
// check-browser serves 127.0.0.1 in memory. All other origins, WebSockets,
// geolocation and purchases are intercepted. The CSV picker only sees a string.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {appHtml} from './app-html.mjs';
import {open,deadline,report} from './check-browser.mjs';
import './oz-defter-core-test.mjs';

const build = (defter,other={}) => (flags,html)=>appHtml({...flags,...other,defter},html);
const timer = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('evpark-charge')));
const rows = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('evpark-defter') || '[]'));
const close = p=>p.waitForSelector('#defter-dialog',{state:'detached'});
const total = p=>p.textContent('.df-total strong');
async function scenario(browser,name,options,test) {
  const {page:p,context,errors}=await open(browser,{size:[360,640],build:build(1),tiles:false,...options});
  try {
    p.on('request',r=>{
      if (/DefterPrivate|evpark-defter|126[.,]45.*18[.,]875|18[.,]875.*126[.,]45/.test(r.url()+(r.postData()||'')))
        errors.push('Döküm verisi isteğe eklendi');
    });
    await deadline(test(p),40000);
    assert.deepEqual(errors,[]);
    report(name,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function layout(p) {
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  const issues=await p.locator('#defter-dialog[open]').evaluate(d=>{
    const bad=[];
    for (const e of [document.documentElement,d,...d.querySelectorAll('form,.df-pair,.df-total,.df-row')])
      if (e.scrollWidth>e.clientWidth+1) bad.push(e.id||e.className||e.tagName);
    for (const e of d.querySelectorAll('button,input,select')) {
      const r=e.getBoundingClientRect();
      if (r.width<44 || r.height<44 || r.left< -1 || r.right>innerWidth+1) bad.push(e.id||e.className);
    }
    const main=d.querySelectorAll('.primary');
    if (main.length!==1 || main[0].getBoundingClientRect().bottom>innerHeight+1 ||
        main[0].getBoundingClientRect().top<0) bad.push('ana düğme');
    return bad;
  });
  assert.deepEqual(issues,[]);
}
async function start(p) {
  await p.evaluate(()=>fixture.siteOpen(fixture.pricedStation()));
  await p.fill('#si-chg-pr','2.5');
  await p.click('#si-chg-go');
  const s=await timer(p);
  assert.ok(s.t0 && s.price===2.5 && !s.t1);
  await p.clock.setFixedTime(new Date(s.t0+600000));
}
async function mockPicker(p) {
  await p.evaluate(()=>{
    window.files=[];
    Capacitor.Plugins.EvparkCsv={save:async({csv})=>{
      if (window.pickerError) throw Error('Mock picker unavailable');
      window.files.push(csv);
    }};
  });
}
async function history(p) {
  await p.evaluate(()=>fixture.view('pricing'));
  await p.click('#defter-open');
  await p.waitForSelector('#defter-period');
}
async function actual(p,kwh,cost,km='') {
  await p.fill('#defter-kwh',kwh);
  await p.fill('#defter-cost',cost);
  await p.fill('#defter-km',km);
}
async function checks(browser) {
  await scenario(browser,'kapalı bayrak, eski oturum sonu ve kaynaklar',{build:build(0)},async p=>{
    await start(p);
    await p.click('#si-chg-stop');
    await p.click('#si-chg-clr');
    assert.equal(await timer(p),null);
    assert.equal(await p.locator('#defter-open,#defter-dialog').count(),0);
    assert.equal(await p.evaluate(()=>localStorage.getItem('evpark-defter')),null);
    assert.ok(!await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/defter/'))));
  });

  await scenario(browser,'iki bitirme yolu, yeniden açılış, ücretler, Plus ve CSV',{store:'ok'},async p=>{
    await p.waitForFunction(()=>fixture.plusState.locked);
    await start(p);
    await p.click('#si-chg-stop');
    const stopped=await timer(p);
    assert.equal(stopped.t1-stopped.t0,600000);
    assert.equal(await p.locator('#defter-dialog').count(),0);
    await p.click('#si-chg-clr');
    await p.waitForSelector('#defter-estimate');
    assert.equal(await p.inputValue('#defter-place'),'away');
    assert.equal(await p.inputValue('#defter-kwh'),'');
    assert.equal(await p.inputValue('#defter-cost'),'');
    await layout(p);
    assert.equal(await p.evaluate(()=>evpBack()),1);
    await close(p);
    assert.deepEqual(await timer(p),stopped);
    assert.deepEqual(await rows(p),[]);

    await p.reload({waitUntil:'domcontentloaded',timeout:12000});
    await p.waitForFunction(()=>window.fixture?.ready() && fixture.plusState.locked);
    await mockPicker(p);
    await p.locator('#chg-b').evaluate(b=>{ b.click(); b.click(); });
    assert.match(await p.innerText('#defter-estimate'),/^Tahmin .*kWh.*₺/);
    assert.equal(await p.locator('#defter-dialog').count(),1);
    await actual(p,'-1','','0');
    await p.fill('#defter-date','2027-01-01');
    await p.click('#defter-save');
    assert.equal(await p.locator('#defter-dialog [aria-invalid=true]').count(),4);
    await p.fill('#defter-date','2026-12-22');
    await actual(p,'18,875','126,45','80,5');
    await p.evaluate(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if (k!=='evpark-defter') return write.call(this,k,v);
        Storage.prototype.setItem=write;
        throw new DOMException('Full','QuotaExceededError');
      };
    });
    await p.click('#defter-save');
    assert.match(await p.innerText('#defter-message'),/güncellenemedi/);
    assert.deepEqual(await timer(p),stopped);
    assert.deepEqual(await rows(p),[]);
    await p.locator('#defter-save').evaluate(b=>{ b.click(); b.click(); });
    assert.equal(await timer(p),null);
    const entries=await rows(p);
    assert.equal(entries.length,1);
    const r=entries[0];
    assert.deepEqual([r.kwh,r.cost,r.km,r.home,r.cur],[18.875,126.45,80.5,false,'₺']);
    assert.ok(r.estKwh>0 && r.estCost>0 && !('la' in r || 'lo' in r || 'bat' in r));
    assert.equal(await total(p),'₺126,45');
    assert.match(await p.innerText('.df-row'),/18,875 kWh[\s\S]*Ödenen tutar[\s\S]*Tahmin/);
    await layout(p);
    await p.click('#defter-add');
    assert.equal(await p.inputValue('#defter-place'),'home');
    await actual(p,'6.125','23.55','19.5');
    await p.click('#defter-save');
    assert.equal(await total(p),'₺150,00');
    const lines=await p.locator('.df-line').allTextContents();
    assert.match(lines[0],/Evde.*6,125 kWh.*₺23,55/);
    assert.match(lines[1],/Dışarıda.*18,875 kWh.*₺126,45/);
    assert.match(lines[2],/₺1,50.*100 km/);
    await p.click('#defter-add');
    await actual(p,'12','50');
    await p.fill('#defter-date','2026-11-10');
    await p.click('#defter-save');
    assert.equal(await total(p),'₺50,00');
    assert.equal(await p.locator('#plus[open]').count(),0);
    await p.selectOption('#defter-period','2026-12');
    assert.equal(await total(p),'₺150,00');

    await p.click('#defter-export');
    assert.match(await p.innerText('#plus[open] #plus-ctx'),/Yıllık analiz ve CSV/);
    assert.deepEqual(await p.evaluate(()=>window.files),[]);
    await p.click('#plus-x');
    await p.click('#defter-annual');
    assert.equal(await p.inputValue('#defter-period'),'2026-12');
    await p.click('#plus-go');
    await p.waitForSelector('#defter-period option[value="2026"]',{state:'attached'});
    assert.equal(await total(p),'₺200,00');
    assert.equal(await p.locator('.df-chart i').count(),12);
    assert.equal(await p.locator('.df-row').count(),2);
    await layout(p);
    await p.evaluate(()=>{ window.pickerError=true; });
    await p.click('#defter-export');
    assert.match(await p.innerText('#defter-message'),/CSV aktarılamadı/);
    await p.evaluate(()=>{ window.pickerError=false; });
    await p.click('#defter-export');
    const files=await p.evaluate(()=>window.files);
    assert.equal(files.length,1);
    assert.ok(files[0].startsWith('\ufeff"Şarj tarihi"'));
    assert.equal(files[0].split('\r\n').length,5);
    assert.ok(files[0].includes('"TRY","18.875","126.45"'));
    assert.doesNotMatch(files[0],/undefined|null|NaN/);
    await p.locator('.df-row').first().click();
    assert.equal(await p.inputValue('#defter-period'),'2026-12');
  });

  await scenario(browser,'mağaza yok, kaydetmeden bitirme, düzeltme ve silme',
    {store:'fail',voicePlatform:'android',theme:'gece'},async p=>{
      await p.waitForFunction(()=>fixture.plusState.error);
      await start(p);
      await p.click('#site-x');
      await p.click('#chg-b');
      assert.ok((await timer(p)).t1);
      await p.click('#chg-b');
      await p.click('#defter-skip');
      await close(p);
      assert.equal(await timer(p),null);
      assert.deepEqual(await rows(p),[]);
      await history(p);
      assert.equal(await p.locator('#defter-export,.df-total').count(),0);
      await layout(p);
      await p.click('#defter-add');
      await actual(p,'٧٫٥','0');
      await p.click('#defter-save');
      assert.equal(await total(p),'₺0,00');
      assert.match(await p.innerText('.df-total'),/7,5 kWh/);
      assert.doesNotMatch(await p.innerText('.df-total'),/Km başına/);
      await p.evaluate(()=>evpBack());
      await close(p);
      await p.reload({waitUntil:'domcontentloaded',timeout:12000});
      await p.waitForFunction(()=>window.fixture?.ready() && fixture.plusState.error);
      await mockPicker(p);
      await history(p);
      await p.click('.df-row');
      assert.equal(await p.inputValue('#defter-cost'),'0,00');
      await p.fill('#defter-cost','32');
      await p.click('#defter-delete');
      await layout(p);
      await p.evaluate(()=>evpBack());
      assert.equal(await p.inputValue('#defter-cost'),'32');
      await p.click('#defter-save');
      assert.equal(await total(p),'₺32,00');
      assert.equal((await rows(p)).length,1);
      await p.click('#defter-annual');
      assert.equal(await p.inputValue('#defter-period'),'2026');
      await p.click('#defter-export');
      assert.equal(await p.evaluate(()=>window.files.length),1);
      assert.equal(await p.locator('#plus[open]').count(),0);
      await p.evaluate(()=>evpBack());
      await p.click('.df-row');
      await p.click('#defter-delete');
      await p.click('#defter-confirm');
      assert.equal(await p.evaluate(()=>localStorage.getItem('evpark-defter')),null);
      assert.equal(await p.locator('.df-row,#defter-export').count(),0);
    });

  await scenario(browser,'14 dil, sağdan sola, döviz, gece ve dokunma alanları',
    {build:build(1,{fiyat:1,tercih:1,varis:1,tatil:1}),theme:'gece',store:'ok'},async p=>{
      await p.waitForFunction(()=>fixture.plusState.locked);
      await p.evaluate(()=>{
        const r={id:'s12',op:'<b>DefterPrivate</b>'+'x'.repeat(120),home:false,cur:'₺',
          kwh:10.5,cost:25.75,km:85,day:'2026-12-20',estKwh:10,estCost:25};
        localStorage.setItem('evpark-defter',JSON.stringify([r,{...r,id:'m15',home:true,cur:'€',op:'',cost:3}]));
      });
      for (const l of 'tr de en es fr it pt nl pl ru ar ko zh ja'.split(' ')) {
        await p.evaluate(l=>fixture.language(l),l);
        await history(p);
        assert.equal(await p.getAttribute('html','dir'),l==='ar'?'rtl':'ltr');
        assert.equal(await p.locator('.df-total').count(),2);
        assert.equal(await p.locator('.df-row b').count(),0);
        assert.match(await p.innerText('.df-row >> nth=0'),/<b>DefterPrivate<\/b>/);
        if (l!=='en') assert.doesNotMatch(await p.innerText('#defter-dialog'),/Charging history|Add a charge|Annual analysis|Amount paid/);
        await layout(p);
        await p.locator('.df-row').first().click();
        await layout(p);
        assert.equal(await p.locator('.df-name b').count(),0);
        await p.click('#defter-close');
        await p.click('#defter-close');
        await close(p);
      }
      await history(p);
      for (const [width,height] of [[390,844],[820,1180]]) {
        await p.setViewportSize({width,height});
        await layout(p);
      }
    });

  await scenario(browser,'site, bayrak yokken eski davranış ve açıkken ücretsiz kayıt',{kind:'web'},async p=>{
    assert.equal(await p.locator('#defter-open').count(),0);
    await p.addInitScript(()=>{
      window.EVP_FLAGS={defter:1};
      localStorage.setItem('evpark-lang','tr');
      location.hash='pricing';
    });
    await p.reload({waitUntil:'domcontentloaded',timeout:12000});
    await p.click('#defter-open');
    await p.click('#defter-add');
    await layout(p);
    await actual(p,'11','75','50');
    await p.click('#defter-save');
    assert.equal(await total(p),'₺75,00');
    assert.equal(await p.locator('#defter-annual,#defter-export').count(),0);
  });
}

let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı'); process.exit(1);},185000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),150000);
} catch(e) { report('defter',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

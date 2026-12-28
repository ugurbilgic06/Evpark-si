// node store-kit/scripts/oz-tarifem-test.mjs
// In-memory 127.0.0.1 only. check-browser mocks other origins, device plugins,
// map tiles and purchases, blocks service workers and closes all WebSockets.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {appHtml} from './app-html.mjs';
import {deadline,open,report} from './check-browser.mjs';
import './oz-tarifem-core-test.mjs';

const hook = 'function navStart(d)';
const build = (tarifem=1,extra={})=>(flags,html)=>appHtml({...flags,...extra,tarifem},html).replace(hook,()=>
  'window.tmTest={country:setLang,show(){'+
  'const d=ST.tr,k=d.s.length,i=d.ops.length;d.ops.push("Meter","Unknown");'+
  'const price=(d.pr??=[]).push([10,9,1,.02]);'+
  'd.s.push([39.01234,32.01234,150,3,i,"Test",2,22,0,0,price],[39.01234,32.01234,11,1,i+1,"Test",0,11]);'+
  'TAR.tr.nets.push(["Meter",6,12]);TAR.tr.links.Meter="https://rates.invalid/";'+
  'siteOpen(k,"tr");}};\n'+hook);
const stored = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('evpark-tarifem')||'[]'));
const dialog = '#tarifem-dialog';
const back = p=>p.click('#tarifem-back');
const closed = p=>p.waitForSelector(dialog,{state:'detached'});
const value = (p,id)=>p.inputValue('#tarifem-'+id);
const fill = (p,id,v)=>p.fill('#tarifem-'+id,v);
async function scenario(browser,title,options,fn) {
  const {page:p,context,errors}=await open(browser,{build:build(),size:[360,640],...options,tiles:false});
  try {
    p.on('request',r=>{
      if (/TarifemPrivate|evpark-tarifem/.test(r.url()+(r.postData()||''))) errors.push('Kart bilgisi istekte');
    });
    await deadline(fn(p),45000);
    assert.deepEqual(errors,[]);
    report(title,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function layout(p) {
  const bad=await p.locator(dialog+'[open]').evaluate(async d=>{
    await document.fonts.ready;
    const issues=[];
    for (const e of [document.documentElement,d,...d.querySelectorAll('form,.tm-pair,.tm-result,.tm-card,.tm-actions,.tm-source')])
      if (e.scrollWidth>e.clientWidth+1) issues.push(e.id||e.className||e.tagName);
    for (const e of d.querySelectorAll('button,select,input,a')) {
      const hit=e.type==='checkbox'?e.closest('label'):e, b=hit.getBoundingClientRect();
      if (b.width<44 || b.height<44 || b.left< -1 || b.right>innerWidth+1) issues.push(e.id||e.className||e.tagName);
    }
    const primary=d.querySelectorAll('.primary'), b=primary[0]?.getBoundingClientRect();
    if (primary.length!==1 || b.top<0 || b.bottom>innerHeight+1) issues.push('ana düğme');
    return issues;
  });
  assert.deepEqual(bad,[]);
}
async function tools(p) {
  await p.evaluate(()=>fixture.view('pricing'));
  await p.click('#tarifem-open');
  await p.waitForSelector('#tarifem-base');
}
async function station(p) {
  await p.evaluate(()=>tmTest.show());
  await p.locator('#si-tarifem').evaluate(b=>{b.click();b.click();});
  await p.waitForSelector('#tarifem-base');
  assert.equal(await p.locator(dialog).count(),1);
}
async function member(p,fee,rate) {
  await fill(p,'fee',fee);
  await fill(p,'rate',rate);
}
async function checks(browser) {
  await scenario(browser,'kapalı bayrak, istasyon, araçlar ve kayıtlar',{build:build(0)},async p=>{
    await p.evaluate(()=>tmTest.show());
    assert.equal(await p.locator('#si-tarifem,#tarifem-open,#tarifem-dialog').count(),0);
    assert.equal(await p.evaluate(()=>localStorage.getItem('evpark-tarifem')),null);
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/tarifem/'))),false);
    assert.equal(await p.locator('#site[open] .si-op').count(),2);
  });

  await scenario(browser,'temel hesap, istasyon, iki kart, Plus iptali ve satın alma',{store:'ok'},async p=>{
    await p.waitForFunction(()=>fixture.plusState.locked);
    await station(p);
    assert.equal(await value(p,'base'),'10');
    assert.equal(await p.locator('#tarifem-charger option').count(),3);
    assert.equal(await p.getAttribute('.tm-source a','href'),'https://rates.invalid/');
    await layout(p);
    await fill(p,'kwh','15');
    await member(p,'30','7');
    await p.click('#tarifem-calculate');
    assert.match(await p.innerText('#tarifem-answer'),/10 kWh.*üyelik daha ucuz/);
    assert.deepEqual(await p.locator('#tarifem-answer bdi').allTextContents(),['₺135,00','₺150,00']);
    assert.deepEqual(await stored(p),[]);
    assert.equal(await p.locator('#plus[open]').count(),0);
    await layout(p);
    await p.click('#tarifem-cards');
    await p.click('#tarifem-add');
    assert.equal(await value(p,'fee'),'30,00');
    assert.equal(await value(p,'rate'),'7');
    await fill(p,'name','TarifemPrivate');
    await p.locator('#tarifem-save').evaluate(b=>{b.click();b.click();});
    assert.deepEqual(await stored(p),[{name:'TarifemPrivate',cur:'₺',fee:30,rate:7}]);
    await p.click('#tarifem-add');
    await fill(p,'name','<b>Kart</b>');
    await member(p,'0','8,5');
    await p.click('#tarifem-save');
    assert.equal((await stored(p)).length,2);
    assert.equal(await p.locator('.tm-card input:checked').count(),2);
    assert.equal(await p.locator('.tm-card bdi b').count(),0);
    await layout(p);
    await p.click('#tarifem-compare');
    assert.match(await p.innerText('#plus[open] #plus-ctx'),/Şarj kartlarınızı Evpark Plus/);
    assert.equal(await p.locator('#tarifem-results').count(),0);
    await p.click('#plus-x');
    assert.equal(await p.locator('.tm-card input:checked').count(),2);
    await p.click('#tarifem-compare');
    await p.click('#plus-go');
    await p.waitForSelector('#tarifem-results');
    assert.equal(await p.locator('.tm-result').count(),3);
    assert.match(await p.innerText('.tm-result:has(.tm-month)'),/<b>Kart<\/b>[\s\S]*127,50/);
    assert.match(await p.innerText('.tm-result:has(.tm-low)'),/TarifemPrivate[\s\S]*10 kWh/);
    assert.equal(await p.locator('#tarifem-results bdi b').count(),0);
    await layout(p);
    await fill(p,'kwh','20');
    assert.equal(await p.locator('.tm-month').count(),2);
    await fill(p,'kwh','30');
    assert.match(await p.innerText('.tm-result:has(.tm-month)'),/TarifemPrivate/);
    await fill(p,'kwh','');
    assert.equal(await p.locator('.tm-month').count(),0);
    assert.match(await p.locator('.tm-result').first().innerText(),/TarifemPrivate/);
    await p.selectOption('#tarifem-charger','1');
    assert.equal(await value(p,'base'),'6');
    assert.equal(await p.locator('.tm-card input:checked,#tarifem-results').count(),0);
    await p.selectOption('#tarifem-charger','2');
    assert.equal(await value(p,'base'),'');
    assert.equal(await p.locator('.tm-source a').count(),0);
    await p.click('#tarifem-compare');
    assert.match(await p.innerText('#tarifem-message'),/kartları seçin/);
    for (const box of await p.locator('.tm-card input').all()) await box.check();
    await p.click('#tarifem-compare');
    assert.equal(await p.locator('.tm-result').count(),2);
    assert.equal(await p.locator('.tm-threshold').count(),0);
    assert.match(await p.innerText('#tarifem-results'),/Başa baş/);
    await fill(p,'base','5');
    assert.equal(await p.locator('.tm-threshold').count(),2);
    assert.match(await p.innerText('.tm-result:has(.tm-low)'),/Üyeliksiz/);
    await p.click('#tarifem-done');
    await closed(p);
    assert.ok(await p.isVisible('#site[open]'));
  });

  await scenario(browser,'mağaza kapalı, yeniden açılış, hatalı giriş, kayıt hatası ve silme',
    {store:'fail',voicePlatform:'android',theme:'gece'},async p=>{
      await p.waitForFunction(()=>fixture.plusState.error);
      await tools(p);
      await fill(p,'kwh','-1');
      await member(p,'2,333','1e2');
      await p.click('#tarifem-calculate');
      assert.equal(await p.locator(dialog+' [aria-invalid=true]').count(),4);
      await fill(p,'kwh','');
      await fill(p,'base','0,50');
      await member(p,'٠','٠٫٥');
      await p.click('#tarifem-calculate');
      assert.match(await p.innerText('#tarifem-answer'),/tutar aynı/);
      await fill(p,'rate','0.60');
      assert.equal(await p.textContent('#tarifem-answer'),'');
      await p.click('#tarifem-calculate');
      assert.match(await p.innerText('#tarifem-answer'),/tasarruf sağlamıyor/);
      await fill(p,'rate','0,4');
      await p.click('#tarifem-calculate');
      assert.match(await p.innerText('#tarifem-answer'),/İlk kWh/);
      await p.click('#tarifem-cards');
      await p.click('#tarifem-add');
      await fill(p,'name','TarifemPrivate');
      await p.evaluate(()=>{
        const save=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v) {
          if (k!=='evpark-tarifem') return save.call(this,k,v);
          Storage.prototype.setItem=save;
          throw new DOMException('Full','QuotaExceededError');
        };
      });
      await p.click('#tarifem-save');
      assert.match(await p.innerText('#tarifem-message'),/güncellenemedi/);
      assert.deepEqual(await stored(p),[]);
      await p.click('#tarifem-save');
      await p.reload({waitUntil:'domcontentloaded',timeout:12000});
      await p.waitForFunction(()=>window.fixture?.ready() && fixture.plusState.error);
      await tools(p);
      assert.equal(await value(p,'base'),'');
      await fill(p,'base','0,50');
      await p.click('#tarifem-cards');
      assert.equal(await p.locator('.tm-card').count(),1);
      assert.equal(await p.locator('.tm-card input:checked').count(),0);
      await p.click('.tm-card button');
      await fill(p,'fee','10');
      await p.click('#tarifem-delete');
      await layout(p);
      assert.equal(await p.evaluate(()=>evpBack()),1);
      assert.equal(await value(p,'fee'),'10');
      await p.click('#tarifem-save');
      await p.click('#tarifem-compare');
      assert.match(await p.innerText('.tm-threshold'),/100 kWh/);
      assert.equal(await p.locator('#plus[open]').count(),0);
      await p.evaluate(()=>evpBack());
      await p.click('.tm-card button');
      await p.click('#tarifem-delete');
      await p.click('#tarifem-confirm');
      assert.equal(await p.evaluate(()=>localStorage.getItem('evpark-tarifem')),null);
      await p.evaluate(()=>evpBack());
      await p.evaluate(()=>evpBack());
      await closed(p);
    });

  await scenario(browser,'14 dil, sağdan sola, dokunma alanları, uzun ad ve para birimi',
    {build:build(1,{defter:1,tatil:1,fiyat:1,varis:1,tercih:1,bosalinca:1}),theme:'gece'},async p=>{
      await p.evaluate(()=>{
        const card={name:'TarifemPrivate'+'X'.repeat(34),cur:'₺',fee:9.99,rate:.2083};
        localStorage.setItem('evpark-tarifem',JSON.stringify([card,{...card,cur:'€',name:'Euro'}]));
      });
      for (const lang of 'en tr de es fr it pt nl pl ru ar ko zh ja'.split(' ')) {
        await p.evaluate(l=>fixture.language(l),lang);
        await tools(p);
        assert.equal(await p.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
        if (lang!=='en') assert.doesNotMatch(await p.innerText(dialog),/Calculate|Monthly fee|My tariffs|My cards/);
        await fill(p,'base','0.8');
        await fill(p,'kwh','90');
        await member(p,'9,99','0.2083');
        await p.click('#tarifem-calculate');
        await layout(p);
        await p.click('#tarifem-cards');
        assert.equal(await p.locator('.tm-card').count(),1);
        await layout(p);
        await p.click('.tm-card button');
        await layout(p);
        await back(p);
        await p.check('.tm-card input');
        await p.click('#tarifem-compare');
        assert.match(await p.innerText('#tarifem-results'),/TarifemPrivate/);
        if (lang!=='en') assert.doesNotMatch(await p.innerText(dialog),/Lowest|Without membership|Cheaper above/);
        await layout(p);
        await p.click('#tarifem-done');
        await closed(p);
      }
      await p.evaluate(()=>tmTest.country('de'));
      await tools(p);
      await fill(p,'base','0,54');
      await p.click('#tarifem-cards');
      assert.equal(await p.locator('.tm-card').count(),1);
      assert.match(await p.innerText('.tm-card'),/Euro[\s\S]*0,2083\s*€/);
      for (const [width,height] of [[390,844],[820,1180]]) {
        await p.setViewportSize({width,height});
        await layout(p);
      }
    });

  await scenario(browser,'site, bayrak yok ve açıkken ücretsiz hesap',{kind:'web'},async p=>{
    assert.equal(await p.locator('#tarifem-open').count(),0);
    await p.addInitScript(()=>{
      window.EVP_FLAGS={tarifem:1};
      localStorage.setItem('evpark-lang','tr');
      location.hash='pricing';
    });
    await p.reload({waitUntil:'domcontentloaded',timeout:12000});
    await p.click('#tarifem-open');
    await fill(p,'base','12.50');
    await member(p,'50','10');
    await p.click('#tarifem-calculate');
    assert.match(await p.innerText('#tarifem-answer'),/20 kWh/);
    assert.equal(await p.locator('#tarifem-cards,#tarifem-compare,#plus').count(),0);
    assert.equal(await p.evaluate(()=>localStorage.getItem('evpark-tarifem')),null);
    await layout(p);
  });
}

let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},190000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),150000);
} catch(e) { report('tarifem',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

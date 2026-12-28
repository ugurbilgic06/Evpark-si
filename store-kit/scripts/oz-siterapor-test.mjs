// node store-kit/scripts/oz-siterapor-test.mjs
// check-browser serves the checkout in memory on 127.0.0.1. No tile
// passthrough, service workers, actual purchase, file picker or print job.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {appHtml} from './app-html.mjs';
import {deadline,open,report} from './check-browser.mjs';
import {together} from './oz-siterapor-core-test.mjs';

const build = extra=>(flags,html)=>appHtml({...flags,...extra},html);
const id = k=>'#siterapor-'+k;
const dialog = id('dialog'), preview = id('preview'), paper = id('paper');
const closed = p=>p.waitForSelector(dialog,{state:'detached'});
const fill = (p,k,value)=>p.fill(id(k),String(value));
async function scenario(browser,label,options,steps) {
  const {page:p,context,errors}=await open(browser,{size:[360,640],build:build(together),...options,tiles:false});
  try {
    p.on('request',req=>{
      if (/6(?:[.,]|%2C)7429|siterapor-(?:rate|capacity)|evpark-site\.pdf/i.test(req.url()+(req.postData()||'')))
        errors.push('Rapora ait veri istekte');
    });
    await deadline(steps(p),60000);
    assert.deepEqual(errors,[]);
    report(label,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function layout(p) {
  const bad=await p.locator(dialog+'[open]').evaluate(async d=>{
    await document.fonts.ready;
    const issues=[];
    for (const e of [document.documentElement,d,...d.querySelectorAll('.cm-top,.cm-list,.sr-fields,.cm-comp,.sr-page,dl,dd')])
      if (e.scrollWidth>e.clientWidth+1) issues.push(e.id||e.className||e.tagName);
    for (const e of d.querySelectorAll('button,input,select')) {
      if (e.hidden) continue;
      const b=e.getBoundingClientRect();
      if (b.width<44 || b.height<44 || b.left< -1 || b.right>innerWidth+1) issues.push(e.id||e.tagName);
    }
    const main=d.querySelectorAll('.cm-pri'), b=main[0]?.getBoundingClientRect();
    if (main.length!==1 || b.top<0 || b.bottom>innerHeight+1) issues.push('ana düğme');
    if (d.querySelector('a, .card, .plus, .inv-buy')) issues.push('bağlantı veya iç kart');
    return issues;
  });
  assert.deepEqual(bad,[]);
}
async function tools(p) {
  await p.evaluate(()=>fixture.view('pricing'));
  const launch=await p.waitForSelector('#pricing .ev-shortcuts #siterapor-open');
  const box=await launch.boundingBox();
  assert.ok(box.width>=44 && box.height>=44);
  await p.locator(id('open')).evaluate(b=>{b.click(); b.click();});
  await p.waitForSelector(id('form'));
  assert.equal(await p.locator(dialog).count(),1);
}
async function enter(p,rate='3') {
  for (const [key,value] of Object.entries({flats:40,cars:12,night:'33,5',capacity:'55.50',rate})) await fill(p,key,value);
  await p.click(id('calculate'));
  await p.waitForSelector(preview);
}
async function saved(p) {
  assert.equal(await p.evaluate(()=>[localStorage,sessionStorage].some(store=>
    Object.entries(store).some(([k,v])=>/siterapor|6[.,]7429|evpark-site\.pdf/.test(k+v)))),false);
  assert.equal(await p.locator('#plus[open]').count(),0);
}
async function onePage(p) {
  await p.emulateMedia({media:'print'});
  try {
    assert.deepEqual(await p.evaluate(()=>Array.from(document.body.children)
      .filter(e=>e.getClientRects().length).map(e=>e.id)),['siterapor-paper']);
    assert.equal(await p.locator(paper+' :is(button,input,a,select)').count(),0);
    const pdf=await deadline(p.pdf({format:'A4',preferCSSPageSize:true,displayHeaderFooter:false}));
    assert.equal(pdf.toString('ascii',0,5),'%PDF-');
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1);
  } finally { await p.emulateMedia({media:'screen'}); }
}

async function checks(browser) {
  await scenario(browser,'uygulama kapalı bayrak, önceki araçlar ve rota',
    {build:build({...together,siterapor:0})},async p=>{
      await p.evaluate(()=>fixture.view('pricing'));
      assert.equal(await p.locator('[id^="siterapor-"]').count(),0);
      assert.equal(await p.locator('#pricing #tarifem-open,#pricing #defter-open').count(),2);
      assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/siterapor/'))),false);
      await saved(p);
    });

  await scenario(browser,'site, bayraksız ve açık, A4, işaretler ve geri dönüş',{kind:'web'},async p=>{
    assert.equal(await p.locator(id('open')).count(),0);
    await p.addInitScript(()=>{
      window.EVP_FLAGS={siterapor:1};
      localStorage.setItem('evpark-lang','tr');
      location.hash='pricing';
      window.printCount=0;
      window.print=()=>{printCount++;};
    });
    await p.reload({waitUntil:'domcontentloaded',timeout:12000});
    await p.click(id('open'));
    await layout(p);
    await enter(p);
    await layout(p);
    assert.match(await p.innerText(preview),/Ön fizibilitedir, mühendislik onayı değildir/);
    assert.deepEqual(await p.locator(preview+' .sr-results dd').allTextContents(),
      ['2','22 kW','55,5 kW','0 kW','87,48 kWh · ₺262,44']);
    assert.equal(await p.locator(preview+' input[type=checkbox]').count(),4);
    await p.locator(preview+' input').first().check();
    assert.equal(await p.isVisible(paper),false);
    assert.match(await p.textContent(paper),/\[x\] Kat malikleri.*Elektrik projesi.*Dağıtım şirketi.*ilgili idare.*10\.12\.2026.*33456.*12111/);
    await p.click(id('print'));
    assert.equal(await p.evaluate(()=>printCount),1);
    await onePage(p);
    await p.keyboard.press('Escape');
    await p.waitForSelector(id('form'));
    assert.equal(await p.locator(paper).count(),0);
    assert.equal(await p.locator('html.siterapor-print').count(),0);
    assert.equal(await p.inputValue(id('night')),'33,5');
    await fill(p,'capacity','55,49');
    await p.click(id('calculate'));
    assert.match(await p.textContent(preview),/Kapasite yetersiz.*0,01 kW/);
    await p.click(id('back'));
    await p.selectOption(id('power'),'7.4');
    for (const [key,value] of Object.entries({capacity:'17,25',cars:1,night:0})) await fill(p,key,value);
    await p.click(id('calculate'));
    await layout(p);
    for (const where of [preview,paper]) {
      const text=await p.textContent(where);
      assert.match(text,/Her fazın akım sınırını elektrikçi doğrulamalı.*Kalan toplam güç9,85 kW/);
      assert.doesNotMatch(text,/Kapasite yeterli/);
    }
    await onePage(p);
    await p.click(id('close'));
    await closed(p);
    assert.equal(await p.locator(paper).count(),0);
    for (const lang of ['de','ar','ja']) {
      await p.selectOption('#lang',lang);
      await p.click(id('open'));
      await enter(p);
      await layout(p);
      await onePage(p);
      await p.click(id('close'));
      await closed(p);
    }
    await saved(p);
  });

  await scenario(browser,'Android, tek başına açık, giriş sınırları ve PDF hatası',
    {voicePlatform:'android',build:build({siterapor:1,bq:0,comm:0})},async p=>{
      await p.evaluate(()=>{
        fixture.lockPlus();
        Capacitor.Plugins.EvparkCsv={saveReport:async()=>{throw Error('picker');}};
      });
      await tools(p);
      assert.equal(await p.inputValue(id('power')),'11');
      assert.equal(await p.inputValue(id('energy')),'9');
      assert.equal(await p.inputValue(id('rate')),'');
      await fill(p,'flats',0);
      await fill(p,'cars','1.2');
      await fill(p,'capacity','<img src=x>');
      await fill(p,'night',-1);
      await fill(p,'rate','1e3');
      await p.click(id('calculate'));
      assert.equal(await p.locator(dialog+' [aria-invalid=true]').count(),5);
      assert.equal(await p.locator(dialog+' img,'+preview+','+paper).count(),0);
      await p.selectOption(id('power'),'3.7');
      for (const [key,value] of Object.entries({flats:10,cars:'٤',capacity:'٧٫٤',night:0,energy:28,rate:'6,7429'}))
        await fill(p,key,value);
      await p.click(id('calculate'));
      assert.match(await p.textContent(id('message')),/27,40 kWh/);
      await fill(p,'energy','٩');
      await p.click(id('calculate'));
      await layout(p);
      assert.match(await p.textContent(preview),/Her fazın akım sınırını elektrikçi doğrulamalı.*Kalan toplam güç0 kW/);
      assert.doesNotMatch(await p.textContent(preview),/Kapasite yeterli/);
      await p.click(id('print'));
      await p.waitForSelector(id('message'));
      assert.match(await p.textContent(id('message')),/aktarılamadı/);
      assert.ok(await p.isEnabled(id('print')));
      assert.equal(await p.evaluate(()=>evpBack()),1);
      assert.equal(await p.inputValue(id('rate')),'6,7429');
      assert.equal(await p.evaluate(()=>evpBack()),1);
      await closed(p);
      await tools(p);
      assert.equal(await p.inputValue(id('rate')),'');
      await saved(p);
    });

  await scenario(browser,'iOS, diğer özelliklerle 14 dil, koyu tema, PDF ve ücretsiz erişim',
    {theme:'gece',store:'ok'},async p=>{
      await p.waitForFunction(()=>fixture.plusState.locked);
      await p.evaluate(()=>{
        window.files=[];
        Capacitor.Plugins.EvparkCsv={saveReport:async file=>{files.push(file);}};
      });
      const langs='en tr de es fr it pt nl pl ru ar ko zh ja'.split(' ');
      for (const [i,lang] of langs.entries()) {
        await p.evaluate(l=>fixture.language(l),lang);
        await tools(p);
        await layout(p);
        assert.equal(await p.locator('#rt [id^="siterapor-"]').count(),0);
        if (lang!=='en') assert.doesNotMatch(await p.innerText(dialog),/Residential charging|Show report|Building capacity/);
        await enter(p,'6.7429');
        await layout(p);
        if (lang!=='en') assert.doesNotMatch(await p.innerText(dialog),/Recommended charge|Permit checklist|Save PDF/);
        await p.locator(preview+' input').nth(2).check();
        await p.click(id('print'));
        const file=await p.evaluate(()=>files.at(-1));
        assert.equal(await p.evaluate(()=>files.length),i+1);
        assert.equal(file.title,await p.textContent(id('title')));
        assert.equal(file.rtl,lang==='ar');
        assert.ok(file.text.startsWith(await p.textContent(preview+' .sr-notice')));
        assert.match(file.text,/\[x\][\s\S]*10\.12\.2026.*33456.*12111/);
        assert.doesNotMatch(file.text,/Plus|\bhttps?\/|undefined|NaN/);
        if (lang==='ar') {
          assert.equal(await p.getAttribute('html','dir'),'rtl');
          for (const [width,height] of [[390,844],[820,1180],[360,640]]) {
            await p.setViewportSize({width,height});
            await layout(p);
          }
        }
        await p.click(id('close'));
        await closed(p);
        await saved(p);
      }
    });
}

let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},195000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--disable-features=MediaRouter','--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),155000);
} catch(e) { report('siterapor',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

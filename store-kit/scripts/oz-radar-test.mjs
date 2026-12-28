// node store-kit/scripts/oz-radar-test.mjs
// check-browser serves the checkout in memory on 127.0.0.1. All requests,
// including maps, purchases and WebSockets, are intercepted before navigation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {open,report,deadline} from './check-browser.mjs';
import {appHtml} from './app-html.mjs';
import {au,tr,parallel,key,car,morning,road,together} from './oz-radar-core-test.mjs';

const home='http://127.0.0.1:8127/';
const site=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const headers={'access-control-allow-origin':'*'};
const summary='#rt-al .ev-fast a[data-n="Goulburn"] + .rt-radar';
const mockReports='https://evpark-report.vardan.systems/r?c=au';
const now=Date.parse(morning)/60000;
function inject(html){
  return html.replace('function navStart(d)',()=>`
    window.radarTest={
      ready:()=>!!(ST.tr && TAR.tr && myCar),
      trip(country,locked){
        const australia=country==='au';
        if (country==='parallel'){
          ST.tr={...${JSON.stringify(parallel)},n:${parallel.s.length}};
          delete REP.tr;
        }
        ST.au={...${JSON.stringify(au)},n:${au.s.length}};
        myCar=${JSON.stringify(car)}; wx=sample(); $('car-start').value=80;
        PLUS.ready=true; PLUS.on=!locked;
        routeTo(australia ? {me:[-33.87,151.21],n:'Melbourne',la:-37.81,lo:144.96,from:'Sydney'} :
          {me:[40,29],n:'Son',la:40,lo:32.75,from:'Başlangıç'});
      },
      restrict(on){ stationFilter=on ? stationRule({ops:['North']}) : null; rtAgain(); },
      hasTimes:()=>REP.tr?.m['40.0000,30.8000']?.queueTimes?.length===2,
      label:k=>Tf(k)
    };
    function navStart(d)`).replace('ST[l] = j && j.s',()=>`
      if (l==='tr') Object.assign(j,${JSON.stringify(tr)},{n:${tr.s.length}});
      ST[l] = j && j.s`);
}
const build=options=>(flags,html)=>inject(appHtml({...flags,rwx:0,radar:1,...options},html));
async function scenario(browser,name,options,test){
  const {page,context,net,errors}=await open(browser,{size:[360,640],build:build(),...options,tiles:false});
  try {
    await page.clock.setFixedTime(new Date(morning));
    net.routeReply=points=>points[0][1]<0 ? road() : road(points);
    await deadline(test(page,net),30000);
    assert.deepEqual(errors,[]);
    report(name,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function trip(p,country='au',locked=true){
  await p.evaluate(([c,l])=>radarTest.trip(c,l),[country,locked]);
  await p.waitForFunction(()=>fixture.plan?.fast?.length>0);
}
async function layout(p){
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  assert.deepEqual(await p.evaluate(()=>{
    const bad=[];
    for (const el of [document.documentElement,...document.querySelectorAll(
      '#rt,.ev-plan-scroll,#rt-al,.ev-fast,.rt-radar,.rt-radar summary,.rt-radar[open] *')]){
      if (el.clientWidth && el.scrollWidth>el.clientWidth+1) bad.push('width '+(el.id||el.className||el.tagName));
      if (el.matches('summary,button') && el.getClientRects().length){
        const r=el.getBoundingClientRect();
        if (r.width<44 || r.height<44) bad.push('target '+el.tagName);
      }
    }
    if (document.querySelector('.ev-plan-scroll')){
      const r=document.querySelector('#rt-go').getBoundingClientRect();
      if (r.top<0 || r.bottom>innerHeight+1) bad.push('rt-go');
    }
    return bad;
  }),[]);
}
async function checks(browser){
  await scenario(browser,'bayrak kapalı, rota ve Plus korunuyor',{build:build({radar:0})},async p=>{
    await trip(p);
    assert.equal(await p.locator('.rt-radar').count(),0);
    assert.equal(await p.locator('#rt-plus').count(),1);
    assert.ok(await p.locator('.ev-fast a').count());
  });
  for (const theme of ['gun','gece']) await scenario(browser,'Hume, yedi özellik ve Plus / '+theme,
    {theme,build:build(together)},async(p,net)=>{
      const calls=[];
      await p.route(mockReports,r=>{
        calls.push([r.request().method(),r.request().url()]);
        return r.fulfill({headers,json:{now,s:[[key,'queue',2,now-60],[key,'broken',4,now-1440],[key,'ok',2,now]]}});
      });
      await trip(p);
      const card=p.locator(summary);
      await p.waitForFunction(sel=>document.querySelector(sel)?.textContent.includes('sıra bildirimi 2'),summary);
      assert.deepEqual(calls,[['GET',mockReports]]);
      assert.equal(await p.locator('#rt-plus').count(),1);
      assert.equal(await p.locator('#rt .ev-suggestion,#rt .rt-exp,#rt .rt-plan,#rt > .rt-radar').count(),0);
      assert.equal(await p.locator('#rt .rt-radar').count(),await p.locator('.ev-fast a').count());
      assert.match(await card.locator('summary').innerText(),/Tahmin · Sıra riski yüksek · Varış 26 Mar/);
      assert.match(await p.locator('.ev-fast').textContent(),/Hume · VIC · Resmî tatil · Okul tatili/);
      await layout(p);
      await p.click('#rt .ev-fast-key');
      await card.locator('summary').click();
      assert.match(await card.innerText(),/NSW · Resmî tatil · DC soket sayısı: 2/);
      assert.match(await card.innerText(),/sıra bildirimi 2 · arıza bildirimi 0/);
      assert.match(await card.innerText(),/Tahmin · Önerilen çıkış/);
      assert.match(await card.innerText(),/Canlı doluluk verisi yok/);
      assert.doesNotMatch(await card.innerText(),/\d+\s*(dk|min)\b|undefined|NaN/);
      const backup=card.locator('.rt-backup');
      assert.match(await backup.innerText(),/<b>East<\/b>.*önce.*Tahmin.*sapması 1,1 km/);
      assert.equal(await backup.locator('b').count(),0);
      await layout(p);
      await backup.click();
      await p.waitForSelector('#site[open]');
      assert.equal(await p.textContent('#si-name'),'<b>East</b>');
      await p.evaluate(()=>document.getElementById('site').close());
      await p.evaluate(()=>radarTest.restrict(true));
      assert.equal(await card.locator('.rt-backup').count(),0);
      await p.evaluate(()=>radarTest.restrict(false));
      for (const language of ['de','ar','ja']){
        await p.evaluate(l=>fixture.language(l),language);
        assert.equal(await p.getAttribute('html','dir'),language==='ar'?'rtl':'ltr');
        await card.locator('summary').click();
        const forecast=await p.evaluate(()=>radarTest.label('Forecast'));
        assert.ok((await card.innerText()).includes(forecast));
        assert.doesNotMatch(await card.innerText(),/queue risk|Önerilen çıkış|straight line/);
        await layout(p);
      }
      assert.equal(net.routes.length,1);
      assert.equal(net.detours.length,0);
    });
  await scenario(browser,'çevrimdışı 24 saat ve aynı kilometrede ayrı tesisler',{build:build(together)},async p=>{
    const start=Date.parse('2027-02-17T01:30Z'), m=start/60000, id='40.0000,30.8000';
    const times=[m-1380,m-60], calls=[];
    const summaryURL='https://evpark-report.vardan.systems/r?c=tr';
    const detailURL='https://evpark-push.vardan.systems/radar?c=tr';
    await p.clock.setFixedTime(new Date(start));
    for (const url of [summaryURL,detailURL]) await p.route(url,r=>{
      calls.push(r.request().url());
      return r.fulfill({headers,json:url===detailURL ? {s:[[id,'queue',times]]} : {now:m,s:[[id,'queue',2,m-60]]}});
    });
    await trip(p,'parallel');
    await p.waitForFunction(()=>radarTest.hasTimes());
    assert.deepEqual(calls,[summaryURL,detailURL]);
    await p.click('#rt .ev-fast-key');
    const card=p.locator('#rt-al .ev-fast a[data-n="Mola"] + .rt-radar');
    assert.match(await card.textContent(),/Sıra riski yüksek.*sıra bildirimi 2/);
    await p.evaluate(()=>{
      const original=window.fetch;
      window.fetch=(url,opts)=>/^https:\/\/evpark-(report|push)\./.test(url)
        ? Promise.reject(Error('offline')) : original(url,opts);
    });
    await p.clock.setFixedTime(new Date(start+7200000));
    await card.locator('summary').click();
    await p.waitForFunction(()=>document.querySelector('.ev-fast .rt-radar[open]')?.textContent.includes('sıra bildirimi 1'));
    assert.match(await card.locator('summary').innerText(),/Sıra riski orta · Varış .*08:/);
    assert.match(await card.locator('.rt-backup').innerText(),/Çınar · 120 kW · Rotada aynı kilometrede.*sapması 667 m/);
    assert.doesNotMatch(await card.innerText(),/sıra bildirimi 2|0 m (önce|sonra)|Yakında başka hızlı/);
    await layout(p);
    await card.locator('.rt-backup').click();
    await p.waitForSelector('#site[open]');
    assert.equal(await p.textContent('#si-name'),'Çınar');
  });
  await scenario(browser,'tatil seçimi, şarj planı ve raporsuz tahmin',
    {size:[390,844],build:build({tatil:1,rep:0,varis:1})},async(p,net)=>{
      await p.clock.setFixedTime(new Date('2027-03-01T05:00Z'));
      await trip(p,'tr',false);
      const toggle=p.locator('#rt-holiday input');
      assert.equal(await toggle.isChecked(),false);
      await toggle.click();
      const plan=p.locator('#rt .ev-line .rt-radar').first();
      await plan.locator('summary').click();
      assert.match(await plan.innerText(),/Varış 5 Mar/);
      assert.match(await plan.innerText(),/Ramazan Bayramı/);
      assert.equal(await p.locator('.rt-radar[data-reports]').count(),0);
      assert.ok(await p.locator('.ev-line .rt-wait').count());
      assert.equal(await p.inputValue('#rt-target'),'20');
      await layout(p);
      await toggle.click();
      assert.doesNotMatch(await plan.textContent(),/Ramazan Bayramı/);
      assert.equal(net.routes.length,1);
    });
  await scenario(browser,'geç gelen rapor yeni rotayı değiştirmez',{size:[820,1180]},async p=>{
    const hold=Promise.withResolvers(), sent=Promise.withResolvers(), done=Promise.withResolvers();
    await p.route(mockReports,async r=>{
      sent.resolve();
      await hold.promise;
      await r.fulfill({headers,json:{now,s:[[key,'broken',9,now-1]]}});
      done.resolve();
    });
    try {
      await trip(p);
      await deadline(sent.promise,5000);
      assert.match(await p.locator(summary).textContent(),/Sıra riski orta/);
      await trip(p,'tr');
      hold.resolve();
      await deadline(done.promise,5000);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      assert.equal(await p.locator(summary).count(),0);
      assert.doesNotMatch(await p.locator('#rt-al').textContent(),/arıza bildirimi 9|Hume/);
      await layout(p);
      await p.evaluate(()=>fixture.rtClear());
      assert.equal(await p.locator('#rt .rt-radar').count(),0);
    } finally {hold.resolve();}
  });
  await scenario(browser,'site, kapalı ve yalnız radar açık',{kind:'web'},async p=>{
    await p.route(home,r=>r.fulfill({body:inject(site),contentType:'text/html; charset=utf-8'}));
    await p.route('https://router.project-osrm.org/**',r=>r.fulfill({headers,json:road()}));
    await p.addInitScript(()=>{
      localStorage.setItem('evpark-lang','tr');
      localStorage.setItem('evpark-car','BMW|i5 eDrive40|2025');
    });
    for (const on of [false,true]){
      if (on) await p.addInitScript(()=>{ window.EVP_FLAGS={radar:1}; });
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.radarTest?.ready());
      await p.evaluate(()=>radarTest.trip('au',false));
      await p.waitForFunction(()=>document.querySelector('#rt-m').textContent.includes('km'));
      if (on){
        const first=p.locator('#rt-al .rt-radar').first();
        await first.locator('summary').click();
        assert.match(await first.innerText(),/Tahmin.*Sıra riski/);
        await layout(p);
      } else assert.equal(await p.locator('.rt-radar').count(),0);
      assert.equal(await p.locator('#rt-plus,.rt-plan,.rt-exp').count(),0);
    }
  });
}
let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},200000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM || undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--disable-features=MediaRouter','--enable-unsafe-swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),165000);
} catch(e){ report('radar',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

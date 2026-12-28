// node store-kit/scripts/oz-kiyas-test.mjs
// check-browser serves the checkout on an in-memory 127.0.0.1 origin.
// All routes, store calls, external resources and WebSockets are mocked or blocked.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {open,deadline,report,response} from './check-browser.mjs';
import {stations,prices} from './oz-kiyas-core-test.mjs';
import {key as cardKey} from '../../tarifem/core.js';

const host='http://127.0.0.1:8127/';
const site=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const fast='#rt-kiyas [data-plan="fast"]', cheap='#rt-kiyas [data-plan="cheap"]';
function inject(source){
  return source.replace('ST[l] = j && j.s',()=>`if(l==='tr'){
    Object.assign(j,${JSON.stringify(stations)}); j.n=j.s.length;
  } ST[l] = j && j.s`).replace('function navStart(d)',()=>`
    window.kiyasTest={
      ready:()=>!!(ST.tr && TAR.tr && myCar && stShown==='tr'),
      car(){ myCar=['Test',60,400,'wltp',180,11]; wx=sample(); $('car-start').value=80; },
      route(){
        this.car(); TAR.tr=${JSON.stringify(prices)};
        routeTo({me:[40,29],la:40,lo:33.5,n:'Son',from:'Başlangıç'});
      },
      missing(on){ TAR.tr.nets[0][2]=on?0:16; rtAgain(); },
      refresh(){ this.car(); rtAgain(); }
    };
    function navStart(d)`);
}
const build=(options={})=>(flags,source)=>inject(appHtml({...flags,kiyas:1,rwx:0,rep:0,...options},source));
async function scenario(browser,name,options,test){
  const {context,page,errors,net}=await open(browser,{size:[360,640],build:build(),...options,tiles:false});
  try{
    await deadline(test(page,net),35000);
    assert.deepEqual(errors,[]);
    report(name,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function trip(page){
  await page.evaluate(()=>kiyasTest.route());
  await page.waitForFunction(()=>fixture.plan?.fast?.length===3);
}
async function layout(page){
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const issues=await page.evaluate(()=>{
    const bad=[];
    const root=document.querySelector('#rt-kiyas');
    if (!root) return ['missing'];
    for (const e of [document.documentElement,...document.querySelectorAll('#rt,.ev-plan-scroll,#rt-al,#rt-kiyas,#rt-kiyas .rt-ways,#rt-kiyas .rt-ways>*')]){
      if (e.clientWidth && e.scrollWidth>e.clientWidth+1) bad.push(e.id||e.className||e.tagName);
    }
    const cols=root.querySelector('.rt-ways').children;
    if (cols.length===2){
      const [a,b]=Array.from(cols,e=>e.getBoundingClientRect());
      if (Math.abs(a.top-b.top)>1 || (a.left<b.left)!==(document.dir!=='rtl')) bad.push('columns');
    }
    for (const e of root.querySelectorAll('button,select')){
      const r=e.getBoundingClientRect();
      if (r.height<44 || r.width<44) bad.push(e.id||e.dataset.plan);
    }
    const go=document.querySelector('#rt-go').getBoundingClientRect();
    if (document.querySelector('.ev-plan-scroll') && (go.top<0 || go.bottom>innerHeight+1)) bad.push('navigation');
    return bad;
  });
  assert.deepEqual(issues,[]);
}
async function itinerary(page){
  await layout(page);
  const issues=await page.evaluate(()=>{
    const bad=[], scroll=document.querySelector('.ev-plan-scroll');
    const box=scroll.getBoundingClientRect();
    if (scroll.clientHeight<(innerHeight<=690?200:260)) bad.push('orta bölüm '+scroll.clientHeight);
    for (const id of ['#rt-arrival','#pref-route','#rt-kiyas .rt-ways']){
      const row=scroll.querySelector(id);
      if (!row) {bad.push(id);continue;}
      const before=row.getBoundingClientRect();
      scroll.scrollTop+=before.top-box.top-(box.height-before.height)/2;
      const r=row.getBoundingClientRect();
      if (r.top<box.top-1 || r.bottom>box.bottom+1 || r.height<44 || row.scrollWidth>row.clientWidth+1) bad.push(id);
      const go=document.querySelector('#rt-go'), g=go.getBoundingClientRect();
      if (g.bottom>document.querySelector('nav.tabs').getBoundingClientRect().top+1 ||
        !go.contains(document.elementFromPoint(g.x+g.width/2,g.y+g.height/2))) bad.push('navigasyon');
    }
    scroll.scrollTop=0;
    return bad;
  });
  assert.deepEqual(issues,[]);
}
async function checks(browser){
  await scenario(browser,'kapalı bayrak ve mevcut plan',{build:build({kiyas:0,tarifem:1})},async p=>{
    await trip(p);
    assert.equal(await p.locator('#rt-kiyas,#rt-card').count(),0);
    assert.equal(await p.locator('#rt.ev-detailed,.ev-plan-scroll #ev-route-level').count(),0);
    assert.match(await p.innerText('#rt .ev-suggestion'),/Hızlı tesis/);
  });
  for (const theme of ['gun','gece']) await scenario(browser,'yedi özellik, rota paneli / '+theme,
    {theme,build:build({varis:1,tercih:1,fiyat:1,tarifem:1,defter:1,bosalinca:1})},async p=>{
      await trip(p);
      await p.waitForSelector(cheap);
      for (const [width,height] of [[360,640],[390,844]]){
        await p.setViewportSize({width,height});
        await itinerary(p);
        await p.click('#rt .ev-expand[aria-expanded=false]');
        await itinerary(p);
        await p.click('#rt .ev-expand[aria-expanded=true]');
      }
    });
  await scenario(browser,'ücretsiz fark, Plus, seçim, harita ve onay',{store:'ok'},async(p,net)=>{
    await p.waitForFunction(()=>fixture.plusState.locked);
    await p.evaluate(()=>fixture.nearFrom([40,29],{__quiet:1}));
    await trip(p);
    const before=net.routes.length;
    const preview=await p.innerText('#rt-kiyas');
    assert.match(preview,/Tahmini tasarruf.*\+\d+ dk/);
    assert.match(preview,/Otoyol ücretleri hariç/);
    assert.doesNotMatch(preview,/Hızlı tesis|Uygun tesis|Eksik fiyat/);
    assert.equal(await p.locator('#rt-kiyas button,#rt .ev-suggestion,#rt .rt-plan,#rt .rt-exp,#plus[open]').count(),0);
    assert.equal(await p.evaluate(()=>fixture.plan.charges),null);
    await layout(p);
    await p.click('#rt-plus');
    await p.click('#plus-go');
    await p.waitForSelector('#plus[open]',{state:'hidden'});
    await p.waitForSelector(fast);
    assert.equal(await p.getAttribute(fast,'aria-pressed'),'true');
    assert.match(await p.innerText('#rt .ev-suggestion'),/Hızlı tesis/);
    for (const pick of [cheap,fast,cheap]){
      await p.click(pick);
      assert.equal(await p.getAttribute(pick,'aria-pressed'),'true');
      assert.match(await p.innerText('#rt .ev-suggestion'),pick===cheap?/Uygun tesis/:/Hızlı tesis/);
      assert.equal(await p.evaluate(()=>fixture.plan.stops?.length||0),0);
      assert.equal(await p.evaluate(()=>fixture.plan.charges.left),undefined);
      const url=new URL(await p.locator('#rt .rt-exp a').last().getAttribute('href'));
      assert.equal(url.searchParams.get('waypoints'),pick===cheap?'40,31.7':'40,31');
    }
    assert.equal(net.routes.length,before);
    assert.equal(net.detours.length,0);
    await layout(p);
    await p.click('#rt .ev-suggestion > button');
    await p.waitForFunction(()=>fixture.plan?.charges?.left>=10);
    assert.equal(net.routes.length,before+1);
    assert.deepEqual(net.routes.at(-1).points,[[29,40],[31.7,40],[33.5,40]]);
    assert.equal(await p.evaluate(()=>fixture.plan.charges.stops[0].o[2]),'Eco');
    await p.click('#rt-go');
    await p.waitForFunction(()=>fixture.state?.plan?.charges?.left>=10);
    assert.equal(await p.locator('#nav #rt-kiyas').count(),0);
    assert.equal(await p.evaluate(()=>fixture.state.plan.charges.stops[0].o[2]),'Eco');
  });
  await scenario(browser,'mağaza hatası, tarifem, filtre, hedef, eksik fiyat ve alternatif',
    {store:'fail',theme:'gece',build:build({varis:1,tercih:1,tarifem:1})},async(p,net)=>{
      await p.waitForFunction(()=>fixture.plusState.error);
      await p.evaluate(key=>localStorage.setItem(key,JSON.stringify([
        {name:'<b>Kart</b>',rate:4.25,fee:200,cur:'₺'},{name:'Other',rate:.1,fee:1,cur:'€'}
      ])),cardKey);
      net.routeReply=points=>{
        const data=response(points), alt=structuredClone(data.routes[0]);
        for (const xy of alt.geometry.coordinates) xy[1]+=.1*Math.sin(Math.PI*(xy[0]-29)/4.5);
        data.routes.push(alt);
        return data;
      };
      await trip(p);
      await p.waitForSelector('#rt-card');
      const before=net.routes.length;
      await p.click(cheap);
      await p.selectOption('#rt-card','<b>Kart</b>');
      assert.equal(await p.locator('#rt-card b').count(),0);
      assert.doesNotMatch(await p.textContent('#rt-card'),/Other/);
      await p.selectOption('#rt-card-op','rapid');
      assert.match(await p.innerText('#rt-kiyas'),/Daha ucuz plan bulunamadı/);
      await layout(p);
      await p.selectOption('#rt-card-op','eco');
      assert.match(await p.innerText('#rt-kiyas'),/Tahmini tasarruf/);
      await p.selectOption('#rt-card','');
      await p.evaluate(()=>kiyasTest.missing(true));
      assert.match(await p.innerText('#rt-kiyas'),/Tasarruf hesaplanamıyor/);
      assert.doesNotMatch(await p.innerText('#rt-kiyas'),/En ucuz|Tahmini tasarruf/);
      await p.evaluate(()=>kiyasTest.missing(false));
      await p.click('#pref-route .pref-open');
      await p.fill('#pref-kw','100');
      await p.click('#pref-save');
      assert.equal(await p.locator(cheap).count(),0);
      assert.doesNotMatch(await p.innerText('#rt .ev-suggestion'),/Uygun tesis/);
      await p.click('#pref-route .pref-clear');
      await p.waitForSelector(cheap);
      await p.selectOption('#rt-target','30');
      assert.match(await p.innerText('#rt .ev-suggestion'),/Uygun tesis/);
      await p.selectOption('#rt-target','80');
      assert.match(await p.innerText('#rt-target-note'),/%80.*bulunamadı/);
      assert.equal(await p.locator('#rt-kiyas').count(),0);
      await p.selectOption('#rt-target','10');
      await p.click('#rt-ways [data-i="1"]');
      assert.equal(await p.locator('#rt-kiyas').count(),0);
      await p.click('#rt-ways [data-i="0"]');
      await p.waitForSelector(cheap);
      assert.equal(net.routes.length,before);
      await p.click('#rt-x');
      assert.equal(await p.locator('#rt-kiyas').count(),0);
    });
  await scenario(browser,'14 dil, sağdan sola, gece, telefon ve tablet',{theme:'gece'},async p=>{
    await trip(p);
    for (const lang of 'tr en de fr es it pt nl pl ru ko zh ja ar'.split(' ')){
      await p.evaluate(l=>{fixture.language(l);kiyasTest.refresh();},lang);
      assert.equal(await p.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
      assert.equal(await p.locator(cheap).count(),1);
      if (lang!=='en') assert.doesNotMatch(await p.innerText('#rt-kiyas'),/Lowest cost|Estimated savings|Motorway tolls/);
      await layout(p);
    }
    for (const [width,height] of [[390,844],[820,1180]]){
      await p.setViewportSize({width,height});
      await layout(p);
    }
  });
  await scenario(browser,'sitede bayrak ve ücretsiz özet',{kind:'web'},async p=>{
    await p.route(host,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:inject(site)}));
    await p.route('https://router.project-osrm.org/**',r=>{
      const data=response([[29,40],[33.5,40]]);
      data.routes[0].duration=data.routes[0].legs[0].duration;
      return r.fulfill({headers:{'access-control-allow-origin':'*'},json:data});
    });
    await p.addInitScript(()=>{
      localStorage.setItem('evpark-lang','tr');
      localStorage.setItem('evpark-car','BMW|i5 eDrive40|2025');
    });
    for (const on of [false,true]){
      if (on) await p.addInitScript(()=>{window.EVP_FLAGS={kiyas:1};});
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.kiyasTest?.ready());
      await p.evaluate(()=>kiyasTest.route());
      await p.waitForFunction(()=>document.querySelector('#rt-m').textContent.includes('km'));
      if (on){
        await p.waitForSelector('#rt-kiyas');
        assert.match(await p.innerText('#rt-kiyas'),/Tahmini tasarruf/);
        await layout(p);
      } else assert.equal(await p.locator('#rt-kiyas').count(),0);
      assert.equal(await p.locator('#rt-kiyas button,#rt-plus,#rt .rt-plan,#rt .rt-exp').count(),0);
    }
  });
}
let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},175000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--disable-features=MediaRouter','--enable-unsafe-swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),140000);
} catch(e){ report('kiyas',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

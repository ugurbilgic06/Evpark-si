// node store-kit/scripts/oz-varis-test.mjs
// check-browser serves the checkout in memory and mocks or blocks all other
// requests, including purchases, routing, map tiles and WebSockets.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {open,deadline,report,response} from './check-browser.mjs';
import './oz-varis-core-test.mjs';

const host='http://127.0.0.1:8127/';
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const stations=[[40,30.68,180,6,0,'Mola'],[41.061,29.007,90,2,0,'Kıyı']];
function inject(page){
  return page.replace('ST[l] = j && j.s',()=>`if(l==='tr'){
    j.s=${JSON.stringify(stations)}; j.ops=['Test']; j.n=j.s.length;
  } ST[l] = j && j.s`).replace('function navStart(d)',()=>`
    window.arrivalTest={
      ready:()=>!!(ST.tr && myCar && stShown==='tr'),
      route(){
        myCar=['Test',60,400,'wltp',150,11]; wx=sample(); $('car-start').value=80;
        routeTo({me:[40,29],la:40,lo:31.4,n:'Test',from:'Başlangıç'});
      }
    };
    function navStart(d)`);
}
const build=(varis,tatil=0)=>(flags,source)=>inject(appHtml({...flags,rwx:0,rep:0,varis,tatil},source));
const choose=(p,target)=>p.selectOption('#rt-target',String(target));
const value=p=>p.inputValue('#rt-target');
async function trip(p){
  await p.evaluate(()=>arrivalTest.route());
  await p.waitForFunction(()=>fixture.plan?.fast?.length===1);
}
async function layout(p){
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  const issues=await p.evaluate(()=>{
    const bad=[];
    for (const el of [document.documentElement,...document.querySelectorAll('#rt,.ev-plan-scroll,#rt-arrival,#rt-arrival label,#rt-target-note,#rt-al')]){
      if (el.clientWidth && el.scrollWidth>el.clientWidth+1) bad.push(el.id||el.className||el.tagName);
    }
    const target=document.querySelector('#rt-target'), rect=target.getBoundingClientRect();
    if (rect.width<44 || rect.height<44 || !target.labels.length) bad.push('seçim');
    const go=document.querySelector('#rt-go').getBoundingClientRect();
    if (document.querySelector('.ev-plan-scroll') && (go.top<0 || go.bottom>innerHeight+1)) bad.push('navigasyon');
    return bad;
  });
  assert.deepEqual(issues,[]);
}
async function scenario(browser,name,options,test){
  const {context,page,errors,net}=await open(browser,{size:[360,640],tiles:false,...options});
  try {
    await deadline(test(page,net),35000);
    assert.deepEqual(errors,[]);
    report(name,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function checks(browser){
  await scenario(browser,'kapalı bayrak',{build:build(0)},async p=>{
    await trip(p);
    assert.equal(await p.locator('#rt-arrival,#rt-plus').count(),0);
    assert.equal(await p.evaluate(()=>fixture.plan.arrivalTarget),undefined);
  });
  await scenario(browser,'ücretsiz hedef, Plus teklifi, durak onayı ve sürüş',
    {build:build(1),store:'ok'},async(p,net)=>{
      await p.waitForFunction(()=>fixture.plusState.locked);
      await p.evaluate(()=>fixture.nearFrom([40,29],{__quiet:1}));
      await trip(p);
      assert.equal(await value(p),'10');
      const requests=net.routes.length;
      await layout(p);
      await choose(p,45);
      assert.match(await p.innerText('#rt-plus'),/Şarj durağı: 1/);
      assert.match(await p.innerText('#ev-route-level'),/Şarj etmeden/);
      assert.equal(await p.locator('#plus[open],#rt .rt-plan,#rt .ev-suggestion,#rt .rt-exp').count(),0);
      await choose(p,70);
      assert.match(await p.innerText('#rt-target-note'),/%70.*bulunamadı/);
      assert.equal(await p.locator('#rt-plus').count(),0);
      await layout(p);
      await choose(p,15);
      assert.equal(await p.textContent('#rt-target-note'),'');
      assert.equal(await p.locator('#rt-plus').count(),0);
      await choose(p,45);
      assert.equal(net.routes.length,requests);
      await p.click('#rt-plus');
      await p.click('#plus-go');
      await p.waitForSelector('#rt .ev-suggestion');
      assert.equal(await value(p),'45');
      assert.equal(await p.textContent('#rt-target-note'),'');
      assert.ok(await p.evaluate(()=>fixture.plan.charges.incomplete));
      await p.click('#rt .ev-suggestion > button');
      await p.waitForFunction(()=>fixture.plan.charges?.left>=45);
      assert.equal(await value(p),'45');
      assert.ok(await p.evaluate(()=>fixture.plan.charges.stops.every(s=>s.arr>=10 && s.to<=80 && !s.suggested)));
      await p.click('#rt-go');
      await p.waitForFunction(()=>fixture.state?.plan?.charges?.left>=45);
      assert.equal(await p.evaluate(()=>fixture.state.plan.arrivalTarget),45);
      await p.evaluate(()=>fixture.navEnd());
      await trip(p);
      assert.equal(await value(p),'10');
    });
  await scenario(browser,'tatil, mağaza hatası, 14 dil, gece ve ekran ölçüleri',
    {build:build(1,1),theme:'gece',store:'fail'},async p=>{
      await p.clock.setFixedTime(new Date('2027-03-05T10:00:00+03:00'));
      await p.waitForFunction(()=>fixture.plusState.error);
      await trip(p);
      assert.equal(await value(p),'20');
      await p.click('#rt-holiday input');
      assert.equal(await value(p),'10');
      await choose(p,45);
      await p.click('#rt-holiday input');
      assert.equal(await value(p),'45');
      assert.ok(await p.evaluate(()=>fixture.plan.holiday && fixture.plan.charges.stops.every(s=>s.arr>=20)));
      assert.equal(await p.locator('#rt .ev-suggestion').count(),1);
      await choose(p,80);
      for (const lang of 'tr de en es fr it pt nl pl ru ar ko zh ja'.split(' ')){
        await p.evaluate(l=>fixture.language(l),lang);
        assert.equal(await p.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
        assert.equal(await value(p),'80');
        assert.equal(await p.locator('#rt-target').count(),1);
        assert.match(await p.innerText('#rt-target-note'),lang==='tr'?/%80/:/80%/);
        if (lang!=='en') assert.doesNotMatch(await p.innerText('#rt-arrival'),/Target charge|No plan found/);
        await layout(p);
      }
      for (const [width,height] of [[390,844],[820,1180]]){
        await p.setViewportSize({width,height});
        await layout(p);
      }
    });
  await scenario(browser,'alternatif yol ve istasyon filtreleri',{build:(flags,page)=>build(1)({...flags,tercih:1},page)},async(p,net)=>{
    net.routeReply=points=>{
      const data=response(points), alt=structuredClone(data.routes[0]);
      for (const step of alt.legs[0].steps) step.duration*=1.1;
      for (const xy of alt.geometry.coordinates) xy[1]+=.1*Math.sin(Math.PI*(xy[0]-29)/2.4);
      data.routes.push(alt);
      return data;
    };
    await trip(p);
    await choose(p,45);
    await p.click('#rt-ways [data-i="1"]');
    assert.equal(await value(p),'45');
    assert.match(await p.innerText('#rt-target-note'),/%45.*bulunamadı/);
    await p.click('#rt-ways [data-i="0"]');
    assert.equal(await p.textContent('#rt-target-note'),'');
    await p.click('#pref-route .pref-open');
    await p.fill('#pref-kw','300');
    await p.click('#pref-save');
    assert.match(await p.innerText('#rt-target-note'),/%45.*bulunamadı/);
    await p.click('#pref-route .pref-clear');
    assert.equal(await p.textContent('#rt-target-note'),'');
    assert.equal(await value(p),'45');
  });
  await scenario(browser,'site, kapalı bayrak ve ücretsiz özet',{kind:'web'},async p=>{
    await p.route(host,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:inject(html)}));
    await p.route('https://router.project-osrm.org/**',r=>{
      const data=response([[29,40],[31.4,40]]);
      data.routes[0].duration=data.routes[0].legs[0].duration;
      return r.fulfill({headers:{'access-control-allow-origin':'*'},json:data});
    });
    await p.addInitScript(()=>{
      localStorage.setItem('evpark-lang','tr');
      localStorage.setItem('evpark-car','BMW|i5 eDrive40|2025');
    });
    for (const enabled of [false,true]){
      if (enabled) await p.addInitScript(()=>{window.EVP_FLAGS={varis:1};});
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.arrivalTest?.ready());
      await p.evaluate(()=>arrivalTest.route());
      await p.waitForFunction(()=>document.querySelector('#rt-m').textContent.includes('km'));
      if (!enabled){
        assert.equal(await p.locator('#rt-target').count(),0);
        continue;
      }
      await choose(p,45);
      assert.match(await p.innerText('#rt-target-note'),/Şarj durağı: 1/);
      assert.equal(await p.locator('#rt .rt-plan,#rt .rt-exp').count(),0);
      await choose(p,80);
      assert.match(await p.innerText('#rt-target-note'),/%80.*bulunamadı/);
      await layout(p);
      await p.click('#rt-x');
      assert.equal(await p.locator('#rt-arrival').count(),0);
    }
  });
}
let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},160000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),125000);
} catch(e){report('varis',false,1,e.stack);process.exitCode=1;}
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

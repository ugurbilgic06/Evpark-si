// node store-kit/scripts/oz-tercih-test.mjs
// check-browser serves the checkout in memory, mocks every external URL and
// closes WebSockets. No tile passthrough, service workers or device plugins.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {open,deadline,report,response} from './check-browser.mjs';
import {stations,values} from './oz-tercih-core-test.mjs';

const host='http://127.0.0.1:8127/';
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const key='evpark-tercih', all=stations.s.map((_,i)=>i);
const testOps=stations.ops.concat(Array.from({length:45},(_,i)=>'Test '+i));
function inject(body){
  return body.replace('ST[l] = j && j.s',()=>`if(l==='tr'){
      j.s=${JSON.stringify(stations.s)}; j.n=j.s.length; j.ops=${JSON.stringify(testOps)};
    } ST[l] = j && j.s`)
    .replace('function navStart(d)',()=>`window.prefFixture={
      ready:()=>!!ST.tr && stShown==='tr',
      ids:()=>stData().features.map(f=>f.properties.i),
      trip:()=>routeTo({me:[41,29],la:41,lo:33,n:'Test'}),
      picks:()=>RT?.fast?.map(o=>ST.tr.s.indexOf(o[1]))
    };
    function navStart(d)`);
}
const build=tercih=>(flags,source)=>inject(appHtml({...flags,rwx:0,tercih},source));
const stored=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const ids=p=>p.evaluate(()=>prefFixture.ids());
const rows=p=>p.locator('#st-list .st-row').evaluateAll(nodes=>nodes.map(n=>+n.dataset.i));
const closed=p=>p.waitForSelector('#pref-dialog',{state:'detached'});
async function panel(p,from='map'){
  await p.click('#pref-'+from+' .pref-open');
  await p.waitForSelector('#pref-dialog[open]');
  assert.equal(await p.locator('#plus[open]').count(),0);
}
async function geometry(p){
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  const issues=await p.locator('#pref-dialog').evaluate(d=>{
    const bad=[];
    for (const el of [document.documentElement,d,...d.querySelectorAll('form,.pref-scroll,.pref-min,.pref-check,.pref-actions')]){
      if (el.scrollWidth>el.clientWidth+1) bad.push(el.className||el.id||el.tagName);
    }
    for (const el of d.querySelectorAll('button,input:not([type=checkbox]),label.pref-check')){
      if (!el.getClientRects().length) continue;
      const {width,height}=el.getBoundingClientRect();
      if (width<43.9 || height<43.9) bad.push(el.id||el.className);
    }
    const save=d.querySelector('#pref-save').getBoundingClientRect();
    if (d.querySelectorAll('button.primary').length!==1 || save.top<0 || save.bottom>innerHeight+1) bad.push('ana düğme');
    return bad;
  });
  assert.deepEqual(issues,[]);
}
async function select(p){
  await p.fill('#pref-kw','150');
  await p.fill('#pref-dc','4');
  assert.equal(await p.isChecked('#pref-unknown'),true);
  await p.uncheck('#pref-unknown');
  for (const [q,name] of [['zes','ZES'],['esarj','Eşarj']]){
    await p.fill('#pref-query',q);
    await p.check('#pref-ops input[value="'+name+'"]');
  }
  await p.fill('#pref-query','');
  assert.equal(await p.locator('#pref-ops input:checked').count(),2);
  await p.click('#pref-save');
  await closed(p);
  assert.deepEqual(await stored(p),values);
  assert.deepEqual(await ids(p),[5,6]);
}
async function scenario(browser,name,options,fn){
  const {page,context,errors,net}=await open(browser,{...options,tiles:false});
  try {
    await deadline(fn(page,net),35000);
    assert.deepEqual(errors,[]);
    report(name,true,1);
  } finally { await deadline(context.close(),5000); }
}
async function checks(browser){
  await scenario(browser,'kapalı bayrak kayıtlı tercihi okumaz',{build:build(0)},async p=>{
    await p.evaluate(({key,values})=>localStorage.setItem(key,JSON.stringify(values)),{key,values});
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.fixture?.ready(false));
    assert.equal(await p.locator('.pref-bar,#pref-dialog').count(),0);
    assert.deepEqual(await ids(p),all);
    assert.deepEqual(await stored(p),values);
  });
  await scenario(browser,'ücretsiz çoklu seçim, harita, yakın liste, arama, yenileme ve rota',
    {build:build(1),size:[360,640]},async(p,net)=>{
      await p.evaluate(()=>fixture.lockPlus());
      await panel(p);
      await geometry(p);
      assert.equal(await p.innerText('#pref-title'),'İstasyon filtreleri');
      assert.equal(await p.locator('#pref-ops input').count(),40);
      await p.click('#pref-more');
      assert.ok(await p.locator('#pref-ops input').count()>40);
      await p.fill('#pref-query','<b>');
      assert.equal(await p.locator('#pref-ops b').count(),0);
      assert.match(await p.innerText('#pref-ops'),/<b>Deneme<\/b>/);
      await p.fill('#pref-query','xyz 🤖');
      assert.ok(await p.isVisible('#pref-empty'));
      await select(p);
      assert.deepEqual(await rows(p),[5,6]);
      assert.equal(net.photon.length,0);
      await p.waitForFunction(()=>document.querySelector('.ev-near [data-station="5"]'));
      assert.equal(await p.locator('.ev-near [data-station="3"]').count(),0);
      await p.click('.ev-search');
      await p.fill('#ev-query','Karma');
      assert.doesNotMatch(await p.innerText('.ev-search-page .ev-results'),/Karma/);
      await p.fill('#ev-query','İkinci');
      await p.waitForFunction(()=>document.querySelector('.ev-search-page .ev-results')?.textContent.includes('İkinci'));
      await p.evaluate(()=>window.evpBack());
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.fixture?.ready(false));
      await p.evaluate(()=>{fixture.lockPlus();fixture.nearFrom([41,29],{__quiet:1});});
      assert.deepEqual(await ids(p),[5,6]);
      assert.deepEqual(await rows(p),[5,6]);
      await p.evaluate(()=>fixture.view('trip'));
      await panel(p,'trip');
      assert.equal(await p.inputValue('#pref-kw'),'150');
      assert.equal(await p.inputValue('#pref-dc'),'4');
      assert.equal(await p.locator('#pref-ops input:checked').count(),2);
      await p.check('#pref-unknown');
      await p.click('#pref-save');
      await closed(p);
      assert.deepEqual(await ids(p),[5,6,7,8,9]);
      await p.evaluate(()=>prefFixture.trip());
      await p.waitForFunction(()=>prefFixture.picks()?.length);
      assert.deepEqual(await p.evaluate(()=>prefFixture.picks()),[5,6,8,9]);
      const requests=net.routes.length;
      await panel(p,'route');
      await p.uncheck('#pref-unknown');
      await p.fill('#pref-kw','600');
      await p.click('#pref-save');
      await closed(p);
      assert.deepEqual(await p.evaluate(()=>prefFixture.picks()),[]);
      assert.match(await p.innerText('#rt-al'),/filtrelerinize uyan hızlı şarj/i);
      assert.deepEqual(await ids(p),[]);
      await p.click('#pref-route .pref-clear');
      assert.equal(await stored(p),null);
      assert.deepEqual(await ids(p),all);
      assert.deepEqual(await p.evaluate(()=>prefFixture.picks()),[0,1,3,4,6,8,9]);
      assert.equal(net.routes.length,requests);
      assert.equal(await p.locator('#plus[open]').count(),0);
    });
  await scenario(browser,'konumsuz, karanlık, 14 dil, geri, tek dokunuşla sıfırlama',
    {build:build(1),theme:'gece',size:[360,640],denied:true},async p=>{
      await p.evaluate(()=>fixture.view('trip'));
      for (const lang of 'tr de en es fr it pt nl pl ru ar ko zh ja'.split(' ')){
        await p.evaluate(l=>fixture.language(l),lang);
        await panel(p,'trip');
        await geometry(p);
        assert.equal(await p.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
        if (lang!=='en') assert.doesNotMatch(await p.innerText('#pref-dialog'),/Station filters|Minimum power|Include stations/);
        await p.fill('#pref-dc','7');
        await p.evaluate(()=>window.evpBack());
        await closed(p);
        assert.equal(await stored(p),null);
      }
      await p.setViewportSize({width:820,height:1180});
      await panel(p,'trip');
      await geometry(p);
      await select(p);
      await p.evaluate(()=>fixture.view('locations'));
      await p.click('#pref-map .pref-clear');
      assert.equal(await stored(p),null);
      assert.deepEqual(await ids(p),all);
    });
  await scenario(browser,'web bayrağı, yerel filtreler ve yol üstü listesi',
    {kind:'web',size:[390,844]},async p=>{
      assert.equal(await p.locator('.pref-bar').count(),0);
      await p.route(host,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:inject(html)}));
      await p.route('https://router.project-osrm.org/**',r=>{
        const data=response([[29,41],[33,41]]);
        data.routes[0].duration=18000;
        return r.fulfill({headers:{'access-control-allow-origin':'*'},json:data});
      });
      await p.addInitScript(()=>{
        window.EVP_FLAGS={tercih:1};
        localStorage.setItem('evpark-lang','tr');
        localStorage.setItem('evpark-tercih','{');
      });
      // open() already landed on #locations. Reload so the HTML route and init script both run.
      await p.reload({waitUntil:'domcontentloaded'});
      assert.equal(await p.evaluate(()=>typeof window.prefFixture?.ready),'function','Web denemesi sayfaya yüklenmedi');
      await p.waitForFunction(()=>window.prefFixture.ready());
      assert.deepEqual(await ids(p),all);
      await panel(p);
      await geometry(p);
      await select(p);
      await p.evaluate(()=>prefFixture.trip());
      await p.waitForSelector('#rt-al a.go-rt');
      const list=await p.locator('#rt-al > a.go-rt').allTextContents();
      assert.equal(list.length,2);
      assert.match(list[0],/Aynı yer/);
      assert.match(list[1],/İkinci/);
      await p.click('#pref-route .pref-clear');
      assert.equal(await stored(p),null);
      assert.deepEqual(await ids(p),all);
    });
}
let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},150000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),110000);
} catch(e){report('tercih',false,1,e.stack);process.exitCode=1;}
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

// The steps behind the flag adim: nothing goes while it is off; on, each goes once per installation with only its name and platform.
// Counter, store and location are mocks; no request leaves the browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {open,origin,report,run} from './check-browser.mjs';

const today=['open','onb','loc','route','nav','plus'];
// A browser whose contexts pass the counter's requests to us; net.down makes them fail as without a connection
function counted(browser,net){
  return {newContext:async o=>{
    const context=await browser.newContext(o);
    context.on('request',r=>{ if (r.url()==='https://evpark-count.vardan.systems/c') net.all.push({body:r.postData(),headers:r.headers()}); });
    const add=context.route.bind(context);
    context.route=async (pattern,handler)=>add(pattern,(route,req)=>
      net.down && req.url().startsWith('https://evpark-count.') ? route.abort('internetdisconnected') : handler(route,req));
    return context;
  }};
}
async function start(browser,on,options){
  const net={all:[],down:false};
  const s=await open(counted(browser,net),{store:'ok',build:(flags,html)=>appHtml(on===undefined?flags:{...flags,adim:on},html),...options});
  s.count=net;
  s.names=()=>net.all.map(r=>JSON.parse(r.body).e);
  s.steps=()=>s.names().filter(e=>!today.includes(e));
  s.notes=()=>s.page.evaluate(()=>localStorage.getItem('evpark-adim'));
  return s;
}
const close=page=>page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
const purchase=(page,outcome)=>page.evaluate(outcome=>{
  Capacitor.Plugins.Purchases.purchasePackage=async()=>{
    if (outcome==='empty') return {customerInfo:{entitlements:{active:{}}}};
    throw outcome==='cancel'?{code:'1',userCancelled:true}:{code:outcome==='pending'?'20':outcome==='failed'?'5':'2'};
  };
},outcome);

// Every place that counts, one after another
async function welcome(s){
  const {page}=s;
  await page.click('#onb [data-go="1"]');
  await page.fill('#onb-q','togg t10x st');
  await page.locator('#onb-res .onb-row[data-car]').first().click();
  await page.locator('.onb-yr').first().click();
  await page.click('#ev-location');
  await page.waitForTimeout(150);
  await page.click('#ev-location');
  await page.click('#ev-start');
}
async function offers(s){
  const {page}=s;
  await page.waitForFunction(()=>fixture.plusState.ready);
  await page.evaluate(me=>fixture.routeTo({...fixture.target([37.01,39.75],'Sivas'),me}),origin.slice().reverse());
  await page.locator('#rt-plus').click();
  for (const outcome of ['cancel','error','pending','empty']){
    await purchase(page,outcome);
    await page.click('#plus-go');
    await page.waitForFunction(()=>!document.querySelector('#plus-go').disabled);
  }
  await close(page);
  await page.evaluate(()=>{ fixture.reset(); fixture.view('home'); });
  await page.click('#mc-plus');
  await close(page);
  await page.evaluate(()=>{ fixture.view('locations'); fixture.siteOpen(fixture.pricedStation()); });
  await page.locator('#si-rem-go').evaluate(b=>b.click());
  await page.evaluate(()=>{ document.querySelector('#plus').close(); localStorage.setItem('evpark-favs',JSON.stringify([1,2,3].map(i=>({la:i,lo:i,n:'F'+i,op:'',c:'tr'})))); });
  await page.locator('#si-fav').evaluate(b=>b.click());
  await page.waitForTimeout(200);
}
const test=(name,task)=>task().then(()=>report('adım/'+name,true,1),e=>report('adım/'+name,false,1,e.stack));

await run(async browser=>{
  await test('bayrak depoda kapalı',async()=>{
    assert.equal(JSON.parse(readFileSync(new URL('../app-flags.json',import.meta.url),'utf8')).adim,0);
  });
  for (const [name,on] of [['bayrak yok',undefined],['kapalı',0]]) await test(name,async()=>{
    const a=await start(browser,on,{fresh:true,denied:true}); await welcome(a);
    const b=await start(browser,on,{}); await offers(b);
    for (const s of [a,b]){
      assert.deepEqual(s.steps(),[]);
      assert.equal(await s.notes(),null);
    }
    assert.deepEqual(a.names(),['open','onb']);
    assert.deepEqual(b.names(),['open','route','plus','plus','plus','plus']);
    await a.context.close(); await b.context.close();
  });
  await test('karşılama, araç ve konum bir kez',async()=>{
    const s=await start(browser,1,{fresh:true,denied:true});
    await welcome(s);
    assert.deepEqual(s.steps(),['karsilama','secim','konum_ret']);
    assert.deepEqual(s.names().filter(e=>today.includes(e)),['open','onb']);
    await s.page.reload(); await s.page.waitForTimeout(1500);
    assert.equal(s.steps().length,3);
    for (const r of s.count.all.filter(r=>!today.includes(JSON.parse(r.body).e))){
      assert.deepEqual(Object.keys(JSON.parse(r.body)),['e','p','r']);
      assert.equal(JSON.parse(r.body).p,'ios');
      assert.equal(JSON.parse(r.body).r,'');
      assert.equal(r.headers.cookie,undefined);
    }
    await s.context.close();
  });
  await test('konumda yalnız izin reddi sayılır',async()=>{
    const s=await start(browser,1,{});
    await s.page.addInitScript(()=>{
      window.code=3;
      navigator.geolocation.getCurrentPosition=(ok,no)=>no?.({code});
      navigator.geolocation.watchPosition=(ok,no)=>{ no?.({code:1}); return 1; };
    });
    await s.page.reload(); await s.page.waitForTimeout(1500);
    const ask=code=>s.page.evaluate(c=>{ window.code=c; const G=navigator.geolocation, no=()=>{}; G.watchPosition(no,no); G.getCurrentPosition(no,no); },code);
    await ask(2); await ask(3); await s.page.waitForTimeout(200);
    assert.deepEqual(s.steps(),[]);
    await ask(1); await s.page.waitForTimeout(200);
    assert.deepEqual(s.steps(),['konum_ret']);
    await s.context.close();
  });
  await test('teklif ve satın alma',async()=>{
    const s=await start(browser,1,{});
    await offers(s);
    assert.deepEqual(s.steps(),['teklif_kutu','teklif_rota','odeme_ekrani','satin_al','magaza','vazgec','alim_hata','onay_bekliyor','teklif_arabam','teklif_uyari','teklif_favori']);
    assert.deepEqual(s.names().filter(e=>today.includes(e)),['open','route','plus','plus','plus','plus']);
    assert.deepEqual(s.errors.filter(e=>!/404/.test(e)),[]);
    await s.context.close();
  });
  await test('kesin hata vazgeçmeye dahildir',async()=>{
    const s=await start(browser,1,{});
    await s.page.evaluate(()=>fixture.view('home'));
    await s.page.waitForFunction(()=>fixture.plusState.ready);
    await s.page.click('#mc-plus');
    await purchase(s.page,'failed');
    await s.page.click('#plus-go');
    await s.page.waitForTimeout(300);
    assert.deepEqual(s.steps(),['teklif_arabam','odeme_ekrani','satin_al','magaza','vazgec','alim_hata']);
    await s.context.close();
  });
  await test('bağlantı yoksa sonraki açılışta',async()=>{
    const s=await start(browser,1,{});
    s.count.down=true;
    await s.page.evaluate(()=>fixture.view('home'));
    await s.page.waitForFunction(()=>fixture.plusState.ready);
    await s.page.click('#mc-plus');
    await s.page.waitForFunction(()=>JSON.parse(localStorage.getItem('evpark-adim')).teklif_arabam===0);
    s.count.down=false; s.count.all.length=0;
    await s.page.reload(); await s.page.waitForTimeout(1500);
    assert.deepEqual(s.steps(),['teklif_arabam','odeme_ekrani']);
    assert.equal(await s.notes(),'{"teklif_arabam":1,"odeme_ekrani":1}');
    await s.context.close();
  });
  await test('mağaza ürün vermedi',async()=>{
    const s=await start(browser,1,{store:'fail'}), t=await start(browser,1,{});
    await s.page.waitForTimeout(21000);
    assert.deepEqual(s.steps(),['urun_yok']);
    assert.deepEqual(t.steps(),[]);
    await s.context.close(); await t.context.close();
  });
});

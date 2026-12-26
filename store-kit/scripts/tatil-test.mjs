// node store-kit/scripts/tatil-test.mjs [--core]
// SHOTS=<directory> also saves the two Turkish cards at each phone size.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {open, run, report, root, response} from './check-browser.mjs';

const html = readFileSync(join(root,'index.html'),'utf8');
const words = readFileSync(join(root,'i18n.js'),'utf8');
const block = (a,b='\n')=>{
  const i=html.indexOf(a), j=html.indexOf(b,i+1);
  assert.ok(i>=0 && j>i,a);
  return html.slice(i,j);
};
const ctx = vm.createContext({
  NAVF:{tatil:1}, ctry:'tr', stShown:'tr', cockpit:null, wx:null, REPON:true,
  myCar:['Test',60,300,0,150], $:()=>({value:75,addEventListener(){}}),
  AbortController,setTimeout,clearTimeout
});
vm.runInContext([
  words, block('var LANGS ='), "lang='tr';", block('var NAVTTS ='), block('function nvLang('),
  ...['Tf','hesc','km','cln','siSlow','repKey'].map(n=>block('function '+n+'(')),
  block('function dcTab(','function siteDraw('), block('function factor(','function sample('),
  block('function rtPlan(','/* The network,'), block('var TATIL =','/* ---------- End of holiday')
].join('\n'),ctx);
const newKeys=vm.runInNewContext(words.slice(words.indexOf('// Tatil ve bayram'))+';I18N',{I18N:{}});
assert.ok(Object.keys(newKeys).length>=30);
for (const key of Object.keys(newKeys)){
  const list=ctx.I18N[key];
  assert.equal(list.length,13,key);
  list.forEach(v=>{
    assert.ok(v.trim(),key);
    assert.equal(v.split('%s').length,key.split('%s').length,key);
  });
  assert.doesNotMatch(list[3],/[^\u00a0][?!:]/);
}
for (const build of [html,appHtml({design:1,tatil:1}),appHtml({design:1})]){
  for (const m of build.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
report('web, uygulama, 13 çeviri ve değişkenler',true,13);

const day=(s,k=150,c='tr')=>ctx.holidayWindow(c,k,new Date(s+'T23:59:59'));
assert.equal(ctx.holidays.length,11);
for (const [first,last] of ctx.holidays){
  for (const date of [first,last]){
    assert.equal(day(date).id,first);
    assert.ok(day(date).active);
  }
  for (const lang of ctx.LANGS){
    ctx.lang=lang;
    assert.doesNotMatch(ctx.holidayTitle(day(first)),/undefined|Invalid Date/);
  }
}
ctx.lang='tr';
assert.match(ctx.holidayTitle(day('2027-04-23')),/^23 Nisan · .*2027 · Tahmin$/);
assert.equal(day('2026-12-17').active,false);
assert.equal(day('2026-12-16'),null);
assert.equal(day('2027-03-05',149.99),null);
assert.equal(day('2027-03-14',200,'de'),null);
assert.equal(day('2027-04-25').name,'2027-04-23'); // Current holiday wins over the next one.
assert.equal(day('2027-04-26').active,false);
assert.equal(day('2028-01-03'),null);
report('yerel gün, iki uç, 14 gün, ülke ve 150 km',true,11);

const station=(k,n=5,power=150)=>[k,[39+k/111,32,power,n,0,'A'+k],'Test'];
const out=[125,140,155,265,305,395].map(k=>station(k,k===140?1:5));
// Complete reference result from 7127bc07, including charging minutes.
const baseline={stops:[
  {o:out[2],arr:23.33333333333333,to:60,t:null,min:10.736031220556434},
  {o:out[4],arr:10.000000000000014,to:65,t:null,min:16.18302980563899}
],left:16.666666666666657};
const plain=o=>JSON.parse(JSON.stringify(o));
const trip={km:450,holiday:false};
assert.deepEqual(plain(ctx.rtPlan(out,trip)),baseline);
trip.holiday=true;
for (const d of [trip,{km:500,holiday:true,wx:{seg:[[0,200,1,20],[200,Infinity,1.2,8]]}}]){
  const plan=ctx.rtPlan(out,d);
  assert.ok(!plan.fail && !d.holidayFallback && plan.stops.length>=2);
  assert.ok(plan.left>=20 && plan.stops.every(s=>s.arr>=20));
}
trip.holiday=false;
assert.deepEqual(plain(ctx.rtPlan(out,trip)),baseline);
const gap={km:340,holiday:true}, sparse=[station(180)];
assert.deepEqual(plain(ctx.rtPlan(sparse,gap)),plain(ctx.rtPlan(sparse,{km:340})));
assert.ok(gap.holidayFallback && !ctx.rtPlan(sparse,gap,true).fail);
assert.ok(ctx.rtPlan(out,gap).left>=20 && !gap.holidayFallback);
assert.ok(ctx.rtPlan([],gap,true).fail && !gap.holidayFallback);
const direct={km:180,holiday:true};
assert.equal(ctx.rtPlan([],direct),null);
assert.ok(direct.holidayFallback);
report('kapalı plan birebir, %20, hava, onaylı duraklar ve %10 dönüşü',true,7);

const pick=(list,arr=20,use=x=>x/2)=>ctx.holidayBackup({o:station(155),arr},list,use);
const bigger=station(145,8);
assert.equal(pick([station(125),station(156),station(145,1),bigger,station(154,1,22)]),bigger);
assert.equal(pick([station(125),station(157)])[0],125);
assert.equal(pick([station(124),station(185)])[0],185);
assert.equal(pick([station(185)],19.99),undefined);
assert.equal(pick([station(186),station(155)]),undefined);
assert.equal(pick([station(175)],20,x=>x),undefined);
assert.equal(pick([station(175),station(165)])[0],165);
ctx.ST={tr:{s:[[39,32],[39.0004,32]]}};
assert.equal(ctx.repKey(ctx.siteOf(1,'tr'),'tr'),'39.0000,32.0000');
assert.equal(ctx.reportText({queue:2,broken:1}),'Son 24 saatte sürücü bildirimi: sıra bildirimi 2 · arıza bildirimi 1');
assert.equal(ctx.reportText({ok:3,price:1}),'');
assert.equal(ctx.reportText(undefined),'');
report('yedek mesafesi, güç, nokta, %5 ve bildirim anahtarı',true,11);

function places([lat,lon]){
  const point=(m,tags)=>({lat:lat+m/111195,lon,tags});
  return [point(401,{amenity:'restaurant',name:'Dördüncü'}), point(70,{amenity:'fast_food'}),
    point(200,{amenity:'restaurant',name:'Lokanta'}),point(300,{amenity:'food_court'}),
    {center:{lat,lon},tags:{amenity:'cafe',name:'<b>Kahve</b>',opening_hours:'24/7'}},
    point(80,{amenity:'toilets'}),point(160,{shop:'convenience'}),point(290,{shop:'supermarket'}),
    point(390,{leisure:'park'}),point(470,{leisure:'playground'}),point(200,{amenity:'place_of_worship'}),
    point(501,{amenity:'cafe',name:'Uzak'})];
}
const c=[40,31], list=ctx.waitList(c,places(c));
assert.equal(list.match(/<ul>/g).length,6);
assert.match(list,/Hızlı yemek.*Lokanta.*Yürüyerek ≈ 3 dk.*Yemek katı/);
assert.match(list,/&lt;b&gt;Kahve&lt;\/b&gt;/);
assert.doesNotMatch(list,/Dördüncü|Uzak|24\/7/);
assert.match(list,/© OpenStreetMap katkıcıları/);
assert.match(ctx.waitList(c,[]),/bulunamadı/);
let requests=0;
ctx.fetch=async(url,options)=>{
  requests++;
  assert.equal(url,'https://overpass-api.de/api/interpreter');
  const query=new URLSearchParams(options.body).get('data');
  for (const tag of ['around:500,40,31','restaurant','fast_food','food_court','cafe','toilets','supermarket','convenience','park','playground','place_of_worship']) assert.ok(query.includes(tag));
  return {ok:requests!==1,json:async()=>requests===2?{remark:'timeout',elements:[]}:{elements:[]}};
};
await assert.rejects(ctx.waitGet(c));
await assert.rejects(ctx.waitGet(c));
const req=ctx.waitGet(c);
assert.equal(ctx.waitGet(c),req);
assert.deepEqual(await req,[]);
assert.equal(ctx.waitGet(c),req);
assert.equal(requests,3);
report('500 m, altı grup, en yakın üç, kaçış, hata, yeniden deneme ve önbellek',true,6);

// Run the real render path against a small DOM double as well, so CI without
// Chromium can exercise the switch, the fallback note and the Plus boundary.
const fields={}, dom={
  'rt':{querySelector:()=>null}, 'rt-al':{before(el){dom[el.id]=el;}}, 'rt-m':{}, 'car-start':{value:75}
};
let locked=false, draws=0;
const steps=[];
Object.assign(ctx,{
  $:id=>dom[id], RT:{km:450,inf:[450,400]}, document:{createElement:()=>({
    dataset:{},querySelector:s=>fields[s]??={},remove(){delete dom[this.id];}
  })},
  Date:class extends Date {constructor(...args){super(...(args.length?args:['2027-03-05T00:01:00']));}},
  adim:e=>steps.push(e), plusGate:()=>locked, rtSf:()=>1, dist:k=>k+' km', dv:x=>x, dU:()=>'km',
  opNew:()=>'', planLinks:()=>'', rtAlong(points,d){draws++; dom['rt-al'].innerHTML=ctx.rtPlanHtml(points,d);}
});
vm.runInContext([block('function rtInfo(','/* Weather on the way'), block('function rtAgain('),
  block('function pct('),block('function rtNet(','/* The whole plan')].join('\n'),ctx);
ctx.ST.tr.s=out.map(o=>o[1]);
out.forEach((o,i)=>ctx.stationRefs.set(o[1],{country:'tr',i}));
ctx.rtAlong.last=[out,ctx.RT];
ctx.rtAgain();
const warning=dom['rt-holiday'];
assert.ok(warning && fields.input.checked);
assert.match(fields.p.textContent,/%75/);
assert.match(dom['rt-al'].innerHTML,/Yedek: A140/);
assert.match(dom['rt-al'].innerHTML,/data-reports="tr"/);
for (const [link] of dom['rt-al'].innerHTML.matchAll(/<a .*?<\/a>/gs)) assert.doesNotMatch(link,/<button/);
assert.match(dom['rt-al'].innerHTML,/Yakında başka hızlı şarj yok/);
fields.input.checked=false;
fields.input.onchange();
assert.equal(draws,2);
assert.equal(warning,dom['rt-holiday']);
assert.doesNotMatch(dom['rt-al'].innerHTML,/rt-backup/);
assert.match(dom['rt-al'].innerHTML,/rt-wait/);
locked=true;
fields.input.checked=true;
fields.input.onchange();
assert.equal(dom['rt-al'].innerHTML.match(/id="rt-plus"/g)?.length,1);
assert.deepEqual(steps,['teklif_kutu']);
assert.doesNotMatch(dom['rt-al'].innerHTML,/rt-details|rt-backup|rt-wait/);
assert.ok(fields.input.checked);
ctx.RT.km=180;
ctx.rtAlong.last=[[],ctx.RT];
ctx.rtAgain();
assert.match(fields.strong.textContent,/%20.*%10/);
ctx.holidayCard(ctx.RT,149);
assert.equal(dom['rt-holiday'],undefined);
report('anahtar, yeniden çizim, Plus ve geri dönüş metni',true,4);

// With no charge entered, preview a full battery using the selected reserve.
ctx.NV=null;
ctx.cockpit={entered:()=>false,chargingPlan:ctx.rtPlan};
const preview={km:255};
assert.equal(ctx.rtPlanHtml(out,preview),'');
preview.holiday=true;
const offer=ctx.rtPlanHtml(out,preview);
assert.equal(offer.match(/id="rt-plus"/g)?.length,1);
assert.doesNotMatch(offer,/\d/);
ctx.NV={};
assert.equal(ctx.rtPlanHtml(out,preview),'');
ctx.NV=null;
locked=false;
assert.equal(ctx.rtPlanHtml(out,preview),'');
ctx.cockpit=null;
report('şarj girilmeden tatil rezervi, tek teklif, sürüş ve Plus',true,5);

const button={}, oldList={hidden:true,isConnected:true};
dom['si-wait']=Object.assign(button,{setAttribute(){}});
dom['si-places']=oldList;
const late=Promise.withResolvers();
ctx.fetch=()=>late.promise;
ctx.waitWire([41,31]);
button.onclick();
oldList.isConnected=false;
dom['si-places']={hidden:true,isConnected:true};
ctx.waitWire(c);
button.onclick();
late.resolve({ok:true,json:async()=>({elements:places([41,31])})});
await new Promise(resolve=>setImmediate(resolve));
assert.match(dom['si-places'].innerHTML,/bulunamadı/);
assert.equal(oldList.innerHTML,undefined);
report('geç yanıt başka karta yazılmaz',true,1);

// Test-only stations and car. Keep the real route, station card, Plus and report code.
const stations=[
  [40.0001,30.8,22,1,0,'Mola AC'],[40,30.8,180,6,0,'Mola DC'],
  [40,30.64,50,1,0,'Çınar'],[41.061,29.007,90,2,0,'Kıyı']
];
const hooks=`
window.tatilTest={
  ready:()=>ST.tr && myCar && stShown==='tr',
  route(short){
    myCar=['Test',60,300,'wltp',150,11]; wx=sample(); $('car-start').value=75;
    delete REP.tr;
    routeTo({n:'Ankara',la:40,lo:short?29.9:32.75,me:[40,29],from:'Bursa',
      stops:short?[]:[{n:'Mola DC',la:40,lo:30.8}]});
  },
  info:()=>RT?.inf, again:rtAgain, siteOpen
};`;
function inject(source){
  return source.replace('function navStart(d)',()=>hooks+'\nfunction navStart(d)')
    .replace('ST[l] = j && j.s',()=>`if(l==='tr'){j.s=${JSON.stringify(stations)};j.ops=['Test'];j.n=j.s.length;} ST[l] = j && j.s`);
}
const build=(flags,h)=>inject(appHtml({...flags,tatil:1,rwx:0},h));
const headers={'access-control-allow-origin':'*'};
const shots=process.env.SHOTS;
async function shot(page,size,which){
  if (!shots || size[0]>390) return;
  mkdirSync(shots,{recursive:true});
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  await page.screenshot({path:join(shots,which+'-'+size.join('x')+'.png'),animations:'disabled'});
}
async function checkSize(page,selector){
  const bad=await page.evaluate(sel=>[...document.querySelectorAll(sel)].filter(el=>
    el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.className),selector);
  assert.deepEqual(bad,[]);
}
async function cards(browser,size){
  const {page,context,net,errors}=await open(browser,{build,size,theme:size[0]>390?'gece':'gun'});
  const box=page.locator('#rt-holiday'), toggle=box.locator('input'), rows=page.locator('#rt .ev-line');
  const list=page.locator('#si-places');
  const date=s=>page.clock.setFixedTime(new Date(s+'T10:00:00+03:00'));
  const route=async(short=false)=>{
    await page.evaluate(v=>tatilTest.route(v),short);
    await page.waitForFunction(()=>tatilTest.info() && fixture.plan.fast);
  };
  let calls=0;
  const {promise:delayed,resolve:release}=Promise.withResolvers();
  try {
    await page.route('https://evpark-report.vardan.systems/**',r=>r.fulfill({headers,json:{
      now:2000,s:[['40.0001,30.8000','queue',2,1999],['40.0001,30.8000','broken',1,1990]]
    }}));
    await page.route('https://overpass-api.de/**',async r=>{
      const q=new URLSearchParams(r.request().postData()).get('data');
      calls++;
      if (calls===2) return r.fulfill({headers,status:503,json:{}});
      if (calls===3) return r.fulfill({headers,json:{elements:[]}});
      if (calls===4) await delayed;
      const p=q.includes('500,40,30.8)') ? stations[1] : stations[3];
      return r.fulfill({headers,json:{elements:places(p)}});
    });
    await page.waitForFunction(()=>fixture.map?.getLayer('st-pt'));
    await date('2027-03-05');
    await route();
    await rows.getByText(/sıra bildirimi 2 · arıza bildirimi 1/).waitFor();
    assert.ok(await toggle.isChecked());
    assert.match(await box.innerText(),/Ramazan Bayramı.*Tahmin/s);
    assert.match(await box.innerText(),/%75/);
    assert.ok(await page.evaluate(()=>fixture.plan.charges.left>=20 && fixture.plan.charges.stops.every(s=>s.arr>=20)));
    assert.equal(await rows.locator('a .rt-wait').count(),0);
    await page.click('#rt .ev-expand');
    await checkSize(page,'#rt,#rt-holiday,.ev-plan-scroll,.rt-details');
    assert.ok(await page.evaluate(()=>{
      const rect=document.getElementById('rt-go').getBoundingClientRect();
      return rect.top>=0 && rect.bottom<=innerHeight+1;
    }));
    await shot(page,size,'rota');
    if (shots){
      await page.locator('.rt-backup').first().scrollIntoViewIfNeeded();
      await shot(page,size,'plan');
    }
    await toggle.click();
    assert.equal(await rows.locator('.rt-backup').count(),0);
    assert.match(await rows.innerText(),/sıra bildirimi 2 · arıza bildirimi 1/);
    await page.evaluate(()=>tatilTest.again());
    assert.equal(await box.count(),1);
    assert.ok(!await toggle.isChecked());
    await toggle.click();
    const backup=rows.locator('.rt-backup');
    assert.match(await backup.innerText(),/Yedek: Çınar · 50 kW · .* km önce/);
    const oldCalls=net.routes.length;
    await backup.click();
    assert.equal(await page.innerText('#si-name'),'Çınar');
    assert.equal(calls,0);
    await page.click('#site-x');
    await rows.locator('.rt-wait').click();
    await list.getByText('Lokanta').waitFor();
    assert.equal(await page.innerText('#si-name'),'Mola DC');
    assert.equal(await list.locator('ul').count(),6);
    assert.equal(await list.locator('li b').count(),0);
    assert.equal(await list.locator('ul').first().locator('li').count(),3);
    assert.equal(net.routes.length,oldCalls);
    await checkSize(page,'#site,#si-places');
    await shot(page,size,'istasyon');
    await page.click('#si-wait');
    await page.click('#si-wait');
    await list.getByText('Lokanta').waitFor();
    assert.equal(calls,1);
    await page.click('#site-x');
    await backup.click();
    await page.click('#si-wait');
    await list.getByText('Yeniden dene').click();
    await list.filter({hasText:/bulunamadı/}).waitFor();
    assert.equal(calls,3);
    await page.evaluate(()=>tatilTest.siteOpen(3));
    const request=page.waitForRequest('https://overpass-api.de/**');
    await page.click('#si-wait');
    await request;
    await page.evaluate(()=>tatilTest.siteOpen(2));
    await page.click('#si-wait');
    await list.filter({hasText:/bulunamadı/}).waitFor();
    const done=page.waitForResponse('https://overpass-api.de/**');
    release();
    await (await done).finished();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.match(await list.innerText(),/bulunamadı/);
    await page.click('#site-x');
    await route(true);
    assert.equal(await box.count(),0);
    await date('2027-02-18');
    await route();
    assert.equal(await box.count(),0);
    await date('2027-02-19');
    await route();
    assert.ok(!await toggle.isChecked());
    await toggle.click();
    await page.evaluate(()=>{fixture.lockPlus(); tatilTest.again();});
    await page.waitForSelector('#rt-plus');
    assert.ok(await toggle.isChecked());
    assert.equal(await page.locator('#rt .rt-details').count(),0);
    for (const lang of ['de','ar','ja']){
      await page.evaluate(l=>fixture.language(l),lang);
      assert.equal(await page.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
      assert.ok((await box.innerText()).includes(ctx.I18N.Forecast[ctx.LANGS.indexOf(lang)-1]));
      await checkSize(page,'#rt-holiday,.ev-plan-scroll');
    }
    // Hata durumunu sınamak için verilen 503 tarayıcı konsoluna da yazılır; yalnız o satır sayılmaz.
    assert.deepEqual(errors.filter(e=>!/status of 503 .*overpass-api\.de/.test(e)),[]);
    report('rota, istasyon, gecikme, Plus '+size.join('×'),true,1);
  } finally { release(); await context.close(); }
}
async function website(browser){
  const {page,context}=await open(browser,{kind:'web'});
  try {
    await page.route('http://127.0.0.1:8127/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:inject(html)}));
    await page.route('https://router.project-osrm.org/**',r=>{
      const data=response([[29,40],[32.75,40]]);
      data.routes[0].duration=20000;
      return r.fulfill({headers,json:data});
    });
    await page.addInitScript(()=>{
      window.EVP_FLAGS={tatil:1};
      localStorage.setItem('evpark-lang','tr'); localStorage.setItem('evpark-onb','1');
      localStorage.setItem('evpark-car','BMW|i5 eDrive40|2025');
    });
    await page.clock.setFixedTime(new Date('2027-01-01T10:00:00+03:00'));
    await page.goto('http://127.0.0.1:8127/');
    await page.waitForFunction(()=>window.tatilTest?.ready());
    await page.evaluate(()=>tatilTest.route(false));
    await page.waitForSelector('#rt-holiday input:checked');
    assert.match(await page.innerText('#rt-holiday'),/Yılbaşı tatili/);
    await page.click('#rt-holiday input');
    assert.equal(await page.locator('#rt-holiday').count(),1);
    report('web rota kartı',true,1);
  } finally {await context.close();}
}
if (!process.argv.includes('--core')) await run(async browser=>{
  for (const size of [[390,844],[360,640],[820,1180]]){
    try { await cards(browser,size); }
    catch(e){ report('kartlar '+size.join('×'),false,1,e.stack); }
  }
  try { await website(browser); }
  catch(e){ report('web rota kartı',false,1,e.stack); }
});

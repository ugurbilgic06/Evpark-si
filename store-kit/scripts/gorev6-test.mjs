import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {appHtml} from './app-html.mjs';
import {flags,languages,open,origin,end,stop,report,deadline} from './check-browser.mjs';
import {scene} from './check-screens.mjs';
import {preview,driving,withPlaces} from './gorev6-scenes.mjs';

const html=appHtml(flags);
function section(from,to){
  const a=html.indexOf(from), b=html.indexOf(to,a+1);
  assert.ok(a>=0 && b>a,from);
  return html.slice(a,b);
}
function check(label,fn){
  try{report(label,true,fn());}catch(e){report(label,false,1,e.stack);}
}
const dictionary=readFileSync(new URL('../../i18n.js',import.meta.url),'utf8');
const base=vm.runInNewContext(dictionary+';I18N');
const words=vm.runInNewContext(dictionary+';I18N',{window:{EVP_FLAGS:flags}});
const keys=Object.keys(words).filter(k=>!base[k]);
languages.forEach((lang,i)=>check('harita, şarj ve yerler/'+lang,()=>{
  assert.ok(keys.length>=20);
  for (const k of keys){
    assert.equal(words[k].length,13,k);
    assert.ok(words[k][i]?.trim(),k);
    assert.equal(words[k][i].split('%s').length,k.split('%s').length,k);
  }
  return keys.length;
}));

check('harita/tr en yakın ≥50 kW, 15 km liste fiyatı, 25 km güç, konumsuz ve eksik veri',()=>{
  const ctx=vm.createContext({lang:'tr',cockpit:{},dist:String,dSym:()=>'₺',cfmt:n=>'₺'+n,
    Tf:(k,v)=>words[k][0].replace('%s',v),tarIn:()=>ctx.tar});
  for (const [a,b] of [['function nf(n)','/* Live free'],['function netWords(','function netUrl('],
    ['function ownPr(','function ownTxt('],['function prAt(','function idleFee('],
    ['function highlights(','function scheduleSlides(']]) vm.runInContext(section(a,b),ctx);
  const tar=ctx.tar={cur:'₺',nets:[['Alpha',2,12],['Beta',1,10],['Gamma',1,0]]};
  const data={ops:['Alpha','Beta','Gamma'],pr:[[9],[3]],s:[
    [0,0,22,1,1,'AC'],[.001,0,50,1,2,'Yakın'],[.01,0,75,1,1,'Ağ'],
    [.12,0,100,1,0,'Yerel',1,0,0,0,1],[.16,0,350,1,0,'Güç',1,0,0,0,2],
    [.24,0,500,1,0,'Uzak']]};
  const get=()=>ctx.highlights(data,'tr',[0,0],ctx.tar).nearby;
  assert.deepEqual(Array.from(get(),c=>c.i),[1,3,4]);
  assert.match(get()[1].criterion,/15 km.*liste/);
  assert.equal(get()[1].caption,'Alpha · 100 kW');
  assert.equal(get()[1].value,'₺9');
  data.s[3][10]=0;
  assert.equal(get()[1].i,2);
  const result=ctx.highlights(data,'tr',null,tar);
  assert.equal(result.national[0].value,'6');
  assert.match(result.national[0].detail,/5 hızlı/);
  assert.equal(result.national[1].i,5);
  assert.equal(result.national[2].detail,'Beta');
  ctx.tar=null;
  assert.equal(get().some(x=>x.kind==='cheapest'),false);
  return 10;
});
check('harita/tr istasyonun kendi fiyatı para birimi gelince görünür',()=>{
  const ctx=vm.createContext({lang:'tr',cockpit:{},dist:String,dSym:()=>'₺',CINT:{},CSUF:{},
    cfmt:n=>'₺'+n,Tf:k=>k,tarIn:()=>ctx.tar});
  for(const [a,b] of [['function nf(n)','/* Live free'],['function fx(','/* Miles for'],
    ['function sym(','function cur('],['function ownPr(','function ownTxt('],
    ['function prAt(','function idleFee('],['function highlights(','function scheduleSlides(']]) vm.runInContext(section(a,b),ctx);
  const data={ops:['Test'],pr:[[.79]],s:[[0,0,60,1,0,'Redruth',1,0,0,0,1]]};
  const cards=()=>ctx.highlights(data,'en',[0,0],ctx.tar);
  for(ctx.tar of [null,{nets:[['Test',0,.8]]}]){
    assert.doesNotMatch(JSON.stringify(cards()),/₺|£|kWh|cheapest|network/);
  }
  ctx.tar={cur:'£',nets:[]};
  assert.equal(cards().nearby[0].caption,'Test · 60 kW · £0,79/kWh');
  assert.equal(cards().nearby[1].value,'£0,79');
  return 4;
});
check('tarayıcı/tr Playwright dizini dışarıdan alınır',()=>{
  assert.doesNotMatch(readFileSync(new URL('./check-browser.mjs',import.meta.url),'utf8'),/PLAYWRIGHT_BROWSERS_PATH|pw-browsers/);
  return 1;
});
check('son hedefler ve araç/tr → de Ev ve İş yıldızı, kota ve aynı yerdeki istasyon',()=>{
  const home={la:41,lo:29,n:'Ihlamur'},work={la:42,lo:30,n:'Levent'};
  const list=[], star={setAttribute(){},addEventListener(_,fn){this.click=fn;}};
  const history=new Map();
  const ctx=vm.createContext({I18N:words,lang:'tr',Tf:k=>words[k][languages.indexOf(ctx.lang)],
    localStorage:{getItem:k=>history.get(k),setItem:(k,v)=>history.set(k,v)},carState(){},
    cmGet:()=>({home,work}),favs:()=>list,favHas:()=>false,favToggle:()=>list.push(ctx.RT),$:()=>star});
  vm.runInContext(section('const placeName=', 'const placeAdd=')+section('function favIs(','function favName(')+
    section('function navPlace(','function navSearchClose(')+
    section('function savedPlaces(','function canSave(')+section('function rtFav()', "document.addEventListener('click'"),ctx);
  ctx.cockpit=ctx;
  for(const p of ctx.carFavourites()) ctx.navRemember(p);
  ctx.lang='de';
  const recent=ctx.navRecent();
  assert.deepEqual(Array.from(recent,p=>p.n),['İş','Ev']);
  for(const p of recent){
    ctx.RT=p;ctx.rtFav();assert.equal(star.disabled,true);star.click();
  }
  assert.equal(list.length,0);
  list.push(...recent,{...home,n:'Koru DC'});
  assert.deepEqual(Array.from(ctx.carFavourites(),p=>p.n),['Zuhause','Arbeit','Koru DC']);
  ctx.RT=list.at(-1);ctx.rtFav();assert.equal(star.disabled,false);
  return 6;
});
check('rota ve sürüş/tr geciken İş verisi yeni seçimi ve ülkeyi değiştirmez',()=>{
  const pending=[],events=[],home={c:'tr',n:'Ev'},work={c:'at',n:'İş'};
  const ctx=vm.createContext({NV:null,stShown:'tr',navPlace:p=>p,stGet:(_,fn)=>pending.push(fn),
    stHere:c=>events.push(c),routeTo:p=>events.push(p.n)});
  vm.runInContext(section('let submission;','function limit(input)')+section('function routeFavourite(','function savedPlaces('),ctx);
  ctx.routeFavourite(work);ctx.routeFavourite(home);
  pending.shift()({});
  assert.deepEqual(events,['Ev']);
  ctx.routeFavourite(work);ctx.NV={d:home};pending.shift()({});
  assert.deepEqual(events,['Ev']);
  ctx.NV=null;ctx.routeFavourite(work);ctx.cancelForm();pending.shift()({});
  assert.deepEqual(events,['Ev']);
  return 3;
});
check('sürüş/tr boş aramada Ev ve İş satırından sonra geciken ek süreler',()=>{
  const el=()=>({children:[],append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},setAttribute(){}});
  const box=el(),places=[{n:'A'},{n:'B'}],stops=[];
  let paint;
  const ctx=vm.createContext({NV:{d:{},stops:[]},same:()=>false,hesc:String,Tf:String,extraTime:m=>'+'+m,
    button(key){const b=el();if(key==='Add stop') stops.push(b);return b;},
    add(parent,tag,cls,html){const node={...el(),cls,html};parent.append(node);return node;},
    detours(n,ps,removing,fn){paint=fn;}});
  vm.runInContext(section('function results(box,','let submission;'),ctx);
  ctx.results(box,places);
  box.children.unshift(el());
  for(const i of [1,0]){places[i].extra=i+2;paint(i,places[i]);}
  assert.deepEqual(stops.map(b=>b.children[0].html),['+2','+3']);
  return 2;
});
check('rota ve sürüş/tr çizgiye uzaklık ve 4 px fark',()=>{
  const path=y=>({co:[[0,y],[0,y],[200,y]]});
  let picked;
  const RT={ai:0,alts:[path(0),path(50),path(54)],pick:i=>picked=i};
  const ctx=vm.createContext({RT,NV:null,MAP:{project:([x,y])=>({x,y}),getLayer:()=>true},pickWay:RT.pick});
  vm.runInContext(section('function roadDistance(','function clearWays('),ctx);
  const tap=y=>{picked=null;ctx.tapWay({point:{x:100,y}});return picked;};
  assert.equal(tap(26),null);
  assert.equal(tap(27),1);
  assert.equal(tap(74),2);
  assert.equal(tap(78),2);
  assert.equal(tap(79),null);
  ctx.NV={ways:{...RT,until:[null,200,null]}};
  assert.equal(tap(70),1);
  assert.equal(tap(75),null);
  return 7;
});

check('rota ve sürüş/tr menzil, hız, hava, şarj renkleri, Plus ve yetersiz şarj',()=>{
  const b=()=>({removeAttribute(){},setAttribute(){}});
  const strip=b(), gauge=b(), choices=b();
  const ctx=vm.createContext({myCar:['Test',80,500,'wltp'],entered:true,wx:{live:false},lang:'tr',
    strip,icon:()=>'',hesc:String,tr:k=>words[k]?.[0]||k,Tf:k=>k,cln:k=>k+' ',pct:n=>'%'+n,
    $:id=>({'car-start':{value:80},'car-speed':{value:120},'rt-ways':choices,'ev-drive-energy':gauge})[id],
    rtWx(){},dk:x=>x,navDur:r=>r.sec,fmtMin:m=>m+' dk',dist:k=>k+' km'});
  for(const [a,z] of [['function spd(kmh)','function carDraw('],['function rtV(','function rtInfo('],
    ['function effectiveRange(','function chargeSeconds(']]) vm.runInContext(section(a,z),ctx);
  for(const [n,tone] of [[9,'low'],[10,'amber'],[19,'amber'],[20,'normal']]) assert.match(ctx.levelText(n),new RegExp(tone));
  const d={inf:[100,80],ai:0,wx:{F:.8},alts:[{dist:100000,sec:4800},{dist:200000,sec:5400}]};
  ctx.routeLevel(d);
  assert.match(strip.innerHTML,/≈%55/);
  assert.match(choices.innerHTML,/≈%55/);
  assert.ok(ctx.rtSf(200,90)<1);
  assert.ok(choices.innerHTML.includes('≈%'+Math.round(80-40/ctx.rtSf(200,90))));
  d.inf=[400,400];d.charges={stops:[{}],left:17};
  ctx.routeLevel(d);assert.match(strip.innerHTML,/≈%17.*Stops 1/);
  d.charges=null;d.inf=[450,400];ctx.routeLevel(d);assert.match(strip.innerHTML,/Şarj gerekiyor/);
  const n={r:{dist:100000},level:80,along:20000,plan:{offset:0,wx:{F:.8},sf:1}};
  ctx.consume(n,20000);ctx.consume(n,19000);ctx.driveLevel(n);
  assert.equal(n.level,75);assert.match(gauge.innerHTML,/≈%75.*Varışta.*≈%55/);
  n.plan.charges={stops:[{o:[30],suggested:true},{o:[40],arr:70}]};
  ctx.driveLevel(n);assert.match(gauge.innerHTML,/Durakta.*≈%70/);
  ctx.entered=false;ctx.routeLevel(d);assert.match(strip.innerHTML,/Şarj durumunu girin/);
  ctx.myCar=null;ctx.routeLevel(d);assert.match(strip.innerHTML,/Aracınızı seçin/);
  ctx.driveLevel(n);assert.match(gauge.innerHTML,/Şarjı girin/);
  return 16;
});

check('sürüş/tr 300 km değişken hava, durak ve kalan yol',()=>{
  const gauge={removeAttribute(){}};
  const ctx=vm.createContext({myCar:['Test',80,500],wx:{live:false},entered:true,siSlow:()=>1,
    icon:()=>'',tr:k=>words[k][0],hesc:String,pct:v=>'%'+v,$:()=>gauge});
  for(const [a,b] of [['function effectiveRange(','function chargeSeconds('],
    ['function rtPlan(','/* The network,'],['function dcTab(','function chargeMin(']]) vm.runInContext(section(a,b),ctx);
  ctx.cockpit={entered:()=>true,chargeUsed:ctx.chargeUsed};
  const d={sf:1,level:80,km:300,offset:0,wx:{F:300/480,seg:[[0,200,1.4,10],[200,Infinity,2,-5]]}};
  d.charges=ctx.rtPlan([[200,[41,29,150,4,0,'Test']]],d,true);
  assert.equal(Math.round(d.charges.stops[0].arr),24);
  const n={plan:d,r:{dist:300000},level:80};
  for(const at of [100000,190000,189000,200000]){
    ctx.consume(n,at);n.along=at;ctx.driveLevel(n);
    assert.ok(n.level>=23.999);
    assert.match(gauge.innerHTML,/Durakta.*≈%24/);
  }
  assert.equal(Math.round(n.level),24);
  ctx.consume(n,210000);
  assert.equal(Math.round(n.level),20);
  return 11;
});
check('sürüş/tr alternatifin önbellekteki havası ve geçilen dilimler',()=>{
  const gauge={removeAttribute(){}};
  const ctx=vm.createContext({myCar:['Test',80,500],entered:true,wx:{live:false},navRemT:()=>9000,
    rtAt:()=>[0,0],rtSf:()=>1,rtAlong(){},rtWx(){},navShow(){},$:id=>id==='nav-panel'?{dataset:{},hidden:true}:gauge,
    icon:()=>'',tr:k=>words[k][0],hesc:String,pct:v=>'%'+v});
  vm.runInContext(section('function effectiveRange(','function chargeSeconds(')+
    section('function wayWeather(','// Project onto actual segments'),ctx);
  const weather={F:.8,seg:[[0,100,1,20],[100,150,1.5,0],[150,175,1.4,0],[175,Infinity,1.6,-5]]};
  const n={d:{ai:1,wxc:{way0:{F:1},way1:weather}},r:{dist:200000,cum:[0],co:[[0,0],[1,1]]},
    level:80,along:0,si:0,legStart:0,stops:[]};
  ctx.remainingPlan(n,true);ctx.driveLevel(n);
  assert.equal(n.plan.wx.F,.8);
  assert.match(gauge.innerHTML,/Varışta.*≈%30/);
  n.along=120000;n.level=54;
  ctx.remainingPlan(n,true);ctx.driveLevel(n);
  assert.match(gauge.innerHTML,/Varışta.*≈%30/);
  ctx.consume(n,130000);
  assert.equal(n.level,51);
  assert.equal(weather.seg[1][0],100);
  n.along=175000;n.level=24;ctx.driveLevel(n);
  assert.match(gauge.innerHTML,/Varışta.*≈%16/);
  n.level=25;ctx.remainingPlan(n);ctx.driveLevel(n);
  assert.match(gauge.innerHTML,/Varışta.*≈%17/);
  assert.equal(n.plan.wx.F,1/1.6);
  return 8;
});
check('sürüş ve sonraki rota/tr yalnız elle girilen şarj kaydedilir',()=>{
  const start={value:'80',dispatchEvent(e){this.oninput(e);}},form={},strip={removeAttribute(){}};
  const stored={'evpark-level':80},NV={level:70,plan:{offset:0,sf:1}};
  const ctx=vm.createContext({NV,Event,entered:true,level:{value:'25'},battery:{},one:()=>form,
    $:id=>id==='car-start'?start:{removeAttribute(){}},
    cmPut:(k,v)=>stored[k]=v,refresh(){},showAssumption(){},remainingPlan(){},myCar:['Test',80,500],
    strip,icon:()=>'',tr:k=>words[k][0],hesc:String,pct:v=>'%'+v,wx:{live:false},rtSf:()=>1});
  vm.runInContext(section("$('car-start').oninput =", 'function changeLevel(')+
    section('function effectiveRange(','function chargeSeconds('),ctx);
  form.onsubmit();
  assert.equal(NV.level,25);
  ctx.consume(NV,10000);
  assert.equal(NV.level,23);
  assert.equal(stored['evpark-level'],25);
  assert.equal(start.value,'25');
  ctx.NV=null;ctx.routeLevel({inf:[10,10]});
  assert.match(strip.innerHTML,/Şimdi.*%25.*Varışta.*≈%23/);
  return 5;
});
check('sürüş/tr seçimden sonra gelen hava yalnız seçili yolu yeniler',()=>{
  const d={ai:1,wxc:{}}, n={d,plan:{cachedOnly:true}};
  let refresh=0;
  const ctx=vm.createContext({d,NV:n,RT:d,r:{F:.8},cockpit:{ways(){},remainingPlan(trip,cachedOnly){
    assert.equal(trip,n);assert.equal(cachedOnly,true);refresh++;
  }}});
  const receive=vm.runInContext('(key=>{'+section('d.wxc[key] = r;', 'd.wx = r;\n    rtAgain()')+'})',ctx);
  receive('way0');assert.equal(refresh,0);
  receive('way1');assert.equal(refresh,1);
  assert.equal(d.wxc.way1.F,.8);
  return 3;
});

async function tapBeside(page,i){
  await page.evaluate(i=>{
    const m=fixture.map,r=fixture.plan.alts[i],j=Math.floor(r.co.length*.7);
    if (fixture.state) m.fire('movestart',{originalEvent:new MouseEvent('mousedown')});
    m.jumpTo({center:r.co[j],pitch:0,bearing:0,zoom:16,padding:{left:0,top:0,right:0,bottom:0}});
    const a=m.project(r.co[j]),b=m.project(r.co[j+1]);
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    const p={x:(a.x+b.x)/2-20*dy/len,y:(a.y+b.y)/2+20*dx/len};
    m.fire('click',{point:Object.assign(a.clone(),p),lngLat:m.unproject([p.x,p.y]),originalEvent:new MouseEvent('click')});
  },i);
  await page.waitForFunction(i=>fixture.plan.ai===i,i);
}

export async function gorev6Tests(browser){
  async function screen(name,test,opts={}){
    const label=(opts.size||[390,844]).join('x')+'/'+(opts.theme||'gun')+'/'+name;
    let app;
    try{
      app=await deadline(open(browser,opts),24000);
      const n=await deadline(test(app),28000);
      assert.deepEqual(opts.offline?app.errors.filter(e=>!e.includes('net::ERR_INTERNET_DISCONNECTED')):app.errors,[]);
      report(label,true,n);
    }catch(e){report(label,false,1,e.message.slice(0,460));}
    finally{if(app) await deadline(app.context.close(),5000).catch(e=>report(label+' kapatma',false,1,e.message));}
  }
  const short={size:[360,640]};
  // Intercept the external handoff as well as any premature network request.
  async function watchMaps({page,context}){
    const requests=[];
    context.on('request',r=>{ if (new URL(r.url()).hostname.endsWith('google.com')) requests.push(r.url()); });
    await page.evaluate(()=>{ window.openedMaps=[]; window.open=(...args)=>openedMaps.push(args); });
    return async (...queries)=>{
      assert.deepEqual(requests,[]);
      assert.deepEqual(await page.evaluate(()=>openedMaps),queries.map(q=>[
        'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q.trim()),'_blank','noopener'
      ]));
    };
  }
  await screen('Google Haritalar/tr arama bitince en sonda, metin aynen',async app=>{
    const {page,net}=app, opened=await watchMaps(app);
    const q='  Çağla Mah.  Çiçek Sk. No: 7 & İzmir #2  ';
    const gate=Promise.withResolvers();
    net.onPhoton=async()=>{await gate.promise;return [{properties:{name:'Çiçek'},geometry:{coordinates:end}}];};
    await page.click('.ev-search');
    const input=page.locator('#ev-query'), box=page.locator('.ev-results');
    try{
      for(const text of ['','Ç','Çi',q]){
        await input.fill(text);
        assert.equal(await box.locator('.gm-open').count(),0);
      }
      await page.waitForRequest('https://photon.komoot.io/**');
      assert.equal(await box.locator('.gm-open').count(),0);
      await opened();
    }finally{gate.resolve();}
    const last=box.locator('article + .gm-open:last-child');
    await last.waitFor();
    assert.equal(await last.innerText(),"Google Haritalar'da aç");
    assert.ok((await last.boundingBox()).height>=44);
    assert.ok(net.photon.includes('Çağla Çiçek Sokak 7 & İzmir #2'));
    await input.press('Enter'); await opened();
    await last.click(); await opened(q);
    assert.equal(await input.inputValue(),q);
    await input.fill('Çi');
    await box.getByText('Çiçek',{exact:true}).waitFor();
    assert.equal(await box.locator('.gm-open').count(),0);
    return 1;
  },short);
  await screen('Google Haritalar/tr sonuç yok, rota alanlarında yalnız açık seçim',async app=>{
    const {page,net}=app, opened=await watchMaps(app);
    net.onPhoton=()=>[];
    await page.evaluate(()=>fixture.view('trip'));
    const from=page.locator('#rp-a'), to=page.locator('#rp-b');
    await from.fill('Silifke #1');
    await page.waitForSelector('#rp-sa .gm-open');
    await from.press('ArrowDown'); await from.press('Enter'); await opened('Silifke #1');
    await from.fill('');
    await to.fill('Bilinmeyen & Yer');
    await page.waitForSelector('#rp-sb .gm-open');
    await to.press('Enter');
    await page.waitForSelector('#rp-out .gm-open');
    await opened('Silifke #1');
    await to.fill('Başka yer');
    await page.waitForSelector('#rp-sb .gm-open');
    assert.equal(await page.locator('#rp-out .gm-open').count(),0);
    await to.press('ArrowUp'); await to.press('Enter');
    await opened('Silifke #1','Başka yer');
    assert.equal(net.routes.length,0);
    return 2;
  },short);
  await screen('Google Haritalar/tr eksik bina numarası, seçimden sonra da aynı sorgu',async app=>{
    const {page,net}=app, opened=await watchMaps(app);
    const q='İhsaniye Mah. Alaaddin Blv. No: 3/B Selçuklu';
    net.onPhoton=()=>[
      {properties:{countrycode:'TR',type:'street',name:'Alaaddin Bulvarı'},geometry:{coordinates:end}},
      {properties:{name:'Durak'},geometry:{coordinates:stop}}
    ];
    await page.click('.ev-search'); await page.fill('#ev-query',q);
    const first=page.locator('.ev-results article').first();
    await first.locator('small + .gm-open').waitFor();
    assert.match(await first.innerText(),/Bina numarası/);
    await opened();
    await first.locator('.gm-open').click(); await opened(q);
    await first.locator('.ev-yellow').click();
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    await page.click('#rt-address .gm-open'); await opened(q,q);
    assert.equal(await page.evaluate(()=>fixture.plan.n),'Alaaddin Bulvarı');
    return 2;
  });
  await screen('Google Haritalar/tr çevrimdışı uyarı ve arama',async app=>{
    const {page}=app, opened=await watchMaps(app);
    await page.waitForSelector('#map-off');
    await page.click('.ev-search'); await page.fill('#ev-query','Çınar #7');
    const button=page.locator('.ev-results .gm-open');
    await button.waitFor();
    assert.match(await page.innerText('.ev-results'),/Bu yer bulunamadı/);
    await opened(); await button.click(); await opened('Çınar #7');
    assert.equal(await page.inputValue('#ev-query'),'Çınar #7');
    return 1;
  },{...short,offline:true,theme:'gece'});
  await screen('Google Haritalar/tr sürüşte durak ararken rota korunur',async app=>{
    const {page,net}=app, opened=await watchMaps(app);
    await page.evaluate(({origin,end})=>fixture.navStart({...fixture.target(end,'Son'),me:origin.slice().reverse()}),{origin,end});
    await page.waitForFunction(()=>fixture.state?.r&&!fixture.state.busy);
    const trip=await page.evaluate(()=>fixture.state.trip);
    net.onPhoton=()=>[];
    await page.click('#nav-search'); await page.click('[data-category="5"]');
    await page.fill('#nav-q','Şarj & Çay');
    await page.waitForSelector('#nav-results .gm-open');
    await page.press('#nav-q','Enter'); await opened();
    await page.press('#nav-q','ArrowDown'); await page.keyboard.press('Enter');
    await opened('Şarj & Çay');
    assert.equal(await page.inputValue('#nav-q'),'Şarj & Çay');
    assert.equal(await page.evaluate(()=>fixture.state.trip),trip);
    assert.equal(net.routes.length,1);
    return 1;
  },short);
  await screen('arama/tr yerel öneri, lisans ve eksik parçada Photon',async({page,context,net})=>{
    const requests=[];
    await context.route('**/poi/**/*.gz',route=>{
      requests.push(route.request().url());
      if (requests.length===1) return route.fulfill({status:404});
      return route.fulfill({body:gzipSync(JSON.stringify([['Koru',end[1],end[0],'','place','',1]]))});
    });
    net.onPhoton=q=>q==='Koru' ? [] : [{properties:{name:q},geometry:{coordinates:end}}];
    await page.click('.ev-search');
    await page.fill('#ev-query','Beşiktaş');
    const result=page.locator('.ev-results .ev-result').first();
    await result.getByText('Beşiktaş',{exact:true}).waitFor();
    assert.doesNotMatch(await result.innerText(),/Overture/);
    await page.fill('#ev-query','Koru');
    await result.getByText(/Overture Maps Foundation/).waitFor();
    assert.match(await result.innerText(),/CDLA-Permissive-2.0 \/ CC0-1.0/);
    assert.equal(requests.length,2);
    return requests.length;
  },short);
  await screen('harita/tr uzaklaşma, önizleme, sürüş ve dönüş',async({page})=>{
    await page.waitForFunction(()=>fixture.map?.getLayer('st-cl'));
    const limits=await page.evaluate(({origin,end})=>{
      const f=fixture, m=f.map;
      const far=()=>m.stop().jumpTo({zoom:0}).getZoom();
      const browse=far();
      f.ui.fitPreview([origin,[5.12,52.09]],{},0);
      const preview=m.getMinZoom();
      f.rtClear();
      const cleared=far();
      f.navStart({...f.target(end,'Son'),me:origin.slice().reverse()});
      return [browse,preview,cleared,far()];
    },{origin,end});
    assert.deepEqual(limits,[4.5,0,4.5,7]);
    await page.waitForFunction(()=>fixture.state?.r);
    assert.equal(await page.evaluate(()=>{fixture.navEnd();return fixture.map.getMinZoom();}),4.5);
    return 5;
  });
  for(const work of [true,false]) await screen('rota/tr taslak Ev durağı → '+(work?'İş':'istasyon favorisi'),async({page,net})=>{
    await page.evaluate(p=>{
      localStorage.setItem('evpark-favs',JSON.stringify([fixture.target(p,'Koru DC')]));
      fixture.view('trip');
    },end);
    await withPlaces(page);
    await page.click('#rp .ev-add');
    await page.click('.ev-results [data-place="home"]');
    await page.click(work?'.ev-favourites [data-place="work"]':'.ev-favourites > button');
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    assert.deepEqual(net.routes.at(-1).points,[origin,stop,work?[29.0238,41.0696]:end]);
    return net.routes.at(-1).points.length;
  });
  await screen('rota formu/13 dil menzil satırı',async({page})=>{
    await page.evaluate(()=>fixture.view('trip'));
    await page.waitForSelector('#ev-form-level');
    let passed=0;
    for(const lang of languages){
      const name='360x640/gece/rota formu/'+lang+' sayı ve birim';
      try{
        const result=await deadline(page.evaluate(async lang=>{
          fixture.language(lang);
          await document.fonts.ready;
          const b=document.querySelector('#ev-form-level'),s=b.querySelector('span'),t=s.firstChild;
          const match=t.data.match(/\d+\s+(km|mi)/);
          const y=i=>{
            const r=document.createRange();
            r.setStart(t,i);r.setEnd(t,i+1);
            return r.getBoundingClientRect().top;
          };
          return {text:t.data,lines:Math.round(s.offsetHeight/parseFloat(getComputedStyle(s).lineHeight)),
            together:!!match && y(match.index)===y(match.index+match[0].length-1),
            fits:b.scrollWidth<=b.clientWidth && s.scrollWidth<=s.clientWidth};
        },lang),3000);
        assert.ok(result.together && result.fits && result.lines>=1 && result.lines<=(lang==='tr'?1:2),JSON.stringify(result));
        report(name,true,result.lines);passed++;
      }catch(e){report(name,false,1,e.message);}
    }
    assert.equal(passed,languages.length);
    return passed;
  },{...short,theme:'gece'});
  await screen('çevrimdışı/tr harita uyarısı ve Ev/İş',async({page})=>{
    await page.waitForSelector('.maplibregl-ctrl-zoom-in');
    await page.waitForSelector('#map-off');
    const clear=await page.locator('.ev-place-pills button').evaluateAll(buttons=>{
      const msg=document.querySelector('#map-off'), r=msg.getBoundingClientRect();
      if (msg.scrollHeight>msg.clientHeight || msg.scrollWidth>msg.clientWidth) throw Error('Uyarı kesildi');
      return buttons.map(b=>b.offsetWidth>0 && b.getBoundingClientRect().bottom<=r.top);
    });
    assert.deepEqual(clear,[true,true]);return clear.length;
  },{...short,offline:true});
  for(const theme of ['gun','gece']) await screen('kamera/ar atıf açma ve kapatma',async({page})=>{
    await page.waitForFunction(()=>fixture.map?.getLayer('st-pt'));
    // The in-memory map style normally has no source attribution.
    await page.evaluate(()=>{
      const m=fixture.map;
      m.addSource('credits-test',{type:'geojson',data:{type:'FeatureCollection',features:[]},
        attribution:'<a href="#map3d">OpenFreeMap</a> · <a href="#map3d">OpenStreetMap</a> · <a href="#map3d">MapLibre</a>'});
      m.addLayer({id:'credits-test',type:'circle',source:'credits-test'});
    });
    await page.waitForSelector('.maplibregl-ctrl-attrib-inner a',{state:'attached'});
    await scene(page,'kamera','ar');
    await page.waitForSelector('#nav-cam');
    const toggle=page.locator('#nav .maplibregl-ctrl-attrib summary');
    const inner=page.locator('#nav .maplibregl-ctrl-attrib-inner');
    assert.ok(await inner.isHidden());
    await toggle.click();
    await inner.waitFor({state:'visible'});
    const hits=await inner.evaluate(el=>{
      const r=el.parentElement.getBoundingClientRect();
      return Array.from(document.querySelectorAll('#nav .nav-hd button,#nav .nav-bot button,#nav-c')).filter(b=>{
        const q=b.getBoundingClientRect();
        return q.width && q.height && getComputedStyle(b).visibility==='visible' &&
          r.left<q.right && r.right>q.left && r.top<q.bottom && r.bottom>q.top;
      }).map(b=>b.id);
    });
    assert.deepEqual(hits,[]);
    assert.match(await inner.innerText(),/OpenFreeMap.*OpenStreetMap/s);
    await toggle.click();
    assert.ok(await inner.isHidden());return 4;
  },{...short,theme});
  await screen('araç/tr aynı noktada farklı istasyon ve gerçek tekrar',async({page})=>{
    await withPlaces(page);
    const names=await page.evaluate(()=>{
      const {home}=JSON.parse(localStorage.getItem('evpark-places'));
      localStorage.setItem('evpark-favs',JSON.stringify([{...home,n:'Ev'},{...home,n:'Koru DC'}]));
      fixture.carState();
      return carStates.at(-1).favs.map(f=>f.n);
    });
    assert.deepEqual(names,['Ev','İş','Koru DC']);return names.length;
  });
  for(const mode of ['rota','sürüş']) await screen(mode+'/tr Durak ekle ile Ev/İş, eski durak ve hedef',async({page,net})=>{
    await withPlaces(page);
    const old=[29.0108,41.0631];
    await page.evaluate(({origin,end,old})=>fixture.routeTo({...fixture.target(end,'Son'),
      me:origin.slice().reverse(),stops:[fixture.target(old,'İlk')]}),{origin,end,old});
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    const drive=mode==='sürüş';
    if(drive){
      await driving(page);
      await page.click('#ev-edit-stops');
      await page.click('#nav-results > button.ev-key:first-of-type');
      await page.click('#nav-results [data-place="work"]');
      await page.waitForFunction(()=>fixture.state?.stops?.length===2 && !fixture.state.busy);
    }else{
      await page.click('#rt .ev-add');
      await page.click('.ev-results [data-place="home"]');
      await page.waitForFunction(()=>fixture.plan?.alts?.length && fixture.plan.stops?.length===2);
    }
    assert.deepEqual(net.routes.at(-1).points,[origin,old,drive?[29.0238,41.0696]:stop,end]);
    return net.routes.at(-1).points.length;
  });
  await screen('harita/tr yabancı rota temizlenince yerel slayt ve Yol tarifi',async({page,net})=>{
    const card=page.locator('.ev-near [data-kind="nearest"]');
    await page.waitForFunction(()=>fixture.map?.getSource('st')?.__l==='tr' && document.querySelector('.ev-near [data-kind="cheapest"]'));
    const original=await card.innerText();
    const station=await card.locator('b').innerText();
    await page.evaluate(()=>{
      localStorage.setItem('evpark-places',JSON.stringify({work:{la:48.21,lo:16.37,c:'at',n:'Wien'}}));
      fixture.ui.routeFavourites();
    });
    await page.click('.ev-place-pills [data-place="work"]');
    await page.waitForFunction(()=>fixture.plan?.c==='at' && fixture.map.getSource('st').__l==='at' && fixture.plan.alts?.length);
    await page.evaluate(()=>fixture.rtClear());
    assert.equal(await page.evaluate(()=>fixture.map.getSource('st').__l),'tr');
    await page.evaluate(()=>new Promise(resolve=>requestIdleCallback(()=>resolve(),{timeout:2000})));
    assert.equal(await card.innerText(),original);
    await card.locator('.ev-directions').click();
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    assert.equal(await page.evaluate(()=>fixture.plan.n),station);
    assert.equal(net.routes.length,2);
    assert.ok(await page.isHidden('#site'));return 5;
  });
  for(const key of ['home','work']) await screen('harita/tr '+key+' tek dokunuş, araç ve varış',async({page,net})=>{
    const shortcut='.ev-place-pills [data-place="'+key+'"]';
    await page.click(shortcut);
    await page.fill('.ev-place-dialog input','Beşiktaş');
    await page.click('.ev-addresses button');
    const name=key==='home'?'Ev':'İş';
    assert.equal(await page.innerText(shortcut),name);
    assert.equal(await page.evaluate(()=>carStates.at(-1).favs[0].n),name);
    assert.equal(net.routes.length,0);
    await page.click('.ev-search');
    assert.equal(await page.locator('.ev-results > :first-child [data-place]').count(),2);
    await page.keyboard.press('Escape');
    await page.click(shortcut);
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    assert.deepEqual(net.routes[0].points,[origin,end]);
    const star=page.locator('#rt-fav');
    assert.ok(await star.isDisabled());
    assert.equal(await star.getAttribute('aria-pressed'),'true');
    await star.evaluate(b=>b.dispatchEvent(new MouseEvent('click',{bubbles:true})));
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('evpark-favs')||'[]').length),0);
    assert.ok(await page.isHidden('.ev-place-pills'));
    await page.evaluate(p=>{
      fixture.ui.receiveFavourites({pendingFavs:[fixture.target(p,'Tekrar')]});
      fixture.navStart(fixture.plan);fixture.fix(p,1000,0);
    },end);
    assert.ok(await page.evaluate(()=>fixture.state.arrived && !fixture.state.offer && !JSON.parse(localStorage.getItem('evpark-favs')||'[]').length));
    await page.evaluate(()=>{fixture.navEnd();fixture.view('trip');});
    await page.click('.ev-place-row:has([data-place="'+key+'"]) button:last-child');
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem('evpark-places'))[k],key),undefined);
    return 11;
  });
  await screen('harita/tr konum kapalı, ülke geneli ve kayıt uyarısı',async({page})=>{
    await page.waitForSelector('.ev-near [data-kind="count"]');
    assert.deepEqual(await page.locator('.ev-near .ev-highlight').evaluateAll(es=>es.map(e=>e.dataset.kind)),['count','power','network']);
    assert.equal(await page.locator('.ev-near .ev-dots button').count(),3);
    assert.equal(await page.locator('.ev-near .ev-dots i').count(),0);
    for (const kind of ['power','network','count']){
      await page.click('[data-show='+kind+']');
      assert.deepEqual(await page.locator('.ev-near .ev-highlight:visible').evaluateAll(es=>es.map(e=>e.dataset.kind)),[kind]);
    }
    await page.click('.ev-place-pills [data-place="home"]');
    await page.click('.ev-place-dialog .ev-here');
    assert.match(await page.innerText('.ev-addresses'),/Konum alınamadı/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('evpark-places')),null);
    return 3;
  },{denied:true});
  await screen('harita/tr konum kaydı, ücretsiz sınır ve iki dil',async({page})=>{
    await page.evaluate(p=>localStorage.setItem('evpark-favs',JSON.stringify([1,2,3].map(n=>({la:40+n,lo:p[0],n:String(n)})))),stop);
    await page.click('.ev-place-pills [data-place="work"]');
    await page.click('.ev-place-dialog .ev-here');
    const list=await page.evaluate(()=>{fixture.language('de');return carStates.at(-1).favs;});
    assert.equal(list.length,4);assert.equal(list[0].n,'Arbeit');
    assert.deepEqual([list[0].lo,list[0].la],origin);
    return 3;
  });
  await screen('rota/tr araç ve şarj eksik, düzey girişi ve yetersiz şarj',async app=>{
    const {page}=app;
    await page.click('#ev-start');
    await preview(app);
    const strip=page.locator('#ev-route-level');
    assert.match(await strip.innerText(),/Aracınızı seçin/);
    await strip.click();
    await page.selectOption('#car-make',{label:'BMW'});
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog:has(#ev-level)',{state:'hidden'});
    assert.match(await strip.innerText(),/Şarj durumunu girin/);
    await strip.click();await page.fill('#ev-level','0');
    await page.click('dialog:has(#ev-level) .ev-yellow');
    assert.match(await strip.innerText(),/Şarj gerekiyor/);
    assert.match(await page.innerText('#rt-m'),/şarj/i);
    await page.evaluate(()=>fixture.view('trip'));
    assert.match(await page.innerText('#ev-form-level'),/Şarj %0 · tahmini menzil 0\s+km/);
    return 5;
  },{fresh:true});
  await screen('rota ve sürüş/tr 20 px yandan seçim',async app=>{
    await preview(app);await tapBeside(app.page,1);
    await driving(app.page);
    await app.page.evaluate(()=>{fixture.plan.wxc={way2:{F:.8,seg:[[0,Infinity,1.25,5]]}};});
    await tapBeside(app.page,2);
    assert.ok(await app.page.evaluate(()=>fixture.state.r===fixture.plan.alts[2] && fixture.state.plan.wx.F===.8));
    return 3;
  });
  await screen('rota/tr güç etiketleri yol seçeneklerini örtmüyor',async app=>{
    await preview(app);
    const {page}=app;
    await page.waitForFunction(()=>fixture.map.loaded() && !fixture.map.isMoving() &&
      document.querySelector('#rt .ev-fast a') && fixture.map.queryRenderedFeatures({layers:['rt-alt-ln']}).length>0);
    const covered=await page.evaluate(()=>{
      const m=fixture.map, origin=m.getContainer().getBoundingClientRect();
      m.fire('idle');
      return Array.from(document.querySelectorAll('.ev-route-kw')).filter(el=>{
        const r=el.getBoundingClientRect();
        return m.queryRenderedFeatures([[r.left-origin.left,r.top-origin.top],[r.right-origin.left,r.bottom-origin.top]],
          {layers:['rt-alt-ln','rt-ln']}).length;
      }).map(b=>b.innerText);
    });
    assert.deepEqual(covered,[]);return covered.length;
  });
  await screen('rota/tr kaydırmadan kalkış, varış ve başlatma',async app=>{
    await preview(app);
    await app.page.waitForSelector('#rt .ev-fast-key');
    const names=await app.page.evaluate(async()=>{
      await document.fonts.ready;
      const box=document.querySelector('.ev-plan-scroll'), b=box.getBoundingClientRect();
      if (box.scrollTop) throw Error('Liste kaymış');
      const go=document.querySelector('#rt-go').getBoundingClientRect();
      if (go.bottom>document.querySelector('.tabs').getBoundingClientRect().top+1) throw Error('Başlatma kesildi');
      return Array.from(box.querySelectorAll('.ev-line .ev-point>div>b')).map(el=>{
        const r=el.getBoundingClientRect();
        if (r.top<b.top-1 || r.bottom>b.bottom+1 || !r.height) throw Error(el.innerText+' kesildi '+JSON.stringify([r,b]));
        return el.innerText;
      });
    });
    assert.deepEqual(names,['Konumum','Sarıyer']);return 3;
  },{...short,theme:'gece'});
  await screen('sürüş/tr hız birimi kadranın içinde',async app=>{
    await preview(app);await driving(app.page);
    const clearance=await app.page.locator('#nav-sp small').evaluate(async e=>{
      await document.fonts.ready;
      const dial=e.closest('.ev-speed').getBoundingClientRect(),r=e.getBoundingClientRect();
      const x=dial.left+dial.width/2, y=dial.top+dial.height/2;
      return Math.floor((dial.width-6)*52/126-Math.hypot((r.right-r.left)/2,r.bottom-y));
    });
    assert.ok(clearance>=0,clearance+' px');return clearance+' px';
  },{...short,theme:'gece'});
  for(const [size,theme,lang] of [[[360,640],'gece','tr'],[[390,844],'gun','tr'],[[820,1180],'gun','ar']]){
    const options={size,theme};
    await screen('karşılama/'+lang+' zemin ve Başla',async({page})=>{
      await page.evaluate(l=>fixture.language(l),lang);
      await page.waitForSelector('#onb [data-kind="count"]');
      const result=await page.evaluate(()=>{
        const style=getComputedStyle(document.querySelector('#onb'));
        return [style.backgroundColor,getComputedStyle(document.body).backgroundColor,
          document.querySelector('#ev-start').getBoundingClientRect().bottom<=innerHeight];
      });
      assert.equal(result[0],result[1]);assert.equal(result[2],true);
      return 2;
    },{...options,fresh:true,denied:true});
    await screen('harita/'+lang+' slayt, ilk satır ve istasyon kartı',async({page})=>{
      await page.evaluate(l=>fixture.language(l),lang);
      await page.waitForFunction(text=>document.querySelector('.ev-near [data-kind="cheapest"]') &&
        document.querySelector('.ev-near [data-kind="nearest"] .ev-directions')?.innerText===text,words.Directions[languages.indexOf(lang)]);
      const count=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        if (rect('.ev-list').height) throw Error('Kapalı panelde liste görünüyor');
        for(const pill of document.querySelectorAll('.ev-place-pills button')){
          const a=pill.getBoundingClientRect();
          for(const el of document.querySelectorAll('.ev-tag,.maplibregl-ctrl-geolocate')){
            const b=el.getBoundingClientRect();
            if(a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom) throw Error('Çakışma '+el.className);
          }
        }
        return document.querySelectorAll('.ev-near .ev-highlight').length;
      });
      assert.equal(count,3);
      const card=page.locator('.ev-near [data-kind="nearest"]');
      assert.equal(await card.locator('button button').count(),0);
      assert.equal(await card.locator('button').count(),2);
      assert.equal(await card.locator('.ev-directions').innerText(),words.Directions[languages.indexOf(lang)]);
      assert.equal((await card.boundingBox()).height,92);
      assert.doesNotMatch(await card.locator('strong').innerText(),/tunçmatik/);
      assert.match(await card.locator('small').innerText(),/tunçmatik · 60 kW · .*\/kWh/);
      for(const size of ['half','full']){
        await page.click('.ev-grip');
        assert.ok(await page.evaluate(size=>{
          const list=document.querySelector('.ev-list').getBoundingClientRect();
          const row=document.querySelector('#st-list .st-row').getBoundingClientRect();
          return document.querySelector('.ev-near').dataset.size===size && row.height>=44 &&
            row.bottom<=list.bottom+1 && row.top>=list.top-1;
        },size),'İlk istasyon kesildi '+size);
      }
      await page.click('.ev-grip');
      await card.locator('.ev-card-info').click();
      await page.waitForSelector('#site[open] .si-quick .go-rt');
      return count+6;
    },options);
    await screen('rota ve sürüş/'+lang+' seçenekler, şarj ve GPS',async app=>{
      const {page}=app;
      await page.evaluate(l=>fixture.language(l),lang);
      await preview(app);
      const options=await page.locator('#rt-ways button').evaluateAll(es=>es.map(e=>{
        const r=e.getBoundingClientRect();
        return r.height>=60 && r.top>=0 && r.bottom<innerHeight && !!e.querySelector('bdi') &&
          e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      assert.deepEqual(options,[true,true,true]);
      assert.ok(await page.locator('#rt-go').evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('.tabs').getBoundingClientRect().top+1));
      assert.equal(await page.locator('#ev-route-level bdi').count(),2);
      assert.doesNotMatch(await page.innerText('#rt-m'),/%/);
      await page.click('#ev-route-level');await page.fill('#ev-level','65');
      await page.click('dialog:has(#ev-level) .ev-yellow');
      assert.match(await page.innerText('#ev-route-level'),/65/);
      await driving(page);
      const gauge=page.locator('#ev-drive-energy');
      assert.ok((await gauge.boundingBox()).height>=56);
      assert.match(await gauge.innerText(),/65/);
      await page.evaluate(()=>{
        const r=fixture.state.r;
        fixture.fix(r.co[Math.floor(r.co.length*.75)],10000);
      });
      assert.doesNotMatch(await gauge.locator('bdi').first().innerText(),/65/);
      await page.evaluate(()=>fixture.camera(true));
      const clear=await gauge.evaluate(el=>{
        const a=el.getBoundingClientRect();
        return !document.querySelector('#nav-then') && ['.ev-speed','#nav-cam','.nav-top','#nav-x'].every(s=>{
          const b=document.querySelector(s).getBoundingClientRect();
          return !b.width || a.bottom<=b.top || b.bottom<=a.top || a.right<=b.left || b.right<=a.left;
        });
      });
      assert.ok(clear,'Sürüşte göstergeler çakışıyor');
      await page.click('#nav-search');
      assert.ok(await gauge.isHidden());
      await page.click('#nav-cancel');
      await gauge.click();await page.waitForSelector('#ev-level');
      return 10;
    },options);
  }
}

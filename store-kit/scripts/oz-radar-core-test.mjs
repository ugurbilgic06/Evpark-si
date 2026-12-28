// node store-kit/scripts/oz-radar-core-test.mjs — actual site and bundled code, no browser or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {flags,report,response,deadline} from './check-browser.mjs';

const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8');
const html=read('index.html'), words=read('i18n.js'), base=JSON.parse(read('store-kit/app-flags.json'));
export const together={tatil:1,tercih:1,fiyat:1,defter:1,varis:1,bosalinca:1,tarifem:1,kiyas:1,radar:1};
const bundle=appHtml({...flags,...together});
function cut(a,b='\n',src=bundle){
  const i=src.indexOf(a), j=src.indexOf(b,i+1);
  assert.ok(i>=0 && j>i,a);
  return src.slice(i,j);
}
assert.equal(base.radar,0);
for (const page of [html,appHtml(base),appHtml(flags),appHtml({...base,radar:1}),bundle]){
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
for (const radar of [1,true,0,undefined,'1']){
  assert.equal(vm.runInNewContext(cut('var RADAR =')+';RADAR',{EVP_FLAGS:{radar}}),radar===1);
}
const labels=vm.runInNewContext(cut('// Holiday queue radar','// Charging plan comparison',words)+';I18N',{I18N:{}});
assert.equal(vm.runInNewContext(words+';I18N["Holiday queue radar"]',{window:{EVP_FLAGS:base}}),undefined);
assert.ok(Object.keys(labels).length>=13);
for (const [key,row] of Object.entries(labels)){
  assert.ok(html.includes("'"+key+"'"),key);
  assert.equal(row.length,13,key);
  for (const v of row) assert.ok(v.trim() && v.split('%s').length===key.split('%s').length,key);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
report('site, uygulama, sayısal bayrak ve 14 dil',true,Object.keys(labels).length);

// Synthetic road, times, stations, vehicle and reports, including two operators at one site.
export const line=[[151.21,-33.87],[150.23,-34.61],[149.85,-34.75],[149.72,-34.75],
  [148.89,-34.81],[148.11,-35],[147.72,-35.28],[147.32,-35.72],[146.91,-36.08],
  [146.89,-36.12],[146.31,-36.36],[145.57,-36.75],[145.14,-37.03],[144.96,-37.81]];
export const au={ops:['North','South'],s:[
  [-34.7499,149.72,22,2,1,'AC',0,22],[-34.75,149.72,180,10,0,'Goulburn',2,22],
  [-34.755,149.82,120,8,1,'<b>East</b>',8],[-35,148.11,240,6,0,'Gundagai',6],
  [-35.72,147.32,160,4,0,'Holbrook',4],[-36.08,146.91,200,8,0,'Albury',8],
  [-36.12,146.89,150,1,1,'Wodonga',1],[-36.75,145.57,240,10,1,'Euroa',10],
  [-37.03,145.14,150,3,1,'Seymour',3]
]};
export const tr={ops:['North','South'],s:[[40,30.8,180,6,0,'Mola',6],[40,30.64,65,2,1,'Çınar',2],
  [41.061,29.007,90,2,0,'Kıyı',2]]};
export const key='-34.7499,149.7200';
export const car=['Test',64,440,'wltp',180,11];
export const morning='2027-03-25T19:00:00Z'; // 06:00 NSW, Good Friday
export function road(points=line){
  const r=response(points).routes[0];
  const steps=r.legs.flatMap((l,i)=>l.steps.filter(s=>s.maneuver.type!=='arrive' || i===r.legs.length-1));
  for (const s of steps) s.duration=s.distance/25;
  r.duration=r.distance/25;
  r.legs=[{steps,duration:r.duration,distance:r.distance}];
  return {routes:[r]};
}
let now=Date.parse(morning);
const dom={'car-start':{value:80},'car-speed':{value:120},'rt-al':{},rt:{addEventListener(){},querySelectorAll:()=>[]}};
const ctx=vm.createContext({
  EVP_FLAGS:{radar:1},NAVF:{radar:1},NATIVE:true,PLUS:{ready:true,on:false},RT:null,NV:null,
  Date:class extends Date {static now(){return now;}},navigator:{userAgent:''},
  ctry:'tr',myCar:car,wx:{live:false},cockpit:null,TERCIH:false,
  $:id=>dom[id],adim(){},stationFilter:null,tarIn:()=>null,stGet:(k,cb)=>cb(ctx.ST[k]),
  window:{EVP_FLAGS:{rep:1,radar:1}},icon:()=>'',dv:x=>x,dU:()=>'km'
});
vm.runInContext([
  words,cut('var LANGS ='),"lang='tr';",cut('var NAVTTS ='),cut('function nvLang('),
  ...['Tf','km','hesc','cln','pct','fx','nf','dist','siSlow','plusGate','ownPr','ownFee','netWords',
      'dk','spd','rtV','rtSf','navDur'].map(n=>cut('function '+n+'(')),
  cut('var ST = {}, stShown','function mi('),cut('function mi('),cut('var REPON =','function repSent('),
  cut('function dcTab(','function siteDraw('),cut('function factor(','function sample('),
  cut('var TATIL =','// Only a tap sends'),cut('function rtOffersPlan(','function rtClear('),
  cut('function nvM(','function nvGeo('),cut('function nvGeo('),cut('function navStops(','/* alts:'),
  cut('function chargingPlan(','function mergePlan(')
].join('\n'),ctx,{timeout:3000});
Object.assign(ctx,{ST:{au,tr},stShown:'tr'});
const plain=x=>JSON.parse(JSON.stringify(x));
const dates=(region,day,k=800)=>plain(ctx.radarCalendar(region,day,k));
const co=road().routes[0].geometry.coordinates;
assert.equal(ctx.radarArea(co,815),'au');
assert.equal(ctx.radarArea([...co].reverse(),815),'au');
assert.equal(ctx.radarArea([[151.21,-33.87],[150.89,-34.4],[150.18,-35.7],[149.9,-37.1],[144.96,-37.81]],1000),null);
assert.equal(ctx.radarArea([[153,-27],[151,-33.8]],900),null);
assert.equal(ctx.radarArea([[29,40],[32,40]],149.99),null);
assert.equal(ctx.radarArea([[29,40],[32,40]],150),'tr');
assert.equal(ctx.radarArea([[4,52],[5,52]],180),null);
assert.equal(ctx.radarRegion('au',[-35.28,149.13]),null);
for (const x of JSON.parse(read('stations/au.json')).s){
  if (/\b(Albury|Wodonga|Goulburn|Euroa)$/.test(x[5]) && x[2]>=50)
    assert.equal(ctx.radarRegion('au',x),/Wodonga|Euroa/.test(x[5])?'VIC':'NSW',x[5]);
}
assert.ok(Math.abs(ctx.radarGap(co,au.s[2])*2-1.11195)<.001);
assert.equal(ctx.radarGap([[151,-33],[151,-33],[151,-35]],[-34,151]),0);
report('Hume iki yönde, kıyı rotası, sınır, 150 km ve kuş uçuşu sapma',true,10);

for (const region of ['NSW','VIC']){
  for (const [from,to] of ctx.radarSchools[region]){
    for (const d of [from,to]) assert.ok(dates(region,d).includes('School holidays'));
  }
  for (const d of [...ctx.radarDays[region],...ctx.radarDays.both]){
    assert.ok(dates(region,d).includes('Public holiday'));
    assert.equal(new Date(d+'T00:00Z').toISOString().slice(0,10),d);
  }
}
assert.deepEqual(dates('VIC','2027-03-08'),['Public holiday']);
assert.deepEqual(dates('NSW','2027-03-08'),[]);
assert.deepEqual(dates('NSW','2027-04-26'),['Public holiday']);
assert.deepEqual(dates('VIC','2027-04-26'),[]);
assert.deepEqual(dates('NSW','2027-10-04'),['Public holiday','School holidays']);
assert.deepEqual(dates('VIC','2027-10-04'),[]);
assert.deepEqual(dates('VIC','2027-04-11'),['School holidays']);
assert.deepEqual(dates('NSW','2027-04-11'),[]);
assert.deepEqual(dates('NSW','2027-08-02'),[]); // bank branches only
assert.deepEqual(dates('VIC','2027-09-24'),['School holidays']); // AFL date not assumed
assert.deepEqual(dates('NSW','2029-03-26'),[]);
assert.deepEqual(dates('TR','2027-03-05'),['Eid al-Fitr']);
assert.deepEqual(dates('TR','2027-05-19'),['Eid al-Adha']);
assert.deepEqual(dates('TR','2027-05-20'),[]);
assert.deepEqual(dates('TR','2027-03-05',149),[]);
report('eyalet, okul tatili, bilinmeyen tarihler ve hazır bayram aralıkları',true,15);

const clock=ctx.radarClock('au','tr-TR'), ist=ctx.radarClock('tr','tr-TR');
assert.deepEqual(plain(clock.at(now)),{day:'2027-03-26',hour:6});
assert.deepEqual(plain(ist.at(now)),{day:'2027-03-25',hour:22});
assert.equal(clock.at(Date.parse('2027-07-01T00:00Z')).hour,10);
assert.equal(clock.at(Date.parse('2027-10-02T16:00Z')).hour,3);
const midnight=ctx.radarForecast('NSW',810,clock,Date.parse('2027-03-25T12:30Z'),45,4,{});
assert.deepEqual(plain(midnight.dates),['Public holiday']);
const trip={km:300,inf:[300,200],ai:0,alts:[{dist:300000,st:[
  {at:0,dur:6000},{at:50000,dur:6000},{at:300000,dur:0}]}]};
assert.equal(ctx.radarMinutes(50,trip,[]),100);
assert.equal(ctx.radarMinutes(175,trip,[{o:[50],min:21},{o:[175],min:27}]),171);
assert.equal(ctx.radarMinutes(150,{km:300,inf:[300,200]},[]),100);
const depart=Date.parse('2027-03-26T00:07Z');
const f=ctx.radarForecast('NSW',800,clock,depart,120,2,{});
assert.equal(f.arrival,depart+120*60000);
assert.equal(f.suggested,Date.parse('2027-03-26T03:00Z'));
assert.equal(f.alternative.arrival,Date.parse('2027-03-26T05:00Z'));
assert.equal(f.level,'High queue risk');
assert.equal(f.alternative.level,'Moderate queue risk');
assert.ok(f.suggested>=depart && f.suggested-depart<=4*3600000);
const level=(...args)=>ctx.radarRisk(...args).level;
assert.equal(level(8,7,false,{}),'Low queue risk');
assert.equal(level(2,7,false,{}),'Moderate queue risk');
assert.equal(level(2,12,true,{}),'High queue risk');
assert.equal(level(6,12,true,{broken:1}),'High queue risk');
assert.equal(level(6,12,true,{queue:1}),'High queue risk');
assert.equal(level(null,7,false,{}),'Moderate queue risk');
report('yerel saat, yaz saati, gece yarısı, sürüş adımları, şarj ve çıkış önerisi',true,17);

const minute=Math.floor(now/60000), requests=[];
ctx.fetch=async url=>{
  requests.push(url);
  return {ok:true,json:async()=>({now:minute,s:[
    [key,'broken',1,minute-1440],[key,'queue',2,minute-1439],[key,'ok',5,minute],
    ['other','queue',10,minute+1],['other','price',1,minute]
  ]})};
};
const cache=await deadline(new Promise(done=>ctx.repGet('au',done)),2000);
assert.deepEqual(requests,['https://evpark-report.vardan.systems/r?c=au']);
assert.equal(ctx.repKey(ctx.siteOf(1,'au'),'au'),key);
assert.deepEqual(plain(ctx.radarReports(cache,key,now)),{queue:2});
assert.deepEqual(plain(ctx.radarReports(cache,key,now+60000)),{});
assert.deepEqual(plain(ctx.radarReports(cache,'other',now)),{});
assert.deepEqual(plain(ctx.radarReports(null,key,now)),{});
assert.deepEqual(plain(ctx.radarReports({at:now,now:minute,m:{[key]:{broken:1,t:minute}}},key,now)),{});
report('ülke özeti, ortak tesis anahtarı, sıra ve arıza için ayrı 24 saat sınırı',true,7);

ctx.CARON=false;
const r=ctx.navParse(road()), total=r.st.reduce((a,b)=>a+b.dur,0)/60;
const plan=(extra={})=>ctx.RT={km:r.dist/1000,inf:[r.dist/1000,total],alts:[r],ai:0,
  me:[-33.87,151.21],la:-37.81,lo:144.96,stops:[],...extra};
const list=()=>dom['rt-al'].innerHTML;
function draw(d=plan(),coords=r.co){
  dom['rt-al'].innerHTML='';
  ctx.rtAlong(coords,d);
  return list();
}
ctx.RADAR=false;
const off=draw();
assert.match(off,/id="rt-plus"/);
assert.doesNotMatch(off,/rt-radar|data-reports|rt-backup/);
ctx.RADAR=true;
const locked=draw();
assert.match(locked,/id="rt-plus"/);
assert.doesNotMatch(locked,/rt-plan|rt-exp|ev-transition|rt-wait/);
assert.equal(locked.replace(/<details class="rt-radar"[\s\S]*?<\/details>/g,''),off);
assert.match(locked,/Tahmin · Sıra riski yüksek · Varış 26 Mar/);
assert.match(locked,/Hume · NSW · Resmî tatil · DC soket sayısı: 2/);
assert.match(locked,/Hume · VIC · Resmî tatil · Okul tatili/);
assert.match(locked,/sıra bildirimi 2 · arıza bildirimi 0/);
assert.match(locked,/Önerilen çıkış/);
assert.match(locked,/&lt;b&gt;East&lt;\/b&gt;.*önce.*Kuş uçuşu gidiş dönüş sapması 1,1 km/);
assert.doesNotMatch(locked,/<b>East<\/b>|NaN|undefined|Invalid Date/);
for (const [,s] of locked.matchAll(/<details class="rt-radar"[^>]*>(.*?)<\/details>/g)){
  assert.match(s,/^<summary>Tahmin · Sıra riski/);
  assert.match(s,/Tahmin · Önerilen çıkış/);
  assert.match(s,/Canlı doluluk verisi yok/);
  assert.doesNotMatch(s,/\d+\s*(dk|min)\b|canlı doluluk var/i);
}
for (const a of locked.matchAll(/<a .*?<\/a>/g)) assert.doesNotMatch(a[0],/<details|<button/);
assert.equal(requests.length,1);
const root=ctx.RT.radar, title={}, body={};
const row={isConnected:true,dataset:{radar:'1',reports:'au'},querySelector:q=>q==='div'?body:title};
dom.rt.querySelectorAll=()=>[row];
ctx.planReports();
assert.match(body.innerHTML,/sıra bildirimi 2/);
assert.match(title.textContent,/yüksek/);
now+=60000;
ctx.planReports();
assert.doesNotMatch(body.innerHTML,/sıra bildirimi/);
assert.match(title.textContent,/orta/);
const previous=body.innerHTML;
ctx.RT=null;
root.paint(row,cache);
assert.equal(body.innerHTML,previous);
dom.rt.querySelectorAll=()=>[];
now=Date.parse(morning);
report('kilitli planda ücretsiz liste, rapor yenileme, HTML kaçışı, sapma ve eski yanıt',true,8);

ctx.REPON=false;
for (const lang of ctx.LANGS){
  ctx.lang=lang;
  const markup=draw();
  assert.ok(markup.includes(ctx.Tf('Forecast')) && markup.includes(ctx.Tf('Holiday queue radar')),lang);
  assert.doesNotMatch(markup,/data-reports|sıra bildirimi|undefined|NaN/);
  if (lang!=='en') assert.doesNotMatch(markup,/queue risk|Suggested departure|straight line|Public holiday/);
}
ctx.lang='tr';
ctx.stationFilter={matches:(dd,x)=>x[4]===0};
assert.doesNotMatch(draw(),/East|Wodonga|Euroa/);
ctx.stationFilter=null;
ctx.myCar=null;
assert.match(draw(),/rt-radar/);
ctx.myCar=[...car,1];
assert.doesNotMatch(draw(),/rt-radar/);
ctx.myCar=car;
ctx.NATIVE=false;
assert.doesNotMatch(draw(),/rt-plan|rt-plus|rt-exp/);
assert.match(list(),/rt-radar/);
ctx.NATIVE=true;
ctx.PLUS.on=true;
const paid=draw();
assert.match(paid,/rt-plan.*rt-radar/);
assert.doesNotMatch(paid,/id="rt-plus"/);
assert.match(paid,/rt-exp/);
ctx.cockpit={entered:()=>true,chargingPlan:ctx.chargingPlan,chargeRow:ctx.chargeRow,mergePlan(){}};
const paidApp=draw();
assert.ok(ctx.RT.charges.stops.length>=2);
const stopNames=ctx.RT.charges.stops.map(s=>s.o[1][5]);
assert.match(paidApp,/ev-transition.*rt-radar/);
ctx.RADAR=false;
draw();
assert.deepEqual(ctx.RT.charges.stops.map(s=>s.o[1][5]),stopNames);
ctx.RADAR=true;
ctx.PLUS.on=false;
assert.doesNotMatch(draw(),/ev-transition|rt-exp/);
assert.match(list(),/rt-radar/);
assert.equal(ctx.RT.charges,null);
assert.doesNotMatch(draw(plan({inf:[810,null]})),/rt-radar/);
ctx.NV={};
assert.doesNotMatch(draw(),/rt-radar/);
ctx.NV=null;
report('14 dil, filtre, araçsız, DC olmayan, site, Plus, sürüş ve eksik süre',true,9);

ctx.cockpit=null;
ctx.TATIL=true;
ctx.PLUS.on=true;
ctx.REPON=true;
now=Date.parse('2027-03-01T05:00Z');
const trRoad=road([[29,40],[32.75,40]]).routes[0];
const trPlan=()=>({km:trRoad.distance/1000,inf:[trRoad.distance/1000,210],la:40,lo:32.75,stops:[]});
const trDraw=extra=>draw(ctx.RT={...trPlan(),...extra},trRoad.geometry.coordinates);
const id='40.0000,30.8000';
ctx.REP.tr={at:now,now:minute,m:{[id]:{broken:1,brokenAt:minute}}};
assert.match(trDraw(),/arıza bildirimi 1/);
assert.doesNotMatch(list(),/Ramazan Bayramı/);
const preview=trDraw({holiday:true,holidayId:'2027-03-05',holidayChoice:true});
assert.match(preview,/Varış 5 Mar/);
assert.match(preview,/Ramazan Bayramı/);
assert.match(preview,/rt-wait/);
assert.doesNotMatch(preview,/arıza bildirimi/);
now=Date.parse('2027-03-04T20:00Z');
assert.match(trDraw(),/Ramazan Bayramı/); // midnight in Türkiye, regardless of host time zone
assert.doesNotMatch(list(),/arıza bildirimi/);
assert.doesNotMatch(trDraw({holiday:false,holidayId:'2027-03-05',holidayChoice:false}),/Ramazan Bayramı/);
assert.equal(requests.length,1);
report('Türkiye, gelecek tatil seçimi, gece yarısı ve eski bildirimler',true,5);

// Reproduce both phone scenarios with the router's step durations and highway speed correction.
function phoneRoute(data,holiday=false){
  const route=ctx.navParse(data), k=route.dist/1000, min=ctx.navDur(route)/60;
  return draw(ctx.RT={km:k,inf:[k,min],sf:ctx.rtSf(k,min),alts:[route],ai:0,
    arrivalTarget:holiday?20:10,holiday,stops:[]},route.co);
}
ctx.cockpit={entered:()=>true,chargingPlan:ctx.chargingPlan,chargeRow:ctx.chargeRow,mergePlan(){}};
ctx.REPON=false;
const turkey=phoneRoute(road([[29,40],[32.75,40]]),true);
assert.match(turkey,/ev-transition.*rt-radar.*rt-wait/);
assert.ok(ctx.RT.charges.stops.every(s=>s.arr>=20));
now=Date.parse(morning);
Object.assign(ctx,{KIYAS:true,TERCIH:true,CINT:{},dSym:()=>'₺'});
ctx.PLUS.on=false;
const full=phoneRoute(road());
assert.match(full,/rt-kiyas.*rt-plus.*Goulburn.*rt-radar/);
assert.doesNotMatch(full,/ev-transition|rt-exp|rt-wait/);
assert.equal(ctx.RT.charges,null);
const actual=JSON.parse(read('stations/au.json'));
ctx.ST.au=actual;
const register=phoneRoute(road());
assert.match(register,/Hume · NSW/);
assert.match(register,/Hume · VIC/);
assert.doesNotMatch(register,/undefined|NaN|Invalid Date/);
report('telefon senaryoları, hız etkisi, karşılaştırma ve depodaki Avustralya istasyonları',true,3);

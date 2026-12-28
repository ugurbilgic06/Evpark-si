// node store-kit/scripts/oz-kiyas-core-test.mjs — use the packaged planner, no browser or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {read as readCards,key as cardKey} from '../../tarifem/core.js';
import {appHtml} from './app-html.mjs';
import {flags,report,response} from './check-browser.mjs';

const file = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const html=file('index.html'), words=file('i18n.js'), base=JSON.parse(file('store-kit/app-flags.json'));
const bundle=appHtml({...flags,kiyas:1,tercih:1,varis:1,tarifem:1,tatil:1});
function cut(start,end='\n',src=bundle){
  const i=src.indexOf(start), j=src.indexOf(end,i+1);
  assert.ok(i>=0 && j>i,start);
  return src.slice(i,j);
}
assert.equal(base.kiyas,0);
const together=appHtml({...flags,kiyas:1,tercih:1,varis:1,tarifem:1,tatil:1,fiyat:1,bosalinca:1,defter:1,push:1});
for (const page of [html,appHtml(base),appHtml(flags),appHtml({...base,kiyas:1}),bundle,together]){
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const labels=vm.runInNewContext(cut('// Charging plan comparison','// Personal charging tariffs',words)+';I18N',{I18N:{}});
assert.ok(Object.keys(labels).length>=8);
for (const [key,row] of Object.entries(labels)){
  assert.equal(row.length,13,key);
  for (const v of row) assert.ok(v.trim() && v.split('%s').length===key.split('%s').length,key);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
for (const kiyas of [0,undefined,'1',1]){
  const active=vm.runInNewContext(cut('var KIYAS =')+';KIYAS',{EVP_FLAGS:{kiyas}});
  assert.equal(active,kiyas===1);
}
report('site, paket, bayrak ve 14 dil',true,Object.keys(labels).length);

const dom={'car-start':{value:80},'rt-al':{},'rt-target-note':{},'rt':{}};
const car=['Test',60,400,'wltp',180,11];
const ctx=vm.createContext({
  EVP_FLAGS:{kiyas:1},NATIVE:true,PLUS:{ready:true,on:true},RT:null,NV:null,
  myCar:car,wx:{live:false},TATIL:false,TERCIH:false,stShown:'tr',navigator:{userAgent:''},
  $:id=>dom[id],adim(){},dv:n=>n,dU:()=>'km',dist:n=>n+' km',icon:()=>'',
  stationRefs:new WeakMap(),stationFilter:null,tarNow:()=>null
});
vm.runInContext([
  words,cut('var LANGS ='),cut('var CTRYS ='),cut('var FX =','function dmon('),"lang=ctry='tr';",
  ...['Tf','km','hesc','cln','pct','siSlow','plusGate','fx','nf','cfmt','ownPr','ownFee','ownTxt'].map(k=>cut('function '+k+'(')),
  cut('function factor(','function sample('),cut('function netWords(','/* A station has the prices'),
  cut('function operatorName(','function placeMatches('),
  cut('function dcTab(','function siteOf('),cut('function rtOffersPlan(','function rtClear('),
  cut('function chargingPlan(','function mergePlan('),cut('function effectiveRange(','function levelText('),
  cut('function driveTarget(','function remainingPlan(')
].join('\n'),ctx);
let entered=true;
const ui=ctx.cockpit={entered:()=>entered,chargingPlan:ctx.chargingPlan,chargeRow:ctx.chargeRow,chargeUsed:ctx.chargeUsed,mergePlan(){}};
const tar={cur:'₺',nets:[['Rapid',7,16],['Eco',5,9],['Medium',3,13],['NoDC',5,0]],
  links:{Eco:'https://eco.invalid/',Rapid:'https://rapid.invalid/'}};
const point=(km,op='Eco',power=60,own=null,t=tar)=>[km,[40,29+km/100,power,6,0,op+' '+km,6],op,t,own];
const trip=(more={})=>ctx.RT={km:380,la:40,lo:34,stops:[],...more};
const pair=[point(200,'Rapid',300),point(240)];
const compare=(out,d=trip())=>{
  const a=ctx.rtPlan(out,d), choice={};
  const b=ctx.rtComparePlans(a,out,{...d,kiyas:{...d.kiyas,cheap:true}},choice);
  return {a,b,...choice};
};
const first=compare(pair);
assert.equal(first.a.stops[0].o,pair[0]);
assert.equal(first.b.stops[0].o,pair[1]);
assert.equal(first.b.left,first.a.left);
assert.equal(first.fast.cost,296.64);
assert.equal(first.cheap.cost,166.86);
assert.ok(first.cheap.time>first.fast.time);
assert.equal(first.cheap.time,Math.round(first.b.stops[0].min+15));
assert.ok(first.cheap.stops===1 && first.fast.stops===1);
const crowded=compare([pair[0],point(201),point(202,'Medium',150),point(203,'Rapid',150)]);
assert.equal(crowded.b.stops[0].o[2],'Eco');
assert.ok(crowded.b.left>=crowded.a.left);
assert.equal(compare([pair[0]]).cheap,null);
assert.equal(compare([pair[0],point(240,'Rapid',60)]).cheap,null);
report('hız, fiyat farkı, varış payı, aynı tarife ve yoğun kesimdeki yavaş istasyon',true,5);

// Enumerate purchases independently on small flat-rate trips. No rounding
// or pruning of reachable distances, even inside the same percent.
function minimum(out,km,left){
  let total=Infinity;
  function visit(i,reach,bill){
    if (reach>=km/4+left){total=Math.min(total,bill);return;}
    for (let j=i;j<out.length;j++){
      const [at,,op]=out[j], arr=reach-at/4;
      if (arr<10) break;
      if (arr>79) continue;
      const rate=tar.nets.find(n=>n[0]===op)[2], first=Math.min(80,Math.ceil(arr+10));
      for(let to=first;to<=80;to++){
        const end=to+at/4;
        if (to!==first && to%5 && end<km/4+left) continue;
        visit(j+1,end,bill+60*1.03*(to-arr)*rate/100);
        if(end>=km/4+left) break;
      }
    }
  }
  visit(0,80,0);
  return Math.round(total*100)/100;
}
const options=[point(99,'Medium'),point(108,'Medium'),point(321)];
for (const out of [options,[options[0],options[2]]]){
  const p=compare(out,trip({km:530,arrivalTarget:10}));
  assert.equal(p.b.left,17.75);
  assert.equal(p.cheap.cost,417.30);
  assert.equal(p.cheap.cost,minimum(out,530,p.a.left));
  assert.deepEqual(Array.from(p.b.stops,s=>s.o[0]),[99,321]);
}
for (const at of [87,95,99,102,115]) for (const last of [310,317,321,325]){
  const out=[point(at,'Medium'),point(at+9,'Rapid'),point(last),point(370,'Medium')];
  const route=trip({km:530,arrivalTarget:10}), fastPlan=ctx.rtPlan(out,route);
  const rates=new Map(out.map(o=>[o[1],ctx.rtRate(o)]));
  const plan=ctx.rtCostPlan(out,route,fastPlan.left,rates,new Set());
  assert.equal(ctx.rtTotals(plan,rates).cost,minimum(out,530,fastPlan.left));
}
report('530 km, aynı tam yüzdedeki farklı menziller ve tüm seçeneklerle maliyet denetimi',true,22);

const bad=[point(231,'NoDC'),point(232,'?'),point(233,'Eco',90,[0]),point(234,'Eco',80,[NaN]),
  point(235,'Eco',120,[1],{...tar,cur:'?'}),point(236,'Eco',60,[-1]),point(237,'Eco',60,[1,0,-12])];
for (const q of bad){
  const r=compare([pair[0],q]);
  assert.equal(r.cheap,null);
  assert.equal(ctx.rtRate(q,{cur:'₺',op:'eco',rate:0}),null);
}
const missing=[point(200,'?',300),pair[1]], unknown=compare(missing);
assert.equal(unknown.fast.cost,null);
assert.equal(unknown.cheap.cost,166.86);
assert.ok(unknown.b.stops.every(s=>s.o[2]==='Eco'));
assert.equal(compare([missing[0]]).cheap,null);
const costly=point(240,'Eco',55,[3,1,250,2,10,1]);
assert.equal(compare([pair[0],costly]).cheap,null);
const session=ctx.rtRate(costly);
assert.equal(ctx.rtPayment(session,30,20),325.62);
const cross=point(240,'Eco',60,[.1,0,1],{...tar,cur:'€'});
const euro=compare([pair[0],cross]);
assert.equal(euro.cheap.cost,Math.round((18.54*.1+1)*ctx.FX['₺']*100)/100);
ctx.ctry='de';
assert.equal(compare([pair[0],cross]).cheap.cost,2.85);
ctx.ctry='tr';
report('eksik DC, geçersiz tarife, kendi fiyatı, oturum, dakika ve kur',true,bad.length+5);

const render=(out,d=trip())=>ctx.rtPlanHtml(out,d);
let d=trip();
ctx.PLUS.on=false;
let page=render(pair,d);
assert.match(page,/rt-kiyas.*129,78.*\+\d+ dk/);
assert.match(page,/Otoyol ücretleri hariç/);
assert.match(page,/id="rt-plus"/);
assert.doesNotMatch(page,/Rapid|Eco|rt-exp|data-plan=|rt-card|google.com|rt-plan"/);
assert.equal(d.charges,null);
page=render(missing);
assert.match(page,/Tasarruf hesaplanamıyor.*Fiyatı bilinen/);
assert.doesNotMatch(page,/Tahmini tasarruf|En ucuz/);
entered=false;
assert.doesNotMatch(render(pair),/rt-kiyas/);
entered=true;
ctx.PLUS.on=true;
d=trip({kiyas:{cheap:true}});
page=render(pair,d);
assert.match(page,/data-plan="cheap" aria-pressed="true"/);
assert.match(page,/Eco 240.*166,86.*https:\/\/eco.invalid/);
assert.doesNotMatch(page,/Rapid 200|rt-plus/);
assert.match(page,/waypoints=40%2C31.4/);
assert.ok(d.charges.incomplete && d.charges.left==null && d.charges.stops[0].suggested);
assert.equal(d.stops.length,0);
d.stops=[{la:40,lo:31.4}];
d.route={cum:[0,241000,380000],indices:[1]};
render(pair,d);
assert.ok(!d.charges.incomplete && d.charges.left>=10 && !d.charges.stops[0].suggested);
assert.equal(d.charges.stops[0].o[0],241);
ctx.NV={};
assert.doesNotMatch(render(pair,d),/rt-kiyas/);
assert.equal(ctx.driveTarget(d).kiyas.cheap,true);
ctx.NV=null;
ctx.PLUS.ready=ctx.PLUS.on=false;
assert.match(render(pair),/data-plan="cheap".*rt-exp/);
ctx.KIYAS=false;
assert.doesNotMatch(render(pair),/rt-kiyas|data-plan/);
ctx.KIYAS=true;
ctx.NATIVE=false;ctx.cockpit=null;
page=render(pair);
assert.match(page,/129,78/);
assert.doesNotMatch(page,/data-plan|rt-plus|rt-exp|rt-plan"|Rapid 200|Eco 240/);
ctx.NATIVE=true;ctx.cockpit=ui;
assert.equal(render(pair,trip({km:200})),'');
assert.doesNotMatch(render([],trip({arrivalTarget:45})),/rt-kiyas/);
assert.match(dom['rt-target-note'].textContent,/%45.*bulunamadı/);
ctx.myCar[6]=1;
assert.doesNotMatch(render(pair),/rt-kiyas/);
ctx.myCar[6]=0;
report('önizleme, Plus, mağaza hatası, web, durak onayı ve yolculuk sınırları',true,12);

// A site can have several networks at precisely the same coordinates.
const shared=[point(200,'Rapid',300),point(200,'Eco',50)];
d=trip({kiyas:{cheap:true}});
assert.match(render(shared,d),/Eco 200/);
d.stops=[{la:40,lo:31,kiyasOp:'Eco'}];
d.route={cum:[0,200000,380000],indices:[1]};
assert.match(render(shared,d),/Eco 200/);
assert.equal(d.charges.stops[0].o[2],'Eco');
assert.ok(!d.charges.stops[0].suggested);
report('aynı koordinatta seçilen ağ onaydan sonra korunur',true,1);

// A single fast charge versus two cheap stops. Include the stop overhead
// exactly once, and never charge the second stop before it is routed.
const chain=[point(120),point(260,'Rapid',300),point(400)];
const multi=compare(chain,trip({km:500}));
assert.equal(multi.fast.stops,1);
assert.equal(multi.cheap.stops,2);
assert.deepEqual(Array.from(multi.b.stops,s=>s.o[0]),[120,400]);
assert.equal(multi.cheap.time,Math.round(30+multi.b.stops.reduce((n,s)=>n+s.min,0)));
assert.equal(multi.cheap.cost,333.72);
assert.match(render(chain,trip({km:500})),/\(\+1\)/);
d=trip({km:500,kiyas:{cheap:true},stops:[{la:40,lo:30.2}],route:{cum:[0,120000],indices:[1]}});
render(chain,d);
assert.ok(!d.charges.stops[0].suggested && d.charges.stops[1].suggested && d.charges.left==null);
assert.equal(d.charges.stops[1].arr,10);
d.stops.push({la:40,lo:33});
d.route={cum:[0,120000,400000],indices:[1,2]};
render(chain,d);
assert.ok(!d.charges.fail && d.charges.left>=10 && d.charges.stops.every(s=>!s.suggested));
report('bir hızlı veya iki ucuz durak, kısmi ve tam onay',true,3);

// Exercise the real card decoder and the optional explicit network match.
// A card at a third network, in another currency or behind Plus is never inferred.
const card={name:'<b>"Kart"</b>',rate:4.25,fee:250,cur:'₺'};
let reads=0, raw=JSON.stringify([card,{...card,name:'Other',cur:'€'}]);
ctx.localStorage={getItem(k){reads++;assert.equal(k,cardKey);return raw;}};
ctx.rtReadCards=readCards;
ctx.PLUS.ready=true;
assert.doesNotMatch(render(pair),/rt-card|Kart/);
assert.equal(reads,0);
ctx.PLUS.on=true;
assert.match(render(pair),/rt-card.*&lt;b&gt;/);
d=trip({kiyas:{card:card.name,cur:card.cur,op:'rapid',cheap:true}});
page=render(pair,d);
assert.match(page,/Daha ucuz plan bulunamadı.*78,80/);
assert.doesNotMatch(page,/<b>"Kart"|Other|data-plan="cheap"/);
assert.match(page,/Rapid 200.*78,80/);
d.kiyas.op='eco';
page=render(pair,d);
assert.match(page,/296,64.*78,80.*Eco 240.*78,80/);
assert.equal(ctx.rtRate(cross,{...card,op:'eco'}).perPct,ctx.rtRate(cross).perPct);
for (const lang of ctx.LANGS){
  ctx.lang=lang;
  const text=render(pair,d);
  assert.ok(text.includes(ctx.Tf('Lowest cost')) && text.includes(ctx.Tf('Charging only. Motorway tolls excluded.')));
  if (lang!=='en') assert.doesNotMatch(text,/Estimated savings|Charging stops|Lowest cost|Select a network|Monthly fee excluded/);
}
ctx.lang='tr';raw='{';
assert.doesNotMatch(render(pair,d),/rt-card|Kart/);
assert.match(render(pair,d),/166,86/);
ctx.rtReadCards=undefined;
report('kişisel ücret, açık ağ seçimi, aidat, kaçış, bozuk kayıt ve dil',true,14);

const handlers={};
dom.rt.addEventListener=(event,fn)=>handlers[event]=fn;
let redraws=0;
Object.assign(ctx,{NAVF:{},rtAgain(){redraws++;page=render(pair,ctx.RT);}});
vm.runInContext(cut('if (KIYAS && NATIVE){','/* My tariffs.'),ctx);
d=trip();
const click=mode=>handlers.click({target:{closest:()=>({dataset:{plan:mode},getAttribute:()=>String(!!d.kiyas?.cheap===(mode==='cheap'))})}});
click('cheap');click('cheap');
assert.equal(redraws,1);
assert.match(page,/Eco 240/);
click('fast');
assert.match(page,/Rapid 200/);
assert.equal(d.stops.length,0);
ctx.NV={};
click('cheap');
ctx.NV=null;
assert.equal(redraws,2);
report('seçim, çift dokunma ve sürüş sırasında değişiklik yok',true,3);

// Independently replay every leg of mixed-price routes, both with and
// without holiday reserves and with cold weather in just one segment.
let comparisons=0, alternatives=0;
for (const level of [45,65,80,100]) for (const holiday of [false,true])
  for (const arrivalTarget of [5,10,20,45,60,80]) for (const km of [220,440,650,880]){
    dom['car-start'].value=level;
    const route=trip({km,holiday,arrivalTarget,wx:{seg:[[0,200,1,20],[200,400,1.2,0],[400,Infinity,1,20]]}});
    const out=[];
    for (let i=40;i<km;i+=40){
      out.push(point(i,'Rapid',300),point(i+4,'Eco',60),point(i+6,'?',85));
    }
    const r=compare(out,route);
    comparisons++;
    if (!r.cheap) continue;
    alternatives++;
    let soc=level, km0=0, price=0;
    const use=x=>(x+.2*Math.max(0,Math.min(x,400)-200))/4;
    for (const s of r.b.stops){
      const at=s.o[0];
      soc-=use(at)-use(km0);
      assert.ok(at>km0 && at<km && Math.abs(soc-s.arr)<1e-8);
      assert.ok(soc>=(holiday?20:10)-1e-8 && soc<s.to && s.to<=80 && s.min>0);
      assert.equal(s.t,at>=200 && at<400 ? 0 : 20);
      assert.notEqual(s.o[2],'?');
      price+=60*1.03*(s.to-soc)/100*(s.o[2]==='Eco'?9:16);
      km0=at;soc=s.to;
    }
    soc-=use(km)-use(km0);
    assert.ok(soc>=arrivalTarget-1e-8 && soc>=r.a.left-1e-8 && Math.abs(soc-r.b.left)<1e-8);
    assert.equal(r.cheap.cost,Math.round(price*100)/100);
    if (r.a.stops.some(s=>s.o[2]==='?')) assert.equal(r.fast.cost,null);
    else assert.ok(r.fast.cost>r.cheap.cost);
  }
assert.ok(alternatives>60);
report('farklı hedefler, tatil rezervi, ulaşılabilirlik ve kesimlere göre hava',true,alternatives+'/'+comparisons);

export const stations={ops:['Rapid','Eco','?'],s:[
  [40,31,300,6,0,'Hızlı tesis',6],[40,31.7,60,4,1,'Uygun tesis',4],
  [40,31.4,50,3,2,'Eksik fiyat',3],[41.061,29.007,90,2,0,'Kıyı',2]
]};
export const prices=tar;
const road=response([[29,40],[33.5,40]]).routes[0], co=road.geometry.coordinates;
dom['car-start'].value=80;
Object.assign(ctx,{TERCIH:true,ccAt:()=>'tr',stGet:(k,done)=>done(stations),tarIn:()=>tar});
d=trip({km:road.distance/1000,kiyas:{cheap:true}});
ctx.rtAlong(co,d);
assert.match(dom['rt-al'].innerHTML,/Tahmini tasarruf/);
assert.equal(d.charges.stops[0].o[2],'Eco');
ctx.stationFilter=ctx.stationRule({kw:100,dc:5,ops:['Rapid']});
ctx.rtAlong(co,d);
assert.doesNotMatch(dom['rt-al'].innerHTML,/Tahmini tasarruf|Uygun tesis|Eksik fiyat/);
assert.equal(d.charges.stops[0].o[2],'Rapid');
ctx.stationFilter=null;
d.arrivalTarget=30;
ctx.rtAlong(co,d);
assert.equal(d.charges.stops[0].o[2],'Eco');
d.arrivalTarget=80;
ctx.rtAlong(co,d);
assert.equal(d.charges,null);
assert.doesNotMatch(dom['rt-al'].innerHTML,/rt-kiyas/);
report('tarayıcı örneğinin rotası, filtre ve hedef değişince yeniden hesap',true,4);

// Filtering suggestions must not transfer a confirmed charge to another
// network sharing the same pin, or put a filtered station back on the map.
const plaza={ops:['Rapid','Eco'],s:[
  [40,31,300,6,0,'Hızlı tesis',6],[40,31,60,4,1,'Uygun tesis',4]
]};
ctx.stGet=(k,done)=>done(plaza);
ctx.stationFilter=ctx.stationRule({kw:100,ops:['Rapid']});
ctx.rtReadCards=readCards;
raw=JSON.stringify([card]);
d=trip({km:road.distance/1000,arrivalTarget:20,kiyas:{card:card.name,cur:card.cur,op:'eco'},
  stops:[{la:40,lo:31,kiyasOp:'Eco'}],route:{cum:[0,170000],indices:[1]}});
ctx.rtAlong(co,d);
assert.equal(d.charges.stops[0].o[2],'Eco');
assert.equal(d.charges.stops[0].suggested,false);
assert.ok(d.charges.left>=20);
assert.deepEqual(Array.from(d.fast,o=>o[2]),['Rapid']);
assert.match(dom['rt-al'].innerHTML,/Uygun tesis/);
d.stops=[];
ctx.rtAlong(co,d);
assert.equal(d.charges.stops[0].o[2],'Rapid');
assert.equal(d.charges.stops[0].suggested,true);
report('filtre değişse de onaylı durak kendi ağında kalır, kaldırınca filtre geçerlidir',true,2);

// Exercise the actual station-sheet click, including the operator passed by
// siteDraw and the waypoint copy in addStop. No hand-supplied kiyasOp.
const tr=JSON.parse(file('stations/tr.json'));
const mall={ops:tr.ops,s:tr.s.filter(x=>x[0]===36.57485 && x[1]===36.16191)};
const zes=mall.s.find(x=>mall.ops[x[4]]==='ZES');
const roadTR=response([[34.16191,zes[0]],[38.66191,zes[0]]]).routes[0];
const ratesTR=JSON.parse(file('tariffs.json')).countries.tr;
ctx.stGet=(k,done)=>done(mall);
ctx.tarIn=()=>ratesTR;
ctx.stationFilter=ctx.stationRule({ops:['ZES']});
d=trip({km:roadTR.distance/1000,arrivalTarget:10});
ctx.rtAlong(roadTR.geometry.coordinates,d);
assert.equal(d.fast[0][1],zes);
let clickStop;
dom.site={open:true,close(){this.open=false;}};
dom['si-body']={prepend(){},append(){}};
Object.assign(ctx,{c:zes,d:mall,sn:zes[5],siCountry:'tr',prAt:()=>'',tr:k=>k,
  one:()=>({append:fn=>{clickStop=fn;}}),button:(k,html,fn)=>fn,
  routeTo:next=>{d=ctx.RT={...d,...next,route:{cum:[0,178000],indices:[1]}};}});
vm.runInContext([cut('function site(c,','// Route card and in-drive'),
  cut('const same = (a,b)','function ahead('),cut('function navPlace(')].join('\n'),ctx);
ui.site=ctx.site;
vm.runInContext(cut('if (cockpit) cockpit.site(','; siGs = gs',together),ctx);
let saved;
dom['si-fav']={addEventListener(_,click){click();}};
Object.assign(ctx,{gs:[{op:'MINUS ENERGY'}],siteDraw(){},favToggle:(c,name,op)=>{saved=op;}});
vm.runInContext(cut("$('si-fav').addEventListener(","if ($('si-push'))",together),ctx);
assert.equal(saved,'ZES');
clickStop();
assert.equal(d.stops[0].kiyasOp,'ZES');
ctx.rtAlong(roadTR.geometry.coordinates,d);
const minutes=d.charges.stops[0].min;
ctx.stationFilter=null;
ctx.rtAlong(roadTR.geometry.coordinates,d);
assert.equal(d.charges.stops[0].o[1],zes);
assert.equal(d.charges.stops[0].o[1][2],60);
assert.equal(d.charges.stops[0].min,minutes);
assert.ok(ctx.rtRate(d.charges.stops[0].o));
assert.ok(!d.charges.stops[0].suggested);
mall.s=mall.s.filter(x=>x!==zes);
ctx.rtAlong(roadTR.geometry.coordinates,d);
assert.ok(!d.charges?.stops.length);
assert.equal(d.fast[0][2],'MINUS ENERGY');
report('İskenderun Primemall kartından elle durak, filtreyi temizleme ve eksik operatör',true,3);

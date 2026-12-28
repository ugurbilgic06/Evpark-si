// node store-kit/scripts/oz-varis-core-test.mjs — no browser, network or storage.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {flags,report,response} from './check-browser.mjs';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const html=read('index.html'), words=read('i18n.js'), base=JSON.parse(read('store-kit/app-flags.json'));
const bundle=appHtml({...flags,varis:1,tercih:1,tatil:1});
function cut(from,to='\n',source=html){
  const i=source.indexOf(from), j=source.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);
  return source.slice(i,j);
}
assert.equal(base.varis,0);
for (const page of [html,bundle,appHtml(base),appHtml({...base,varis:1}),appHtml(flags)]){
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const keys=vm.runInNewContext(cut('// Arrival charge','// Station preferences',words)+';I18N',{I18N:{}});
assert.ok(Object.keys(keys).length>=4);
for (const [key,row] of Object.entries(keys)){
  assert.equal(row.length,13,key);
  for (const value of row){
    assert.ok(value.trim(),key);
    assert.equal(value.split('%s').length,key.split('%s').length,key);
  }
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
report('site, paketler, bayrak ve 14 dil',true,Object.keys(keys).length);

const start={value:80}, note={}, label={};
const select={options:[],add(option){this.options.push(option);}};
const attach=box=>{ dom[box.id]=box; };
const dom={'rt':{querySelector:()=>({prepend:attach})},'rt-m':{after:attach},'rt-go':{},
  'rt-target-note':note,'car-start':start,'nav-panel':{hidden:true,dataset:{}}};
const ctx=vm.createContext({
  NAVF:{varis:1},NV:null,RT:null,NATIVE:true,PLUS:{ready:true,on:false},cockpit:null,
  myCar:['Test',60,400,'wltp',150,11],wx:{live:false},stShown:'tr',navigator:{userAgent:''},
  $:id=>dom[id],Option:class{constructor(text,value){this.textContent=text;this.value=String(value);}},
  document:{createElement:()=>({dataset:{},querySelector:q=>q==='select'?select:label,remove(){delete dom[this.id];}})},
  clearTimeout,adim(){},rtSf:()=>1,dv:x=>x,dU:()=>'km',dist:k=>k+' km',
  rtAlong(out,d){dom.plan=ctx.rtPlanHtml(out,d);}
});
vm.runInContext([
  words,cut('var LANGS ='),"lang='tr';",
  ...['Tf','pct','hesc','netWords','cln','siSlow','plusGate','rtAgain','rtOffersPlan'].map(n=>cut('function '+n+'(')),
  cut('function dcTab(','function siteOf('),cut('function rtInfo(','/* Weather on the way'),
  cut('var TATIL =','function holidayDate('),cut('function rtArrivalCard(','/* The free list'),
  cut('function rtPlan(','function rtClear(',bundle),
  cut('function chargingPlan(','function chargeRow(',bundle),
  cut('function effectiveRange(','function levelText(',bundle),
  cut('function driveTarget(','// Project onto actual segments',bundle)
].join('\n'),ctx);

const station=at=>[at,[40,29+at/100,150,6,0,'Test '+at],''];
const plan=(km,arrivalTarget,points,holiday=false)=>ctx.rtPlan(points.map(station),{km,arrivalTarget,holiday});
// Independent reachability check in kilometres. 1% buys 4 km. Only a
// reachable stop can extend the range and it can charge to at most 80%.
let count=0;
for (const holiday of [false,true]) for (const level of [30,65,75,80,100]){
  const reserve=holiday?20:10;
  start.value=level;
  for (const km of [20,200,220,260,300,340,460,540,640]) for (const gap of [50,110,160,200,220,240,260,280]){
    const points=[];
    let reach=level*4;
    for (let x=gap;x<km;x+=gap){
      points.push(x);
      if (x<=reach-4*reserve) reach=Math.max(reach,x+320);
    }
    for (let target=5;target<=80;target+=5){
      const p=plan(km,target,points,holiday);
      const tag=JSON.stringify({km,level,gap,target,reserve});
      assert.equal(!p,level*4>=km+4*target,tag);
      assert.equal(!!p?.fail,reach<km+4*target,tag);
      let charge=level,prev=0;
      for (const s of p?.stops||[]){
        assert.equal(s.arr,charge-(s.o[0]-prev)/4,tag);
        assert.ok(s.arr>=reserve && s.to>s.arr && s.to<=80 && s.min>0,tag);
        prev=s.o[0];charge=s.to;
      }
      if (p && !p.fail){
        assert.equal(p.left,charge-(km-prev)/4,tag);
        assert.ok(p.left>=target,tag);
      }
      count++;
    }
  }
}
report('doğrudan varış, ara rezerv, son şarj, eşikler ve erişilebilirlik',true,count);

ctx.myCar[2]=300;
start.value=60;
const exact=plan(326,20,[146]);
assert.equal(exact.left,20);
assert.equal(exact.stops[0].to,80);
assert.ok(plan(326.001,20,[146]).fail);
// The second leg uses exactly 70%. Do not round away a real shortage.
const chain=plan(536,20,[146,356]);
assert.equal(chain.left,20);
assert.equal(chain.stops[1].arr,10);
assert.ok(plan(536,20,[146,356.001]).fail);
ctx.myCar[2]=400;
report('300 km menzil, tam %80 çıkış, %10 ara rezerv ve bir metre fazlası',true,6);

start.value=80;
const low=plan(300,15,[200]), high=plan(300,45,[200]);
assert.ok(high.left>=45 && high.stops[0].arr<45 && high.stops[0].min>low.stops[0].min);
assert.equal(plan(300,5,[200]),null);
assert.ok(plan(320,5,[300]).fail); // Only 5% left at the station.
assert.ok(plan(320,5,[260],true).fail); // The normal 10% would work.
assert.ok(plan(200,80,[200,225]).fail); // Never count a charge on or after arrival.
const cold={km:300,arrivalTarget:45,sf:1,wx:{seg:[[0,200,1,20],[200,Infinity,1.5,0]]}};
assert.ok(ctx.rtPlan([station(200)],cold).fail);
assert.ok(ctx.rtPlan([station(200),station(260)],cold).left>=45);
report('hedefe göre süre, düşük hedefte rezerv, son nokta ve değişken hava',true,7);

// Exercise the actual on-change and render paths with the same route and chargers.
let entered=true;
ctx.cockpit={entered:()=>entered,eta(){},chargingPlan:ctx.chargingPlan,chargeUsed:ctx.chargeUsed,chargeRow:s=>String(s.to)};
const d=ctx.RT={la:40,lo:32,km:200,inf:[200,200],sf:1,stops:[]};
const out=[station(140)];
ctx.rtAlong.last=[out,d];
const choose=n=>{select.value=String(n);select.onchange();};
ctx.VARIS=false;
ctx.rtAgain();
assert.equal(dom['rt-arrival'],undefined);
assert.equal(d.arrivalTarget,undefined);
ctx.VARIS=true;
ctx.rtAgain();
assert.equal(d.arrivalTarget,10);
assert.equal(select.options.length,16);
assert.equal(dom.plan,'');
d.holiday=true;ctx.rtAgain();
assert.equal(d.arrivalTarget,20);
choose(45);
assert.match(dom.plan,/id="rt-plus"/);
assert.doesNotMatch(dom.plan,/Test 140|rt-plan|rt-exp/);
assert.equal(d.charges,null);
choose(70);
assert.equal(dom.plan,'');
assert.match(note.textContent,/%70.*bulunamadı/);
choose(15);
assert.equal(note.textContent,'');
assert.equal(dom.plan,'');
d.holiday=false;ctx.rtAgain();
assert.equal(d.arrivalTarget,15);
choose(45);
ctx.PLUS.on=true;ctx.rtAgain();
assert.ok(d.charges.incomplete && d.charges.stops[0].suggested);
assert.equal(note.textContent,'');
assert.match(dom.plan,/Test 140/);
assert.match(dom.plan,/rt-exp/);
d.stops=[{la:40,lo:30.4}];
d.route={cum:[0,142000,200000],indices:[1]};
ctx.rtAgain();
assert.ok(d.charges.left>=45 && !d.charges.stops[0].suggested);
assert.equal(d.charges.stops[0].o[0],142);
const mixed={km:540,holiday:true,arrivalTarget:45,stops:[{la:40,lo:31.2}],
  route:{cum:[0,218000,540000],indices:[1]}};
const pending=ctx.chargingPlan([220,420].map(station),mixed);
assert.ok(pending.incomplete && pending.left==null);
const [first,last]=pending.stops;
assert.equal(first.o[0],218);
assert.ok(!first.suggested && last.suggested);
assert.equal(last.arr,first.to-(420-218)/4);
assert.ok(first.arr>=20 && last.arr>=20 && last.to-(540-420)/4>=45);
ctx.PLUS.on=ctx.PLUS.ready=false;ctx.rtAgain();
assert.match(dom.plan,/rt-plan/);
choose(70);
assert.match(note.textContent,/%70/);
assert.equal(d.charges,null);
ctx.myCar[6]=1;choose(45);
assert.match(note.textContent,/%45.*DC/);
ctx.myCar[6]=0;
entered=false;ctx.PLUS.ready=true;choose(80);
assert.equal(note.textContent,'');
assert.equal(dom.plan,'');
entered=true;
for (const lang of ctx.LANGS){
  ctx.lang=lang;ctx.rtAgain();
  assert.equal(label.textContent,ctx.Tf('Target charge on arrival'));
  assert.equal(select.options[8].textContent,ctx.pct(45));
  assert.ok(note.textContent.includes(ctx.pct(80)));
}
report('seçim, tatil, uyarı, Plus, öneri, onay, mağaza hatası ve dil değişimi',true,14);

ctx.lang='tr';ctx.cockpit=null;ctx.PLUS.ready=false;ctx.NATIVE=false;
choose(45);
assert.match(note.textContent,/Şarj durağı.*1/);
assert.equal(dom.plan,'');
choose(75);
assert.match(note.textContent,/%75/);
ctx.rtArrivalCard(null);
assert.equal(dom['rt-arrival'],undefined);
const n={d:{...d,holiday:true},r:{dist:200000,cum:[0],co:[[29,40],[32,40]]},
  legStart:0,leg:0,si:0,along:20000,stops:[],level:75};
Object.assign(ctx,{rtAt:()=>[40,29.2],navRemT:()=>10000,rtAlong(){},rtWx(){},navShow(){}});
ctx.remainingPlan(n);
assert.equal(n.plan.arrivalTarget,75);
assert.equal(n.plan.holiday,true);
assert.equal(n.plan.km,180);
assert.match(ctx.rtPlanHtml([],n.plan),/%75.*bulunamadı/);
report('web özeti, kartı kapatma ve sürüşte kalan yol',true,3);

// Use the browser fixture's road geometry and the real station projection.
// A missing register must clear the previous result and still give feedback.
const road=response([[29,40],[31.4,40]]).routes[0];
const co=road.geometry.coordinates;
const data={ops:['Test'],s:[[40,30.68,180,6,0,'Mola']]};
dom['rt-al']={};
Object.assign(ctx,{TERCIH:false,stationFilter:null,ccAt:()=>'tr',tarIn:()=>null,
  stGet:(k,done)=>done(data),RT:{km:road.distance/1000,inf:[road.distance/1000,230],sf:1}});
vm.runInContext([cut('function km('),cut('function ownPr('),
  cut('function rtAlong(','/* Charging plan:',bundle)].join('\n'),ctx);
ctx.rtAlong.last=[co,ctx.RT];
choose(45);
assert.match(note.textContent,/Şarj durağı.*1/);
assert.match(dom['rt-al'].innerHTML,/Mola/);
ctx.stGet=(k,done)=>done(null);
ctx.rtAgain();
assert.match(note.textContent,/%45.*bulunamadı/);
assert.equal(dom['rt-al'].innerHTML,'');
choose(15);
assert.equal(note.textContent,'');
report('rota üzerindeki istasyon, veri yokluğu ve uyarının temizlenmesi',true,3);

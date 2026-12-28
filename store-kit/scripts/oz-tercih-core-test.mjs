// node store-kit/scripts/oz-tercih-core-test.mjs — no browser or network
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {flags,report} from './check-browser.mjs';

const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const base = JSON.parse(read('store-kit/app-flags.json'));
const html = read('index.html'), bundle = appHtml({...flags,tercih:1,tatil:1,fiyat:1});
function cut(a,b='\n',source=html){
  const i=source.indexOf(a), j=source.indexOf(b,i+1);
  assert.ok(i>=0 && j>i,a);
  return source.slice(i,j);
}
assert.equal(base.tercih,0);
for (const page of [html,bundle,appHtml(base),appHtml({...base,tercih:1}),appHtml(flags)]){
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const words=read('i18n.js');
const labels=vm.runInNewContext(cut('// Station preferences','// Operator prices',words)+';I18N',{I18N:{}});
assert.ok(Object.keys(labels).length>=10);
for (const [key,row] of Object.entries(labels)){
  assert.equal(row.length,13,key);
  assert.ok(row.every(v=>v && v.trim()),key);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
report('site, uygulama, kapalı bayrak, 14 dil',true,Object.keys(labels).length);

// The first five stations all fail a different condition. Counts at index 3
// deliberately exceed the number of DC connectors. Rows 4 and 5 share a pin.
export const stations = {
  ops:['ZES','Eşarj','ZES Park','', '<b>Deneme</b>'],
  s:[
    [41,29.02,149,8,0,'Alt sınır',8,0],
    [41,29.04,300,9,1,'Karma',3,22],
    [41,29.06,22,12,0,'Sadece AC',0,22],
    [41,29.08,350,12,2,'Başka ağ',12,0],
    [41,30.8,350,8,2,'Aynı yer',8,0],
    [41,30.8,150,6,0,'Aynı yer',4,22,1],
    [41,31,180,5,1,'İkinci',5,0],
    [41,31.2,0,4,0,'Eksik güç',4,0],
    [41,31.4,180,6,1,'Eksik soket',null,0],
    [41,31.6,150,4,3,'Eksik ağ',4,0],
    [41,31.8,0,3,3,'Eksik ama az',1,0]
  ]
};
export const values={ops:['ZES','Eşarj'],kw:150,dc:4,unknown:false};
const key='evpark-tercih', storage=new Map([[key,JSON.stringify(values)]]);
let reads=0;
const source={setData(data){this.data=data;}};
const dom={'st-list':{hidden:false},'rt-al':{append(node){this.note=node.textContent;}},'car-start':{value:80}};
const ctx=vm.createContext({
  window:{EVP_FLAGS:{tercih:0}},localStorage:{getItem(k){reads++;return storage.get(k);},
    setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  document:{querySelectorAll:()=>[],createElement:()=>({})},$:id=>dom[id],
  ST:{tr:stations},stShown:'tr',RP:null,LV:{},active:{},GCAT:'sights',NEARME:[41,29],
  MAP:{getSource:()=>source},nearFrom:{},stMeta(){},prAt:()=>'',favHas:()=>false,dist:String,
  NATIVE:true,NV:null,RT:null,TATIL:false,cockpit:null,wx:null,myCar:['Test',60,300,0,150],adim(){},
  stGet:(k,fn)=>fn(ctx.ST[k]),ccAt:()=> 'tr',tarIn:()=>null,plusGate:()=>false,
  dU:()=> 'km',dv:v=>v,planLinks:()=>'',ahead:String,rtInfo(){},clearTimeout
});
const core=cut('var TERCIH =','/* End of station preferences');
vm.runInContext([
  words,cut('var LANGS ='),"lang='tr';",core,
  ...['cmGet','cmPut','km','nvM','hesc','Tf','nf','opSay','ownPr','siSlow','pct','cln','netWords','stNearest','rtAgain'].map(n=>cut('function '+n+'(')),
  cut('function mapStation(','/* Card payment'),cut('function stLayer(','/* Live free spaces in car parks'),
  cut('function nearList(','/* Your position on our map'),cut('function dcTab(','function siteOf('),
  cut('function rtOffersPlan(','/* The whole plan'),cut('function rtAt(','function rtWx('),
  cut('function highlights(','function scheduleSlides(',bundle),
  cut('function corridor(','// Compare with the current Valhalla',bundle)
].join('\n'),ctx);
const ids = data => Array.from(data.features,f=>f.properties.i);
const map = () => ids(ctx.stData());
const near = () => Array.from(dom['st-list'].innerHTML.matchAll(/data-i="(\d+)"/g),m=>+m[1]);
const reload = flag => {
  ctx.window.EVP_FLAGS.tercih=flag;
  vm.runInContext(core,ctx);
};
const all=stations.s.map((_,i)=>i);
assert.equal(reads,0);
assert.deepEqual(map(),all);
reload(1);
assert.deepEqual(map(),[5,6]);
ctx.active.card=true;
assert.deepEqual(map(),[5]);
ctx.active.card=false;
ctx.savePrefs({...values,unknown:true});
assert.deepEqual(ids(source.data),[5,6,7,8,9]);
assert.deepEqual(near(),[5,6,7,8,9]);
ctx.active.dc=true;
assert.deepEqual(map(),[5,6,8,9]);
ctx.active.dc=false;
reload(1);
assert.deepEqual(map(),[5,6,7,8,9]);
ctx.savePrefs(values);
assert.deepEqual(ids(source.data),[5,6]);
assert.deepEqual(near(),[5,6]);
assert.deepEqual(JSON.parse(storage.get(key)),values);
assert.equal(ctx.stationFilter.test('zes',150,0),false);
assert.equal(ctx.stationFilter.test('zes',150,4),true);
assert.equal(ctx.stationFilter.test('ZES Park',150,4),false);
assert.equal(ctx.stationRule({dc:1}).test('A',22,0),false);
assert.equal(ctx.stationRule({dc:1}).test('A',22,undefined),true);
assert.equal(ctx.stationRule({kw:100}).test('A',0,0),true);
assert.equal(ctx.stationRule({ops:['ZES']}).test('',22,0),true);
assert.equal(ctx.stationRule({ops:['ZES'],unknown:false}).test('',22,0),false);
assert.equal(ctx.placeMatches({la:41,lo:31,kw:180,op:'Eşarj'}),true);
assert.equal(ctx.placeMatches({la:41,lo:31,kw:180,op:'Başka'}),false);
assert.equal(ctx.placeMatches({la:41,lo:29.04,kw:300,cap:9}),false);
const city={la:40,lo:29,op:'ZES',kw:200,dc:true,cap:10};
assert.equal(ctx.placeMatches({...city,so:[['Type 2',8],['CCS',2]]}),false);
assert.equal(ctx.placeMatches({...city,so:[['CCS',3],['CHAdeMO',1]]}),true);
assert.equal(ctx.stationPower(0,2),'DC');
const slides=ctx.highlights(stations,'tr',ctx.NEARME,null,ctx.stationFilter.matches);
assert.equal(slides.national[0].value,'2');
assert.equal(slides.nearby[0].i,5);
assert.equal(slides.national[1].i,6);
report('kesişim, eşikler, eksik veri, DC sıfır, harita, özet ve yakın liste',true,5);

const co=Array.from({length:201},(_,i)=>[29+i/50,41]);
const cum=co.map(p=>ctx.nvM(co[0],p));
const route={co,cum,dist:cum.at(-1)};
const d=ctx.RT={km:route.dist/1000,inf:[route.dist/1000,240]};
let plan;
const planHtml=ctx.rtPlanHtml;
ctx.rtPlanHtml=(out,d)=>{plan=ctx.rtPlan(out,d);return planHtml(out,d);};
ctx.rtAlong(co,d);
assert.ok(plan && !plan.fail && plan.stops.length);
assert.ok(plan.stops.every(s=>[5,6].includes(stations.s.indexOf(s.o[1]))));
assert.match(dom['rt-al'].innerHTML,/Aynı yer/);
assert.match(dom['rt-al'].innerHTML,/İkinci/);
assert.doesNotMatch(dom['rt-al'].innerHTML,/ZES Park|Başka ağ|Eksik|Karma/);
ctx.plusGate=()=>true;
ctx.rtAgain();
assert.match(dom['rt-al'].innerHTML,/id="rt-plus"/);
assert.doesNotMatch(dom['rt-al'].innerHTML,/class="rt-exp"/);
ctx.NATIVE=false;
ctx.rtAgain();
assert.match(dom['rt-al'].innerHTML,/İkinci/);
assert.doesNotMatch(dom['rt-al'].innerHTML,/rt-plan|rt-plus/);
ctx.NATIVE=true;
ctx.plusGate=()=>false;
const drive={r:route,along:0,si:0};
assert.deepEqual(Array.from(await ctx.along(drive,0),p=>p.n),['Aynı yer','İkinci']);
ctx.savePrefs({...values,kw:600});
assert.deepEqual(ids(source.data),[]);
assert.equal(dom['st-list'].textContent,labels['No stations match your filters.'][0]);
assert.equal(plan.fail,true);
assert.equal(plan.stops.length,0);
assert.equal(dom['rt-al'].note,labels['No fast chargers match your filters on this route.'][0]);
assert.equal((await ctx.along(drive,0)).length,0);
ctx.savePrefs(null);
assert.equal(storage.has(key),false);
assert.deepEqual(ids(source.data),all);
assert.deepEqual(near(),[0,1,2,3,4]);
assert.ok(!plan.fail);
assert.match(dom['rt-al'].innerHTML,/Başka ağ/);
assert.match(dom['rt-al'].innerHTML,/ZES Park/);
report('rota, plan, Plus, sürüş araması, sıfır sonuç, tek dokunuşla temizleme',true,6);

for (const raw of ['{','null','7','{"ops":{},"kw":-1,"dc":"4"}','{"ops":[null,{},42],"kw":1.3,"dc":100}']){
  storage.set(key,raw); reload(1); assert.equal(ctx.stationFilter,null);
}
ctx.savePrefs(values);
const reordered={ops:['ZES Park','Eşarj','ZES'],s:[[41,29,200,4,2,'Z',4],[41,30,200,4,0,'P',4]]};
assert.ok(ctx.stationFilter.matches(reordered,reordered.s[0]));
assert.equal(ctx.stationFilter.matches(reordered,reordered.s[1]),false);
const selected=new Map([['zes','ZES']]);
assert.equal(ctx.prefNetworks([null,reordered],selected)[0].name,'ZES');
assert.equal(ctx.prefNetworks([{ops:['Başka'],s:[]}],selected)[0].name,'ZES');
assert.equal(ctx.prefSearch('  EŞARJ  '),'esarj');
assert.equal(ctx.prefSearch('İONITY'),'ionity');
for (const code of ['tr','de','fr']){
  const data=JSON.parse(read('stations/'+code+'.json'));
  const options=ctx.prefNetworks([data],new Map());
  const op=options[0].name;
  const rule=ctx.stationRule({ops:[op],kw:50,dc:1,unknown:false});
  const expected=data.s.filter(x=>ctx.operatorKey(data.ops[x[4]])===ctx.operatorKey(op) && x[2]>=50 && x[6]>=1);
  assert.deepEqual(data.s.filter(x=>rule.matches(data,x)),expected);
  report(code+' kayıtlarında ağ arama ve seçim',true,options.length);
}
reload(0);
assert.deepEqual(map(),all);
assert.equal(ctx.stationPower(0,2),'AC');
assert.deepEqual(JSON.parse(storage.get(key)),values);
report('bozuk kayıt, ağ dizini değişimi, ülke geçişi, bayrak kapanınca eski davranış',true,4);

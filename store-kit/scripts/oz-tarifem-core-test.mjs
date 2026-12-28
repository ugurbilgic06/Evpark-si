// node store-kit/scripts/oz-tarifem-core-test.mjs — no browser or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {flags,report} from './check-browser.mjs';
import {breakEven,cardName,change,compare,energy,fee,key,rate,read} from '../../tarifem/core.js';

const file = name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const html = file('index.html'), words = file('i18n.js'), base = JSON.parse(file('store-kit/app-flags.json'));
function cut(from,to='\n',source=html) {
  const i=source.indexOf(from), j=source.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);
  return source.slice(i,j);
}
assert.equal(base.tarifem,0);
for (const build of [html,appHtml(base),appHtml(flags),appHtml({...base,tarifem:1}),
  appHtml({...flags,tatil:1,fiyat:1,tercih:1,varis:1,defter:1,bosalinca:1,tarifem:1})]) {
  for (const m of build.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const code = cut('var TARIFEM =','/* Stopping still');
const panel = file('tarifem/panel.js');
const labels = vm.runInNewContext(cut('// Personal charging tariffs','// Station availability alerts',words)+';I18N',{I18N:{}});
const dict = vm.runInNewContext(words+';I18N');
for (const [name,row] of Object.entries(labels)) {
  assert.ok((code+panel).includes("'"+name+"'"),name);
  assert.equal(row.length,13,name);
  assert.ok(row.every(v=>v.trim() && v.split('%s').length===name.split('%s').length),name);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
for (const [,key] of panel.matchAll(/'([A-Z][A-Za-z .?()]+)'/g))
  if (key!=='Duplicate card') assert.ok(dict[key],key);
assert.doesNotMatch(panel+file('tarifem/core.js')+code,/\b(fetch|XMLHttpRequest|sendBeacon|innerHTML|insertAdjacentHTML)\b/);
report('web ve uygulama derlemeleri, 14 dil',true,Object.keys(labels).length);

for (const flag of [undefined,0,'1',1]) {
  const appended=[], copied=[];
  const ctx=vm.createContext({
    window:{EVP_FLAGS:{tarifem:flag}},PLUSC:{},
    document:{head:{append:n=>appended.push(n.href)},createElement:()=>({})},
    $:id=>id==='pricing'?{querySelector:()=>({before:n=>appended.push(n.id)})}:null,
    flags:{tarifem:flag},fs:{mkdirSync(){},copyFileSync:(a,b)=>{assert.ok(file(a.slice(3)));copied.push(b);}}
  });
  vm.runInContext(code,ctx);
  vm.runInContext(cut('if (flags.tarifem','if (flags.bosalinca',file('store-kit/scripts/sync-web.sh')),ctx);
  assert.deepEqual(appended,flag===1?['tarifem/panel.css','tarifem-open']:[]);
  assert.deepEqual(copied,flag===1?['www/tarifem/core.js','www/tarifem/panel.js','www/tarifem/panel.css']:[]);
  if (flag!==1) {
    await ctx.tarifemOpen(true);
    assert.equal(ctx.PLUSC.tarifem,undefined);
  }
}
report('bayrak yok, kapalı, hatalı, açık ve pakete alınan dosyalar',true,4);

const ctx = vm.createContext({
  window:{EVP_FLAGS:{tarifem:1}},NATIVE:true,PLUSC:{},PLUS:{ready:true,on:false},
  document:{head:{append(){}},createElement:()=>({})},
  $:id=>id==='pricing'?{querySelector:()=>({before(){}})}:id==='site'?{open:true}:null,
  siCountry:'de',siIdx:5,ST:{de:{url:'https://source.invalid/'}},siGs:[
    {op:'EnBW',ac:2,dc:3,pd:[.4175,.333,1,.03]},
    {op:'Aral pulse',dc:2},{op:'Unknown',ac:1},{op:'Ionity',ac:1}
  ],
  TAR:{de:{cur:'€',nets:[['EnBW',.52,.62],['Aral pulse',.55,.69],['Ionity',0,.70]],
    links:{'EnBW':'https://test.invalid/','Aral pulse':'javascript:void(0)'}}},
  plusOpen(){},alert:()=>assert.fail('unexpected error')
});
let calls=0, offers, ui;
ctx.load = async()=>({open(c,x){calls++;ui=c;offers=x;}});
vm.runInContext([words,cut('var LANGS ='),cut('var CTRYS ='),cut('var FX =','function isTL('),
  cut('function netWords(','function netA('),
  ...['conv','Tf','fx','netFor','tarIn','tarNow','plusGate'].map(n=>cut('function '+n+'(')),
  code.replace("import('./tarifem/panel.js')",'load()')].join('\n'),ctx);
ctx.ctry='de';
ctx.lang='tr';
const late=ctx.tarifemOpen(true);
ctx.siIdx++;
await late;
assert.equal(calls,0);
await Promise.all([ctx.tarifemOpen(true),ctx.tarifemOpen(true)]);
assert.equal(calls,1);
assert.deepEqual(Array.from(offers,c=>c.price),[.4175,.52,.69,null,null]);
assert.equal(offers[0].name,'EnBW · DC');
assert.equal(offers[0].low,.333);
assert.equal(offers[1].name,'EnBW · AC');
assert.equal(offers[1].url,'https://test.invalid/');
assert.equal(offers[2].url,'');
assert.equal(ui.cur,'€');
assert.ok(ui.plusGate() && ui.native);
assert.equal(ui.Tf('My tariffs'),'Benim tarifelerim');
ctx.ctry='tr';
ctx.lang='de';
ctx.PLUS.ready=false;
await ctx.tarifemOpen(true);
assert.equal(ui.cur,'₺');
assert.equal(offers[0].price,+ctx.conv(.4175,'€','₺').toFixed(4));
assert.equal(ui.sym(ui.fx(5,2),ui.cur),'5,00\u00a0₺');
assert.ok(!ui.plusGate());
ctx.TAR.de.cur='unknown';
await ctx.tarifemOpen(true);
assert.ok(offers.every(c=>c.price===null && c.low===null));
ctx.ctry='ru';
await ctx.tarifemOpen(false);
assert.equal(ui.cur,'₽');
assert.equal(offers.length,0);
report('soket ve ağ önceliği, fiyat yokluğu, ülke, kur, geciken açılış ve çift dokunma',true,3);

for (const v of ['',null,'  ','1e2','-1','0x10','1,2.3','1 234','+6',Infinity,'<b>2</b>','1.','99999999']) {
  assert.equal(rate(v),null);
  assert.equal(energy(v),null);
  assert.equal(fee(v,'€'),null);
}
assert.equal(fee('0','€'),0);
assert.equal(rate('0'),0);
assert.equal(energy('0'),null);
assert.equal(rate(' ,3083 '),.3083);
assert.equal(rate('0.12345'),null);
assert.equal(energy('٤٥٫٢٥'),45.25);
assert.equal(fee('۱۴۹,۹۹','₺'),149.99);
assert.equal(fee('1.1','¥'),null);
assert.equal(fee('0.005','€'),null);
assert.equal(cardName('  '),'');
assert.equal(cardName('a'.repeat(49)),'');
assert.equal(cardName('\u202eabc'),'');
report('ondalık, para hassasiyeti, boş alan, sıfır ve geçersiz girişler',true,24);

const a={name:'A',cur:'€',rate:.45,fee:3};
const b={name:'B',cur:'€',rate:.3,fee:20};
const run=(kwh,base=.60)=>compare(base,[a,b],kwh,'€');
assert.equal(breakEven(.30,{rate:.20,fee:10}),100);
assert.equal(breakEven(.60,b),66.666);
assert.equal(breakEven(.30,b),null);
assert.equal(breakEven(.20,b),null);
assert.equal(breakEven(null,b),null);
assert.equal(breakEven(.60,{...a,fee:0}),0);
assert.equal(breakEven(.60,{rate:0,fee:12}),20);
assert.deepEqual(run(null).map(r=>[r.card?.name,r.total,r.lowest,r.cheapestMonth]),[
  ['B',null,true,false],['A',null,false,false],[undefined,null,false,false]]);
assert.deepEqual(run(10).map(r=>r.total),[6,7.5,23]);
assert.equal(run(10)[0].card,null);
assert.deepEqual(run(20).map(r=>r.cheapestMonth),[true,true,false]);
assert.deepEqual(run(40).map(r=>[r.card?.name,r.total,r.lowest,r.cheapestMonth]),[
  ['A',21,false,true],[undefined,24,false,false],['B',32,true,false]]);
assert.equal(run(120)[0].card,b);
assert.deepEqual(run(40,null).map(r=>[r.card.name,r.total,r.threshold]),[['A',21,null],['B',32,null]]);
assert.equal(compare(.6,[a,{...a,name:'Z'}],null,'€').filter(r=>r.lowest).length,2);
assert.equal(compare(1.005,[a],1,'€').find(r=>!r.card).total,1.01);
assert.equal(compare(348.4,[{fee:0,rate:300}],2,'₩')[1].total,697);
assert.throws(()=>compare(null,[a],45,'€'));
assert.throws(()=>compare(.60,[a],45,'₺'));
assert.throws(()=>compare(.60,[{...a,rate:-1}],45,'€'));
assert.throws(()=>run(0));
assert.throws(()=>run(NaN));
report('başa baş, eşitlik, iki ayrı kazanan, aidat, para birimi ve eksik fiyat',true,22);

// Test inequalities on both sides of the displayed threshold in 1 Wh steps.
let checks=0;
for (const price of [1,2,125,9999,148000,99999999]) {
  for (const delta of [1,2,3,37,84,573,2000,9999].filter(d=>d<=price)) {
    for (const charge of [0,1,3,333,999999999]) {
      const k = breakEven(price/1e4,{fee:charge/100,rate:(price-delta)/1e4});
      const wh = Math.round(k*1000);
      assert.ok(wh*delta<=charge*1e5 && (wh+1)*delta>charge*1e5);
      checks++;
    }
  }
}
report('eşik değerinde ve bir Wh üstünde',true,checks);

const data = new Map(), db={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
assert.deepEqual(read(db),[]);
change(db,null,{...a,kwh:10,station:'test',la:44});
change(db,null,b);
const other = {...a,cur:'₺'};
change(db,null,other);
assert.deepEqual(read(db),[other,b,a]);
assert.throws(()=>change(db,null,a));
assert.throws(()=>change(db,b,other));
assert.throws(()=>change(db,b,{...b,fee:-1}));
assert.throws(()=>change({...db,setItem(){ throw Error('quota'); }},a,null));
assert.deepEqual(read(db),[other,b,a]);
const edited = {...a,fee:12.25,name:'<b>Card</b>'};
change(db,a,edited);
assert.throws(()=>change(db,a,null));
assert.deepEqual(read(db),[edited,other,b]);
for (const row of read(db)) change(db,row,null);
assert.equal(data.size,0);
for (const bad of ['[','{}','null','[null]',JSON.stringify([a,a]),JSON.stringify([{...a,rate:null}])]) {
  data.set(key,bad);
  assert.throws(()=>change(db,null,b));
  assert.equal(data.get(key),bad);
}
report('kart ekleme, alanlar, güncelleme, eski kayıt, kota, silme, bozuk kayıt',true,16);

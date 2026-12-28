// node store-kit/scripts/oz-defter-core-test.mjs — no browser or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {change,csv,dayOf,decimal,digits,key,read,stopped,summary,validDay} from '../../defter/core.js';
import {appHtml} from './app-html.mjs';
import {flags,report} from './check-browser.mjs';

const file = name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const html = file('index.html'), words = file('i18n.js'), base = JSON.parse(file('store-kit/app-flags.json'));
function cut(from,to='\n',source=html) {
  const i=source.indexOf(from), j=source.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);
  return source.slice(i,j);
}
assert.equal(base.defter,0);
for (const page of [html,appHtml(base),appHtml(flags),appHtml({...base,defter:1}),
  appHtml({...flags,defter:1,fiyat:1,tercih:1,varis:1,tatil:1})]) {
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const labels = vm.runInNewContext(cut('// Charging history','// Arrival charge',words)+';I18N',{I18N:{}});
const ctx = vm.createContext({});
vm.runInContext([words,cut('var LANGS ='),cut('var CTRYS ='),cut('var FX =','function isTL('),cut('function chgKwh('),
  ...['Tf','fx','conv','chgCurrency'].map(name=>cut('function '+name+'('))].join('\n'),ctx);
for (const [name,row] of Object.entries(labels)) {
  assert.equal(row.length,13,name);
  assert.ok(row.every(v=>v.trim() && v.split('%s').length===name.split('%s').length),name);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
for (const src of [file('defter/panel.js'),file('defter/core.js'),cut('var DEFTER =','function chgBox(')]) {
  for (const [,name] of src.matchAll(/'([A-Z][A-Za-z ,().?]+)'/g)) {
    if (/^[A-Z]+$/.test(name) || /^(Invalid |Entry changed|Charge changed|Already saved|Kwh$)/.test(name)) continue;
    assert.ok(ctx.I18N[name],name);
  }
  assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|sendBeacon)\b/);
}
report('bayrak, site, uygulama, 14 dil',true,Object.keys(labels).length);

// Both real unplug handlers must still clear a stopped timer with the flag off.
for (const flag of [undefined,0,1]) {
  const session = {t0:1,t1:2}, events = {}, calls = [], control = id=>({addEventListener(k,fn){events[id]=fn;}});
  const state = vm.createContext({
    window:{EVP_FLAGS:{defter:flag}},PLUSC:{},document:{head:{append(){}},createElement:()=>({})},
    $:id=>id==='pricing'?{querySelector:()=>({before(){}})}:id==='site'?{open:true}:
      ['chg-b','si-chg-clr'].includes(id)?control(id):null,
    chgGet:()=>session,chgPut:s=>calls.push(s),siteDraw:()=>{}
  });
  vm.runInContext(cut('var DEFTER =','function chgBox(')+'\n'+cut('function chgWire(','\nchgBar();'),state);
  state.defterOpen=s=>calls.push(s);
  state.chgWire();
  events['chg-b'](); events['si-chg-clr']();
  assert.deepEqual(calls,flag?[session,session]:[null,null]);
  assert.equal(!!state.defterButton,!!flag);
}
report('iki kapatma yolu, bayrak yok, kapalı ve açık',true,6);

// A charger without a rate must not inherit the previous charger's estimate.
for (const enabled of [false,true]) {
  const events={}, price={}, op={value:'0|dc',addEventListener(k,fn){events[k]=fn;}};
  const controls={'si-chg-pr':price,'si-chg-op':op,'si-chg-from':{value:'20'},
    'si-chg-go':{addEventListener(k,fn){events[k]=fn;}}};
  let charge;
  Object.assign(ctx,{DEFTER:enabled,ctry:'ru',netFor:()=>null,myCar:null,siTo:80,
    $:id=>controls[id],siteDraw(){},chgPut:s=>{charge=s;}});
  vm.runInContext(cut('function chgWire(','\nchgBar();'),ctx);
  ctx.chgWire([{op:'A',pd:[1]},{op:'B'}],{cur:'€'},[0,0]);
  const quoted=ctx.conv(1,'€',ctx.chgCurrency()).toFixed(2);
  assert.equal(price.value,quoted);
  op.value='1|ac';
  events.change();
  assert.equal(price.value,enabled?'':quoted);
  events.click();
  assert.equal(charge.cur,enabled?'₽':'$');
  if (enabled) assert.equal(stopped({...charge,t1:charge.t0+1000},1).estCost,null);
}
report('tarifesiz sokete geçiş ve sayaç para birimi',true,2);

assert.equal(decimal(' 4,356 ',3),4.356);
assert.equal(decimal('٢٥٫٤٠',2),25.4);
assert.equal(decimal('۷.۰۱',2),7.01);
assert.equal(decimal('0',2,true),0);
assert.equal(decimal('0',3),null);
for (const input of ['',null,'-2','+4','1.23.4','NaN','1e4',Infinity,'<b>3</b>','2,004','1 2','9999999999'])
  assert.equal(decimal(input,2,true),null);
assert.equal(decimal('2.4',digits('¥'),true),null);
assert.equal(decimal('2500',digits('₩'),true),2500);
assert.ok(validDay('2028-02-29') && !validDay('2027-02-29') && !validDay('2026-1-4'));
const t1 = +new Date(2026,11,31,23,59), timer = {
  t0:t1-3600000,t1,bat:50,kw:50,from:20,to:80,price:2.5,cur:'₺',
  op:'  =x,"y"\r\n · DC',la:41.123456,lo:29.123456,g:30
};
const draft = stopped(timer,ctx.chgKwh(timer,timer.t1));
assert.equal(draft.day,'2026-12-31');
assert.equal(dayOf(new Date(t1+60000)),'2027-01-01');
assert.equal(draft.estKwh,30);
assert.equal(draft.estCost,75);
assert.equal(stopped({...timer,price:0},30).estCost,null);
assert.equal(stopped(timer,NaN).estKwh,null);
assert.equal(stopped(timer,30,'€').cur,'₺');
const legacy = stopped({...timer,cur:undefined},30,'€');
assert.deepEqual([legacy.cur,legacy.estKwh,legacy.estCost],['€',30,null]);
assert.deepEqual(Object.keys(draft).sort(),['cur','day','estCost','estKwh','home','id','op']);
assert.ok(!('cost' in draft || 'kwh' in draft));
report('sayılar, boş ve sıfır, yerel gün, tahmin ve özel alanlar',true,29);

// Exercise the actual handoff across the lazy import, including an obsolete
// station sheet and a new timer started while the old form is still open.
{
  let active=timer, form, opens=0, redraws=0;
  const state=vm.createContext({
    window:{EVP_FLAGS:{defter:1}},PLUSC:{},document:{head:{append(){}},createElement:()=>({})},
    $:id=>id==='pricing'?{querySelector:()=>({before(){}})}:id==='site'?{open:true}:
      id==='chg-b'?{addEventListener(){}}:null,
    chgGet:()=>active,chgBar(){},siteDraw(){redraws++;},chgKwh:ctx.chgKwh,
    CHGK:'evpark-charge',localStorage:{removeItem(k){assert.equal(k,'evpark-charge');active=null;}},
    Tf:ctx.Tf,fx:ctx.fx,sym:ctx.sym,ctry:'de',dSym:()=>'€',nvLang:()=>'tr-TR',NATIVE:true,
    plusGate:()=>true,plusOpen:()=>assert.fail('gate on save'),
    load:async()=>({stopped,open(c,r){opens++; form=c; assert.deepEqual(r,draft);}})
  });
  const code=cut('var DEFTER =','function chgBox(').replace("import('./defter/panel.js')",'load()');
  vm.runInContext(code,state);
  const changed={...timer,t0:timer.t0+1,t1:null};
  const pending=state.chgUnplug();
  active=changed;
  await pending;
  await state.chgUnplug();
  assert.equal(opens,0);
  active=timer;
  await Promise.all([state.chgUnplug(),state.chgUnplug()]);
  assert.equal(opens,1);
  assert.equal(form.current(),true);
  active=changed;
  assert.throws(()=>form.finish(),/Charge changed/);
  assert.equal(active,changed);
  active=timer;
  form.finish();
  assert.equal(active,null);
  assert.equal(redraws,1);
  report('geciken modül, çift dokunma, eski form ve yeni sayaç',true,4);
}

const away = {...draft,kwh:28.755,cost:74.1,km:100};
const home = {...away,id:'m1',op:'',home:true,estCost:null,estKwh:null,kwh:6.245,cost:10.2,km:40.5};
const free = {...home,id:'m2',day:'2026-12-01',kwh:1,cost:0,km:9.5};
const noKm = {...home,id:'m3',day:'2026-12-02',kwh:3,cost:15,km:null};
const other = {...home,id:'m4',cur:'€',cost:4.2};
const jan = {...home,id:'m5',day:'2026-01-01',cost:0.1};
const next = {...home,id:'m6',day:'2027-01-01',cost:1000};
const rows = [away,home,free,noKm,other,jan,next];
const [tl,eur] = summary(rows,'2026-12');
assert.deepEqual([tl.cur,tl.kwh,tl.cost,tl.entries.length],['₺',39,99.3,4]);
assert.deepEqual([tl.home,tl.away,tl.homeKwh,tl.awayKwh],[25.2,74.1,10.245,28.755]);
assert.deepEqual([tl.km,tl.perKm,tl.partial],[150,0.562,true]);
assert.equal(summary([noKm],'2026-12')[0].perKm,null);
assert.equal(summary([free],'2026-12')[0].perKm,0);
assert.deepEqual([tl.bars.length,tl.bars[30],tl.bars[1]],[31,84.3,15]);
assert.deepEqual([eur.cur,eur.cost],['€',4.2]);
assert.deepEqual(summary(rows,'2026-03'),[]);
const annual = summary(rows,'2026')[0];
assert.deepEqual([annual.cost,annual.bars.length,annual.bars[0],annual.bars[11]],[99.4,12,0.1,99.3]);
assert.equal(summary([{...free,day:'2028-02-29'}],'2028-02')[0].bars.length,29);
report('ay, yıl, döviz ayrımı, ev ve dışarı, ağırlıklı km maliyeti',true,10);

const memory = new Map();
const storage = {getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
assert.deepEqual(read(storage),[]);
for (const r of rows) change(storage,null,r);
assert.throws(()=>change(storage,null,away));
assert.throws(()=>change(storage,home,{...home,cost:-1}));
assert.throws(()=>change({...storage,setItem(){throw Error('full');}},away,null));
assert.deepEqual(read(storage),[...rows].reverse());
const edit = {...away,cost:15};
change(storage,away,edit);
assert.throws(()=>change(storage,away,null));
assert.deepEqual(read(storage)[0],edit);
for (const r of read(storage)) change(storage,r,null);
assert.equal(memory.size,0);
for (const bad of ['[','{}','null','[{"id":"s1"}]',JSON.stringify([away,away])]) {
  memory.set(key,bad);
  assert.throws(()=>change(storage,null,home));
  assert.equal(memory.get(key),bad);
}
report('saklama, düzenleme, tekrar, kota hatası, silme ve bozuk veriyi koruma',true,13);

ctx.lang='tr';
const text=csv(rows,ctx.Tf);
assert.ok(text.startsWith('\ufeff"Şarj tarihi"'));
assert.equal(text.split('\r\n').length,rows.length+2);
assert.ok(text.includes('"\u0027=x,""y""'));
assert.ok(text.includes('"TRY","28.755","74.10","30","75.00","100","0.7410"'));
assert.ok(text.includes('"EUR","6.245","4.20","",""'));
assert.doesNotMatch(text,/41\.123456|29\.123456|undefined|null|NaN/);
for (const prefix of ['=','\t +','-',' @','＝','\u200b='])
  assert.ok(csv([{...away,op:prefix+'test'}],ctx.Tf).split('\r\n')[1].includes(',"\u0027'));
for (const ctry of [...ctx.LANGS,...Object.keys(ctx.CTRYS)]) {
  ctx.ctry=ctry;
  ctx.DEFTER=false;
  assert.equal(ctx.chgCurrency(),ctx.dSym());
  ctx.DEFTER=true;
  const cur=ctx.chgCurrency();
  assert.equal(cur,ctry==='ru'?'₽':ctx.dSym());
  assert.equal(ctx.conv(1,'€',cur),ctx.FX[cur]);
  assert.equal(ctx.conv(1,'€'),ctx.FX[ctx.dSym()]);
  assert.match(csv([{...home,cur}],ctx.Tf),ctry==='ru'?/,"RUB",/:/,"[A-Z]{3}",/);
}
report('CSV, formül koruması ve 18 ülkenin para birimi',true,30);

// Node only. Real data is read-only. Every hypothetical change stays in memory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { appHtml } from './app-html.mjs';
import { checkFeed } from './fiyat-kontrol.mjs';
import { carEnergy, cost, difference, energy, networks, selection, shareURL } from '../../fiyat/core.js';
import { amounts } from '../../fiyat/panel.js';

const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const json = p => JSON.parse(read(p));
const tariffs = json('tariffs.json'), feed = json('data/fiyat.json'), flags = json('store-kit/app-flags.json');
const html = read('index.html'), words = read('i18n.js');
const slice = (s,a,b) => {
  const start = s.indexOf(a), end = s.indexOf(b,start+1);
  assert.ok(start>=0 && end>start,a);
  return s.slice(start,end);
};
assert.equal(flags.fiyat,0);
for (const build of [html,appHtml(flags),appHtml({design:1,fiyat:1,push:1}),appHtml({design:1,comm:1,tatil:1})]) {
  for (const m of build.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const i18n = vm.runInNewContext(words+';I18N');
const labels = vm.runInNewContext(slice(words,'// Operator prices','// Tatil ve bayram')+';I18N',{I18N:{}});
for (const path of ['fiyat/app.js','fiyat/panel.js','fiyat/site.js']) {
  for (const [,key] of read(path).matchAll(/Tf\('([^']+)'/g)) assert.ok(i18n[key],key);
}
for (const [key,langs] of Object.entries(labels)) {
  assert.equal(langs.length,13,key);
  for (const value of langs) {
    assert.ok(value.trim(),key);
    assert.equal(value.split('%s').length,key.split('%s').length,key);
  }
  assert.doesNotMatch(langs[3],/[^\u00a0][!?:]/);
}
const now = Date.parse('2026-12-28T18:00:00Z');
assert.equal(checkFeed(tariffs,feed),feed.changes.length);
const tr = networks(tariffs,feed,'tr',now), trg = tr.find(n=>n.name==='Trugo'), zes = tr.find(n=>n.name==='ZES');
assert.deepEqual(trg.dc.prices,[12,14.98]);
assert.deepEqual(zes.dc.prices,[12.99,16.49]);
assert.equal(zes.dc.pending,true);
assert.equal(zes.dc.verified,'2026-12-17');
assert.equal(zes.dc.rows.length,0);
assert.equal(trg.checked,tariffs.checked);
for (const [c,t] of Object.entries(tariffs.countries)) {
  const list = networks(tariffs,feed,c,now);
  assert.equal(list.length,t.nets.length);
  for (const [i,n] of list.entries()) {
    const [name,ac,dc] = t.nets[i];
    assert.equal(name,n.name);
    for (const [type,raw] of [['ac',ac],['dc',dc]]) {
      if (!raw) { assert.equal(n[type],undefined); continue; }
      const [low,high] = n[type].prices;
      assert.ok(low>0 && low<=raw && high>=raw);
      const pair = feed.networks[c]?.[name]?.[type];
      if (pair) assert.deepEqual(n[type].prices,pair,c+' '+name+' '+type);
    }
  }
  for (const name of Object.keys(feed.networks[c] || {})) assert.ok(list.some(n=>n.name===name),name);
}
assert.deepEqual(networks(tariffs,feed,'pt'),[]);
assert.equal(selection({type:'dc',network:'Qwello'},networks(tariffs,feed,'nl')).type,'ac');
assert.equal(selection({type:'ac',network:'Enyakıt'},tr).type,'dc');
assert.equal(selection({type:'ac',network:'Trugo',other:'Trugo'},tr).b.name,'ZES');
assert.equal(energy('48,72'),48.72);
for (const bad of ['',0,-1,'0x10','1e2',Infinity,'1.1111','1001','<b>1</b>']) assert.equal(energy(bad),null);
assert.equal(carEnergy(81.2,20,80),48.72);
assert.equal(carEnergy(60,80,20),null);
assert.equal(carEnergy(60,20,110),null);
const fmt = {lang:'tr',CSUF:{'zł':1,'د.إ':1}};
vm.runInNewContext(['fx','sym'].map(k=>slice(html,'function '+k+'(','\n')).join('\n'),fmt);
const money = amounts(fmt,'₺');
assert.equal(money(cost(trg.dc.prices,40)),'₺480,00 – ₺599,20');
assert.equal(money(difference(trg.dc.prices,zes.dc.prices,40),false,true),'−₺79,60 – +₺179,60');
assert.equal(money(difference([12.99,12.99],[16.49,16.49],40)),'₺140,00');
assert.equal(amounts(fmt,'CA$')([.3083,.3083],true),'CA$0,3083 /kWh');
fmt.lang = 'de';
assert.equal(amounts(fmt,'€')([.49,.49],true),'0,49\u00a0€ /kWh');
fmt.lang = 'ja';
assert.equal(amounts(fmt,'¥')([48.5,48.5]),'¥49');
const url = new URL(shareURL({country:'tr',lang:'de',network:'Eşarj',other:'ZES',type:'dc',kwh:'48,72',car:'private',lat:40,token:'test'}));
assert.equal(url.origin+url.pathname+url.search,'https://evpark.si/fiyat/');
assert.deepEqual(Object.fromEntries(new URLSearchParams(url.hash.slice(1))),{c:'tr',l:'de',a:'Eşarj',b:'ZES',t:'dc',k:'48.72'});
console.log('geçti · paketler, 14 dil, tarifeler, kaynaklar, araç ve karşılaştırma');

const change = {country:'tr',network:'Test',type:'dc',kind:'price',confirmed:true,from:[5,7],to:[6,8],
  effective:'2026-12-20',verified:'2026-12-21',published:'2026-12-21T12:00:00Z',source:'https://example.invalid/rates'};
const old = {...change,effective:'2026-12-01',published:'2026-12-02T01:00:00Z',verified:'2026-12-02',from:[7,9],to:[5,7]};
const table = {countries:{tr:{cur:'₺',nets:[['Test',2,8]],links:{Test:'javascript:alert(1)'}}}};
const metadata = {tr:{Test:{dc:[6,8]}}};
assert.equal(checkFeed(table,{networks:metadata,changes:[old,change]},now),2);
assert.throws(()=>checkFeed(table,{networks:metadata,changes:[change,change]},now));
assert.throws(()=>checkFeed(table,{networks:metadata,changes:[{...change,kind:'correction'}]},now));
const book = changes => networks(table,{changes,networks:{tr:{Test:{dc:[6,8]}}}},'tr',now)[0];
assert.equal(book([]).link,'');
assert.deepEqual(book([old,change]).dc.rows,[change,old]);
assert.equal(book([old,change]).dc.verified,change.verified);
assert.deepEqual(book([old,change]).ac.rows,[]);
for (const fields of [
  {kind:'correction'},{confirmed:1},{confirmed:false},{effective:'2026-02-30'},{verified:''},{source:'http://example.invalid/'},
  {published:'2026-12-30T12:00:00Z'},{network:'Other'},{country:'de'},{type:'ccs'},{from:[6,8]},
  {from:[-1,1]},{from:[0,0]},{from:[7,6]},{from:[6,6]},{from:[6,'7']},{to:[7,8]}
]) assert.deepEqual(book([{...change,...fields}]).dc.rows,[],JSON.stringify(fields));
assert.deepEqual(book([change,change]).dc.rows,[]);
table.countries.tr.nets[0][2]=9;
assert.deepEqual(book([change]).dc.rows,[]);
assert.deepEqual(book([change]).dc.prices,[9,9]);
const corrected = structuredClone(tariffs);
corrected.countries.tr.nets.find(n=>n[0]==='ZES')[2]=12.99;
const lower = networks(corrected,feed,'tr',now).find(n=>n.name==='ZES');
assert.deepEqual(lower.dc,zes.dc);
console.log('geçti · teyit, düşüş, artış, tarih, yinelenen kayıt ve gösterim düzeltmesi');

// Run the app's own opt-in/opt-out code with a fake Capacitor plugin and storage.
const store = new Map(), subscriptions = new Set(), requests = [];
let server = false, canRemove = true;
const plugin = {
  async checkPermissions() { return {receive:'granted'}; },
  async subscribeToTopic({topic}) { subscriptions.add(topic); },
  async unsubscribeFromTopic({topic}) { if (!canRemove) throw Error('offline'); subscriptions.delete(topic); },
  async unregister() {}
};
const push = vm.createContext({FIYAT:true,PUSHON:true,window:{Capacitor:{Plugins:{FirebaseMessaging:plugin}}},LANGS:['tr'],lang:'tr',
  setTimeout,clearTimeout,crypto,TextEncoder,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  pushRow(){},pushReady:async()=>true,pushGone(){},fetch:async (url,o)=>{requests.push(JSON.parse(o.body));return {ok:server};}});
push.Capacitor = push.window.Capacitor;
push.pushChan=()=>{};
push.pushReg=async()=>{};
vm.runInContext(slice(html,'var PUSHU =','/* FCM auto-init')+slice(html,'function pushOn(','function pushWhy(')+
  slice(html,'function pushInit(','/* A language change by the person'),push);
const base = 'pr_tr_'+await push.pushHex('tr|Trugo'), entry = {k:'pr',c:'tr',n:'Trugo'};
assert.equal(await push.pushOn(base,entry),'net');
assert.equal(subscriptions.size,0);
assert.equal(Object.keys(push.pushS().t).length,0);
server = true;
assert.equal(await push.pushOn(base,entry),true);
assert.deepEqual(requests.at(-1),{s:[[base,'tr']]});
assert.ok(subscriptions.has(base+'_tr'));
assert.equal(push.pushS().t[base].n,'Trugo');
push.FIYAT = false;
assert.deepEqual([...push.pushTopics({t:{[base]:entry,cm_3:{k:'cm'}}})],['cm_3']);
push.FIYAT = true;
canRemove = false;
assert.equal(await push.pushOff(base),false);
assert.ok(push.pushS().t[base]);
canRemove = true;
assert.equal(await push.pushOff(base),true);
assert.equal(subscriptions.size,0);
assert.equal(Object.keys(push.pushS().t).length,0);
console.log('geçti · gönderilen alanlar, kayıt hatası, takip ve takipten çıkış');

const comment='cm_3';
assert.equal(await push.pushOn(comment,{k:'cm'}),true);
await push.PUSHQ;
server=false; canRemove=false;
assert.equal(await push.pushOn(base,entry),'net');
assert.deepEqual([...subscriptions],[comment+'_tr',base+'_tr']);
assert.equal(push.pushS().t[base],undefined);
assert.deepEqual([...push.pushS().cancel],[base+'_tr']);
await push.pushInit();
assert.deepEqual([...push.pushS().cancel],[base+'_tr']);
canRemove=true;
await push.pushInit();
assert.deepEqual([...subscriptions],[comment+'_tr']);
assert.equal(push.pushS().cancel,undefined);
server=true;
assert.equal(await push.pushOn(base,entry),true);
requests.length=0;
push.fetch=async (url,o)=>{
  const body=JSON.parse(o.body);
  requests.push(body);
  return {ok:!body.s.some(([k])=>k===base)};
};
const stale=push.pushS(); stale.d=0; push.pushSave(stale);
await assert.rejects(push.pushSub(stale));
assert.deepEqual(requests,[{s:[[comment,'tr']]},{s:[[base,'tr']]}]);
assert.equal(push.pushS().d,0);
push.FIYAT=false;
await push.pushInit();
assert.deepEqual([...subscriptions],[comment+'_tr']);
assert.deepEqual(Object.keys(push.pushS().t),[comment]);
assert.equal(push.pushS().d,push.pushDay());
console.log('geçti · başka takip varken başarısız geri alma, ayrı yenileme, bayrak kapanınca çıkış');

push.FIYAT=true;
canRemove=false;
assert.equal(await push.pushOn(base,entry),'net');
assert.deepEqual([...push.pushS().cancel],[base+'_tr']);
push.fetch=async()=>({ok:true});
canRemove=true;
assert.equal(await push.pushOn(base,entry),true);
await push.pushInit();
assert.equal(push.pushS().cancel,undefined);
assert.ok(subscriptions.has(base+'_tr'));
assert.equal(await push.pushOff(base),true);
const save=push.localStorage.setItem;
push.localStorage.setItem=()=>{throw Error('quota');};
assert.equal(await push.pushOn(base,entry),'net');
assert.deepEqual([...subscriptions],[comment+'_tr']);
push.localStorage.setItem=save;
console.log('geçti · yeniden açılan takibi koruma ve kayıt alanı doluyken güvenli geri dönüş');

// Use setup's real read/acknowledge path, replacing only the DOM and I/O.
const ac={...change,type:'ac',from:[1,1],to:[2,2],published:'2026-12-21T11:00:00Z'};
const watchesKey='evpark-fiyat', since=Date.parse('2026-12-19');
store.set(watchesKey,JSON.stringify([{country:'tr',network:'Test',since}]));
const app=read('fiyat/app.js'), btn={};
const sandbox=vm.createContext({networks,localStorage:push.localStorage,Date:class extends Date{static now(){return now;}},
  window:{addEventListener(){}},document:{addEventListener(){},getElementById(){},
    createElement:()=>({querySelector:()=>({setAttribute(){}}),setAttribute(){},showModal(){this.open=true;}}),body:{append(){}}},
  readJSON:async()=>({networks:metadata,changes:[ac,change]}),
  panel:(el,opts)=>{sandbox.opened=opts.initial.type;opts.changed(opts.initial);}
});
table.countries.tr.nets[0][2]=8;
const setup=vm.runInContext(app.slice(app.indexOf('const KEY')).replace('export function setup','function setup')+';setup',sandbox);
const localApp=setup({button:btn,Tf:(k,n)=>n||k,country:()=> 'tr',rates:()=>table,lang:()=> 'tr',region:()=> 'TR',car:()=>null});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
await settle();
for(const type of ['dc','ac']){
  assert.equal(btn.textContent,'Test');
  await localApp.open({country:'tr'});
  assert.equal(sandbox.opened,type);
  await settle();
}
assert.equal(btn.textContent,'Compare prices and history');
assert.deepEqual(JSON.parse(store.get(watchesKey))[0].read,{dc:Date.parse(change.published),ac:Date.parse(ac.published)});
console.log('geçti · yerel takipte DC okununca AC uyarısı korunur');

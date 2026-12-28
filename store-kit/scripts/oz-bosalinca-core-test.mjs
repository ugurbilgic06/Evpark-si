// node --no-warnings store-kit/scripts/oz-bosalinca-core-test.mjs
// No browser or network. The worker has its own in-memory tests in push/test.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {flags,report,deadline} from './check-browser.mjs';
import * as core from '../../bosalinca/core.js';
import {LANGS,TX} from '../push/texts.js';

const read = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const html=read('index.html'), base=JSON.parse(read('store-kit/app-flags.json')), words=read('i18n.js');
function slice(a,b='\n',src=html) {
  const i=src.indexOf(a), j=src.indexOf(b,i+1);
  assert.ok(i>=0 && j>i,a);
  return src.slice(i,j);
}
assert.equal(base.bosalinca,0);
for (const build of [html,appHtml(base),appHtml(flags),appHtml({...flags,bosalinca:1}),
  appHtml({...flags,tatil:1,fiyat:1,tercih:1,varis:1,defter:1,bosalinca:1})]) {
  for (const m of build.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
}
const labels=vm.runInNewContext(slice('// Station availability alerts','// Charging history',words)+';I18N',{I18N:{}});
assert.equal(Object.keys(labels).length,5);
for (const [key,row] of Object.entries(labels)){
  assert.ok(html.includes(key));
  assert.equal(row.length,13);
  assert.ok(row.every(v=>v.trim() && v.split('%s').length===key.split('%s').length));
  assert.doesNotMatch(row[3],/[^\u00a0][!?:]/);
  if (key.includes('15')) assert.ok(row.every(v=>v.includes('15')));
}
for (const l of LANGS) assert.match(TX.available[l][1],/^\{s\}.+/);
report('bayrak, paketler, arayüz ve bildirim metinleri',true,LANGS.length);

const now=Date.parse('2026-12-28T10:00:00Z'), station=[48.85653,2.35271], full=[0,2,0,0,0,0], free=[1,1,0,0,0,0];
const point = [...station,...full], nearby=[48.85753,2.35271,...free];
function feed(points,age=0){
  const j={d:new Date(now-age).toISOString(),p:points,g:{}};
  points.forEach(([la,lo],i)=>(j.g[Math.floor(la*100)+':'+Math.floor(lo*100)]??=[]).push(i));
  return j;
}
const eligible=(c,j)=>core.eligible(c,station,j,now);
assert.equal(core.state(point),core.FULL);
assert.equal(core.state(nearby),core.FREE);
for (const counts of [[0,0,0,0],[0,0,2,0],[0,1,0,1],[0,1,1,0],[-1,1,0,0],['0',1,0,0],[0,null,0,0],[1.5,1,0,0],[]])
  assert.equal(core.state([...station,...counts]),0);
assert.equal(eligible('fr',feed([point,nearby])),true);
assert.equal(eligible('nl',feed([[...station,...free]])),true);
for (const c of ['tr','de','en','FR','be','']) assert.equal(eligible(c,feed([point])),false);
for (const j of [null,{},feed([]),feed([nearby]),feed([point,point]),feed([point],30*60000),
  feed([point],-60000),{...feed([point]),d:'bad'}]) assert.equal(eligible('fr',j),false);
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const b=await core.topic('fr',station,sha);
assert.equal(b,'av_fr_5371_'+sha('fr|48.85653,2.35271'));
assert.equal(core.bucket(point),core.bucket(nearby));
assert.notEqual(b,await core.topic('fr',nearby,sha));
assert.notEqual(b,await core.topic('nl',station,sha));
assert.equal(await core.topic('nl',[52.37,4.89],sha),'av_nl_0000_'+sha('nl|52.37000,4.89000'));
report('yalnız FR/NL, tam konum, komşu, geçersiz ve eski kayıtlar',true,2);

// Run the actual app push path with a fake Capacitor plugin, storage and /sub.
// The station DOM is represented by just the nodes the alert itself touches.
const mem=new Map(), requests=[], on=[], off=[], shown=[];
let permission='denied',online=true,canRemove=true,canSubscribe=true,registered=0;
const listeners={}, P={
  addListener(k,f){listeners[k]=f;},
  async checkPermissions(){return {receive:permission};},
  async register(){registered++;listeners.registered({});},async unregister(){registered--;},
  async subscribeToTopic(o){if(!canSubscribe)throw Error('offline');on.push(o.topic);},
  async unsubscribeFromTopic(o){if(!canRemove)throw Error('offline');off.push(o.topic);}
};
const Capacitor={Plugins:{FirebaseMessaging:P},getPlatform:()=> 'ios',isNativePlatform:()=>true};
const nodes={'si-fav':{isConnected:true,insertAdjacentHTML(where,markup){
  for (const [,id] of markup.matchAll(/id="([^"]+)"/g)) nodes[id]={dataset:{},setAttribute(k,v){this[k]=String(v);}};
}}};
const ctx=vm.createContext({
  window:{Capacitor,EVP_FLAGS:{push:1,bosalinca:1},addEventListener:(k,f)=>listeners[k]=f},
  document:{visibilityState:'visible',addEventListener:(k,f)=>listeners[k]=f},Capacitor,crypto,TextEncoder,clearTimeout,
  setTimeout:(fn,ms)=>ms===400?fn():ms===1500?null:setTimeout(fn,ms).unref(),core,
  localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},
  fetch:async(url,options)=>{requests.push([url,JSON.parse(options.body)]);return {ok:online};},
  $:id=>nodes[id],fmcLN:()=>null,LV:{fr:feed([point])},BQON:false,location:{hash:'#home'},
  stGet:(l,f)=>f({s:[nearby,station]}),stHere:l=>shown.push(l),siteOpen:(i,l)=>shown.push([i,l])
});
ctx.LV.fr.d=new Date().toISOString();
const script=[
  words,slice('var NATIVE ='),slice('var PUSHON ='),slice('var FIYAT ='),slice('var LANGS ='),"lang='tr';",
  slice('function Tf('),slice('function hesc('),slice('var PUSHU =','/* Frost nights where the phone'),
  slice('function pushRow(','function pushDraw('),slice('function pushOpen(','/* ---------- Counts')
].join('\n').replace("import('./bosalinca/core.js')","Promise.resolve(globalThis.core)");
vm.runInContext(script,ctx);
const wire=()=>ctx.availabilityWire('fr',station,'Gare');
await wire();
const button=nodes['si-bosalinca'], status=nodes['si-bosalinca-msg'];
assert.equal(button['aria-pressed'],'false');
assert.equal(registered,0);
await deadline(button.onclick());
assert.match(status.textContent,/kapalı/);
assert.deepEqual([requests.length,on.length,registered],[0,0,0]);
permission='granted'; canSubscribe=false;
await deadline(button.onclick());
assert.deepEqual([requests.length,on.length,registered],[0,0,0]);
canSubscribe=true; online=false;
await deadline(button.onclick());
assert.deepEqual(on,[b+'_tr']);
assert.deepEqual(off,on);
assert.equal(registered,0);
assert.equal(button['aria-pressed'],'false');
assert.equal(ctx.pushS().t[b],undefined);
online=true;
await deadline(Promise.all([button.onclick(),button.onclick()]));
assert.equal(button['aria-pressed'],'true');
assert.equal(on.length,2);
assert.equal(requests.length,2);
assert.deepEqual(requests.at(-1),['https://evpark-push.vardan.systems/sub',{s:[[b,'tr']]}]);
assert.equal(ctx.pushS().t[b].n,'Gare');
listeners.notificationActionPerformed({notification:{data:{t:'av',b}}});
assert.deepEqual(shown,['fr',[1,'fr']]);
ctx.BOSALINCA=false;
assert.deepEqual([...ctx.pushTopics({t:{...ctx.pushS().t,cm_3:{k:'cm'}}})],['cm_3']);
ctx.pushOpen({t:'av',b});
assert.equal(shown.length,2);
ctx.BOSALINCA=true; ctx.lang='nl';
await deadline(ctx.pushAll('tr'));
assert.equal(off.at(-1),b+'_tr');
assert.equal(on.at(-1),b+'_nl');
assert.deepEqual(requests.at(-1)[1],{s:[[b,'nl']]});
canRemove=false;
await deadline(button.onclick());
assert.equal(button['aria-pressed'],'true');
assert.ok(status.textContent);
canRemove=true;
await deadline(button.onclick());
await ctx.PUSHQ;
assert.equal(off.at(-1),b+'_nl');
assert.equal(button['aria-pressed'],'false');
assert.equal(registered,0);
ctx.pushOpen({t:'av',b});
assert.equal(shown.length,2);
report('izin, ağ hatası, çift dokunma, gizlilik, açma, dil ve iptal',true,7);

const dutch=await core.topic('nl',[52.37,4.89],sha);
const mix={l:'tr',t:{[b]:{k:'av',c:'fr'},cm_1:{k:'cm'},[dutch]:{k:'av',c:'nl'}}};
const send=ctx.fetch;
ctx.fetch=async(url,options)=>{
  const response=await send(url,options);
  return {ok:response.ok && !options.body.includes('av_fr_')};
};
requests.length=0;
await assert.rejects(ctx.pushSub(mix));
assert.deepEqual(requests.map(r=>r[1]),[{s:[['cm_1','tr']]},{s:[[b,'tr']]},{s:[[dutch,'tr']]}]);
ctx.BOSALINCA=false;
requests.length=0;
await ctx.pushSub(mix);
assert.deepEqual(requests.map(r=>r[1]),[{s:[['cm_1','tr']]}]);
report('kesintide ayrı yenileme ve kapalı bayrak',true,3);

// Two different entries in the public register, one official live pin.
const register=JSON.parse(read('stations/nl.json'));
const pin=[51.31199,3.84846];
const twins=register.s.filter(x=>x[0]===pin[0] && x[1]===pin[1]);
const rowan=twins.find(x=>x[5].includes('Rowan Matthijssen'));
assert.match(twins[0][5],/Novectra HQ/);
ctx.BOSALINCA=true;
ctx.LV.nl=feed([[...pin,...full]]);
ctx.LV.nl.d=new Date().toISOString();
ctx.stGet=(l,f)=>f({s:twins,ops:register.ops});
await ctx.availabilityWire('nl',rowan,rowan[5],register.ops[rowan[4]]);
const key=await core.topic('nl',pin,sha);
await deadline(nodes['si-bosalinca'].onclick());
assert.deepEqual(requests.at(-1)[1],{s:[[key,'nl']]});
ctx.pushOpen({t:'av',b:key});
assert.deepEqual(shown.slice(-2),['nl',[1,'nl']]);
// A reindexed operator still matches. Losing the station must not open its neighbour.
ctx.stGet=(l,f)=>f({s:[twins[0],[...rowan.slice(0,4),0,...rowan.slice(5)]],ops:[register.ops[rowan[4]]]});
ctx.pushOpen({t:'av',b:key});
assert.equal(shown.length,6);
ctx.stGet=(l,f)=>f({s:[twins[0]],ops:register.ops});
ctx.pushOpen({t:'av',b:key});
assert.equal(shown.length,6);
report('aynı konumdaki Hollanda istasyonları, değişen dizin ve kayıp kayıt',true,3);

ctx.BOSALINCA=false; ctx.lang='tr'; canRemove=false;
const before=off.length;
await deadline(ctx.pushInit());
assert.equal(off.length,before);
assert.deepEqual([...ctx.pushS().cancel],[key+'_nl']);
assert.equal(registered,1);
listeners.visibilitychange();
await deadline(ctx.PUSHQ);
assert.deepEqual([...ctx.pushS().cancel],[key+'_nl']);
canRemove=true;
listeners.online();
await deadline(ctx.PUSHQ);
assert.equal(off.at(-1),key+'_nl');
assert.equal(ctx.pushS().t[key],undefined);
assert.equal(ctx.pushS().cancel,undefined);
assert.equal(registered,0);
await deadline(ctx.pushInit());
assert.equal(off.length,before+1);
report('kapalı bayrakta son konudan eski dilde çıkış, yeniden deneme ve Firebase iptali',true,3);

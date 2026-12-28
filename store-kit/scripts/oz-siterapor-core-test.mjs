// node store-kit/scripts/oz-siterapor-core-test.mjs — in memory, without Playwright.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {calculate, acFactor, hours, nights} from '../../siterapor/core.js';
import {report as makeReport, pdfText} from '../../siterapor/panel.js';
import {appHtml} from './app-html.mjs';
import {flags, report} from './check-browser.mjs';

const file = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const html = file('index.html'), words = file('i18n.js'), base = JSON.parse(file('store-kit/app-flags.json'));
export const together = {tatil:1,radar:1,fiyat:1,tercih:1,varis:1,defter:1,bosalinca:1,tarifem:1,kiyas:1,siterapor:1};
function cut(from,to='\n',src=html) {
  const i=src.indexOf(from), j=src.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);
  return src.slice(i,j);
}
assert.equal(base.siterapor,0);
for (const page of [html,appHtml(base),appHtml(flags),appHtml({...base,siterapor:1}),appHtml({...flags,...together})])
  for (const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
const boot = cut('var SITERAPOR =')+'\n'+cut('if (SITERAPOR){','var FIX =');
const panel = file('siterapor/panel.js');
assert.doesNotMatch(boot+panel+file('siterapor/core.js'),
  /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|innerHTML|insertAdjacentHTML|plusGate|plusOpen|bqApi|adim|cnt)\b/);
const dict = cut('// Residential charging report','// Holiday queue radar',words);
const labels = vm.runInNewContext(dict+';I18N',{I18N:{}});
for (const [name,row] of Object.entries(labels)) {
  assert.ok(panel.includes("'"+name+"'"),name);
  assert.equal(row.length,13,name);
  for (const v of row) assert.ok(v.trim() && v.split('%s').length===name.split('%s').length,name);
  assert.doesNotMatch(row[3],/[^\u00a0][?!:]/);
}
const helpers = [words,cut('var LANGS ='),cut('var CTRYS ='),cut('var FX =','function isTL('),
  cut('var BQK =','function bqSave('), ...['Tf','fx','nf','pct','bqIso','bqKw','simUse'].map(k=>cut('function '+k+'('))].join('\n');
let ui,ctx;
for (const siterapor of [undefined,0,true,'1',1]) {
  const added=[], copied=[], opened=[];
  let active=true;
  ctx=vm.createContext({
    window:{EVP_FLAGS:{siterapor}}, flags:{siterapor}, NATIVE:true, myCar:['Test',100,400],
    document:{head:{append(n){added.push(n.href);n.onload();}},createElement:()=>({})},
    $:id=>id==='pricing'?{classList:{contains:()=>active},querySelector:()=>({before:n=>added.push(n.id)})}:null,
    fs:{mkdirSync(){},copyFileSync(a,b){assert.ok(file(a.slice(3))); copied.push(b);}},
    cmHere(){},cmStill(){},cmFocus(){},cmVV(){},alert(){assert.fail('panel');},
    load:async()=>({open:params=>opened.push(params)})
  });
  vm.runInContext(helpers+'\n'+boot.replace("import('./siterapor/panel.js')",'load()'),ctx);
  vm.runInContext(cut('if (flags.siterapor','fs.writeFileSync("www/index.html"',file('store-kit/scripts/sync-web.sh')),ctx);
  const on = siterapor===1;
  assert.deepEqual(added,on?['siterapor/panel.css','siterapor-open']:[]);
  assert.deepEqual(copied,on?['www/siterapor/core.js','www/siterapor/panel.js','www/siterapor/panel.css']:[]);
  assert.equal(!!ctx.I18N['Residential charging report'],on);
  if (!on) continue;
  for (const [,name] of panel.matchAll(/'([A-Z][^']+)'/g)) assert.ok(ctx.I18N[name],name);
  const button=ctx.siteraporButton;
  const late=button.onclick();
  active=false;
  await late;
  assert.equal(opened.length,0);
  active=true;
  ctx.ctry='ru';
  await Promise.all([button.onclick(),button.onclick()]);
  assert.equal(opened.length,1);
  assert.equal(opened[0].cur,'₽');
  ctx.lang=ctx.ctry='tr';
  await button.onclick();
  ui=opened[1];
  assert.equal(ui.cur,'₺');
  assert.equal(ui.use*50,9);
  assert.equal(ctx.simUse(),.25*1.15);
  assert.deepEqual(Array.from(ui.powers),[3.7,7.4,11,22]);
}
report('site, paketler, kapalı ve hatalı bayraklar, geç ve çift dokunma',true,5);

const raw={flats:'40',cars:'12',capacity:'55,50',night:'33.5',power:'11',energy:'9',rate:'3'};
const run=(patch={},digits=2)=>calculate({...raw,...patch},ui.powers,digits);
const exact = run();
assert.deepEqual(exact,{flats:40,cars:12,capacity:55.5,night:33.5,power:11,energy:9,rate:3,
  perPoint:9,units:2,grid:9.72,charging:22,total:55.5,margin:0,share:87.48,cost:262.44});
assert.equal(run({cars:9}).units,1);
assert.equal(run({cars:10}).units,2);
assert.equal(run({capacity:55.49}).margin,-.01);
assert.equal(run({capacity:55.51}).margin,.01);
assert.equal(run({capacity:10}).margin,-45.5);
assert.equal(run({night:0}).total,22);
assert.equal(run({rate:0}).cost,0);
assert.equal(run({flats:8,cars:1,energy:1,rate:'.1'}).cost,.41);
assert.equal(run({},0).cost,262);
assert.deepEqual(run({flats:'۴۰',cars:'١٢',capacity:'٥٥٫٥',rate:'٣'}),exact);
assert.equal(run({power:'3,7',energy:'27,40'}).perPoint,1);
assert.deepEqual(run({power:3.7,energy:27.41}),{invalid:['energy'],maxEnergy:27.4});
assert.equal(run({power:3.7,cars:3,night:0.1,capacity:3.8}).margin,0);
assert.deepEqual(run({cars:0,flats:'',rate:null}).invalid,['flats','cars','rate']);
for (const field of Object.keys(raw)) {
  for (const bad of [null,undefined,'',' ',NaN,Infinity,'-1','1e2','+1','0x10','1 2','1.2,3','1.',true,{},['5'],'9999999','<b>1</b>'])
    assert.deepEqual(run({[field]:bad}).invalid,[field],field);
}
for (const [field,value] of Object.entries({flats:0,cars:'2.2',power:50,energy:0,capacity:0,rate:1.12345,night:1.234}))
  assert.deepEqual(run({[field]:value}).invalid,[field]);
report('kapasite sınırı, şarj sırası, sayı biçimleri, yuvarlama, güç ve fiyat',true,17);

// Compare against bq's actual meter estimate and check that one fewer
// point could not finish all whole charges before the end of the night.
let billed;
Object.assign(ctx,{
  BQ:{p:{u:[[11]],p:1,c:'TRY'},i:0,h:8},siFrom:0,siTo:9,wx:null,
  chargeMin:()=>60,fmtMin:()=>'',cln:String,bqMon:v=>{billed=v; return String(v);},
  $:()=>({previousElementSibling:{lastChild:{}}})
});
vm.runInContext(cut('function bqCalc(','/* A time typed')+';bqCalc()',ctx);
assert.equal(exact.grid,billed);
assert.equal(acFactor,1.08);
assert.equal(hours,8);
assert.equal(nights,30);
let tests=0;
for (const power of ui.powers) for (const energy of [.01,1.25,9,15.75,27.4,35,105,162.96]) {
  for (const cars of [1,2,3,7,25,999,99999]) {
    const r=run({cars,power,energy,rate:'3.1234'});
    const slots=Math.floor(8*power/(energy*1.08));
    if (!slots) { assert.deepEqual(r.invalid,['energy']); continue; }
    assert.equal(r.perPoint,slots);
    assert.ok(r.units*slots>=cars && (r.units-1)*slots<cars);
    assert.ok(r.units<=cars && r.units>0);
    assert.equal(Math.round(r.charging*100),Math.round(r.units*power*100));
    assert.equal(Math.round((r.total+r.margin)*100),5550);
    assert.ok(Math.abs(r.cost-30*cars*energy*1.08*3.1234/40)<=.005001);
    tests++;
  }
}
report('bq AC kaybı, tam araç sayısı, kapasite ve tüketim payı',true,tests);

const tr=makeReport(exact,ui);
assert.equal(tr.title,'Site Şarj Raporu');
assert.equal(tr.notice,'Ön fizibilitedir, mühendislik onayı değildir.');
assert.equal(tr.results.at(-1)[1],'87,48 kWh · ₺262,44');
assert.equal(tr.formulas[0][1],'9 kWh × 1,08 = 9,72 kWh');
assert.match(tr.assumptions,/50 km.*18 kWh.*8 saat.*%8.*30 gece/);
assert.match(tr.source,/Resmî Gazete 10\.12\.2026, sayı 33456, Karar 12111/);
for (const [i,re] of [/Kat malikleri karar/,/Elektrik projesi/,/Dağıtım şirketi/,/ilgili idare/].entries())
  assert.match(tr.checks[i],re);
const low=makeReport(run({energy:10,capacity:55.49}),ui);
assert.equal(low.results[3][0],'Kapasite yetersiz · açık');
assert.equal(low.results[3][1],'0,01 kW');
assert.doesNotMatch(low.assumptions,/50 km/);
for (const lang of ctx.LANGS) {
  ctx.lang=lang;
  const doc=makeReport(exact,ui);
  const text=pdfText(doc,[false,true,false,true],ui.bqIso);
  assert.equal(doc.title,lang==='en'?'Residential charging report':labels['Residential charging report'][ctx.LANGS.indexOf(lang)-1]);
  assert.equal(doc.checks.length,4);
  assert.ok(text.length<6000 && doc.title.length<120);
  assert.doesNotMatch(text,/%s|undefined|NaN|Infinity|https?:\/\/|Plus/);
  assert.match(text,/10\.12\.2026.*33456.*12111/);
  assert.equal(text.includes('\u2068'),lang==='ar');
  for (const [i,a] of doc.checks.entries()) assert.ok(text.includes((i%2?'[x] ':'[  ] ')+a));
  if (lang!=='en') assert.doesNotMatch(text,/Monthly charging|Permit checklist|Preliminary feasibility|Recommended charge points/);
}
for (const [lang,cur,end] of [['de','€','262,44 €'],['nl','€','€ 262,44'],['ja','¥','¥262'],['ko','₩','₩262'],['ru','₽','262,44 ₽']]) {
  ctx.lang=lang;
  assert.ok(makeReport(run({},ctx.CINT[cur]?0:2),{...ui,cur}).results.at(-1)[1].endsWith(end));
}
report('14 dil, para, RTL, formüller, izinler ve PDF içeriği',true,ctx.LANGS.length);

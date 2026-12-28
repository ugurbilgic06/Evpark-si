// node store-kit/scripts/oz-ucuzdc-core-test.mjs — no device, browser, compiler or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {carDC} from './ucuzdc.mjs';

const read = p => readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const json = p => JSON.parse(read(p));
const base = json('store-kit/app-flags.json'), html = read('index.html');
const tariffs = json('tariffs.json'), feed = json('data/fiyat.json');
const swift = read('store-kit/ios/App/App/CarPlay.swift');
const android = name => read('store-kit/android/app/src/main/java/si/evpark/app/car/'+name+'.java');
const java = android('CarData'), near = android('NearScreen');
const config = carDC({ucuzdc:1},tariffs,feed);
assert.equal(base.ucuzdc,0);
for (const value of [0,undefined,null,true,'1',2]) assert.equal(carDC({ucuzdc:value},tariffs,feed),null);
assert.deepEqual(config.ranges.tr.ZES,[12.99,16.49]);
assert.deepEqual(config.ranges.us['Electrify America'],[.48,.70,.60]);
assert.equal(config.ranges.nl?.Allego,undefined); // AC range only
assert.ok(!html.includes('ucuzdc'));
export const together = {design:1,nav:1,car:1,fiyat:1,tercih:1,varis:1,defter:1,bosalinca:1,tarifem:1,kiyas:1,push:1,tatil:1,radar:1,siterapor:1};
for (const flags of [base,together]) {
  const off = appHtml({...flags,ucuzdc:0}), on = appHtml({...flags,ucuzdc:1});
  assert.equal(on.replace('"ucuzdc":1','"ucuzdc":0'),off);
}
const sync = read('store-kit/scripts/sync-web.sh');
// Run sync-web's actual build step without touching www. Its imports are relative to store-kit/.
const step = sync.slice(sync.indexOf('if (flags.ucuzdc'),sync.indexOf('// fiyat:')).replace('await import(','await load(');
for (const ucuzdc of [undefined,0,'1',1]) {
  const written = {};
  const fs = {
    readFileSync:path=>read(path.replace(/^www\//,'')),
    writeFileSync:(name,data)=>{written[name]=JSON.parse(data);}
  };
  await vm.runInNewContext('(async()=>{'+step+'})()',{
    fs, flags:{ucuzdc,car:0}, load:path=>import(new URL('../'+path,import.meta.url))
  });
  assert.deepEqual(written,ucuzdc===1 ? {'www/ucuzdc.json':config} : {});
}
for (const src of [java,swift]) assert.ok(src.includes('public/ucuzdc.json'));
assert.match(android('HomeScreen'),/if \(roomForDC\(\)\).*"Cheap DC".*NearScreen\.CHEAP_DC/);
assert.match(swift,/if CarData\.cheapDCEnabled .*CPGridTemplateMaximumItems .*modes\.insert\(Self\.cheap,/);
assert.match(swift,/data\.cheapDC\(near: c, from: at, max: 12\)/);
assert.match(near,/mode == CHEAP_DC \? d\.cheapDC\(l, lat, lon, max\)/);
assert.ok(near.includes('DistanceSpan.create') && near.includes('CONTENT_LIMIT_TYPE_PLACE_LIST'));
for (const key of ['Cheap DC','No DC prices nearby.']) {
  const row = src => JSON.parse('['+src.split('\n').find(s=>s.includes('"'+key+'"')).match(/(?:": \[|new String\[\]\{)(.*?)(?:\],|\}\);)$/)[1]+']');
  const a = row(swift), b = row(android('CarText'));
  assert.deepEqual(a,b);
  assert.equal(a.length,13);
  assert.ok(a.every(s=>s.trim() && s!==key));
  if (key==='Cheap DC') assert.equal(a[0],'Ucuz DC');
}
console.log('geçti · varsayılan kapalı, yerel paket, iki ızgara, şablon sınırları ve 14 dil');

// Execute the actual native ordering expressions. Swift's predicate and Java's
// comparator must agree in both directions, including on ties.
const less = vm.runInNewContext('(a,b)=>'+swift.match(/offers\.sort \{ a, b in (.+?) \}/)[1]);
const compare = vm.runInNewContext('(a,b)=>'+java.match(/offers\.sort\(\(a, b\) -> (.+?)\);/)[1],
  {Double:{compare:(a,b)=>Math.sign(a-b)}});
const {km,netIs} = vm.runInNewContext(html.match(/function km\(a, b\).*/)[0]+'\n'+
  html.slice(html.indexOf('function netWords('),html.indexOf('function netUrl('))+'\n;({km,netIs})');
const valid = v => Number.isFinite(v) && v>0 && v<=100000;
// Read the same signed rules as both cars. A cached operator match is
// reusable, but the price and site checks depend on the station row.
function quote(file,s,country,table) {
  if (s[10]!=null && s[10]!==0) {
    const p=file.pr?.[s[10]-1];
    return [p?.length>1 && p[1]!==0 ? p[1] : p?.[0],p?.[0]];
  }
  const rules=config.rules[country], op=file.ops[s[4]] || '';
  const net=table.countries[country].nets.find(n=>rules?.[n[0]]?.alias===op || netIs(op,n[0]));
  if (!valid(net?.[2])) return [];
  const rule=rules?.[net[0]];
  if (rule?.site && !new RegExp(rule.site,'i').test(s[5])) return [];
  if ((rule?.through || rule?.lowThrough) && !(s[2]>0)) return [];
  const endpoint=rule?.powers?.indexOf(s[2]);
  if (endpoint===-1) return [];
  const lower=s[2]<=rule?.through;
  const value=net[lower?1:2], pair=lower ? rule.prices : config.ranges[country]?.[net[0]];
  if (!pair?.includes(value)) return endpoint===1 ? [] : [value,value];
  if (endpoint!=null) return [pair[endpoint],pair[endpoint]];
  if (s[2]<=rule?.lowThrough) return [pair[0],pair[0]];
  return pair.slice(0,2);
}
// Reference input for the two comparators: station file format, with the same
// per-operator range table that sync-web puts in the application.
function rank(file,center,limit=12,country='tr',car=center,table=tariffs) {
  const t=table.countries[country], offers=[];
  if (!t?.cur || limit<=0) return [];
  for (const s of file.s) {
    if ((s[6] ?? (s[2]>=50 ? s[3] : 0))<=0 || !(km(center,s)<50)) continue;
    const [low,high]=quote(file,s,country,table);
    if (valid(low) && valid(high) && low<=high) offers.push({s,low,high,dist:km(car,s)});
  }
  offers.sort((a,b)=>{
    const order=compare(a,b);
    assert.equal(less(a,b),order<0);
    assert.equal(less(b,a),order>0);
    return order;
  });
  const out=[];
  for (const a of offers) {
    if (out.some(b=>km(a.s,b.s)<=.15)) continue;
    out.push(a);
    if (out.length===limit) break;
  }
  return out;
}
const at=[41,29];
const point=(name,offset,op=0,pr=0,kw=180,dc=2)=>[41+offset,29,kw,2,op,name,dc,0,0,0,pr];
const sample={ops:['ZES','Trugo','Astor Şarj','?','Tesla Destination'],pr:[[13.4,9.1],[14.98],[0],[17,18],['3'],[1.25,0,2]],s:[
  point('only AC',.001,2,0,60,0), point('unknown',.002,3), point('hotel',.003,4),
  point('ZES',.01), point('Trugo',.04,1), point('own',.03,0,1,24),
  point('equal',.02,0,2), point('zero',.05,0,3), point('invalid',.06,0,4),
  point('string',.07,0,5), point('bad index',.08,0,80), point('outside',.46,0,6),
  point('other network same place',.1002,2), point('more expensive',.1,0)
]};
const names = rows => rows.map(x=>x.s[5]);
const results=rank(sample,at);
assert.deepEqual(names(results),['other network same place','own','equal','Trugo','ZES']);
assert.deepEqual(results.map(a=>[a.low,a.high]),[[10.9,10.9],[9.1,13.4],[14.98,14.98],[12,14.98],[12.99,16.49]]);
assert.deepEqual(names(rank(sample,at,3,'tr',[41.039,29])),['other network same place','own','Trugo']);
assert.deepEqual(rank(sample,at,0),[]);
assert.deepEqual(rank(sample,at,12,'pt'),[]);
assert.deepEqual(rank({...sample,s:[point('missing',0,3),point('AC',.02,1,1,22,0)]},at),[]);
const full={...sample,s:[...Array.from({length:60},(_,i)=>point('far'+i,.003*i)),point('last',.44,2)]};
assert.deepEqual(names(rank(full,at,2)),['last','far0']);
assert.equal(rank(full,at).length,12);
assert.equal(compare({high:1,dist:1},{high:1,dist:1}),0);
console.log('geçti · DC, 50 km, bilinmeyen fiyat, ayrı işletmeci, üst sınır, eşitlik, harita ve liste kesimi');

const one = {ops:['ZES'],s:[point('station',.01)]};
for (const [value,expected] of [[12.99,[12.99,16.49]],[15,[15,15]],[0,null],[-1,null],[NaN,null],[Infinity,null],['1',null],[true,null]]) {
  const t={countries:{tr:{cur:'₺',nets:[['ZES',1,value]]}}};
  const x=rank(one,at,1,'tr',at,t)[0];
  assert.deepEqual(x ? [x.low,x.high] : null,expected);
}
const us=rank({...one,ops:['Electrify America']},at,1,'us')[0];
assert.deepEqual([us.low,us.high],[.48,.7]);
const nl=json('stations/nl.json'), station=nl.s.find(s=>s[6]>0 && nl.pr[s[10]-1]?.[1]>0);
const dutch=rank({...nl,s:[station]},station,1,'nl')[0];
assert.deepEqual([dutch.high,dutch.low],nl.pr[station[10]-1].slice(0,2));
assert.ok(dutch.low<dutch.high);
console.log('geçti · değişmiş tarife, dcRef ve istasyona özgü Hollanda fiyat aralığı');

// Guard both consumers as well as the fixture calculation. Caching a final
// quote by operator would break both of the mixed lists below.
assert.match(swift,/rules\[name\]\?\.alias == s\.op/);
assert.match(swift,/s\.name\.range\(of: site/);
assert.match(swift,/s\.kw <= \$0[\s\S]*net\[lower \? 1 : 2\][\s\S]*rule\?\.prices : ranges\[name\]/);
assert.match(java,/op\.equals\(rule\.opt\("alias"\)\)/);
assert.match(java,/s\.name\.toLowerCase\(Locale\.ROOT\)\.matches\(rule\.optString\("site"\)/);
assert.match(java,/s\.kw <= through[\s\S]*net\.opt\(lower \? 1 : 2\)[\s\S]*rule\.optJSONArray\("prices"\)/);
for (const src of [java,swift]) assert.doesNotMatch(src,/rates(?:\[s\.op\]|\.computeIfAbsent\(s\.op)/);
const fr=json('stations/fr.json'), beaune=fr.s.find(s=>s[5]==='Relais Beaune Merceuil' && s[2]===50);
const french=rank(fr,beaune,12,'fr');
assert.equal(french[11].s,beaune);
assert.deepEqual([french[11].low,french[11].high],[.52,.55]);
const total={ops:['TotalEnergies Charge Rapide'],s:[
  point('fast',.01,0,0,51),point('limit',.02,0,0,50),point('slow',.03,0,0,24),point('unknown',0,0,0,0)
]};
for (const s of [total.s,total.s.toReversed()]) {
  const offers=rank({...total,s},at,12,'fr');
  assert.deepEqual(names(offers),['limit','slow','fast']);
  assert.deepEqual(offers.map(x=>[x.low,x.high]),[[.52,.55],[.52,.55],[.62,.65]]);
}
const next={countries:{fr:{cur:'€',nets:[['TotalEnergies',.57,.71]]}}};
assert.deepEqual(rank(total,at,12,'fr',at,next).map(x=>[x.low,x.high]),[[.57,.57],[.57,.57],[.71,.71]]);
const allego50=fr.s.find(s=>fr.ops[s[4]]==='Allego' && s[6]>0 && s[2]===50);
assert.deepEqual(quote(fr,allego50,'fr',tariffs),[.49,.49]);
console.log('geçti · Beaune 12. sırada, iki güç kademesi, iki sıra ve yenilenen tarife');

const en=json('stations/en.json'), lidl=en.s.find(s=>s[5]==='Lidl-Newbury');
assert.equal(en.ops[lidl[4]],'Pod Point');
const english=rank(en,lidl,100,'en');
assert.ok(english.length>0 && !names(english).includes('Lidl-Newbury'));
const tesco=en.s.find(s=>s[5]?.includes('Tesco Extra Car Park') && en.ops[s[4]]==='Pod Point' && s[6]>0);
assert.deepEqual(config.ranges.en['Pod Point (Tesco)'],[.62,.69]);
assert.deepEqual(quote(en,tesco,'en',tariffs),[.62,.62]);
const pod={ops:['Pod Point'],pr:[[.73]],s:[
  point('Lidl-Newbury',.01,0,0,50),point('Pod Point, TESCO Extra',.02,0,0,50),point('NotTesco',.03,0,0,50),
  point('Station near Tesco',.04,0,0,50),point('Tesco Superstore',.05,0,0,75),point('Lidl own',.06,0,1),
  point('Tesco Road',.07,0,0,50),point('Tesco Extra',.08,0,0,7)
]};
for (const s of [pod.s,pod.s.toReversed()]) {
  const offers=rank({...pod,s},at,12,'en');
  assert.deepEqual(names(offers),['Pod Point, TESCO Extra','Tesco Superstore','Lidl own']);
  assert.deepEqual(offers.map(x=>[x.low,x.high]),[[.62,.62],[.69,.69],[.73,.73]]);
  assert.equal(offers[2].high,.73);
}
const changedPod={countries:{en:{cur:'£',nets:[['Pod Point (Tesco)',0,.64]]}}};
assert.deepEqual(quote(pod,pod.s[1],'en',changedPod),[.64,.64]);
assert.deepEqual(quote(pod,pod.s[4],'en',changedPod),[]);
const au=json('stations/au.json'), merimbula=au.s.find(s=>s[5]==='AmpCharge, Merimbula Drive');
const amp=au.s.filter(s=>au.ops[s[4]]==='AmpCharge' && s[6]>0);
assert.equal(amp.length,65);
for (const s of amp) assert.deepEqual(quote(au,s,'au',tariffs),[.75,.75]);
const australia=rank(au,merimbula,12,'au');
assert.equal(australia[1].s,merimbula);
assert.deepEqual([australia[1].low,australia[1].high],[.75,.75]);
assert.deepEqual(rank({...one,ops:['AmpCharge']},at,12,'tr',at,{countries:{tr:tariffs.countries.au}}),[]);
console.log('geçti · Lidl-Newbury hariç, doğrulanmış Tesco, yerel fiyat ve 65 AmpCharge, Merimbula 2. sırada');

const card=java.slice(java.indexOf('synchronized String[] price('),java.indexOf('private static String line('));
assert.match(android('PlaceScreen'),/String\[\] pr = d\.price\(country, s\);[\s\S]*price = pr;[\s\S]*d\.listen\(read\)/);
assert.doesNotMatch(card,/return s\.dcPrice/);
assert.match(card,/tariff\(l\)[\s\S]*new DCPrices\(l, c\)[\s\S]*load\(l\)[\s\S]*row\.op\.equals\(op\)[\s\S]*prices\.quote\(row, s\.dist\)[\s\S]*prices\.label\(offer\)/);
assert.match(java,/x\.dcPrice = prices\.label\(a\)/);
const changing={countries:{tr:{cur:'₺',nets:[['ZES',1,13]]}}};
const selected=rank(one,at,1,'tr',at,changing)[0];
assert.equal(selected.high,13);
changing.countries.tr.nets[0][2]=15;
assert.deepEqual(quote(one,selected.s,'tr',changing),[15,15]);
assert.equal(rank(one,at,1,'tr',at,changing)[0].high,15);
changing.countries.tr.nets=[];
assert.deepEqual(quote(one,selected.s,'tr',changing),[]);
assert.deepEqual(rank(one,at,1,'tr',at,changing),[]);
console.log('geçti · Android liste ve açık kartın fiyatı 13 → 15, ardından tarife kaldırıldı');

// Node-only checks against the same functions embedded in the device bundle.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {response,origin,stop,end,flags,report} from './check-browser.mjs';

const html=appHtml(flags);
const source=html.split('<script src="i18n.js"></script>')[1].split('<script>')[1].split('</script>')[0];
new vm.Script(source);
const ctx=vm.createContext({AbortController,setTimeout:()=>0,clearTimeout(){},CARON:true,cockpit:{},NAVU:'https://test.invalid',
  ST:{},Tf:x=>x,dist:m=>m,stShown:'tr',ccAt:()=> 'tr',queries:[]});
function block(a,b){
  const start=source.indexOf(a),finish=source.indexOf(b,start+1);
  assert.ok(start!==-1 && finish>start,a);
  return source.slice(start,finish);
}
for(const [a,b] of [
  ['function nvM(','function navStops('],['function navStops(','function navDur('],
  ['function rtAt(','function rtWx('],['function carRoute(','function carGo('],
  ['function navPlace(','function navRemember('],
  ['const same = (a,b)','let markers = []'],
  ['function nightAt(','const pref'],['function corridor(','const dialog = add(document.body'],
  ['function navSnap(','/* Local choices'],['function navStep(','function navRemT(']
])vm.runInContext(block(a,b),ctx);
const labels=vm.runInContext('('+block('Object.assign(I18N, {','  const root =').split('I18N, ')[1].trim().slice(0,-2)+')',ctx);
for(const [i,lang] of 'tr de es fr it pt nl pl ru ar ko zh ja'.split(' ').entries()){
  const missing=Object.keys(labels).filter(k=>labels[k].length!==13 || !labels[k][i]?.trim());
  report('metin/'+lang,!missing.length,Object.keys(labels).length,missing.join(', '));
}
const to=([lo,la])=>({lo,la}),via=[stop,[29.0238,41.0696]],pts=[origin,...via,end];
ctx.ST.tr=JSON.parse(readFileSync(new URL('../../stations/tr.json',import.meta.url)));
Object.assign(ctx,{$:()=>({}),carGo(){},navSay(){},navMsg(){},cockpit:{arrived(){}}});
for(const k of ['valhalla','osrm']){
  ctx.NAVK=k;
  const test=async(label,fn)=>{
    try{const value=await fn();report(k+'/sürüş/tr '+label,true,value);}
    catch(e){report(k+'/sürüş/tr '+label,false,1,e.stack);}
  };
  ctx.fetch=async url=>{ctx.queries.push(url);return {ok:true,json:async()=>response(pts)};};
  let r;
  await test('istek noktaları',async()=>{
    r=await ctx.navReq(origin.slice().reverse(),end.slice().reverse(),45,0,via.map(to));
    const u=new URL(ctx.queries.at(-1));
    assert.deepEqual(k==='osrm'?u.pathname.split('/').at(-1).split(';').map(x=>x.split(',').map(Number)):JSON.parse(u.searchParams.get('json')).locations.map(x=>[x.lon,x.lat]),pts);
    assert.equal(r.indices.length,2);
    assert.throws(()=>ctx.navParse(response([origin,stop,end]),0,via.map(to)));
    assert.throws(()=>ctx.navParse(response(pts),0,via.slice().reverse().map(to)));
    return pts.length;
  });
  await test('ekle, sırala, sil',()=>{
    const edit=[];
    Object.assign(ctx,{
      NV:{d:to(end),r,stops:[],along:0},myCar:null,hesc:String,tr:String,icon:()=>'',RT:null,
      navEdit(d,list){ assert.equal(d,ctx.NV.d); ctx.NV.stops=list; },
      add(){return {dataset:{},append(b){edit.push(b);}};},
      button(key,body,click){return {key,click,dataset:{},setAttribute(){}};}
    });
    const draw=()=>{
      edit.length=0;
      ctx.drawLine({replaceChildren(){}},ctx.NV.stops,null,r);
    };
    const order=()=>Array.from(ctx.NV.stops,s=>s.lo);
    const [a,b]=via.map(to);
    ctx.addStop(b); ctx.addStop({...a,at:1}); ctx.addStop(b); ctx.addStop(to(end));
    assert.deepEqual(order(),[a.lo,b.lo]);
    draw(); edit.find(x=>x.key==='Move down').click(); assert.deepEqual(order(),[b.lo,a.lo]);
    draw(); edit.find(x=>x.key==='Move up').click(); assert.deepEqual(order(),[a.lo,b.lo]);
    draw(); edit.find(x=>x.key==='Remove stop').click(); assert.deepEqual(order(),[b.lo]);
    return 4;
  });
  await test('araç köprüsü',()=>{
    for(const leg of [0,1,2]){
      const j=JSON.parse(ctx.carRoute({r,leg,via:via[leg]})).routes[0];
      const c=ctx.navParse({routes:[j]},0,via[leg]?to(via[leg]):null);
      assert.deepEqual(c.co[0],pts[leg]);assert.deepEqual(c.co.at(-1),pts[Math.min(3,leg+2)]);
    }
    return 3;
  });
  await test('varılan durak',()=>{
    ctx.NV={r,stops:via.map(to),via:to(stop),leg:0,legStart:0,si:0,v:8,step:1,along:0};
    for(const p of via){
      const s=ctx.navSnap(p);
      ctx.NV.si=s.i;ctx.NV.along=s.at;
      ctx.navStep();
      assert.equal(ctx.NV.stops.length,2-ctx.NV.leg);
    }
    assert.equal(ctx.NV.via,null);return 2;
  });
  const remaining=()=>({r,along:r.cum[r.indices[0]],si:r.indices[0]-1,legStart:r.indices[0]});
  await test('yerel şarj',async()=>{
    const before=ctx.queries.length;
    const stations=await ctx.along(remaining(),0);
    assert.ok(stations.length && before===ctx.queries.length);return stations.length;
  });
  await test('Overpass kalan yol',async()=>{
    const queries=[];
    ctx.fetch=async (u,o)=>{
      queries.push(decodeURIComponent(o.body));
      return {ok:true,json:async()=>({elements:[[29.0108,41.0631],[29.0238,41.0696],[28,40]].map(([lon,lat])=>({lon,lat}))})};
    };
    for (const i of [1,2,3,4]){
      const result=await ctx.along(remaining(),i);
      assert.equal(result.length,1);
      assert.equal(result[0].lo,via[1][0]);
      assert.equal(queries.length,i);
      assert.ok(queries.at(-1).includes('around:900,41.06510,29.01480'));
    }
    return queries.length;
  });
  await test('güneş',()=>{
    assert.deepEqual([0,10].map(h=>ctx.nightAt([41,29],new Date(Date.UTC(2026,11,22,h)))),[true,false]);return 2;
  });
}

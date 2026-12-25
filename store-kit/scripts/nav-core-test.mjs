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
  ST:{},lang:'tr',Tf:x=>x,dist:m=>m,stShown:'tr',ccAt:()=> 'tr',queries:[]});
function block(a,b){
  const start=source.indexOf(a),finish=source.indexOf(b,start+1);
  assert.ok(start!==-1 && finish>start,a);
  return source.slice(start,finish);
}
for(const [a,b] of [
  ['function fx(','/* Miles for'],['function labelCandidates(','function map(m)'],
  ['function nvM(','function navStops('],['function navStops(','function navDur('],
  ['function rtAt(','function rtWx('],['function carRoute(','function carGo('],
  ['function navPlace(','function navRemember('],
  ['const same = (a,b)','let markers = []'],
  ['function nightAt(','const pref'],['function corridor(','const dialog = add(document.body'],
  ['function navSnap(','/* Local choices'],['function navStep(','function navMsg('],
  ['function palette(','function collapseCredits('],['function chargeRow(','function mergePlan('],['function fullRange(','  slide.oninput=']
])vm.runInContext(block(a,b),ctx);
const labels=vm.runInContext('('+block('Object.assign(I18N, {','  const root =').split('I18N, ')[1].trim().slice(0,-2)+')',ctx);
for(const [i,lang] of 'tr de es fr it pt nl pl ru ar ko zh ja'.split(' ').entries()){
  const missing=Object.keys(labels).filter(k=>labels[k].length!==13 || !labels[k][i]?.trim());
  report('metin/'+lang,!missing.length,Object.keys(labels).length,missing.join(', '));
}
function verify(label,fn){
  try{report(label,true,fn());}
  catch(e){report(label,false,1,e.stack);}
}
verify('harita/gündüz ve gece',()=>{
  let toggle;
  const paint={};
  const layers={base:'background',road:'line',water:'fill',buildings:'fill-extrusion',label:'symbol'};
  Object.assign(ctx,{root:{dataset:{theme:'light'}},NIGHTMQ:null,window:{addEventListener(_,fn){toggle=fn;}}});
  ctx.palette({getLayer:id=>({type:layers[id]}),getPaintProperty(){},setLayoutProperty(){},setPaintProperty(id,k,v){paint[id+'/'+k]=v;}},Object.keys(layers));
  assert.equal(paint['base/background-color'],'#cbd0d5');
  assert.equal(paint['buildings/fill-extrusion-color'],'#b7bcc2');
  ctx.root.dataset.theme='dark';toggle();
  assert.equal(paint['base/background-color'],'#020304');
  assert.equal(paint['road/line-color'],'#77787b');
  ctx.root.dataset.theme='light';toggle();
  assert.equal(paint['road/line-color'],'#f1f3f5');
  return 5;
});
verify('rota/seçili sekme',()=>{
  const selected=new Set();
  const links=['locations','trip','home'].map(hash=>({hash:'#'+hash,dataset:{},
    classList:{toggle(name,active){if(active)selected.add(hash);else selected.delete(hash);}},
    setAttribute(){},removeAttribute(){}}));
  ctx.document={querySelectorAll:()=>links};
  for (const [view,route,expected] of [['locations',null,'locations'],['locations',{},'trip'],['home',{},'home'],['locations',null,'locations']]){
    ctx.RT=route;ctx.tabs(view);assert.deepEqual([...selected],[expected]);
  }
  return 4;
});
verify('rota/şarj satırı',()=>{
  const old=ctx.Tf;
  try {
    Object.assign(ctx,{hesc:String,icon:()=>'',pct:n=>'%'+n,fmtMin:n=>n+' dk',Tf:(k,v)=>k.replace('%s',v)});
    const row=ctx.chargeRow({o:[250],arr:17.7,to:55,min:11},'');
    assert.match(row,/Arrival %18/);
    assert.match(row,/Departure %55/);
    assert.match(row,/11 dk/);
    assert.ok(!row.includes('undefined'));
    return 4;
  } finally {ctx.Tf=old;}
});
verify('pil/anlık menzil',()=>{
  const level={validity:{valid:true},value:'0'},slide={},output={};
  Object.assign(ctx,{myCar:['',70,500],wx:{live:true},factor:()=>.8,dv:x=>x,dU:()=>'km',level,slide,one:()=>output,battery:{}});
  for(const v of ['0','34','100']){
    level.value=v;ctx.preview();
    assert.equal(slide.value,v);assert.equal(output.textContent,4*Number(v)+' km');
  }
  level.validity.valid=false;ctx.preview();assert.equal(output.textContent,'');
  ctx.myCar=null;level.validity.valid=true;ctx.preview();assert.equal(output.textContent,'');
  return 5;
});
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
    assert.throws(()=>ctx.navParse(response(pts),0,via.slice().reverse().map(to)),e=>e.nr===true);
    return pts.length;
  });
  await test('kapsam dışı ve bağlantı hatası',async()=>{
    const request=()=>ctx.navReq(origin.slice().reverse(),end.slice().reverse(),null,0,via.map(to));
    const original=ctx.fetch;
    try{
      for(const [status,code,out] of [[400,'NoRoute',true],[400,'NoSegment',true],[200,'NoRoute',true],[429,'',false],[503,'',false]]){
        let attempts=0;
        ctx.fetch=async()=>{attempts++;return {status,ok:status===200,json:async()=>({code})};};
        await assert.rejects(request(),e=>!!e.nr===out);
        assert.equal(attempts,k==='valhalla' && status===400 && code==='NoRoute'?2:1);
      }
      ctx.fetch=async()=>{throw Error('offline');};
      await assert.rejects(request(),e=>!e.nr && e.message==='offline');
    }finally{ctx.fetch=original;}
    return 6;
  });
  await test('sıralamaya göre kalan süre',()=>{
    const reversed=[origin,via[1],via[0],end];
    const times=[pts,reversed].map(points=>{
      const mock=response(points);
      const expected=mock.routes[0].legs.reduce((sum,l)=>sum+l.duration,0);
      const parsed=ctx.navParse(mock,0,points.slice(1,-1).map(to));
      ctx.NV={r:parsed,along:0};
      const seconds=ctx.navRemT();
      assert.ok(Math.abs(seconds-expected)<.01);
      return Math.round(seconds/60);
    });
    assert.ok(times[1]>times[0]);
    return times.join(' → ')+' dk';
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

// Exercise the embedded planner and bridge, including out-of-order callbacks.
for(const [a,b] of [
  ['function navUrl(','function rtLine('],['function carGo(','if (carP()){'],
  ['function rtPlan(','/* The network,'],['function dcTab(','function chargeMin('],
  ['function chargingPlan(','function chargeRow('],['function chargeSeconds(','function replan('],
  ['function arrived(n,reached','function remainingPlan('],['function navRoute(','function navEdit('],
  ['function drivePadding(','function drive(el)'],['function limit(input)','function timedRequest(']
]) vm.runInContext(block(a,b),ctx);

verify('arama/uzunluk ve emoji',()=>{
  for(const [input,expected] of [['  ',''],['<b>x</b>','<b>x</b>'],['🚗','🚗'],['a'.repeat(199)+'🚗'.repeat(200),'a'.repeat(199)]]){
    assert.equal(ctx.limit({value:input}),expected);
  }
  return 4;
});
verify('sürüş/ok ve alt kontroller',()=>{
  const rect=(top,height=60)=>({getBoundingClientRect:()=>({top,bottom:top+height,height})});
  const cases=[[640,72,484],[844,131,648],[640,210,438,true],[640,280,398,true]];
  for(const [h,top,bottom,stop] of cases){
    ctx.one=s=>s==='#nav .nav-hd'?rect(0,top):rect(stop?bottom+74:bottom);
    ctx.$=()=>stop?rect(bottom):rect(0,0);
    const p=ctx.drivePadding(h),center=(h+p.top-p.bottom)/2;
    assert.ok(center-41>top && center+41<bottom);
    if(bottom-top>=160) assert.ok(Math.abs(center-(top+.7*(bottom-top)))<=.5);
  }
  return cases.length;
});
verify('harici navigasyon/ara noktalar',()=>{
  const d={...to(end),stops:via.map(to)};
  const url=k=>new URL(ctx.navUrl(d,null,k)).searchParams;
  assert.equal(url('g').get('destination'),'41.0741,29.0328');
  assert.equal(url('g').get('waypoints'),'41.0651,29.0148|41.0696,29.0238');
  assert.equal(url('w').get('ll'),'41.0651,29.0148');
  assert.equal(url('a').get('daddr'),'41.0651,29.0148');
  return 4;
});
verify('şarj/öneri, kabul, çıkış ve kalan plan',()=>{
  const d={sf:1,level:60,km:390,offset:0,stops:[]};
  const stations=[[190,[stop[1],stop[0],150,4,0,'A']]];
  Object.assign(ctx,{myCar:['Test',80,400],wx:{live:false},siSlow:()=>1,
    one:()=>({}),cockpit:{entered:()=>true},plusGate:()=>false,clearEditError(){},pinStops(){},
    remainingPlan(n){n.next=n.level;}});
  const n={plan:d,along:0,level:12.5};
  const proposal=ctx.chargingPlan(stations,d);
  assert.ok(proposal.incomplete && proposal.stops[0].suggested);
  assert.equal(ctx.chargeSeconds(n),0);
  assert.equal(proposal.left,undefined);
  ctx.arrived(n,to(stop)); assert.equal(n.next,12.5);
  d.stops=[to(stop)];
  const accepted=ctx.chargingPlan(stations,d);
  assert.ok(!accepted.fail && accepted.left>0 && !accepted.stops[0].suggested);
  assert.ok(ctx.chargeSeconds(n)>0);
  ctx.arrived(n,to(stop));
  assert.equal(n.next,accepted.stops[0].to);
  assert.equal(n.assumed,n.next);
  assert.equal(n.next-50,accepted.left);
  const long={...d,km:620};
  const partial=ctx.chargingPlan([...stations,[400,[41,30,160,4,0,'B']]],long);
  assert.ok(partial.incomplete && partial.stops[1].suggested);
  assert.equal(ctx.chargeSeconds({plan:long,along:0}),partial.stops[0].min*60);
  assert.equal(partial.left,undefined);
  return 'öneri 0 dk → %'+n.next+' → %'+accepted.left;
});
for(const k of ['valhalla','osrm']){
  const check=async(label,fn)=>{
    try {report(k+'/'+label,true,await fn());} catch(e){report(k+'/'+label,false,1,e.stack);}
  };
  const r=ctx.navParse(response(pts),0,via.map(to));
  const d=to(end);
  await check('araç/ilk rota ve sapma',async()=>{
    const sent=[];
    const n=ctx.NV={trip:'test',d,stops:via.map(to),via:to(stop)};
    Object.assign(ctx,{carP:()=>({async navigate(o){sent.push(o);return {car:true};}})});
    ctx.carGo(d);assert.ok(!n.sent && !sent.length);
    n.r=r;ctx.carGo(d,true);await Promise.resolve();
    assert.equal(sent[0].edit,false);
    assert.ok(n.sent);
    n.off=3;ctx.carGo(d);assert.equal(sent.length,1);
    assert.equal(ctx.carRoute(n),'');
    n.off=0;n.r=ctx.navParse(response([via[0],via[1],end]),0,to(via[1]));
    n.via=to(via[1]);n.stops=[n.via];
    ctx.carGo(d,true);await Promise.resolve();
    assert.equal(sent[1].trip,n.trip);
    assert.deepEqual(JSON.parse(sent[1].r).routes[0].geometry.coordinates[0],stop);
    ctx.carGo(d,true);assert.equal(sent.at(-1).edit,true);
    return sent.length;
  });
  await check('bekleyen eklemeler ve ters yanıt sırası',async()=>{
    const n=ctx.NV={d,r,stops:[],along:0};
    const calls=[];
    Object.assign(ctx,{NAVK:k,carP:()=>null,navEdit:(d,via)=>ctx.navRoute(origin,0,1,{d,via}),
      navCommit(n,d,via){n.stops=via;},navUse(n,r){n.r=r;},cockpit:{clearEditError(){},editor(){}},
      fetch(url){const call=Promise.withResolvers();calls.push(call);return call.promise;}});
    const send=async(i,ps)=>{
      calls[i].resolve({ok:true,json:async()=>response(ps)});
      await new Promise(resolve=>setImmediate(resolve));
    };
    ctx.addStop(to(stop));ctx.addStop(to(stop));ctx.addStop(to(via[1]));
    assert.equal(calls.length,2);
    await send(1,pts);await send(0,[origin,stop,end]);
    assert.deepEqual(Array.from(n.stops,x=>x.lo),via.map(x=>x[0]));
    assert.equal(n.r.indices.length,2);
    return 2;
  });
  await check('varışta bekleyen silme',()=>{
    let redo;
    const n=ctx.NV={d,r,via:to(stop),stops:via.map(to),leg:0,step:1,along:r.cum[r.indices[0]],
      busy:{edit:{d,via:[to(stop)]}}};
    Object.assign(ctx,{$:()=>({}),cockpit:{arrived:ctx.arrived},navEdit(d,via){redo={d,via};}});
    ctx.navStep();
    assert.equal(n.stops.length,1);
    assert.equal(n.stops[0].lo,via[1][0]);
    assert.equal(redo.d,d);
    assert.equal(redo.via.length,0);
    return '2 → 1 → 0';
  });
}

try{
  const calls=[],routes=[],fields={'rp-out':{},'rp-a':{},'rp-b':{}};
  Object.assign(ctx,{NV:null,draft:[],$:id=>fields[id],
    pick(input,q,signal){const call=Promise.withResolvers();calls.push({...call,q,signal});return call.promise;},
    routeTo(d){routes.push(d);ctx.cancelForm();}});
  vm.runInContext(block('  let submission;','  for (const id of [\'rp-a\'')+
    block('  async function submitRoute(','  function typed('),ctx);
  const submit=q=>ctx.submitRoute('',q,fields['rp-out']);
  const first=submit('A');
  await submit('A');
  const last=submit('B');
  assert.deepEqual(calls.map(c=>c.q),['A','B']);
  assert.ok(calls[0].signal.aborted);
  calls[1].resolve({...to(end),n:'B'});await last;
  calls[0].resolve({...to(stop),n:'A'});await first;
  assert.deepEqual(routes.map(x=>x.n),['B']);
  const pending=submit('C');
  ctx.cancelForm();ctx.NV={};
  calls[2].resolve({...to(stop),n:'C'});await pending;
  assert.ok(calls[2].signal.aborted);
  assert.equal(routes.length,1);assert.equal(fields['rp-out'].textContent,'');
  report('rota/çift gönderim, geç yanıt ve sürüşte iptal',true,1,'B');
}catch(e){report('rota/form',false,1,e.stack);}

// Exercise the device's estimate queue directly. An unresolved fetch keeps
// the next candidate from starting, and cancellation must reach its signal.
verify('harita/fiyat önce, güç azalan',()=>{
  const data={s:[[0,0,22],[0,0,720],[0,0,4],[0,0,180],[0,0,0]]};
  ctx.prAt=(_,x)=>[4,180].includes(x[2])?'₺9/kWh':'';
  const hits=data.s.map((_,i)=>({properties:{i}}));
  assert.deepEqual(Array.from(ctx.labelCandidates(hits,data,'tr'),v=>v.i),[3,2,1,0]);
  return 4;
});
verify('istasyon/ilk, orta ve son aralık',()=>{
  const stops=[to([1,0]),to([3,0])],dest=to([4,0]);
  for(const [i,x] of [.5,2,3.5].entries()){
    assert.equal(ctx.cheapestGap([0,0],stops,dest,to([x,.1])),i);
  }
  return 3;
});
try {
  const server='https://route.vardan.systems';
  const r=ctx.navParse(response([origin,end]),0,[]);
  const n=ctx.NV={r,along:0,leg:0,d:to(end),stops:[]};
  const candidates=()=>[.15,.35,.55,.75,.85].map(f=>({...to(ctx.rtAt(r.co,r.cum,r.dist*f).reverse()),at:r.dist*f}));
  const urls=[],calls=[],painted=[];
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  let pending=0,peak=0;
  Object.assign(ctx,{NAVU:server,NAVK:'valhalla',fetch(url,options){
    const gate=Promise.withResolvers();
    urls.push(url);calls.push({...gate,options});
    peak=Math.max(peak,++pending);
    options.signal.addEventListener('abort',()=>gate.reject(Error('cancelled')));
    return gate.promise.finally(()=>pending--);
  }});
  const paint=(i,p)=>painted.push([i,p.extra]);
  const base=ctx.navRemT(),success=time=>({ok:true,json:async()=>({trip:{summary:{time}}})});
  const list=candidates(), batch=ctx.detours(n,list,false,paint);
  for(let i=0;i<3;i++){
    await tick();
    assert.equal(calls.length,i+1);
    const u=new URL(urls[i]);
    assert.equal(u.origin+u.pathname,server+'/route');
    assert.equal(calls[i].options.redirect,'error');
    assert.deepEqual(JSON.parse(u.searchParams.get('json')).locations.map(p=>[p.lon,p.lat]),[origin,[list[i].lo,list[i].la],end]);
    calls[i].resolve(success(base+60*(i+1)));
  }
  await tick();
  assert.equal(calls.length,3);await batch;
  assert.equal(peak,1);
  assert.deepEqual(painted,[[0,1],[1,2],[2,3]]);
  await ctx.detours(n,candidates(),false,paint);
  assert.equal(calls.length,3);assert.equal(painted.length,6);
  for(const [NAVK,NAVU] of [['osrm',server],['valhalla','https://router.project-osrm.org'],['valhalla',server+'.invalid']]){
    Object.assign(ctx,{NAVK,NAVU});
    await ctx.detours(n,candidates().reverse(),false,paint);
    assert.equal(calls.length,3);
  }
  Object.assign(ctx,{NAVK:'valhalla',NAVU:server});
  const running=ctx.detours(n,candidates().slice(3).reverse(),false,paint);
  await tick();ctx.cancelEstimates();await running;
  assert.ok(calls[3].options.signal.aborted);assert.equal(calls.length,4);
  const unavailable=ctx.detours(n,candidates().slice(3),false,paint);
  await tick();calls[4].resolve({ok:false,status:400});
  await tick();calls[5].reject(Error('offline'));
  await unavailable;
  assert.equal(calls.length,6);assert.equal(painted.length,6);
  n.stops=candidates();n.stops[0].extra=7;
  n.r=ctx.navParse(response([origin,...n.stops.map(p=>[p.lo,p.la]),end]),0,n.stops);
  const remaining=ctx.navRemT(), editor=ctx.detours(n,n.stops,true,paint);
  for(let i=1;i<=2;i++){
    await tick();
    const locations=JSON.parse(new URL(urls.at(-1)).searchParams.get('json')).locations;
    assert.equal(locations.length,6);assert.ok(!locations.some(p=>p.lon===n.stops[i].lo));
    calls.at(-1).resolve(success(remaining-i*60));
  }
  await editor;
  assert.equal(calls.length,8);assert.equal(peak,1);
  assert.deepEqual(n.stops.map(p=>p.extra),[7,1,2,undefined,undefined]);
  report('sapma/Valhalla, sıra, sınır, iptal, önbellek ve duraklar',true,8);
} catch(e){report('sapma',false,1,e.stack);}

verify('sürüş/alt panel ve klavye ölçüleri',()=>{
  const fitSource=block('    const fit=()=>{\n      const v=window.visualViewport','    window.visualViewport?.addEventListener');
  const panel={dataset:{},style:{},classList:{toggle(_,on){panel.compact=on;}}};
  const speed={},hd={append(x){x.parentNode=this;}},bottom={append:hd.append};
  const v={};
  const fit=vm.runInNewContext(fitSource+'\nfit',{window:{visualViewport:v},$:()=>panel,
    hd,speed,bottom,el:{style:{setProperty(_,value){hd.top=parseFloat(value);}}}});
  let count=0;
  for(const [w,h] of [[360,640],[390,844],[820,1180]]){
    for(const mode of ['text','results','edit','quick']){
      for(const keyboard of mode==='text'?[false,true]:[false]){
        for(const camera of [false,true]){
          panel.dataset.mode=mode;
          v.height=keyboard?h-Math.min(375,Math.floor(.47*h)):h;
          v.offsetTop=keyboard?24:0;
          const compact=v.height<520;
          hd.offsetHeight=(compact?68:110)+(camera?50:0);
          speed.offsetWidth=compact?62:Math.min(108,.26*w);
          fit();
          const y=parseFloat(panel.style.top),height=parseFloat(panel.style.height);
          assert.equal(hd.top,v.offsetTop);
          assert.equal(speed.parentNode,hd);
          assert.equal(panel.compact,compact);
          assert.ok(y>=hd.top+hd.offsetHeight+(compact?0:speed.offsetWidth));
          assert.ok(height>=v.height*(mode==='quick' ? .29 : .4) && height<=v.height*.61);
          assert.ok(Math.abs(y+height-hd.top-v.height)<.1);
          count++;
        }
      }
    }
  }
  panel.hidden=true;fit();assert.equal(speed.parentNode,bottom);
  return count;
});

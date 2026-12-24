// No device, network, or browser. Run the functions actually shipped in the app bundle.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {appHtml} from './app-html.mjs';
import {flags,report} from './check-browser.mjs';

const source=appHtml(flags);
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const android='android/app/src/carnav/java/si/evpark/app/car/';
const swift=read('ios/App/App/CarNav.swift');
function section(from,to){
  const i=source.indexOf(from),j=source.indexOf(to,i+1);
  assert.ok(i>=0 && j>i,from);
  return source.slice(i,j);
}
function test(name,fn){
  try { report(name,true,fn()); }
  catch(e){ report(name,false,1,e.stack); }
}
const app=vm.createContext({CARG:false,PLUS:{on:false},ask:{checked:true},navPlace:x=>x});
for(const [from,to] of [
  ['function nvM(','function navStops('],['function navZoom(','function nav3d('],
  ['function forkDistance(','function replan('],['function favIs(','function favName('],
  ['function canSave(','const question=add('],['function stoppedHere(','const draftLine =']
]) vm.runInContext(section(from,to),app);

test('telefon/sürüş/tr yakınlık, dönüş, viraj ve düz yol',()=>{
  for(const [v,near,z] of [[14,160,16.4],[15,350,15.4],[26,700,14.6]]){
    const turn={at:near,type:'turn',mod:'right'};
    const n={v,si:0,step:0,along:0,r:{co:[[0,0],[0,.001],[0,.003]],cum:[0,111,333],st:[turn,{type:'arrive',at:near+10}]}};
    assert.equal(app.navZoom(n),z);
    n.along=1;assert.equal(app.navZoom(n),z+1);
    turn.mod='straight';assert.equal(app.navZoom(n),z);
    n.step=1;assert.equal(app.navZoom(n),z);
    n.r.co[2]=[.001,.001];assert.equal(app.navZoom(n),z+.6);
    n.si=1;assert.equal(app.navZoom(n),z);
  }
  return 18;
});
test('telefon/harita/tr ortalama ve eski yolculuk zamanlayıcısı',()=>{
  let next=0, clicks=0;
  const timers=new Map();
  Object.assign(app,{setTimeout(fn,ms){assert.equal(ms,10000);timers.set(++next,fn);return next;},
    clearTimeout(id){timers.delete(id);},$:id=>({click(){assert.equal(id,'nav-c');clicks++;}})});
  const n=app.NV={follow:false};
  app.scheduleCenter(n); app.scheduleCenter(n);
  assert.equal(timers.size,1); timers.get(next)(); assert.equal(clicks,1);
  n.follow=true; timers.get(next)(); assert.equal(clicks,1);
  n.follow=false; app.NV={}; timers.get(next)(); assert.equal(clicks,1);
  return 4;
});
test('telefon/varış/tr duruş, ayar, sınır, Plus ve tekrar',()=>{
  const d={la:41,lo:29,n:'Son'}, n={d,last:{g:{coords:{speed:5}},p:[29,41]}};
  const list=[1,2,3].map(la=>({la,lo:29}));
  Object.assign(app,{favs:()=>list});
  assert.equal(app.canSave(d,list),false);
  app.PLUS.on=true;assert.equal(app.canSave(d,list),true);
  app.PLUS.on=false;list.pop();
  assert.equal(app.arrivalDelay(n,false),90000);
  n.last.g.coords.speed=null; assert.equal(app.stoppedHere(n),false);
  n.last.g.coords.speed=0; assert.equal(app.stoppedHere(n),true);
  app.ask.checked=false;app.arrivalDelay(n,false);assert.equal(n.offer,false);
  app.ask.checked=true;app.arrivalDelay(n,true);assert.equal(n.offer,false);
  app.arrivalDelay(n,false);assert.equal(n.offer,true);
  const saved=[];
  Object.assign(app,{stShown:'tr',favSave:a=>saved.push(a),favMarks(){}});
  app.receiveFavourites({pendingFavs:[d,d,{la:5,lo:6}]});
  assert.equal(saved.length,1);assert.equal(list.length,3);
  assert.equal(app.canSave({...d,n:'Başka ad'},[d]),false);
  return 11;
});
test('telefon/rota/tr iki ayrı çatal ve istek yapmadan geçiş',()=>{
  const route=(co,cum)=>({co:co.map(([x,y])=>[x/111195,y/111195]),cum});
  const a=route([[0,0],[100,0],[200,0],[300,0]],[0,100,200,300]);
  const b=route([[0,0],[50,0],[100,0],[100,100],[300,0]],[0,50,100,200,424]);
  const c=route([[0,0],[200,0],[200,100],[300,0]],[0,200,300,441]);
  const n=app.NV={r:a,d:{alts:[a,b,c]},stops:[],along:0,si:0};
  let shown,sent;
  Object.assign(app,{rtAltLines:d=>{shown=d?.alts.filter(Boolean).length;},navHush(){},navCamsFit(){},navDraw(){},
    remainingPlan(trip,local){assert.equal(local,true);},carGo(d,edit){sent=[d.ai,edit];}});
  app.setupWays(n);assert.equal(shown,2);
  n.along=110;app.pruneWays(n);assert.equal(shown,1);
  app.pickWay(1);assert.equal(n.r,a);
  app.pickWay(2);assert.equal(n.r,c);assert.equal(n.si,0);assert.deepEqual(sent,[2,true]);
  n.along=210;app.pruneWays(n);assert.equal(shown,0);
  n.stops=[{}];app.setupWays(n);assert.equal(n.ways,undefined);
  n.stops=[];n.r={};app.setupWays(n);assert.equal(n.ways,undefined);
  return 9;
});
test('Android Auto ve CarPlay/sürüş/tr kaynak denetimi',()=>{
  const java=read(android+'CarMap.java'), screen=read(android+'NavScreen.java');
  assert.match(java,/speed > 25 \? 15 : speed > 14 \? 16 : 17\) \+ zoomShift \+ approach/);
  assert.match(swift,/speed > 25 \? 1800 : speed > 14 \? 1000 : 500\) \* wide \/ pow\(2, approach\)/);
  for (const src of [read(android+'NavRoute.java'),swift]){
    assert.match(src,/speed > 25 \? 700 : speed > 14 \? 350 : 160/);
    assert.match(src,/sum > 40 \? 0\.6 : 0/);
  }
  assert.match(screen,/postDelayed\(autoCenter, 10000\)/);
  assert.match(swift,/\.now\(\) \+ 10, execute: task/);
  assert.match(screen,/setOnSelectedListener/);
  assert.match(swift,/if select\(trip, routeChoice\) \{ startGuidance/);
  assert.match(read(android+'CarState.java'),/plus\(c\) \? 50 : 3/);
  assert.match(swift,/plus \? 50 : 3/);
  return 12;
});
test('Android Auto ve CarPlay/metin/14 dil',()=>{
  for(const key of ['Add to favourites','Recentre','No','Fastest']){
    const s=swift.split('"'+key+'": [')[1].split(']')[0];
    const j=read(android+'NavText.java').split('T.put("'+key+'", new String[]{')[1].split('}')[0];
    assert.equal(s,j);assert.equal(JSON.parse('['+s+']').filter(Boolean).length,13);
  }
  return 4*14;
});
test('telefon ve araç/ses/tr PCM',()=>{
  const wav=readFileSync(new URL('../android/app/src/main/res/raw/evpark.wav',import.meta.url));
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  const ms=(wav.length-44)*1000/wav.readUInt32LE(28);
  assert.equal(ms,216);assert.ok(wav.subarray(44).some(x=>x));
  return ms+' ms';
});

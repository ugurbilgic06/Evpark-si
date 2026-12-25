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
const app=vm.createContext({CARG:false,cmGet:(_,fallback)=>fallback,PLUS:{on:false},ask:{checked:true},navPlace:x=>x});
for(const [from,to] of [
  ['function nvM(','function navStops('],['function navZoom(','function nav3d('],
  ['function forkDistance(','function replan('],['function favIs(','function favName('],
  ['var ST = {}, stShown','var MIK ='],['function km(a, b)','/* Live free'],
  ['let submission;','function limit(input)'],['function routeFavourite(','const question=add('],['function stoppedHere(','const draftLine ='],
  ['function rtAt(','function rtWx(']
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
test('telefon/harita/tr Ortala üçüncü GPS ölçümü sayılmaz',()=>{
  let timer,center;
  const button={addEventListener(_,fn){this.click=fn;}};
  const n=app.NV={last:{g:{}},off:2,wrong:3,follow:false,mk:{getLngLat:()=>[29,41],getRotation:()=>75}};
  Object.assign(app,{$:()=>button,navCred(){},navFollow:(p,h)=>{center=[p,h];},
    navFix(){throw Error('GPS tekrar işlendi');},clearTimeout(){},setTimeout(fn){timer=fn;}});
  vm.runInContext(section("$('nav-c').addEventListener('click'","addEventListener('resize'"),app);
  app.scheduleCenter(n); timer();
  assert.deepEqual(center,[[29,41],75]);
  assert.deepEqual([n.off,n.wrong,n.follow,button.hidden],[2,3,true,true]);
  return 2;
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
test('telefon/favoriler/tr araç koordinatı ve kayıtlı ülkeye geçiş',()=>{
  const list=[],events=[];
  Object.assign(app,{NV:null,stShown:'tr',favs:()=>list,favSave(){},favMarks(){},stGet(c,cb){events.push(c);cb({});},
    stHere(c){app.stShown=c;},routeTo(d){events.push([d.c,app.stShown]);}});
  app.receiveFavourites({pendingFavs:[{la:48.21,lo:16.37,n:'Wien'}]});
  assert.equal(list[0].c,'at');
  app.routeFavourite(list[0]);
  app.routeFavourite({...list[0],c:'de'});
  assert.deepEqual(events,['at',['at','at'],'de',['de','de']]);
  return 3;
});
test('telefon/varış/tr 89. saniyede duruş ve 15 saniye açık soru',()=>{
  const timers=new Map(), question={showModal(){this.open=true;}};
  let now=0,closed=0;
  const n=app.NV={d:{la:41,lo:29},last:{g:{coords:{speed:5}},p:[29,41]}};
  Object.assign(app,{cockpit:{arrivalDelay:app.arrivalDelay},favs:()=>[],question,one:()=>({}),Tf:x=>x,
    navSearchClose(){},navMsg(){},navSay(){},navEnd(){closed++;},
    setTimeout(fn,ms){timers.set(now+ms,fn);return now+ms;},clearTimeout(id){timers.delete(id);}});
  vm.runInContext(section('function navArrive(','function navStep('),app);
  app.navArrive(false);app.progress(n);
  assert.deepEqual([...timers.keys()],[90000]);
  now=89000;n.last.g.coords.speed=0;app.progress(n);app.progress(n);
  assert.equal(question.open,true);
  assert.deepEqual([...timers.keys()],[104000]);
  timers.get(104000)();assert.equal(closed,1);
  return 4;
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
test('telefon/rota/tr ortak anonslar, farklı dönüş ve hemen rota dışına çıkış',()=>{
  const point=x=>[x/111195,0];
  const turn={type:'turn',mod:'right',at:100}, end={type:'arrive',at:300};
  const a={co:[0,100,200,300].map(point),cum:[0,100,200,300],st:[{at:0},turn,end]};
  const b={co:[-2,100,200,250,300].map(point),cum:[0,102,202,252,302],
    st:[{at:0},{at:5,type:'new name'},{...turn,at:102},{...end,at:302}]};
  b.co[3][1]=.001;
  const n=app.NV={r:a,d:{alts:[a,b]},stops:[],along:0,si:0,legStart:0,step:1,v:0,
    said:{},camSaid:{},holdUntil:0,req:123};
  const voice=[];
  let routes=0;
  Object.assign(app,{stShown:'tr',NAVCAM:{tr:[[0,point(90)[0]]]},REPON:false,LAY:{cam:true},camOk:()=>true,
    cockpit:{theme(){},consume(){},progress:app.progress},$:()=>({}),Tf:x=>x,hesc:x=>x,dist:x=>x,liveDist:x=>x,
    navPuck(){},navFollow(){},navShow(){},navSay:t=>voice.push(t),navSayStep:i=>voice.push(i),
    navRoute(){routes++;},carGo(){},remainingPlan(){},navHush(){},rtAltLines(){},navDraw(){}});
  vm.runInContext(section('function navCamsFit(','function navCommit(')+section('function navFix(','function navRemT('),app);
  const fix=y=>app.navFix({coords:{longitude:point(20)[0],latitude:y,accuracy:5,speed:0}});
  app.setupWays(n);app.navCamsFit();fix(0);
  assert.deepEqual(voice,[1,'Speed camera ahead']);
  app.pickWay(1);fix(0);
  assert.deepEqual(voice,[1,'Speed camera ahead']);
  assert.equal(n.said['2:n'],1);assert.equal(n.camSaid[92],1);
  a.st[1]={...turn,mod:'left'};
  app.pickWay(0);
  assert.deepEqual(voice,[1,'Speed camera ahead',1]);
  assert.equal(n.req,123);assert.equal(routes,0);
  fix(.01);fix(.01);assert.equal(routes,0);
  fix(.01);assert.equal(routes,1);
  return 9;
});
test('telefon/ses/tr dil seçimi, sıra ve yerel TTS hatasında yedek anons',()=>{
  const heard=[], prompts=[], saved={};
  let reject;
  const Capacitor={isPluginAvailable:name=>name==='EvparkVoice',Plugins:{
    EvparkVoice:{prompt:o=>{prompts.push(o);return {catch(fn){reject=fn;}};}},
    TextToSpeech:{speak:async o=>heard.push([o.text,o.queueStrategy,o.rate])}
  }};
  const voice=vm.createContext({NV:{voice:true},CARG:false,NATIVE:true,NAVON:true,NAVF:flags,
    lang:'tr',ctry:'tr',cmGet:(key,d)=>saved[key]??d,Capacitor,window:{Capacitor}});
  vm.runInContext(section('var NAVTTS =','function nvLc(')+section('function navVoiceKey(','function navVoiceSettings('),voice);
  saved[voice.navVoiceKey()]={voice:'tr-local',speed:'slow'};
  voice.lang='de';voice.navSay('Weiter');
  assert.deepEqual([prompts[0].lang,prompts[0].voice,prompts[0].speed],['de-DE','','normal']);
  voice.lang='tr';
  voice.navSay('Kamera',true);reject();
  assert.deepEqual([prompts[1].lang,prompts[1].voice,prompts[1].speed,prompts[1].after],['tr-TR','tr-local','slow',true]);
  voice.navSay('Dön',false);voice.NV=null;reject();
  assert.deepEqual(heard,[['Kamera',1,0.8]]);
  voice.navSpeak('Örnek',false,true);
  assert.equal(prompts.at(-1).voice,'tr-local');
  return 4;
});
// Check ordering in native code without starting a device or a build process.
function inOrder(src,...parts){
  let from=0;
  for (const part of parts){
    const at=src.indexOf(part,from);
    assert.ok(at>=0,'Eksik veya sıra yanlış: '+part);
    from=at+part.length;
  }
}
test('Android Auto/önizleme/tr kök, geri, başlat ve ekran yenileme kaynak denetimi',()=>{
  const screen=read(android+'NavScreen.java');
  inOrder(screen,'public NavigationTemplate onGetTemplate()', 'return navigationTemplate(g, false)');
  inOrder(screen,'class PreviewScreen extends Screen','final boolean multiple;', 'return multiple ? preview(guide) : navigationTemplate(guide, true)');
  inOrder(screen,'pushForResult(screen,','previewScreen != screen','g == screen.guide && getScreenManager().getTop() == this) end()');
  inOrder(screen,'private void dismissPreview()', 'previewScreen = null;', 'getScreenManager().popToRoot()');
  inOrder(screen,'private void resume(Guide gd)','gd.guiding = true;', 'dismissPreview();','gd.options.clear()');
  inOrder(screen,'private void invalidateMap()', 'if (previewScreen != null) previewScreen.invalidate()');
  inOrder(screen,'private void recenter()', 'map.setFollow(true);','invalidateMap();');
  inOrder(screen,'preview.setMapActionStrip(mapStrip()).setPanModeListener');
  return 8;
});
test('Android Auto ve CarPlay/tr kamera temizliği, genel görünüm, duruş ve AUTO_DRIVE kaynak denetimi',()=>{
  const screen=read(android+'NavScreen.java');
  inOrder(screen,'void loadCams(', 'gd.cams = new ArrayList<>();','gd.camSaid.clear();','map.setCams(null);','run(() ->');
  inOrder(swift,'func loadCams(', 'gd.cams = []','gd.camSaid.removeAll()','mapVC.setCams([])','data.queue.async');
  inOrder(swift,'func showChoice(', 'mapVC.setFollow(false)','mapVC.overview','setButtons()', 'private func select(');
  inOrder(screen,'void checkStop(', 'age > 10_000_000_000L','getAccuracy() < 50','time <= gd.stopFix',
    'gd.stopFix != 0 && time - gd.stopFix <= 10_000_000_000L');
  inOrder(swift,'func checkStop(', 'age <= 10','l.horizontalAccuracy < 50','l.timestamp <= previous',
    'timeIntervalSince(gd.stopFix ?? .distantPast) <= 10');
  assert.doesNotMatch(screen.split('private void arrive(')[1].split('private void checkStop(')[0],/stopDrive\(/);
  inOrder(screen,'void startDrive(', '!gd.guiding && !gd.arrived', 'gd.arrived ? gd.dla','gd.arrived ? gd.dlo',
    'setSpeed(gd.arrived ||', '? 0 : 20)', 'onLocationChanged(l)');
  return 7;
});
test('telefon ve araç/ses/kurulu ses filtresi ve varsayılana dönüş kaynak denetimi',()=>{
  const java=read(android.replace('/carnav/','/main/')+'GuidanceVoice.java');
  inOrder(java,'boolean installed(', 'locale.getLanguage().equals(v.getLocale().getLanguage())',
    '!v.isNetworkConnectionRequired()', '!v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)',
    'if (installed(v, locale)) names.add(v.getName())','names.sort(null)');
  inOrder(java,'void choose(', 'installed(v, locale) && name.equals(v.getName())',
    'tts.setVoice(v) == TextToSpeech.SUCCESS', 'tts.setLanguage(locale)', 'tts.getDefaultVoice()');
  inOrder(swift,'func choose(', 'preference == "female"', '$0.gender == .female',
    '$0.gender == .male && $0.identifier != normal?.identifier', '?? males.first ?? normal');
  return 3;
});
test('telefon ve araç/ses/tr tını kesintisi ve TTS hatası kaynak denetimi',()=>{
  const main=android.replace('/carnav/','/main/'),voice=read(main+'GuidanceVoice.java');
  inOrder(swift,'AVAudioSession.interruptionNotification','func audioInterruption(');
  inOrder(swift,'interrupted = true','finishCue(player)','interrupted = false','next()');
  inOrder(swift,'player === cue','cue = nil','player.stop()','if interrupted { finished(u) }');
  inOrder(swift,'audioPlayerDecodeErrorDidOccur','finishCue(player)');
  inOrder(voice,'status != TextToSpeech.SUCCESS','failed = true;', 'drain(false)');
  inOrder(voice,'if (failed || tts == null) { done.accept(false)');
  inOrder(voice,'else done.accept(!failed)');
  inOrder(read(main+'EvparkVoicePlugin.java'),'if (ok) call.resolve();','else call.reject(');
  return 8;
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
test('CarPlay/manevra/tr ekleme sırası ve Android Auto/yüzey bırakma kaynak denetimi',()=>{
  // Source order only: neither file can be compiled or run here
  inOrder(swift,'func showManeuvers(','if #available(iOS 17.4, *) { ss.add(ms) }','ss.upcomingManeuvers = ms');
  assert.equal(swift.split('.upcomingManeuvers =').length,2,'a second place sets upcomingManeuvers');
  const java=read(android+'CarMap.java');
  inOrder(java,'void onSurfaceAvailable(','release(s);','surface = s;','createVirtualDisplay(');
  inOrder(java,'void onSurfaceDestroyed(','release(null);','sc.getSurface()','s.release()');
  inOrder(java,'private void release(Surface next)','vd.release()','surface != next','surface.release()','surface = null;');
  return 5;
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

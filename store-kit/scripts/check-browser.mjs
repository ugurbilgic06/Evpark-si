// In-memory origins only. No server, disk profile, service worker or real device plugin.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appHtml } from './app-html.mjs';

export const root=fileURLToPath(new URL('../../',import.meta.url));
const workspace=resolve(root,'..');
export const base=resolve(process.env.TABAN || resolve(workspace,'taban'));
export const approved=resolve(process.env.ONAYLI || resolve(workspace,'onayli'));
export const out=resolve(workspace,'cikti',process.env.EVP_ARAC_CHECK==='1'?'arac':'');
// A part of the matrix: BOYUT=320x568,360x640 TEMA=gun DIL=de,ar node scripts/tasarim-check.mjs
const part=(name,all)=>process.env[name] ? process.env[name].split(',') : all;
export const sizes=part('BOYUT',['360x640','390x844','820x1180']).map(s=>s.split('x').map(Number));
export const themes=part('TEMA',['gun','gece']);
export const languages=part('DIL','tr de es fr it pt nl pl ru ar ko zh ja'.split(' '));
export const origin=[29.0068,41.0611], stop=[29.0148,41.0651], end=[29.0328,41.0741];
export const flags={rep:1,nav:1,design:1,gm:1,comm:1,car:1,rwx:1,bq:1,push:1};
const host='http://127.0.0.1:8127';
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.json':'application/json',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.webp':'image/webp'};
const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'*'};
let count=0, failures=0;
export function report(label,ok,value,detail=''){
  count++;
  if (!ok){ failures++; process.exitCode=1; }
  console.log(ok?'geçti':'kaldı',value,label,detail);
}
export function deadline(p,ms=12000){
  let timer;
  return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('zaman aşımı '+ms+' ms')),ms);})]).finally(()=>clearTimeout(timer));
}
export async function run(task){
  let browser;
  try {
    const { chromium } = await import('playwright');
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic','--disable-features=MediaRouter','--enable-unsafe-swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE tiles.openfreemap.org']});
    await task(browser);
  } catch(e){ report('tarayıcı',false,1,e.stack); }
  finally {
    if (browser) await deadline(browser.close(),10000).catch(e=>report('kapatma',false,1,e.message));
    console.log('Toplam',count,'geçti',count-failures,'kaldı',failures);
  }
}
export async function save(path,bytes){
  const file=resolve(out,path);
  if (!file.startsWith(out+sep)) throw Error('çıktı yolu');
  await mkdir(dirname(file),{recursive:true}); await writeFile(file,bytes);
}
export function response(points){
  const coordinates=[points[0]];
  const legs=points.slice(1).map((b,i)=>{
    const a=points[i], distance=111195*Math.hypot((b[0]-a[0])*Math.cos(a[1]*Math.PI/180),b[1]-a[1]);
    const duration=distance/15+35;
    const mid=[a[0]+(b[0]-a[0])*.42,a[1]+(b[1]-a[1])*.42];
    const steps=[a,mid,b].map((location,j)=>{
      const fraction=[.42,.58,0][j];
      return {distance:distance*fraction,duration:duration*fraction,name:j===1?'Barbaros Bulvarı':'',
        maneuver:{type:['depart','turn','arrive'][j],modifier:j===1?'right':undefined,location}};
    });
    for(const [from,to] of [[a,mid],[mid,b]]){
      const n=Math.max(1,Math.ceil(distance/300));
      for(let j=1;j<=n;j++) coordinates.push(from.map((v,k)=>v+(to[k]-v)*j/n));
    }
    return {distance,duration,steps};
  });
  return {routes:[{geometry:{type:'LineString',coordinates},legs,distance:legs.reduce((sum,l)=>sum+l.distance,0)}]};
}
const hooks = `window.fixture={
  get state(){return NV},get plan(){return RT},get map(){return MAP},get ui(){return cockpit},
  get plusState(){return {ready:PLUS.ready,on:PLUS.on,error:PLUS.err,locked:plusGate()}},
  ready(fresh){return !!(cockpit && (fresh ? CARS : myCar) && ST.tr && TAR.tr && liveNews[lang])},
  language(l){ setLang(null,l); applyLang(); },
  routeTo, rtClear, navUrl, carState, navEnd, navStart, siteOpen, navEdit, navSearchClose, nearFrom, applyLang,
  lockPlus(){ PLUS.ready=true; PLUS.on=false; },
  plus(){
    const dlg=plusDlg();
    PLUS.off={availablePackages:['MONTHLY','ANNUAL'].map((packageType,i)=>({packageType,product:{identifier:'test'+i,priceString:PLUSP.tr[i]}}))};
    plusBody(); dlg.showModal();
  },
  camera(on){LAY.cam=1; NAVCAM.tr=[]; NV.cams=on?[{at:NV.along+180,ms:'50'}]:[]; navCamCheck();},
  fix([longitude,latitude],delta=0,speed=14){ navFix({timestamp:Date.now()+delta,coords:{latitude,longitude,heading:55,speed,accuracy:4}}); },
  view(id){ history.replaceState(null,'','#'+id); route(); },
  reset(){ if(NV){ NV.arrived=1;navEnd(); } rtClear(); for(const d of document.querySelectorAll('dialog[open]')) d.close();
    if (!$('onb').hidden) $('ev-start').click();
    this.view('locations'); },
  target([lo,la],n){return {la,lo,n}},
  ensureFavourite(){
    if(!favs().length) favToggle([41.0651,29.0148],'Koru','');
  },
  firstStation(){return +document.querySelector('#st-list .st-row').dataset.i},
  collisionLabels(){
    const d=ST[stShown], m=MAP, priced=d.s[this.pricedStation()];
    const {lng,lat}=m.unproject([155,180]);
    const start=d.s.length, query=m.queryRenderedFeatures;
    const paint=indices=>{
      m.queryRenderedFeatures=(...args)=>args[0]?.layers?.[0]==='st-pt'
        ?indices.map(i=>({properties:{i:start+i}})):query.apply(m,args);
      m.fire('idle');
      return Array.from(document.querySelectorAll('.mapbox .ev-tag'),b=>b.textContent);
    };
    try{
      d.s.push([lat,lng,4,1,-1],[lat,lng,22,1,-1],[lat,lng,...priced.slice(2)]);
      return [paint([0,1]),paint([1,0,2])];
    }finally{d.s.length=start;m.queryRenderedFeatures=query;m.fire('idle');}
  },
  pricedStation(){
    const d=ST[stShown];
    const id=d.s.findIndex(x=>prAt(d,x,stShown));
    if(id<0) throw Error('Fiyatı bilinen istasyon bulunamadı');
    return id;
  }
};`;
async function intercept(route,dir,html,net,tiles){
  const req=route.request(), url=new URL(req.url()), path=url.pathname;
  const json=data=>route.fulfill({headers,json:data});
  if(req.method()==='OPTIONS') return route.fulfill({headers,status:204});
  if (net.offline && url.origin!==host) return route.abort('internetdisconnected');
  if(url.origin===host || url.origin==='https://evpark.si'){
    if (url.origin===host && path==='/') return route.fulfill({headers,contentType:mime['.html'],body:html});
    const file=resolve(dir,'.'+path);
    if(!file.startsWith(resolve(dir)+sep) || !mime[extname(file)]) return route.fulfill({headers,status:204});
    try { const body=await readFile(file); return route.fulfill({headers,contentType:mime[extname(file)],body}); }
    catch { return route.fulfill({headers,status:404}); }
  }
  if (url.hostname==='router.project-osrm.org') net.publicRoutes.push(req.url());
  if (url.origin==='https://route.vardan.systems'){
    const query=JSON.parse(url.searchParams.get('json')), locations=query?.locations;
    const points=locations?locations.map(p=>[p.lon,p.lat]):path.split('/').pop().split(';').map(x=>x.split(',').map(Number));
    // Summary-only requests have their own budget. Keep all route edit,
    // retry and waypoint assertions on the full navigation responses.
    if (query?.directions_type==='none'){
      net.detours.push({points,url:req.url()});
      const time=response(points).routes[0].legs.reduce((sum,l)=>sum+l.duration,0);
      return json({trip:{summary:{time}}});
    }
    net.routes.push({points,bearings:url.searchParams.get('bearings')});
    if (net.onRoute){
      const status=await net.onRoute(points);
      if (status) return route.fulfill({headers,status,json:status===400?{code:'NoRoute'}:{}});
    }
    return json(net.routeReply ? net.routeReply(points,query,url) : response(points));
  }
  if (url.origin==='https://overpass-api.de'){
    net.queries.push(new URLSearchParams(req.postData()).get('data'));
    return json({elements:[
      {lat:stop[1],lon:stop[0],tags:{name:'Koru'}},{center:{lat:41.0696,lon:29.0238},tags:{name:'Ada'}},
      {lat:40,lon:28,tags:{name:'Uzak'}},{lat:41.0511,lon:28.9868,tags:{name:'Geride'}}]});
  }
  if (url.origin==='https://photon.komoot.io'){
    const q=url.searchParams.get('q');
    net.photon.push(q);
    return json({features:net.onPhoton ? await net.onPhoton(q) : [{properties:{name:'Beşiktaş',city:'İstanbul'},geometry:{coordinates:end}}]});
  }
  if (url.origin==='https://evpark-wx.vardan.systems') return json({h:[[1797933600,15,2,160,0,1]],d:[]});
  if (url.origin==='https://tiles.openfreemap.org'){
    if (!tiles){
      if (path.startsWith('/styles/')) return json({version:8,glyphs:host+'/fonts/{fontstack}/{range}.pbf',sources:{},layers:[{id:'land',type:'background',paint:{'background-color':'#d6dedf'}}]});
      return route.fulfill({headers,status:204});
    }
    // No redirects, cookies or client-supplied headers to another origin.
    if(req.method()==='GET' && /^\/(styles\/liberty|planet(?:[/.]|$)|fonts\/|sprites\/|natural_earth\/ne2sr\/\d+\/\d+\/\d+\.png$)/.test(path)){
      try {
        const r=await route.fetch({timeout:6000,maxRedirects:0,headers:{accept:'*/*'}});
        if(r.ok()) return route.fulfill({response:r,headers:{...r.headers(),...headers}});
      } catch {}
    }
    net.tileErrors++; return route.fulfill({headers,status:503});
  }
  // Mock counter, reports, queue, push, community, public routing, etc.
  return json({c:[],r:{},k:{},now:0});
}

export async function open(browser,{dir=root,kind='app',size=[390,844],theme='gun',tiles=false,navk='valhalla',nav=1,fresh=false,denied=false,offline=false,store=null,build=appHtml,voicePlatform}={}){
  const [width,height]=size,night=theme==='gece';
  let html=await readFile(resolve(dir,'index.html'),'utf8');
  if (kind==='app') html=build({...flags,navk,nav},html).replace('function navStart(d)',()=>hooks+'\nfunction navStart(d)');
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'tr-TR',timezoneId:'Europe/Istanbul',serviceWorkers:'block',
    reducedMotion:'reduce',colorScheme:night?'dark':'light',permissions:denied?[]:['geolocation'],geolocation:{latitude:origin[1],longitude:origin[0]}});
  const net={routes:[],detours:[],publicRoutes:[],queries:[],photon:[],tileErrors:0,offline},errors=[];
  try {
    await context.routeWebSocket('**/*',socket=>socket.close());
    await context.route('**/*',route=>intercept(route,dir,html,net,tiles).catch(async e=>{
      errors.push(e.message); await route.abort().catch(()=>{});
    }));
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.stack||e.message));
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()+' '+m.location().url.slice(0,140)); });
    if(kind==='app') await page.addInitScript(({fresh,denied,store,voicePlatform})=>{
      if (!localStorage.getItem('evpark-lang')) localStorage.setItem('evpark-lang','tr');
      if (!fresh){
        localStorage.setItem('evpark-car','BMW|i5 eDrive40|2025');
        localStorage.setItem('evpark-level','80'); localStorage.setItem('evpark-onb','1');
      }
      Object.defineProperty(navigator,'geolocation',{value:{
        getCurrentPosition(fn,fail){if(denied)return fail?.({code:1});fn({coords:{latitude:41.0611,longitude:29.0068,accuracy:5},timestamp:Date.now()});},
        watchPosition(fn,fail){if(denied)setTimeout(()=>fail?.({code:1}),0);return 1;},clearWatch(){}
      }});
      window.handoffs=[];window.carStates=[];
      const Plugins={FirebaseMessaging:{addListener(){},checkPermissions:async()=>({receive:'denied'})},
        EvparkCar:{state:async o=>{carStates.push(o);return {};},navigate:async o=>{handoffs.push(o);return {car:true,guiding:false};},
          addListener(key,fn){if(key==='car')window.carEvent=fn;}}};
      if(store) Plugins.Purchases={
        configure:async()=>{},addCustomerInfoUpdateListener(){},syncPurchases:async()=>{},getCustomerInfo:async()=>({customerInfo:{entitlements:{active:{}}}}),
        async getOfferings(){
          if(store==='fail') throw Error('mock offline');
          return {current:{availablePackages:['MONTHLY','ANNUAL'].map(packageType=>({packageType,product:{identifier:packageType,priceString:'—'}}))}};
        },
        checkTrialOrIntroductoryPriceEligibility:async()=>({}),
        purchasePackage:async()=>({customerInfo:{entitlements:{active:{plus:{}}}}})
      };
      if (voicePlatform){
        window.prompts=[];
        const prompt=async o=>{prompts.push(o);};
        if (voicePlatform==='ios') Plugins.EvparkCar.prompt=prompt;
        else {
          window.installed=['tr-a','tr-b'];
          Plugins.EvparkVoice={prompt,listVoices:async ({lang})=>({voices:lang==='tr-TR'?installed:[]})};
        }
      }
      window.Capacitor={Plugins,isNativePlatform:()=>true,getPlatform:()=>voicePlatform||'ios',isPluginAvailable:key=>!!Plugins[key]};
    },{fresh,denied,store,voicePlatform});
    await page.clock.setFixedTime(new Date('2026-12-22T'+(night?'21':'10')+':00:00Z'));
    await page.goto(host+'/',{waitUntil:'domcontentloaded',timeout:12000});
    if(kind==='app'){
      if(offline) return {page,context,net,errors};
      await page.waitForFunction(fresh=>window.fixture?.ready(fresh),fresh,{timeout:10000});
      if (fresh || denied) return {page,context,net,errors};
      await page.evaluate(p=>fixture.nearFrom([p[1],p[0]],{__quiet:1}),origin);
      await page.waitForSelector('#st-list .st-row',{state:'attached'});
    }
    return {page,context,net,errors};
  } catch(e){
    await context.close().catch(()=>{}); throw Error([e.message,...errors.slice(0,3)].join(' '));
  }
}

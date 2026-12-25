// Run from store-kit with node scripts/sinema-shots.mjs.
// check-browser owns the Playwright session, 127.0.0.1 in-memory origin,
// blocked service workers/WebSockets, local resources and tile allowlist.
import {fileURLToPath} from 'node:url';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= fileURLToPath(new URL('../../../pw-browsers/',import.meta.url));
const {run,open,save,report,deadline,origin,end}=await import('./check-browser.mjs');
const {scene,screens}=await import('./check-screens.mjs');
const {preview,withPlaces,driving}=await import('./gorev6-scenes.mjs');

const rows=[];
const comments=/^https:\/\/evpark-community\.vardan\.systems\/c\/c\?/;
const queue='https://evpark-queue.vardan.systems/q/**';
const cors={'access-control-allow-origin':'*'};
const now=Date.parse('2026-12-22T21:00:00Z')/60000;
const sample={id:'EVP2345',n:'Önizleme Sitesi',v:1,now,r:[[1,'Deneme','A'],[2,'Komşu','B']],q:[],u:[[11,0],[22,1,2,now-10,now+45]]};
const thread={now,c:[[1,0,'a','Deneme','Bu güzergâhta mola veren var mı?',now-30,0,'ok',''],
  [2,1,'b','Örnek','Ben de aynı rotayı planlıyorum.',now-10,0,'ok','']]};
const longRoutes=['rota-de','rota-plus','haritalarda-ac'];
const groups=[
  ['welcome','karsilama arac arac-model arac-yil'],
  ['map','harita slayt-ucuz slayt-guclu yarim liste katmanlar kamera-bildir filtreler yakin-yer yer-detay pil arama ev-ekle is-ekle harita-kayitli arama-kayitli'],
  ['map','istasyon istasyon-fiyat istasyon-uyari durum-bildir sarj-hesabi hatirlatici sarj-kaydi sarj-izleme izleme-cubugu izleme-durdu'],
  ['plain','hedef rota-oneri rota-favoriler'],
  ['map','rota rota-acik rota-durak sarj-plani rota-hata dis-navigasyon'],
  // lockPlus lasts for the whole context. Start each long trip unlocked.
  ...longRoutes.map(name=>['map',name]),
  ['missing','aracsiz-surus aracsiz-rota rota-arac-sec pilsiz-rota sarj-gerekli'],
  ['denied','ulke-geneli ulke-guclu ulke-ucuz ev-konumsuz konum-kapali'],
  ['map','surus kamera kategoriler yol-ustu yazarak-ara duraklar surus-pil hedef-degistir'],
  ['map','varis'],
  ['plain','rehber rehber-yemek rehber-kamera'],
  ['plain','topluluk tepki kurallar'],
  ['plain','yorumlar yorum-bildir yorum-engelle'],
  ['plain','bos hata'],
  ['plain','yukleniyor'],
  ['plain','araclar fiyatlar maliyet isgaliye ucuz fis ev duvar'],
  ['plain','arabam arac-bilgi arac-yol arac-sarj hava park park-kayitli favoriler hesap bildirimler'],
  ['plain','ayarlar arac-gorunurlugu yardim'],
  ['store','arabam-menu plus'],
  ['plain','site site-yeni site-katil site-noktalar site-sarj site-ayar']
];
const details=['harita','yarim','liste','rota','rota-acik','rota-durak',...longRoutes];
const day=['karsilama','istasyon','surus','topluluk','araclar','arabam',...details];
const small=['karsilama','istasyon','pil','hedef','rota-oneri','surus','kamera','kategoriler','duraklar','araclar','arabam','plus',...details];
const main={
  'kamera-bildir':'#cam-rep','dis-navigasyon':'#rt-app','aracsiz-surus':'#ev-drive-energy',
  'ulke-guclu':'.ev-near [data-kind=power] .ev-directions','ulke-ucuz':'.ev-search','ev-konumsuz':'.ev-here',
  'arac-model':'#onb-res [data-car]','arac-yil':'.onb-yr','ev-ekle':'.ev-here','is-ekle':'.ev-here',
  'rota':'#rt-go','rota-acik':'#rt-go','rota-durak':'#rt-go','rota-hata':'#rt-m button',
  'rota-de':'#rt-go','rota-plus':'#rt-al .rt-plus','haritalarda-ac':'#rt-al .rt-exp a',
  'rota-oneri':'#rp-sb button','rota-favoriler':'.ev-favourites [data-place]',
  'aracsiz-rota':'#ev-route-level','rota-arac-sec':'#car-make','pilsiz-rota':'#ev-route-level','sarj-gerekli':'#ev-route-level',
  'ulke-geneli':'.ev-search','arabam-menu':'#mc-fav','konum-kapali':'#rt-m button','surus-pil':'#ev-level','hedef-degistir':'.ev-target .ev-yellow','varis':'.ev-question .ev-yellow',
  'harita-kayitli':'.ev-place-pills button','arama-kayitli':'.ev-places-search button',
  'slayt-ucuz':'[data-kind=cheapest] .ev-directions','slayt-guclu':'.ev-near [data-kind=power] .ev-directions',
  yarim:'.st-row',liste:'.st-row',katmanlar:'#map-lay button',filtreler:'#loc-filters [data-f=dc]','yakin-yer':'#locs .loc.mini','yer-detay':'#locs .open .lm-open',
  'istasyon-uyari':'#si-push','durum-bildir':'.si-rep-b button','sarj-hesabi':'#si-from',hatirlatici:'#si-rem-go',
  'sarj-kaydi':'#si-chg-go','sarj-izleme':'#si-chg-stop','izleme-cubugu':'#chg-b','izleme-durdu':'#chg-b',
  'rehber-yemek':'#g-cats [data-c=food]','rehber-kamera':'#cam-x','yorum-bildir':'[data-a=rep-k]','yorum-engelle':'[data-a=blk-y]',
  kurallar:'#community .cm-rd[open] summary',yukleniyor:'#cm-dlg [data-a=x]',hata:'#cm-list [data-a=reload]',bos:'#fav-c',
  ucuz:'#ph-h','arac-bilgi':'#car-make','arac-yol':'#car-trip','arac-sarj':'#car-from','park-kayitli':'#fmc-go',
  'arac-gorunurlugu':'.ev-settings #tg-list input','site-yeni':'#bq-n','site-katil':'#bq-nick',
  'site-noktalar':'#bq-st','site-sarj':'#bq-e','site-ayar':'#bq-nick'
};
const locator=(page,selector)=>page.locator(selector).first();
async function prepare({page:p,net,...rest},name){
  const click=s=>locator(p,s).click();
  const show=s=>locator(p,s).waitFor({state:'visible'});
  const scroll=async(s,block='center')=>{
    await show(s);
    await locator(p,s).evaluate((e,block)=>e.scrollIntoView({block,behavior:'instant'}),block);
  };
  const scrollClick=async s=>{await scroll(s);await click(s);};
  const base=n=>scene(p,n,'tr');
  const reset=()=>p.evaluate(()=>fixture.reset());
  async function resetSheet(){
    if(await p.isVisible('.ev-near[data-section]')) await click('.ev-near .ev-section-back');
    if(await p.isVisible('.ev-near[data-size=half]')) await click('.ev-grip');
    if(await p.isVisible('.ev-near[data-size=full]')) await click('.ev-grip');
    await base('harita');
  }
  if(name==='pil' || name==='arama') await resetSheet();
  if(name==='karsilama'){
    await show('#onb [data-kind=count]');
  }else if(['arac','arac-model','arac-yil'].includes(name)){
    if(!await p.isVisible('#onb-q')) await click('#onb [data-go="1"]');
    if(name!=='arac') await p.fill('#onb-q','Abarth');
    if(name==='arac-yil') await click('#onb-res [data-car]');
  }else if(['harita','slayt-ucuz','slayt-guclu','harita-kayitli','arama-kayitli','ev-ekle','is-ekle'].includes(name)){
    await resetSheet();
    await show('.ev-near [data-show=nearest]');
    await click('.ev-near [data-show=nearest]');
    if(name.includes('kayitli')) await withPlaces(p);
    if(name==='arama-kayitli') await click('.ev-search');
    if(name.endsWith('ekle')){
      await click('.ev-place-pills [data-place='+(name==='ev-ekle'?'home':'work')+']');
      if(name==='ev-ekle'){
        await p.fill('.ev-place-dialog input','Beşiktaş');
        await show('.ev-addresses button');
      }
    }
    if(name.startsWith('slayt-')){
      await click('.ev-near [data-show='+(name==='slayt-ucuz'?'cheapest':'power')+']');
    }
  }else if(['yarim','liste','katmanlar','kamera-bildir','filtreler','yakin-yer','yer-detay'].includes(name)){
    await resetSheet();
    await click('.ev-grip');
    if(name!=='yarim') await click('.ev-grip');
    const section={katmanlar:'layers','kamera-bildir':'layers',filtreler:'filters','yakin-yer':'nearby','yer-detay':'nearby'}[name];
    if(section) await scrollClick('[data-explore='+section+']');
    if(name==='kamera-bildir'){
      const layer='#map-lay [data-l=cam]';
      await scroll(layer);
      if(await p.getAttribute(layer,'aria-pressed')!=='true') await click(layer);
      await scroll('#cam-rep');
    }else if(name==='yer-detay'){
      const row='#locs .loc.mini:has(.rnear)';
      await scroll(row,'start');
      await click(row+' .lm-top');
      await scroll('#locs .open .lm-open');
    }else if(section) await scroll(main[name],'start');
  }else if(['istasyon-uyari','durum-bildir','sarj-hesabi','hatirlatici','sarj-kaydi','sarj-izleme','izleme-cubugu','izleme-durdu'].includes(name)){
    await base('istasyon-fiyat');
    if(name==='istasyon-uyari' && !await p.isVisible('#si-push')) await click('#si-fav');
    if(['sarj-izleme','izleme-cubugu','izleme-durdu'].includes(name)){
      if(!await p.isVisible('#si-chg-stop')) await scrollClick('#si-chg-go');
      await show('#si-chg-stop');
      if(name.startsWith('izleme-')){
        await click('#site-x');
        if(name==='izleme-durdu') await click('#chg-b');
      }
    }
    if(name==='sarj-hesabi') await scroll('.si-car','start');
    else if(!name.startsWith('izleme-')) await scroll(main[name]);
  }else if(name==='rota-oneri'||name==='rota-favoriler'){
    if(name==='rota-favoriler'){
      await p.keyboard.press('Escape');
      await p.locator('#rp-sb').waitFor({state:'hidden'});
      await withPlaces(p);
    }
    await base('hedef');
    if(name==='rota-oneri') await p.fill('#rp-b','Beşiktaş');
    else await scroll('.ev-favourites');
  }else if(name==='rota'||name==='rota-acik'){
    await reset();
    try{await preview({page:p,net,...rest});}finally{net.routeReply=null;}
    if(name==='rota-acik') await click('#rt .ev-expand');
  }else if(name==='rota-durak') await base('rota');
  else if(longRoutes.includes(name)){
    // Same Ankara trip as plan-teklif-test, without the manually added stop.
    await scene(p,'sarj-plani',name==='rota-de'?'de':'tr');
    await p.evaluate(name=>{
      const {la,lo,n,me}=fixture.plan;
      fixture.rtClear();
      if(name!=='haritalarda-ac')fixture.lockPlus();
      if(name==='rota-de'){
        // Keep the range warning even before the weather estimate arrives.
        const start=document.querySelector('#car-start');
        start.value=50;
        start.dispatchEvent(new Event('input'));
      }
      fixture.routeTo({la,lo,n,me});
    },name);
    await show('#rt-al '+(name==='haritalarda-ac'?'.rt-exp':'.rt-plus'));
    await p.waitForFunction(()=>fixture.plan?.alts?.length && document.querySelector('#map3d .rt-pin'));
  }
  else if(name==='dis-navigasyon'){
    await base('rota');
    await click('#rt .ev-expand');await scroll('#rt-app');
    await p.selectOption('#rt-app','w');
    await scroll('#rt-app');
  }else if(name.startsWith('ulke-')||name==='ev-konumsuz'){
    await click('.ev-near [data-show=count]');
    if(name==='ev-konumsuz'){
      await click('.ev-place-pills [data-place=home]');await click('.ev-here');
      await show('.ev-addresses:not(:empty)');
    }else if(name!=='ulke-geneli'){
      await click('.ev-near [data-show='+(name==='ulke-guclu'?'power':'network')+']');
    }
  }else if(name==='aracsiz-surus'){
    await click('#ev-start');
    await preview({page:p,net,...rest});await driving(p);
  }else if(['aracsiz-rota','rota-arac-sec','pilsiz-rota','sarj-gerekli'].includes(name)){
    if(name==='aracsiz-rota') await reset();
    if(await p.isVisible('#ev-start')) await click('#ev-start');
    if(!await p.isVisible('#ev-route-level')) await preview({page:p,net,...rest});
    if(name!=='aracsiz-rota' && !await p.isVisible('#car-make')) await click('#ev-route-level');
    if(name==='pilsiz-rota'||name==='sarj-gerekli'){
      if(await p.isVisible('#car-make')) await p.selectOption('#car-make',{label:'BMW'});
      await p.keyboard.press('Escape');
      await p.waitForSelector('dialog:has(#ev-level)',{state:'hidden'});
      if(name==='sarj-gerekli'){
        await click('#ev-route-level');await p.fill('#ev-level','0');
        await click('dialog:has(#ev-level) .ev-yellow');
        await show('#ev-route-level .ev-low');
      }
    }
  }else if(name==='konum-kapali'||name==='rota-hata'){
    await reset();
    if(name==='rota-hata') net.onRoute=()=>503;
    await p.evaluate(({name,end})=>{
      const d=fixture.target(end,'Beşiktaş');
      if(name==='rota-hata') d.stops=[fixture.target([29.0148,41.0651],'Ihlamur')];
      fixture.routeTo(d);
    },{name,end});
    await show('#rt-m .ev-actions button');
    net.onRoute=null;
  }else if(name==='surus-pil'||name==='hedef-degistir'){
    await reset();
    await base(name==='surus-pil'?'surus':'yol-ustu');
    await click(name==='surus-pil'?'#ev-drive-energy':'#nav-results .ev-result .ev-key');
  }else if(name==='varis'){
    await p.evaluate(({origin,end})=>fixture.navStart({...fixture.target(end,'Beşiktaş'),me:origin.slice().reverse()}),{origin,end});
    await p.waitForFunction(()=>fixture.state?.r && fixture.map?.getLayer('rt-ln'));
    await p.evaluate(({origin,end})=>{fixture.fix(origin);fixture.fix(end,1000,5);fixture.fix(end,2000,0);},{origin,end});
  }else if(name.startsWith('rehber-')){
    await base('rehber');
    if(name==='rehber-yemek') await click(main[name]);
    else{
      // Empty media stream, synthetic location south of the first Istanbul
      // landmark and a north-facing compass. Never request a real camera.
      await p.evaluate(()=>{
        Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>new MediaStream()}});
        navigator.geolocation.watchPosition=fn=>{fn({coords:{latitude:41.0075,longitude:28.98}});return 1;};
      });
      await scrollClick('#cam-open');
      await show('#cam-x');
      await p.evaluate(()=>dispatchEvent(Object.assign(new Event('ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation'),{webkitCompassHeading:0})));
      await show('#cam-card');
    }
  }else if(['yorumlar','yorum-bildir','yorum-engelle','yukleniyor','hata'].includes(name)){
    await base('yorumlar');
    if(name==='yukleniyor'){
      await deadline(net.loading.started.promise,5000);
      await show('#cm-list > p.cm-empty');
    }
    else if(name!=='hata'){
      await show('#cm-list .cm-c');
      if(name!=='yorumlar') await click('#cm-list [data-a='+(name==='yorum-bildir'?'rep':'blk')+']');
    }
  }else if(name==='kurallar'){
    await base('topluluk');
    await scrollClick('#community .cm-rd summary');
    await show('#cm-rules li');await scroll(main[name],'start');
  }else if(name==='bos'){
    await base('arabam');await scrollClick('#mc-fav');await show('#fav-empty');
  }else if(name==='ucuz'){
    await base('araclar');await click('[data-detail="ph-h"]');await scroll('#ph-h','start');
  }else if(['arac-bilgi','arac-yol','arac-sarj'].includes(name)){
    await base('arabam');
    if(!await p.isVisible('#car-card')) await click('#car-open');
    await scroll(main[name],'start');
  }else if(name==='park-kayitli'){
    await base('park');
    await p.fill('#fmc-note','B2 · 18');await p.fill('#fmc-min','90');await click('#fmc-save');await scroll('#fmc','start');
  }else if(name==='arabam-menu'){
    await base('arabam');await scroll('#mycar .mc-list','start');
  }else if(name==='ayarlar'||name==='arac-gorunurlugu'){
    await base('ayarlar');
    await scroll('.ev-settings','start');
    if(name==='arac-gorunurlugu'){
      await click('.ev-settings details:has(#tg-list) summary');
      await scroll('#tg-list','start');
    }
  }else if(name.startsWith('site-')){
    await reset();
    await p.evaluate(()=>fixture.view('home'));
    await scrollClick('#mc-bq');
    if(name==='site-yeni') await click('#bq-dlg [data-a=new]');
    else{
      if(await p.isVisible('#bq-c')){
        await p.fill('#bq-c',sample.id);await click('#bq-dlg [data-a=code]');
        await click('#bq-dlg [data-a=join]');
        if(name!=='site-katil'){
          await p.fill('#bq-nick','Deneme');await click('#bq-dlg [data-a=in]');
        }
      }
      if(name==='site-sarj') await click('#bq-dlg [data-a=plug]');
      if(name==='site-ayar') await click('#bq-st');
    }
  }else{
    await base(name);
    if(name==='sarj-plani') await scroll('#rt .ev-suggestion');
  }
  await show(main[name]||screens[name][0]);
}

// Keep the handler installed for the lifetime of its isolated context. In
// particular, do not release a pending GET before the loading frame is saved.
async function mockComments({page,net,errors},keys){
  const loading=keys==='yukleniyor', failure=keys.split(' ').includes('hata');
  if(loading) net.loading={started:Promise.withResolvers(),release:Promise.withResolvers()};
  await page.route(comments,async route=>{
    try{
      if(loading){
        net.loading.started.resolve();
        await deadline(net.loading.release.promise,15000);
      }
      await route.fulfill({headers:cors,status:failure?503:200,json:failure?{}:thread});
    }catch(e){
      if(!page.isClosed()) errors.push(e.message);
      await route.abort().catch(()=>{});
    }
  });
}

// Measure only the active surface. Clip to scroll containers before hit tests,
// so neighbouring slides, off-screen list items and controls behind a dialog
// do not become apparent collisions. Size is the full CSS hit box.
function inspect({name,selector,longRoute}){
  const $=s=>document.querySelector(s);
  const driving=document.documentElement.classList.contains('nav-on');
  const scope=$('dialog:modal')||$('#onb:not([hidden])')||$('#cam:not([hidden])')||(driving?$('#nav'):document.body);
  const limit=driving?56:44, targets=[], small=[], overlap=[], overflow=new Set(), covered=[];
  const label=e=>e.id||[e.localName,e.className,e.getAttribute('aria-label')||e.textContent.trim()].join(' ').slice(0,80);
  const frame={left:0,top:0,right:innerWidth,bottom:innerHeight};
  const intersect=(a,b)=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)});
  const area=r=>r.right-r.left>1 && r.bottom-r.top>1;
  const center=r=>[(r.left+r.right)/2,(r.top+r.bottom)/2];
  const hit=(e,r)=>e.contains(document.elementFromPoint(...center(r)));
  function clip(e,r){
    let q=intersect(frame,r);
    for(let a=e.parentElement;a && a!==document.body && area(q);a=a.parentElement){
      const s=getComputedStyle(a);
      if(s.overflowX!=='visible'||s.overflowY!=='visible') q=intersect(q,a.getBoundingClientRect());
      if(a===scope)break;
    }
    return q;
  }
  const controls='.loc.mini,button,a[href],input:not([type=hidden]),select,summary,textarea,[role=button]';
  const tabs=$('nav.tabs'),tabTop=tabs?.getBoundingClientRect().top,reachable=new Set(),underMapUI=new Set();
  // Only exempt the pair with the fixed tab bar. Actually move the document
  // and hit-test the exposed target, including horizontally clipped cards.
  function clearsTabs(e,r){
    if(scope!==document.body || !tabs || !tabs.offsetHeight || !e.closest('main') ||
       r.bottom<=tabTop || getComputedStyle(tabs).position!=='fixed' ||
       ['hidden','clip'].includes(getComputedStyle(document.scrollingElement).overflowY))return false;
    const y=scrollY;
    try{
      window.scrollBy({top:Math.ceil(r.bottom-tabTop)+4,behavior:'instant'});
      const moved=e.getBoundingClientRect(),q=clip(e,moved);
      return moved.bottom<=tabTop+.5 && moved.top>=-.5 && area(q) && hit(e,q);
    }finally{window.scrollTo({top:y,behavior:'instant'});}
  }
  // A geographical marker can pass behind map chrome. A marker in front
  // of that chrome, two exposed markers or two fixed buttons still fail.
  const pin=e=>e?.matches('button.maplibregl-marker:is(.mk,.ev-pin,.ev-route-kw)') &&
    e.closest('#map3d .maplibregl-canvas-container') && fixture.map?.dragPan.isEnabled();
  function behindMapUI(e,front){
    if(!pin(e))return false;
    const key=front?.closest('.ev-search,.ev-place-pills button,.maplibregl-ctrl-group button,.maplibregl-ctrl-attrib-button,#nav-search');
    if(!key || !hit(key,key.getBoundingClientRect()))return false;
    underMapUI.add(label(e)+' / '+label(key));
    return true;
  }
  if(document.documentElement.scrollWidth>innerWidth+1) overflow.add('sayfa');
  for(const e of scope.querySelectorAll('*')){
    if(!(e instanceof HTMLElement)||e.closest('[hidden],.sr,.vh,script,style,.view:not(.on)')) continue;
    const closed=e.parentElement?.closest('details:not([open])');
    if(closed && !closed.querySelector(':scope > summary')?.contains(e))continue;
    const r=e.getBoundingClientRect();
    if(!area(r)||!area(intersect(r,frame)))continue;
    const style=getComputedStyle(e);
    if(style.visibility!=='visible') continue;
    const q=clip(e,r);
    if(!area(q))continue;
    const visible=hit(e,q);
    const rail=e.closest('.ev-rail,.sights,.thumbs,.chips,.maplibregl-canvas-container');
    if(visible && !rail && (r.left< -1||r.right>innerWidth+1)) overflow.add(label(e));
    if(visible && e.clientWidth && e.scrollWidth>e.clientWidth+1 && !['auto','scroll'].includes(style.overflowX)
       && style.textOverflow!=='ellipsis' && !e.closest('.mapbox') && style.display!=='inline')
      overflow.add(label(e)+' +'+(e.scrollWidth-e.clientWidth));
    if(!e.matches(controls)||style.pointerEvents==='none')continue;
    if(clearsTabs(e,r))reachable.add(e);
    if(!visible){
      const top=document.elementFromPoint(...center(q));
      if(!behindMapUI(e,top) && !(tabs?.contains(top) && reachable.has(e)) &&
        (top?.closest(controls) || tabs?.contains(top)) && !top.contains(e))covered.push(label(e));
      if(!document.elementsFromPoint(...center(q)).includes(e))continue;
    }
    targets.push({e,q});
    if(Math.min(r.width,r.height)<limit-.01)small.push(label(e)+' '+Math.round(r.width)+'×'+Math.round(r.height));
  }
  for(let i=0;i<targets.length;i++){
    const {e,q}=targets[i];
    for(const {e:b,q:t} of targets.slice(i+1)){
      if(e.contains(b)||b.contains(e))continue;
      const shared=intersect(q,t);
      if(!area(shared))continue;
      const stack=document.elementsFromPoint(...center(shared));
      if(!stack.includes(e)||!stack.includes(b))continue;
      if((tabs?.contains(e)&&reachable.has(b))||(tabs?.contains(b)&&reachable.has(e)))continue;
      if((b.contains(stack[0])||pin(b)) && behindMapUI(e,stack[0]))continue;
      if((e.contains(stack[0])||pin(e)) && behindMapUI(b,stack[0]))continue;
      overlap.push(label(e)+' / '+label(b));
    }
  }
  // A missing control never reaches the pairwise loop. Check the expected
  // controls independently at their original positions after restoring scroll.
  const missing=[],required=[];
  const requireHit=s=>{
    required.push(s);
    const e=$(s), r=e?.getBoundingClientRect();
    if(!r || !area(r) || !area(clip(e,r)) || !hit(e,r))missing.push(s);
  };
  // A visible centre does not guarantee the last line is readable. Measure
  // each text fragment against its own clipping box AND the scroll ancestors.
  // Only require complete rows where the frame promises them without scrolling.
  const clipped=new Set();
  const cut=(r,q)=>r.left<q.left-1||r.right>q.right+1||r.top<q.top-1||r.bottom>q.bottom+1;
  function complete(e,singleLine=false){
    const r=e.getBoundingClientRect();
    if(!area(r)||cut(r,clip(e,r))||r.bottom>tabTop+1)clipped.add(label(e));
    const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),range=document.createRange();
    for(let node;node=walker.nextNode();){
      if(!node.data.trim())continue;
      const parent=node.parentElement;
      if(parent.closest('svg'))continue;
      range.selectNodeContents(node);
      const lines=[...range.getClientRects()].filter(area);
      if(!lines.length || (singleLine && lines.at(-1).top>lines[0].top+2) ||
         lines.some(line=>cut(line,clip(node,line))))clipped.add(label(parent));
    }
  }
  if(name==='harita'){
    for(const s of ['.ev-grip','.ev-near .ev-cell','.ev-near [data-kind=nearest] .ev-directions'])requireHit(s);
    if($('.ev-list').offsetHeight)clipped.add('kapalı liste');
  }
  if(name==='yarim'||name==='liste'){
    for(const key of ['.go-rt','.fav-st'])requireHit('#st-list .st-row '+key);
    const first=$('#st-list .st-row');
    if(first){
      complete(first);
      complete(first.querySelector('.kw-c+span small'),true);
    }
    for(const price of document.querySelectorAll('#st-list .kw-c small')){
      const r=price.getBoundingClientRect();
      if(area(clip(price,r)) && !cut(r,clip(price,r)))complete(price,true);
    }
  }
  if(name==='harita'||name==='yarim'){
    const info=$('#map3d .maplibregl-ctrl-attrib-button')?.getBoundingClientRect();
    if(info)for(const marker of document.querySelectorAll('#map3d .maplibregl-marker')){
      if(area(intersect(info,marker.getBoundingClientRect())))overlap.push('atıf / '+label(marker));
    }
  }
  const preview=name==='rota'||name==='rota-acik'||name==='rota-durak';
  if(preview||longRoute){
    for(const s of ['#rt-fav','#rt-x','#ev-route-level','#rt .ev-expand','.ev-search'])requireHit(s);
    for(const s of ['#rt-m','#rt .ev-add','#rt-go']){
      requireHit(s);
      if($(s))complete($(s));
    }
    if(preview){
      const points=document.querySelectorAll('#rt .ev-line .ev-point');
      if(points.length!==(name==='rota-durak'?3:2))missing.push('rota noktaları');
      for(const point of points)complete(point);
      if(name==='rota-durak')requireHit('#rt .ev-line [data-at] .ev-shift');
    }else if(name==='haritalarda-ac'){
      const links=document.querySelectorAll('#rt-al .rt-exp a');
      if(![...links].some(a=>new URL(a.href).searchParams.get('waypoints')))missing.push('harita bağlantısı');
      for(const link of links)complete(link);
    }else{
      requireHit('#rt-al .rt-plus');
      if($('#rt-al .rt-plus'))complete($('#rt-al .rt-plus'));
      if(!/\d/.test($('#rt-al .rt-plus small')?.textContent||''))missing.push('şarj durağı sayısı');
      if(name==='rota-de' && (!$('#rt-m').innerText.includes('einen Ladestopp') ||
         !$('#rt .ev-add').innerText.includes('Zwischenstopp hinzufügen')))missing.push('Almanca şarj özeti');
    }
    if(name==='rota-acik'){
      const mapHeight=$('#rt').getBoundingClientRect().top-$('#map3d').getBoundingClientRect().top;
      if(!$('#rt.ev-expanded') || mapHeight<Math.min(190,innerHeight*.23))missing.push('harita '+Math.round(mapHeight)+' px');
    }
  }
  if(preview||longRoute||name==='harita'||name==='yarim'){
    for(const key of ['geolocate','zoom-in','zoom-out','compass','attrib-button']){
      const s='#map3d .maplibregl-ctrl-'+key;
      requireHit(s);
      if($(s))complete($(s));
    }
    const bar=$('#map3d .maplibregl-ctrl-bottom-right .maplibregl-ctrl-group');
    if(bar){
      complete(bar);
      if(bar.getBoundingClientRect().right>$('#map3d').getBoundingClientRect().right-8)clipped.add('yakınlaştırma çubuğu');
    }
  }
  if(name==='rota-oneri')requireHit('#ev-form-level');
  if(name==='kategoriler')requireHit('#nav .maplibregl-ctrl-attrib-button');
  if(name==='ayarlar'){
    requireHit('#ev-ask-fav');
    requireHit('.ev-settings select[data-tr]');
  }
  if(name==='park'){
    requireHit('#fmc-ph');
    const input=$('#fmc-ph'),caption=input?.closest('label')?.textContent.trim();
    if(!caption || caption!==input.getAttribute('aria-label') || caption==='Add a photo')missing.push('fotoğraf etiketi');
  }
  const action=$(selector),r=action?.getBoundingClientRect();
  const cta=!!r && area(r) && r.left>=-.5 && r.top>=-.5 && r.right<=innerWidth+.5 && r.bottom<=innerHeight+.5 &&
    hit(action,r) && !action.disabled;
  return {limit,targets:targets.length,small,overlap,covered,required,missing,overflow:[...overflow],clipped:[...clipped],cta,selector,
    scrollVerified:[...reachable].map(label),underMapUI:[...underMapUI]};
}
async function capture(app,name,folder,tiles){
  const {page,net,errors}=app, label=folder+'/'+name;
  const before=net.tileErrors;
  await prepare(app,name);
  const map=tiles && (await page.isVisible('.mapbox') || await page.isVisible('.ev-near[data-size=full]'));
  let features=null;
  if(map){
    await page.waitForFunction(()=>fixture.map?.loaded() && !fixture.map.isMoving(),null,{timeout:8000}).catch(()=>{});
    features=await page.evaluate(()=>{
      const m=fixture.map;
      if(!m?.isStyleLoaded())return 0;
      const sources=m.getStyle().sources;
      return m.queryRenderedFeatures().filter(f=>sources[f.source]?.type==='vector' && f.sourceLayer).length;
    });
  }
  await page.evaluate(async longRoute=>{
    await document.fonts.ready;
    if(longRoute)document.querySelector('#rt-al :is(.rt-plus,.rt-exp)').scrollIntoView({block:'center',behavior:'instant'});
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  },longRoutes.includes(name));
  const png=await page.screenshot({animations:'disabled',timeout:7000});
  const m=await page.evaluate(inspect,{name,selector:main[name]||screens[name][0],longRoute:longRoutes.includes(name)});
  await save('ekran/'+label+'.png',png);
  if(name==='harita' && page.viewportSize().width===360){
    const [power,price]=await page.evaluate(()=>fixture.collisionLabels());
    report(label+' güç ve fiyat etiketi',power.length===1 && power[0]==='22 kW' &&
      price.length===1 && /₺.*\/kWh/.test(price[0]),JSON.stringify([power,price]));
    m.labels={power,price};
  }
  if(name==='yukleniyor'){
    await page.locator('#cm-list > p.cm-empty').waitFor({state:'visible'});
    net.loading.release.resolve();
    await page.locator('#cm-list .cm-c').first().waitFor({state:'visible'});
  }
  const messages=errors.splice(0).map(x=>x.slice(0,240));
  const tileErrors=net.tileErrors-before;
  rows.push({label,features,tileErrors,errors:messages,...m});
  report(label+' PNG',png.length>0,png.length);
  if(map) report(label+' gerçek vektör harita',features>0&&!tileErrors,features,'karo hatası '+tileErrors);
  for(const [title,list] of [['taşma',m.overflow],['kesik metin veya kutu',m.clipped],['çakışma',m.overlap],['örtülü',m.covered],['küçük hedef '+m.limit+' px / '+m.targets,m.small]]){
    report(label+' '+title,!list.length,list.length,list.slice(0,4).join(' | '));
  }
  report(label+' ana eylem',m.cta,+m.cta,m.selector);
  if(m.required.length)report(label+' erişim',!m.missing.length,m.missing.length,m.missing.join(' | '));
  const expected=name==='hata'?comments:name==='rota-hata'?/^https:\/\/route\.vardan\.systems\/route\?/:null;
  const unexpected=messages.filter(s=>{
    const resource=s.match(/^Failed to load resource: the server responded with a status of 503 \(Service Unavailable\) (https:\/\/\S+)$/);
    return !(expected && resource && expected.test(resource[1]));
  });
  report(label+' konsol',!unexpected.length,unexpected.length,unexpected.slice(0,2).join(' '));
}
async function close(browser){
  for(const c of browser.contexts()) await deadline(c.close(),4000).catch(e=>report('kapatma',false,1,e.message));
}
await run(async browser=>{
  for(const [size,theme,filter] of [[[390,844],'gece',null],[[390,844],'gun',day],[[360,640],'gece',small],[[360,640],'gun',details]]){
    const folder=size.join('x')+'-'+theme;
    for(const [group,keys] of groups){
      const names=keys.split(' ').filter(n=>!filter||filter.includes(n));
      if(!names.length)continue;
      const tiles=['map','denied','missing'].includes(group);
      let app;
      for(const name of names){
        const label=folder+'/'+name;
        try{
          if(!app){
            app=await deadline(open(browser,{size,theme,tiles,store:group==='store'?'ok':null,fresh:['welcome','missing'].includes(group),denied:['welcome','denied'].includes(group)}),25000);
            if(/yorumlar|yukleniyor|\bhata\b/.test(keys) && group==='plain') await mockComments(app,keys);
            if(keys.startsWith('site ')) await app.page.route(queue,route=>route.fulfill({headers:cors,json:{...sample,m:1}}));
          }
          await deadline(capture(app,name,folder,tiles),35000);
        }catch(e){
          const error=e.message.slice(0,380);
          report(label+' ekran',false,1,error);rows.push({label,error});
          app?.net.loading?.release.resolve();
          await close(browser);app=null;
        }
      }
      await close(browser);
      await save('sinema-kontrol.json',JSON.stringify(rows,null,2)+'\n');
    }
  }
});

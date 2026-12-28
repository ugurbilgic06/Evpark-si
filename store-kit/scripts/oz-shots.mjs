// node store-kit/scripts/oz-shots.mjs  (add --kontrol for the Node-only checks)
// check-browser serves the checkout on 127.0.0.1, mocks other origins and
// closes WebSockets. Never enable tile passthrough or navigate to a share URL.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {appHtml} from './app-html.mjs';
import {deadline,flags,open,response} from './check-browser.mjs';
import {networks} from '../../fiyat/core.js';
import {key as bookKey,read as readBook} from '../../defter/core.js';
import {key as cardKey,read as readCards} from '../../tarifem/core.js';

const output=fileURLToPath(new URL('../../cikti/ekran/',import.meta.url));
const host='http://127.0.0.1:8127';
const features={fiyat:1,tercih:1,varis:1,defter:1,bosalinca:1,tarifem:1,kiyas:1};
const additions={radar:1,siterapor:1};
const variants=[[390,844],[360,640]].flatMap(size=>['gun','gece'].map(theme=>({
  size,theme,folder:size.join('x')+'-'+(theme==='gun'?'acik':'koyu')
})));

// Fictional operators, prices, driver history and cards, only in this context.
// The checkout and the device bundle retain the original flags and tariffs.
const operators=['Rapid','Eco'];
const tr=[
  [41.061,29.007,180,6,0,'Kıyı Parkı',6],[41.064,29.011,120,2,1,'Çarşı',2],
  [41.058,29.016,250,8,0,'Sahil Yolu',8],[41.052,29.013,22,2,1,'Kent Meydanı',0,22],
  [40,31,300,6,0,'Göl Tesisleri',6],[40,31.7,60,4,1,'Çamlıbel',4]
];
const pin=[48.85653,2.35271];
const stationFile=s=>({ops:operators,s,n:s.length,src:'Örnek',d:'2026-12-21'});
const links={Rapid:'https://rapid.invalid/',Eco:'https://eco.invalid/'};
const change=(day,from,to)=>({
  country:'tr',network:'Rapid',type:'dc',kind:'price',confirmed:true,from,to,
  effective:day,verified:day,published:day+'T08:00:00Z',source:links.Rapid
});
const files={
  '/store-kit/app-flags.json':features,
  '/stations/tr.json':stationFile(tr),
  '/stations/fr.json':stationFile([[...pin,22,4,1,'Gare de Lyon',0,22]]),
  '/tariffs.json':{checked:'2026-12-21',countries:{
    tr:{cur:'₺',src:'Örnek',nets:[['Rapid',7,16],['Eco',5,9]],links},
    fr:{cur:'€',src:'Örnek',nets:[['Eco',.42,.62]],links}
  }},
  '/data/fiyat.json':{networks:{tr:{Rapid:{dc:[14,16]}}},changes:[
    change('2026-12-20',[13,15],[14,16]),change('2026-11-15',[12,14],[13,15])
  ]}
};
const storage={
  [cardKey]:[{name:'Yol kartım',rate:7.5,fee:180,cur:'₺'},{name:'Şehir kartım',rate:8.5,fee:30,cur:'₺'}],
  [bookKey]:['02-03','05-02','08-14','09-20','10-09','11-12','12-02','12-08','12-17'].map((day,i)=>({
    id:'m'+i,day:'2026-'+day,cur:'₺',home:i%2===0,op:i%2?'Eco':'',
    kwh:20+i,cost:(20+i)*(i%2?9:3),km:110+5*i,estKwh:null,estCost:null
  }))
};
function seed({files,storage,pin,plus}){
  for(const [key,data] of Object.entries(storage)) localStorage.setItem(key,JSON.stringify(data));
  const plugins=Capacitor.Plugins, listeners={};
  if(plus) plugins.Purchases.getCustomerInfo=async()=>({customerInfo:{entitlements:{active:{plus:{}}}}});
  plugins.Share={share:async({url})=>{window.shotLink=url;}};
  plugins.FirebaseMessaging={
    addListener(k,fn){listeners[k]=fn;},checkPermissions:async()=>({receive:'granted'}),
    register:async()=>listeners.registered({}),unregister:async()=>{},
    subscribeToTopic:async()=>{},unsubscribeFromTopic:async()=>{}
  };
  const local=window.fetch.bind(window);
  window.fetch=async(input,options)=>{
    const path=new URL(input.url||input,location.href).pathname;
    if(Object.hasOwn(files,path)) return Response.json(files[path]);
    if(path.endsWith('/live/fr.json')) return Response.json({
      d:new Date(Date.now()-300000).toISOString(),src:'Örnek',n:1,p:[[...pin,0,4,0,0,0,0]]
    });
    // The remaining calls are intercepted by check-browser, including push and routing.
    return local(input,options);
  };
}
const build=(plus,extra)=>(base,source)=>{
  const html=appHtml({...base,...features,...extra,tatil:1,live:1,adim:1},source);
  // Keep the earlier screenshots on their original bundle and station list.
  const data=extra ? {...files,'/store-kit/app-flags.json':{...features,...extra},
    '/stations/tr.json':stationFile([...tr,[40.003,31,120,2,1,'Çınar Parkı',2]])} : files;
  const script='<script src="i18n.js">',hook='function navStart(d)';
  for(const marker of [script,hook]) assert.equal(html.split(marker).length,2,marker);
  return html.replace(script,()=>`<script>(${seed})(${JSON.stringify({files:data,storage,pin,plus})})</script>`+script)
    .replace(hook,()=>`
      window.shots={
        station(){stGet('fr',data=>{if(data) siteOpen(0,'fr');});},
        route(lon){
          myCar=['Örnek',60,400,'wltp',180,11]; wx=sample(); $('car-start').value=80;
          routeTo({me:[40,29],la:40,lo:lon,n:lon>32?'Ankara':'Eskişehir',from:'Bursa'});
        }
      };
      ${hook}`);
};

const view=(page,id)=>page.evaluate(id=>fixture.view(id),id);
async function tools(page,id){
  await view(page,'pricing');
  await page.click('#'+id+'-open');
}
async function startCharge(page){
  await page.evaluate(()=>fixture.siteOpen(0,'tr'));
  await page.fill('#si-chg-pr','16');
  await page.click('#si-chg-go');
  await page.waitForSelector('#si-chg-stop');
}
async function route(page,lon=33.5){
  await page.evaluate(lon=>shots.route(lon),lon);
  await page.waitForFunction(()=>fixture.plan?.wx && fixture.plan.fast?.length);
  await page.click('#rt .ev-expand[aria-expanded=false]');
}
async function follow(page){
  await tools(page,'fiyat');
  await page.selectOption('#fp-a','Rapid');
  await page.click('#fp-follow');
  await page.waitForSelector('#fp-follow[aria-pressed=true]');
}

// One isolated context per flow. Each step must reach its own content, even
// when the surrounding dialog or route was already visible in the last shot.
const radar='#rt-al .ev-fast a[data-n="Göl Tesisleri"] + .rt-radar';
const flows=[
  {steps:[
    ['araclar','#pricing .ev-shortcuts',async p=>{
      await view(p,'pricing');
      for(const id of ['defter','tarifem','fiyat']) await p.waitForSelector('.ev-shortcuts #'+id+'-open');
    }],
    ['fiyat-karsilastirma','#fp-a',async p=>{
      await p.click('#fiyat-open');
      await p.selectOption('#fp-a','Rapid');
      await p.fill('#fp-kwh','40');
      await p.waitForSelector('#fp-compare .fp-delta');
    }],
    ['fiyat-gecmis','#fp-history .fp-change',async p=>{
      await p.click('#fp-follow');
      await p.waitForSelector('#fp-follow[aria-pressed=true]');
    }],
    ['fiyat-paylasim','.fp-site #fp-a',async p=>{
      await p.click('#fp-share');
      await p.waitForFunction(()=>!!window.shotLink);
      const hash=new URL(await p.evaluate(()=>window.shotLink)).hash;
      for(const path of ['/tariffs.json','/data/fiyat.json','/store-kit/app-flags.json'])
        await p.route(host+path,r=>r.fulfill({json:files[path]}));
      await p.goto(host+'/fiyat/index.html'+hash,{waitUntil:'domcontentloaded'});
      await p.waitForSelector('.fp-site .fp-delta');
      assert.equal(await p.inputValue('#fp-kwh'),'40');
    }]
  ]},
  {steps:[
    ['tercih-filtreler','#pref-kw',async p=>{
      await p.click('#pref-map .pref-open');
      await p.fill('#pref-kw','150');
      await p.fill('#pref-dc','4');
      await p.check('#pref-ops input[value="Rapid"]');
    }],
    ['tercih-harita','#pref-map.pref-active .pref-open',async p=>{
      await p.click('#pref-save');
      await p.waitForSelector('#pref-dialog',{state:'detached'});
      await p.waitForSelector('.ev-near [data-kind=nearest]');
    }],
    ['tercih-liste','#pref-list.pref-active',async p=>{
      for(const size of ['half','full']){
        await p.click('.ev-grip');
        await p.waitForSelector('.ev-near[data-size='+size+']:not([data-motion])');
      }
      await p.waitForSelector('#st-list .st-row[data-i="0"]');
      assert.equal(await p.locator('#st-list .st-row[data-i="1"]').count(),0);
    }]
  ]},
  {steps:[
    ['varis-hedef','#rt-target',async p=>{
      await route(p,31.4);
      await p.selectOption('#rt-target','45');
      await p.waitForSelector('#rt-plus');
    }],
    ['varis-durak','#rt-plus',async p=>assert.equal(await p.inputValue('#rt-target'),'45')],
    ['varis-uyari','#rt-target-note:not(:empty)',async p=>{
      await p.selectOption('#rt-target','80');
      assert.equal(await p.locator('#rt-kiyas,#rt-plus').count(),0);
    }]
  ]},
  {plus:true,steps:[
    ['defter-kayit','#defter-estimate',async p=>{
      await startCharge(p);
      const now=await p.evaluate(()=>Date.now());
      await p.clock.setFixedTime(new Date(now+600000));
      await p.click('#si-chg-stop');
      await p.click('#si-chg-clr');
      await p.fill('#defter-kwh','22,5');
      await p.fill('#defter-cost','360');
      await p.fill('#defter-km','125');
    }],
    ['defter-aylik','#defter-period',async p=>{
      await p.click('#defter-save');
      await p.waitForSelector('.df-total');
      assert.equal(await p.locator('.df-row').count(),4);
    }],
    ['defter-yillik','.df-chart',async p=>{
      await p.click('#defter-annual');
      assert.equal(await p.inputValue('#defter-period'),'2026');
    }]
  ]},
  {steps:[
    ['bosalinca-istasyon','#si-bosalinca[aria-pressed=false]',async p=>{
      await follow(p);
      await p.evaluate(()=>evpBack());
      await p.waitForSelector('#fiyat-dialog',{state:'detached'});
      await view(p,'locations');
      await p.evaluate(()=>shots.station());
    }],
    ['bosalinca-takip','#si-bosalinca[aria-pressed=true]',p=>p.click('#si-bosalinca')],
    ['tarifem-istasyon','#tarifem-dialog .tm-source',async p=>{
      await p.click('#si-tarifem');
      await p.waitForSelector('#tarifem-base');
      assert.ok(await p.inputValue('#tarifem-base'));
    }],
    ['bosalinca-bildirimler','#push-list',async p=>{
      await p.evaluate(()=>evpBack());
      await p.waitForSelector('#tarifem-dialog',{state:'detached'});
      await p.waitForSelector('#site[open] #si-bosalinca[aria-pressed=true]');
      await p.click('#site-x');
      await view(p,'mycar');
      await p.click('#mc-push');
      await p.waitForSelector('#push-list [data-px^=av_]');
      await p.waitForSelector('#push-list [data-px^=pr_]');
    }]
  ]},
  {plus:true,steps:[
    ['tarifem-hesap','#tarifem-answer strong',async p=>{
      await tools(p,'tarifem');
      for(const [id,value] of Object.entries({base:'16',kwh:'120',fee:'180',rate:'7,5'}))
        await p.fill('#tarifem-'+id,value);
      await p.click('#tarifem-calculate');
    }],
    ['tarifem-kartlar','.tm-card',async p=>{
      await p.click('#tarifem-cards');
      await p.waitForSelector('.tm-card');
      for(const box of await p.locator('.tm-card input').all()) await box.check();
    }],
    ['tarifem-karsilastirma','#tarifem-results .tm-result',async p=>{
      await p.click('#tarifem-compare');
      await p.waitForSelector('.tm-month');
      assert.equal(await p.locator('.tm-result').count(),3);
    }]
  ]},
  {steps:[
    ['kiyas-onizleme','#rt-kiyas .rt-ways',async p=>{
      await route(p);
      await p.waitForSelector('#rt-plus');
      assert.equal(await p.locator('#rt-kiyas .rt-ways>div').count(),2);
    }],
    ['kiyas-hizli','#rt-kiyas [data-plan=fast][aria-pressed=true]',async p=>{
      await p.click('#rt-plus');
      await p.click('#plus-go'); // check-browser's fake purchase
      await p.waitForSelector('#plus[open]',{state:'hidden'});
    }],
    ['kiyas-ekonomik','#rt-kiyas [data-plan=cheap][aria-pressed=true]',async p=>{
      await p.click('#rt-kiyas [data-plan=cheap]');
      await p.waitForFunction(()=>fixture.plan.charges?.stops[0]?.o[2]==='Eco');
    }],
    ['kiyas-tarifem','#rt-card-op',async p=>{
      await p.selectOption('#rt-card','Yol kartım');
      await p.selectOption('#rt-card-op','eco');
      assert.equal(await p.inputValue('#rt-card-op'),'eco');
    }],
    ['kiyas-durak','#rt .ev-suggestion > button',async p=>{
      await p.waitForSelector('#rt .ev-suggestion');
    }],
    ['kiyas-onay','#rt .ev-line [data-at] .ev-transition',async p=>{
      await p.click('#rt .ev-suggestion > button');
      await p.waitForFunction(()=>fixture.plan?.wx && fixture.plan.charges?.left>=10);
      assert.equal(await p.evaluate(()=>fixture.plan.charges.stops[0].o[2]),'Eco');
    }]
  ]},
  {plus:true,steps:[
    ['birlikte-rota','#rt-ways [data-i="0"]',async(p,net)=>{
      await startCharge(p);
      await p.click('#site-x');
      net.routeReply=points=>{
        const reply=response(points),second=structuredClone(reply.routes[0]);
        for(const xy of second.geometry.coordinates) xy[1]+=.1*Math.sin(Math.PI*(xy[0]-29)/4.5);
        for(const step of second.legs[0].steps) step.duration*=1.1;
        reply.routes.push(second);
        return reply;
      };
      await p.evaluate(()=>shots.route(33.5));
      await p.waitForFunction(()=>fixture.plan?.wx && fixture.plan.alts?.length===2);
      await p.waitForSelector('#rt-kiyas [data-plan=cheap]');
      await p.waitForSelector('#chg-b');
    }],
    ['birlikte-filtre','#pref-route.pref-active',async p=>{
      await p.selectOption('#rt-target','15');
      await p.click('#pref-route .pref-open');
      await p.fill('#pref-kw','100');
      await p.click('#pref-save');
      await p.waitForSelector('#pref-dialog',{state:'detached'});
      assert.equal(await p.locator('#rt-kiyas [data-plan=cheap]').count(),0);
      assert.equal(await p.inputValue('#rt-target'),'15');
    }],
    ['birlikte-plan','#rt-kiyas .rt-ways',async p=>{
      await p.click('#pref-route .pref-clear');
      await p.waitForSelector('#rt-kiyas [data-plan=cheap]');
      assert.equal(await p.inputValue('#rt-target'),'15');
    }]
  ]},
  {extra:additions,steps:[
    ['radar-liste',radar+' summary',async p=>{
      await p.clock.setFixedTime(new Date('2027-03-05T05:00:00Z'));
      await route(p);
      await p.click('#rt .ev-fast-key');
      assert.match(await p.innerText(radar+' summary'),/Tahmin · Sıra riski/);
    }],
    ['radar-tahmin',radar+'[open]',async p=>{
      await p.click(radar+' summary');
      await p.waitForSelector(radar+' .rt-backup');
      assert.match(await p.innerText(radar),/Ramazan Bayramı[\s\S]*Önerilen çıkış[\s\S]*Çınar Parkı/);
    }]
  ]},
  {extra:additions,steps:[
    ['siterapor-giris','#siterapor-form',async p=>{
      await tools(p,'siterapor');
      for(const [id,value] of Object.entries({flats:40,cars:12,capacity:'60',night:'33,5',rate:3}))
        await p.fill('#siterapor-'+id,String(value));
    }],
    ['siterapor-sonuc','#siterapor-preview .sr-results',async p=>{
      await p.click('#siterapor-calculate');
      assert.match(await p.textContent('#siterapor-preview'),/elektrikçi doğrulamalı.*Kalan toplam güç4,5 kW/);
    }],
    ['siterapor-izinler','#siterapor-preview .cm-chk',async p=>{
      await p.locator('#siterapor-preview input[type=checkbox]').first().check();
      assert.equal(await p.locator('#siterapor-preview .cm-chk').count(),4);
    }]
  ]}
];

// Work in CSS pixels. Clip visibility to the scrollable ancestors, but measure
// the entire touch target. An open sheet can itself cover another open sheet.
function inspect(target){
  const scope=target.closest('dialog[open]') || document.body;
  const rect=e=>e.getBoundingClientRect();
  const name=e=>e.id || [e.localName,e.className,e.getAttribute('aria-label')||e.innerText].join(' ').trim().slice(0,72);
  const frame={left:0,top:0,right:innerWidth,bottom:innerHeight};
  const intersect=(a,b)=>({left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),
    top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)});
  const area=r=>r.right>r.left && r.bottom>r.top;
  const middle=r=>[(r.left+r.right)/2,(r.top+r.bottom)/2];
  const tabs=document.querySelector('nav.tabs'),bar=document.querySelector('#chg:not([hidden])');
  const content={...frame,top:bar?rect(bar).bottom:0,bottom:tabs?.offsetHeight?rect(tabs).top:innerHeight};
  function clipped(e){
    let q=intersect(rect(e),scope===document.body && e.closest('main')?content:frame);
    for(let a=e.parentElement;a && a!==document.body && area(q);a=a.parentElement){
      const style=getComputedStyle(a);
      if(style.opacity==='0') return null;
      if(style.overflowX!=='visible'||style.overflowY!=='visible') q=intersect(q,rect(a));
      if(a===scope) break;
    }
    return area(q)?q:null;
  }
  const focus=clipped(target);
  if(!focus || !target.contains(document.elementFromPoint(...middle(focus))))
    throw Error(name(target)+' görünmüyor veya üstü kapalı');
  const small=[],overlap=[],overflow=new Set(),targets=[];
  const controls='button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=switch],[role=link]';
  if(document.documentElement.scrollWidth>innerWidth+1) overflow.add('sayfa');
  for(const node of [scope,...scope.querySelectorAll('*')]){
    if(!(node instanceof HTMLElement) || !node.getClientRects().length ||
        node.closest('[hidden],[inert],.sr,.vh,.view:not(.on)')) continue;
    const style=getComputedStyle(node);
    if(style.visibility!=='visible' || style.opacity==='0') continue;
    const box=clipped(node);
    if(!box) continue;
    const r=rect(node);
    if(node.matches('#push-list .fav-x,.fp-site header a')){
      const range=document.createRange();
      range.selectNodeContents(node);
      if(range.getClientRects().length!==1) overflow.add(name(node)+' iki satıra bölündü');
    }
    if(!node.closest('.mapbox,.ev-rail,.sights,.chips,.thumbs') && !node.matches('select,input,textarea') &&
       style.textOverflow!=='ellipsis' && (r.left< -1 || r.right>innerWidth+1 ||
         node.clientWidth && node.scrollWidth>node.clientWidth+1)) overflow.add(name(node));
    if(!node.matches(controls) || node.matches(':disabled') || style.pointerEvents==='none') continue;
    const hit=node.matches('input[type=checkbox],input[type=radio]') && node.closest('label') || node;
    const q=hit===node?box:clipped(hit);
    if(!q) continue;
    const top=document.elementFromPoint(...middle(q));
    if(!hit.contains(top)){
      const covering=top?.closest(controls);
      if(covering && !covering.contains(hit) && !hit.matches('.maplibregl-marker') &&
         document.elementsFromPoint(...middle(q)).includes(hit))
        overlap.push(name(node)+' / '+name(covering));
      continue;
    }
    const {width,height}=rect(hit);
    if(width<44 || height<44) small.push(name(node)+' '+width.toFixed(1)+'×'+height.toFixed(1));
    for(const [other,bounds] of targets){
      if(hit.contains(other) || other.contains(hit)) continue;
      const shared=intersect(q,bounds);
      if(shared.right-shared.left<=1 || shared.bottom-shared.top<=1) continue;
      const stack=document.elementsFromPoint(...middle(shared));
      if(stack.includes(other) && stack.includes(hit)) overlap.push(name(other)+' / '+name(hit));
    }
    targets.push([hit,q]);
  }
  if(target.closest('#rt')){
    const scroll=document.querySelector('#rt .ev-plan-scroll');
    if(scroll.clientHeight<(innerHeight<=690?200:260)) overlap.push('rota için ayrılan alan '+scroll.clientHeight+' px');
    const go=document.querySelector('#rt-go'),b=rect(go);
    if(b.bottom>content.bottom+1 || b.top<content.top-1 || !go.contains(document.elementFromPoint(...middle(b))))
      overlap.push('rt-go görünmüyor veya üstü kapalı');
  }
  return {overflow:[...overflow],small,overlap};
}

async function capture(page,selector){
  const target=page.locator(selector).first();
  await target.waitFor({state:'visible'});
  await page.waitForFunction(()=>!window.fixture?.map?.isMoving());
  await target.evaluate(async el=>{
    await document.fonts.ready;
    document.activeElement?.blur();
    if(el.closest('dialog,.ev-plan-scroll,#pricing'))
      el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  });
  const metrics=await target.evaluate(inspect);
  const png=await page.screenshot({animations:'disabled',fullPage:false,timeout:7000});
  assert.equal(png.length>0,true);
  return {metrics,png};
}

const jobs=variants.flatMap(variant=>flows.map(flow=>({...variant,plus:!!flow.plus,extra:flow.extra,
  steps:flow.steps.map(([name,selector,run])=>({file:variant.folder+'/'+name+'.png',selector,run}))
})));
const all=jobs.flatMap(job=>job.steps);
const results=new Map();
function record(file,metrics,error,errors=[]){
  const message=error?.message?.split('\n')[0].slice(0,240);
  const row={file,acildi:!!metrics,yatayTasma:metrics?.overflow.length??null,
    kucukHedef:metrics?.small.length??null,cakisma:metrics?.overlap.length??null,
    ...metrics,hata:message,konsol:errors.map(e=>e.slice(0,300))};
  results.set(file,row);
  const status=metrics?'açıldı':'açılamadı';
  console.log(file,status,'| yatay taşma',row.yatayTasma??'ölçülemedi',
    '| 44 px altı',row.kucukHedef??'—','| çakışma',row.cakisma??'—',message||'');
  if(!metrics || row.yatayTasma || row.kucukHedef || row.cakisma || errors.length) process.exitCode=1;
}
function finish(error){
  for(const {file} of all) if(!results.has(file)) record(file,null,error);
  const rows=[...results.values()];
  writeFileSync(join(output,'rapor.json'),JSON.stringify(rows,null,2)+'\n');
  console.log(rows.filter(r=>r.acildi).length+'/'+all.length,'ekran açıldı ·',output);
}
async function runFlow(browser,{size,theme,folder,plus,extra,steps}){
  let app;
  try{
    await mkdir(join(output,folder),{recursive:true});
    app=await deadline(open(browser,{size,theme,tiles:false,store:'ok',build:build(plus,extra)}),32000);
    const {page,net,errors}=app;
    await page.waitForFunction(on=>fixture.plusState.ready && fixture.plusState.on===on,plus);
    assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,getComputedStyle(document.documentElement).colorScheme]),
      [...size,theme==='gece'?'dark':'light']);
    for(const {file,selector,run} of steps){
      try{
        await deadline(run(page,net),20000);
        const {metrics,png}=await deadline(capture(page,selector),16000);
        await writeFile(join(output,file),png);
        record(file,metrics,null,errors.splice(0));
      }catch(e){record(file,null,e,errors.splice(0));}
    }
  }catch(e){
    for(const {file} of steps) if(!results.has(file)) record(file,null,e,app?.errors.splice(0));
  }finally{
    if(app) await deadline(app.context.close(),5000).catch(e=>{console.error(e.message);process.exitCode=1;});
  }
}
async function main(){
  await mkdir(output,{recursive:true});
  let browser,failure;
  const watchdog=setTimeout(()=>{finish(Error('Toplam süre aşıldı'));process.exit(1);},420000);
  try{
    browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
      args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
        '--disable-features=MediaRouter','--enable-unsafe-swiftshader',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    for(const job of jobs) await runFlow(browser,job);
  }catch(e){
    failure=e;
    process.exitCode=1;
  }finally{
    if(browser) await deadline(browser.close(),8000).catch(e=>{console.error(e.message);process.exitCode=1;});
    finish(failure);
    watchdog.unref();
  }
}

function check(){
  const store={getItem:k=>JSON.stringify(storage[k])};
  assert.equal(readBook(store).length,9);
  assert.equal(readCards(store).length,2);
  assert.equal(networks(files['/tariffs.json'],files['/data/fiyat.json'],'tr',Date.parse('2026-12-22'))[0].dc.rows.length,2);
  assert.equal(new Set(all.map(s=>s.file)).size,all.length);
  for(const {folder} of variants) for(const key of Object.keys({...features,...additions}))
    assert.ok(all.some(s=>s.file.startsWith(folder+'/'+key+'-')),key);
  for(const [plus,extra] of [[false],[true],[false,additions]]){
    const html=build(plus,extra)(flags);
    for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
  }
  console.log('Örnekler ve uygulama kodu geçerli ·',all.length,'görüntü ·',output);
}
if(process.argv.includes('--kontrol')) check();
else await main();

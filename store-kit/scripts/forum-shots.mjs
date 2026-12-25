// node store-kit/scripts/forum-shots.mjs
// check-browser intercepts every request, blocks service workers and sockets,
// serves local files in memory and mocks even the map (tiles:false).
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const browsers=fileURLToPath(new URL('../../../pw-browsers/',import.meta.url));
if (existsSync(browsers)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= browsers;
const {run,open,deadline,report}=await import('./check-browser.mjs');
const out=new URL('../../../cikti/ekran/',import.meta.url);
await mkdir(out,{recursive:true});
const now=Date.parse('2026-12-22T10:00:00Z')/60000;
const posts=[
  ['Kışın uzun yolda menziliniz ne kadar düşüyor?', 'Ankara’dan Bolu’ya giderken hava sıfırın altındaydı. Isıtma açıkken tüketimim 22 kWh/100 km oldu. Sizde durum nasıl?',2,'Deniz','BMW i5 eDrive40'],
  ['İzmir yolunda mola önerisi', 'Bursa’dan sonra hem şarj edip hem kahvaltı edebileceğimiz bir durak arıyoruz.',3,'Yolcu','Togg T10X'],
  ['Evde şarj saatini nasıl seçiyorsunuz?', 'Şarjı gece başlatmak için araçtaki zamanlayıcıyı mı kullanıyorsunuz?',1,'Ekin','']
].map(([title,x,section,nick,car],i)=>({title,x,section,nick,car,id:11+i,pid:'sample0000'+i,s:'ok',t:now-27-91*i,replies:i?0:2,votes:7-i*2}));
const replies=[
  {id:22,pid:'sample00004',nick:'Mavi',t:now-6,x:'Benzer bir tüketim gördüm. Dönüşte hava ısınınca 18’e indi.',s:'ok'},
  {id:21,pid:'sample00005',nick:'Ada',t:now-15,x:'Kalkış saatini ayarlayıp araç prize bağlıyken kabini ısıtıyorum.',s:'ok'}
];
const account={n:'Kuzey',r:1,pid:'sample00009',ban:0,b:[]};
async function mock(route){
  const req=route.request(), url=new URL(req.url()), id=+url.searchParams.get('id');
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'Authorization, Content-Type','access-control-allow-methods':'GET, POST, DELETE'};
  if (req.method()==='OPTIONS') return route.fulfill({headers,status:204});
  const json=data=>route.fulfill({headers,json:data});
  if (url.pathname==='/c/forum' && req.method()==='GET'){
    const section=+url.searchParams.get('section'), car=url.searchParams.get('car');
    return json({now,next:0,topic:posts.find(p=>p.id===id),rows:id ? replies : posts.filter(p=>(!section||p.section===section)&&(!car||p.car===car))});
  }
  if (url.pathname==='/c/me') return json(account);
  if (url.pathname==='/c/n') return json({k:{[url.searchParams.get('i').split(',')[0]]:2},r:{}});
  if (url.pathname==='/c/useful') return json({votes:req.postDataJSON().off?7:8});
  if (url.pathname==='/c/c') return json({now,c:replies.map(p=>[p.id,0,p.pid,p.nick,p.x,p.t,0,p.s,''])});
  return route.fulfill({headers,status:204});
}
function measure(){
  const dialog=document.querySelector('dialog[open]');
  const areas=dialog?[dialog]:[document.querySelector('#community'),document.querySelector('nav.tabs')];
  const small=[];
  let overflow=Math.max(0,document.documentElement.scrollWidth-innerWidth);
  for(const area of areas){
    for(const node of [area,...area.querySelectorAll('.wrap,.cm-list,.cm-comp,.cm-card,#fo-list')]){
      overflow=Math.max(overflow,node.scrollWidth-node.clientWidth);
    }
    for(const e of area.querySelectorAll('button,a[href],input,select,textarea,summary,[role="button"]')){
      if(!e.getClientRects().length || getComputedStyle(e).visibility==='hidden') continue;
      const target=e.closest('label')||e, r=target.getBoundingClientRect();
      if (r.width<43.99 || r.height<43.99) small.push([e.id||e.className||e.tagName,r.width,r.height]);
      if (!e.closest('#fo-filters')) overflow=Math.max(overflow,Math.round(r.right-innerWidth),Math.round(-r.left));
    }
  }
  return {overflow,small};
}
const names=['haberler','forum','konu','bildirme','konu-ac'];
const cases=[];
for(const size of [[390,844],[360,640]]) for(const theme of ['gece','gun']) cases.push({size,theme,prefix:size.join('x')+'-'+theme});
const done=new Set();
function failed(key,error){
  if(done.has(key)) return;
  done.add(key);
  report(key,false,'açılamadı','yatay taşma ve 44 px altı hedef sayısı ölçülemedi. '+error);
}
async function capture(browser,config){
  const {prefix}=config;
  let context;
  try{
    const session=await open(browser,{...config,tiles:false});
    context=session.context;
    const p=session.page, first=s=>p.locator(s).first(), click=s=>first(s).click();
    await p.route('https://evpark-community.vardan.systems/**',mock);
    await p.evaluate(data=>localStorage.setItem('evpark-cm-s',JSON.stringify(data)),{...account,p:'apple',s:'A'.repeat(43)});
    await p.reload({waitUntil:'domcontentloaded',timeout:12000});
    await p.waitForFunction(()=>window.fixture?.ready(false));
    await p.evaluate(()=>fixture.view('community'));
    const close=async()=>{
      if (await first('#cm-dlg[open]').count()) await click('#cm-dlg [data-a=x]');
      await first('#cm-dlg[open]').waitFor({state:'detached'});
    };
    for(const name of names){
      const key=prefix+'-'+name;
      try{
        await deadline((async()=>{
          if(name==='haberler') await first('#cm-feed .cm-card .ev-react').waitFor();
          else {
            if(name!=='bildirme') await close();
            if(await first('#cm-forum').isHidden()) await click('#cm-forum-tab');
            await first('.fo-card').waitFor();
            if(name==='konu' || name==='bildirme'){
              if(!await first('#cm-dlg[open]').count()) await click('.fo-card');
              await first('#cm-list [data-a=vote]').waitFor();
              if(name==='bildirme'){
                await click('#cm-list [data-a=rep]');
                await first('#cm-list [data-a=rep-k]').waitFor();
              }
            } else if(name==='konu-ac'){
              await click('#fo-new');
              await first('#fo-title').fill('Şarj için hangi saati tercih ediyorsunuz?');
              await first('#fo-body').fill('Gece tarifesinden yararlanmak için aracın zamanlayıcısını nasıl ayarlıyorsunuz?');
              await first('#fo-body').blur();
            }
          }
          await p.evaluate(()=>document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))));
          const {overflow,small}=await p.evaluate(measure);
          await p.screenshot({path:fileURLToPath(new URL(key+'.png',out)),animations:'disabled',timeout:6000});
          done.add(key);
          report(key,!overflow&&!small.length,'açıldı','yatay taşma '+overflow+' px, 44 px altı hedef '+small.length+' '+JSON.stringify(small));
        })(),16000);
      } catch(e){ failed(key,e.message.slice(0,250)); }
    }
  } catch(e){ for(const n of names) failed(prefix+'-'+n,e.message.slice(0,250)); }
  finally { if(context) await deadline(context.close(),6000); }
}
const timer=setTimeout(()=>{for(const c of cases) for(const n of names) failed(c.prefix+'-'+n,'Zaman aşımı'); process.exit(1);},300000);
await run(async browser=>{for(const config of cases) await capture(browser,config);});
for(const c of cases) for(const n of names) failed(c.prefix+'-'+n,'Tarayıcı açılamadı');
clearTimeout(timer);

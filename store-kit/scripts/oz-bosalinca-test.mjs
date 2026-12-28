// node store-kit/scripts/oz-bosalinca-test.mjs
// check-browser serves http://127.0.0.1:8127 in memory. No service workers,
// WebSockets, tile passthrough, purchases or live network requests.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {appHtml} from './app-html.mjs';
import {open,deadline,report} from './check-browser.mjs';
import './oz-bosalinca-core-test.mjs';

const button='#si-bosalinca', note=button+'-note', msg=button+'-msg';
const mock=`<script>
{
  const m=window.mockAv={listeners:{},permission:'prompt',asks:0,on:[],off:[],calls:[],feeds:{},fail:false,offline:false};
  const fetchLocal=window.fetch.bind(window);
  window.fetch=async (url,opts)=>{
    if (url==='https://evpark-push.vardan.systems/sub'){
      m.calls.push(JSON.parse(opts.body));
      return new Response(null,{status:m.fail?503:204});
    }
    for (const c of ['fr','nl']) if (String(url).startsWith('https://raw.githubusercontent.com/ugurbilgic06/Evpark-si/live/'+c+'.json?'))
      return new Response(JSON.stringify(m.feeds[c] || {}),{headers:{'Content-Type':'application/json'}});
    return fetchLocal(url,opts);
  };
  Capacitor.Plugins.FirebaseMessaging={
    addListener(k,f){m.listeners[k]=f;}, checkPermissions:async()=>({receive:m.permission}),
    requestPermissions:async()=>{m.asks++;return {receive:'denied'};},
    isAvailable:async()=>({isAvailable:true}), createChannel:async()=>{},
    register:async()=>{m.listeners.registered({});},unregister:async()=>{},
    subscribeToTopic:async o=>{m.on.push(o.topic);},
    unsubscribeFromTopic:async o=>{if(m.offline)throw Error('offline');m.off.push(o.topic);}
  };
}
</script>`;
const hook=`
window.avTest={
  list:pushDlg,
  async show(c,mode){
    const pin=c==='nl'?[52.37,4.89]:[48.85653,2.35271];
    const name=c==='nl'?'Markt':'Gare <b>Est</b>';
    const row=[...pin,22,2,0,name,0,22], now=Date.now();
    ST[c]={src:'Test',d:new Date(now).toISOString(),ops:['Test'],n:2,s:[[pin[0]-.01,pin[1],22,2,0,'Autre',0,22],row]};
    const counts={busy:[0,2,0,0],free:[1,1,0,0],fault:[0,0,2,0],unknown:[0,0,0,2],partial:[0,1,0,1]};
    const p=mode==='absent'?[]:[[pin[0]+(mode==='other'?.001:0),pin[1],...(counts[mode]||counts.busy),0,0]];
    mockAv.feeds[c]={p,n:p.length,src:'Test',d:new Date(now-(mode==='old'?36:0)*60000).toISOString()};
    delete LV[c];
    await new Promise(ok=>lvGet(c,ok));
    siteOpen(1,c);
  }
};
function navStart(d)`;
const build=(bosalinca=1,push=1,plugin=true)=>(flags,source)=>appHtml({...flags,bosalinca,push},source)
  .replace('<script src="i18n.js">',()=>mock+(plugin?'':'<script>delete Capacitor.Plugins.FirebaseMessaging;</script>')+'<script src="i18n.js">')
  .replace('function navStart(d)',()=>hook);

async function show(page,c='fr',mode='busy',visible=true){
  await page.evaluate(async ([c,mode])=>{
    fixture.lockPlus();
    await avTest.show(c,mode);
  },[c,mode]);
  await page.waitForSelector('#site[open]');
  if (visible) await page.waitForSelector(button);
  else {
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    assert.equal(await page.locator(button+','+note).count(),0,c+' '+mode);
  }
}
async function layout(p){
  const issues=await p.evaluate(async()=>{
    await document.fonts.ready;
    const problems=[], dlg=document.querySelector('#site'), btn=document.querySelector('#si-bosalinca');
    for (const el of [document.documentElement,dlg,document.querySelector('#si-body'),btn,document.querySelector('#si-bosalinca-note')]){
      if (el.scrollWidth>el.clientWidth+1) problems.push(el.id||el.tagName);
    }
    const box=btn.getBoundingClientRect(), primary=dlg.querySelectorAll('.primary');
    if (box.height<43.9 || box.width<43.9 || box.left<0 || box.right>innerWidth+1) problems.push('dokunma alanı');
    if (primary.length!==1 || !primary[0].closest('.si-quick') || primary[0].getBoundingClientRect().bottom>innerHeight+1) problems.push('ana düğme');
    return problems;
  });
  assert.deepEqual(issues,[]);
  assert.match(await p.innerText(note),/15/);
  assert.equal(await p.getAttribute(button,'aria-describedby'),'si-bosalinca-note');
}
async function scenario(browser,title,options,fn){
  const {page,context,errors}=await open(browser,{build:build(),size:[360,640],...options,tiles:false});
  try {
    await deadline(fn(page),35000);
    assert.deepEqual(errors,[]);
    report(title,true,1);
  } finally { await deadline(context.close(),5000); }
}

async function checks(browser){
  for(const [name,make] of [['bayrak kapalı',build(0)],['push kapalı',build(1,0)],['Firebase yok',build(1,1,false)]]){
    await scenario(browser,name,{build:make},async p=>{
      await show(p,'fr','busy',false);
      assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('/bosalinca/'))),false);
      assert.equal(await p.evaluate(()=>mockAv.asks+mockAv.calls.length),0);
    });
  }
  await scenario(browser,'site',{kind:'site'},async p=>{
    assert.equal(new URL(p.url()).hostname,'127.0.0.1');
    assert.equal(await p.locator(button+',#mc-push').count(),0);
  });
  await scenario(browser,'FR, ücretsiz takip, izin, hatalar, tekrar açılış ve bildirime dokunma',{},async p=>{
    await show(p);
    assert.equal(await p.innerText(button),'Boşalınca haber ver');
    assert.match(await p.innerText(note),/yaklaşık 15 .*daha geç/);
    await layout(p);
    for (const mode of ['old','absent','fault','unknown','partial','other']) await show(p,'fr',mode,false);
    await show(p,'de','busy',false);
    await show(p);
    assert.equal(await p.evaluate(()=>mockAv.asks),0);
    await p.click(button);
    await p.waitForFunction(id=>document.querySelector(id).textContent.includes('kapalı'),msg);
    assert.deepEqual(await p.evaluate(()=>[mockAv.asks,mockAv.calls.length]),[1,0]);
    await p.evaluate(()=>{mockAv.permission='granted';mockAv.fail=true;});
    await p.click(button);
    await p.waitForFunction(id=>document.querySelector(id).textContent.includes('açılamadı'),msg);
    assert.equal(await p.getAttribute(button,'aria-pressed'),'false');
    assert.deepEqual(await p.evaluate(()=>mockAv.on),await p.evaluate(()=>mockAv.off));
    await p.evaluate(id=>{mockAv.fail=false;const btn=document.querySelector(id);btn.click();btn.click();},button);
    await p.waitForSelector(button+'[aria-pressed=true]');
    const topic=await p.evaluate(()=>mockAv.on.at(-1)), b=topic.slice(0,-3);
    assert.match(topic,/^av_fr_5371_[a-f0-9]{16}_tr$/);
    assert.equal(await p.evaluate(()=>mockAv.on.length),2);
    assert.deepEqual(await p.evaluate(()=>mockAv.calls.at(-1)),{s:[[b,'tr']]});
    assert.equal(await p.locator('#plus[open]').count(),0);
    assert.equal(await p.getAttribute('#si-fav','aria-pressed'),'false');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.fixture?.ready(false));
    await show(p,'fr','free');
    assert.equal(await p.getAttribute(button,'aria-pressed'),'true');
    await p.click('#site-x');
    await p.evaluate(b=>mockAv.listeners.notificationActionPerformed({notification:{data:{t:'av',b}}}),b);
    await p.waitForSelector('#site[open] '+button+'[aria-pressed=true]');
    assert.equal(await p.innerText('#si-name'),'Gare <b>Est</b>');
    await p.evaluate(()=>{mockAv.offline=true;});
    await p.click(button);
    await p.waitForFunction(id=>document.querySelector(id).textContent.includes('kapatılamadı'),msg);
    assert.equal(await p.getAttribute(button,'aria-pressed'),'true');
    await p.click('#site-x');
    await p.evaluate(()=>{mockAv.offline=false;avTest.list();});
    assert.match(await p.innerText('#push-list'),/Gare <b>Est<\/b>.*FR/);
    assert.equal(await p.locator('#push-list b b').count(),0);
    await p.click('#push-list [data-px]');
    await p.waitForSelector('#push-empty');
    assert.deepEqual(await p.evaluate(()=>mockAv.off),[topic]);
    await p.click('#push-c');
    await show(p);
    assert.equal(await p.getAttribute(button,'aria-pressed'),'false');
  });
  await scenario(browser,'NL, Android, gece, dil ve boyutlar',{theme:'gece',voicePlatform:'android'},async p=>{
    await show(p,'nl','free');
    for (const lang of 'en tr de es fr it pt nl pl ru ar ko zh ja'.split(' ')){
      await p.evaluate(l=>fixture.language(l),lang);
      await p.waitForSelector(button);
      assert.equal(await p.getAttribute('html','dir'),lang==='ar'?'rtl':'ltr');
      assert.doesNotMatch(await p.innerText(button),/undefined|NaN/);
      await layout(p);
    }
    for (const [width,height] of [[390,844],[820,1180]]){
      await p.setViewportSize({width,height});
      await layout(p);
    }
    await p.evaluate(()=>{fixture.language('nl');mockAv.permission='granted';});
    await p.click(button);
    await p.waitForSelector(button+'[aria-pressed=true]');
    const topic=await p.evaluate(()=>mockAv.on[0]);
    assert.match(topic,/^av_nl_0000_[a-f0-9]{16}_nl$/);
    await p.click(button);
    await p.waitForSelector(button+'[aria-pressed=false]');
    assert.deepEqual(await p.evaluate(()=>mockAv.off),[topic]);
  });
}
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-sync','--disable-component-update','--disable-quic',
      '--enable-unsafe-swiftshader','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),120000);
} catch(e){report('bosalinca',false,1,e.stack);process.exitCode=1;}
finally {if(browser)await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));}

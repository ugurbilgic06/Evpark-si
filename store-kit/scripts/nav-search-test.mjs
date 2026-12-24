import './nav-core-test.mjs';
import {gorev6Tests} from './gorev6-test.mjs';
import './arac-core-test.mjs';
import {carTests} from './arac-browser.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { run, deadline, report } from './check-browser.mjs';
import { designTests } from './nav-design-test.mjs';

const root = new URL('../../', import.meta.url);
const css = await readFile(new URL('store-kit/app-design.css', root), 'utf8');
// Only this in-memory copy exposes the navigation closure. No real GPS, network or purchases.
const html = (await readFile(new URL('index.html', root), 'utf8'))
  .replace('<script src="i18n.js">', '<style>' + css + '</style><script src="i18n.js">')
  .replace('function navStart(d)', `window.testNav = {
    returnTrip(response){
      const before = NV;
      try {
        const via = {n:'Ev',la:37.89,lo:32.49};
        NV = {r:navParse(response,0,via), si:0, legStart:0, along:0, v:10, step:1, via, voice:false};
        NV.along = NV.r.st[1].at;
        navStep();
        return navSnap([32.49,37.885]).at > NV.along;
      } finally { NV = before; navMsg(''); }
    },
    parallel(response, lat, lon){
      const before = NV, me = NEARME;
      try {
        const via = {n:'Mola',la:37.89,lo:32.49};
        NV = {...before, via, r:navParse(response,0,via), said:{}, step:1, si:0, along:0};
        this.fix(lat);
        this.fix(lat,1000,lon);
        return {via:NV.via?.n, arrived:NV.arrived, msg:$('nav-msg').textContent, along:NV.along};
      } finally { NV = before; NEARME = me; navMsg(''); navShow(); }
    },
    start(){ lang = 'tr';
      RT = {la:37.90, lo:32.49, n:'Son', me:[37.88,32.49]};
      rtMk = {point:[RT.lo,RT.la],setLngLat(point){ this.point=point; return this; },remove(){}};
      navStart(RT); },
    marker(){ return rtMk?.point; },
    fix(latitude, dt=0, longitude=32.49){ navFix({coords:{latitude, longitude, accuracy:5, speed:10, heading:0},
      timestamp:Date.now()+20000+dt}); },
    state(){ return NV; }
  }; function navStart(d)`);
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/') return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(html);
  if (/^\/(i18n\.js|vendor\/[\w.-]+|fonts\/[\w.-]+)$/.test(path)) {
    try {
      const data = await readFile(new URL(path.slice(1), root));
      return res.writeHead(200, {'Content-Type':path.endsWith('.js') ? 'text/javascript' : 'text/css'}).end(data);
    } catch {}
  }
  res.writeHead(404).end();
});
const origin = [32.49,37.88], stop = [32.49,37.89], end = [32.49,37.90], other = [32.49,37.91];
function response(points) {
  const coordinates = [points[0]];
  const legs = points.slice(1).map((to,i) => {
    const from = points[i], distance = Math.abs(to[1]-from[1])*111195;
    const steps = [{distance, duration:100, maneuver:{type:'depart', location:from}}];
    if (i===1) {
      const mid = [from[0], (from[1]+to[1])/2];
      coordinates.push(mid);
      steps[0].distance /= 2;
      steps[0].duration /= 2;
      steps.push({distance:distance/2, duration:50, name:'Yol', maneuver:{type:'turn',modifier:'right',location:mid}});
    }
    coordinates.push(to);
    steps.push({distance:0, duration:0, maneuver:{type:'arrive', location:to}});
    return {distance, steps};
  });
  return {routes:[{geometry:{type:'LineString', coordinates}, legs, distance:legs.reduce((a,l)=>a+l.distance,0)}]};
}

// Exercise dynamic card states without changing real charge or parking data.
async function checkContrast(page) {
  const ratios = await page.evaluate(() => {
    const fixture = document.createElement('div');
    fixture.className = 'card';
    fixture.innerHTML = '<div class="bl"><span class="ok"><b></b></span><span class="warn"><b></b></span><span class="bad"><b></b></span></div>' +
      '<div class="hx-tags"><i class="ok"></i></div><p class="fmc-left late"></p><button class="btn go"></button><div class="chg on"></div>';
    document.body.appendChild(fixture);
    const rgb = value => value.match(/[0-9.]+/g).map(Number);
    const luminance = channels => [0.2126,0.7152,0.0722].reduce((sum,weight,i)=>{
      const c=channels[i]/255;
      return sum + weight * (c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
    },0.05);
    const ratios = {};
    for (const selector of ['#nav-i','#nav-d','#nav-r','#nav-then','#nav-msg','#nav-cam','#nav-eta','#nav-rem','#nav-3d','#nav-x',
      '.hx-tags i.ok','.bl .ok b','.bl .warn b','.bl .bad b','.fmc-left.late','.btn.go','.chg.on']) {
      const el = (selector.startsWith('#') ? document : fixture).querySelector(selector);
      const style = getComputedStyle(el);
      let parent = el;
      while (getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)') parent = parent.parentElement;
      const bg = rgb(getComputedStyle(parent).backgroundColor);
      const fg = rgb(style.color).map((v,i)=>v*style.opacity + bg[i]*(1-style.opacity));
      const r = luminance(fg)/luminance(bg);
      ratios[selector] = Math.max(r,1/r);
    }
    fixture.remove();
    return ratios;
  });
  for (const [label,ratio] of Object.entries(ratios)) assert.ok(ratio>=4.5, label+' '+ratio.toFixed(2));
}

async function drive(browser, kind) {
  const page = await browser.newPage({viewport:{width:375,height:720}, colorScheme:'dark', serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  const errors = [], requests = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await page.addInitScript(navk => {
    localStorage.setItem('evpark-onb','1');
    localStorage.setItem('evpark-lang','tr');
    localStorage.setItem('evpark-favs',JSON.stringify([{n:'Ev',la:37.91,lo:32.49}]));
    window.EVP_FLAGS = {nav:1, car:1, live:1, navk};
    window.events = {free:0, handoffs:[], speech:[], live:[], ended:0};
    const plugins = {
      EvparkCar:{state:async()=>({}),addListener(_,fn){ window.carEvent=fn; },navigate:async o=>{
        if (!o.stop && !o.edit) events.free++;
        events.handoffs.push(o); return {guiding:false};
      }},
      EvparkLive:{show:async o=>events.live.push(o),end:async()=>events.ended++},
      TextToSpeech:{speak:async o=>events.speech.push(o.text),stop:async()=>{}}
    };
    window.Capacitor = {isNativePlatform:()=>true,getPlatform:()=>'ios',isPluginAvailable:k=>!!plugins[k],Plugins:plugins};
    Object.defineProperty(navigator,'geolocation',{value:{watchPosition:()=>1,clearWatch(){},getCurrentPosition(){}}});
  },kind);
  let retried = false, fail = false, farStop = false;
  await page.context().routeWebSocket('**/*',socket=>socket.close());
  await page.context().route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:'+server.address().port) return route.continue();
    const headers = {'access-control-allow-origin':'*'};
    if (url.pathname === '/stations/tr.json') return route.fulfill({headers,json:{
      n:1, d:'2026-12-20', src:'Fixture', ops:['Volt'], s:[[37.88,32.49,100,1,0,'Volt']]
    }});
    if (url.hostname === 'photon.komoot.io') {
      const name = url.searchParams.get('q');
      return route.fulfill({headers,json:{features:[{properties:{name,city:'Konya'},geometry:{coordinates:name==='Yeni'?other:stop}}]}});
    }
    if (url.hostname !== 'route.vardan.systems') return route.abort();
    const locations = JSON.parse(url.searchParams.get('json'))?.locations;
    const points = locations ? locations.map(p=>[p.lon,p.lat]) : url.pathname.split('/').pop().split(';').map(x=>x.split(',').map(Number));
    requests.push({points,locations,bearings:url.searchParams.get('bearings')});
    if (locations?.length === 3 && !retried) {
      retried = true;
      return route.fulfill({headers,status:400,json:{code:'NoRoute'}});
    }
    if (fail) return route.fulfill({headers,status:503,json:{}});
    return route.fulfill({headers,json:response(farStop ? [points[0], [32.49,37.896], points[2]] : points)});
  });
  await page.clock.install();
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34,left:16,right:16}});
  await page.evaluate(()=>testNav.start());
  const ready = () => page.waitForFunction(()=>testNav.state()?.r && !testNav.state().busy);
  await ready();
  await page.evaluate(()=>{ testNav.fix(37.88); testNav.fix(37.88,1000); });
  await checkContrast(page);
  assert.ok(await page.evaluate(r=>testNav.returnTrip(r),response([origin,stop,origin])), 'return along the same road');
  // After the stop, cross 300 m east and double back on a parallel road.
  const lon = stop[0] + 300/(111195*Math.cos(stop[1]*Math.PI/180)), lat = stop[1] - 340/111195;
  const parallel = response([origin,stop,[lon,origin[1]]]);
  const r = parallel.routes[0], leg = r.legs[1];
  r.geometry.coordinates[2] = leg.steps[1].maneuver.location = [lon,stop[1]];
  leg.steps[0].distance = 300;
  leg.steps[1].distance = r.legs[0].distance;
  leg.distance = 300 + leg.steps[1].distance;
  r.distance = r.legs[0].distance + leg.distance;
  const early = await page.evaluate(args=>testNav.parallel(...args),[parallel,lat,lon]);
  assert.equal(early.via,'Mola');
  assert.ok(!early.arrived && early.msg!=='Durağa vardınız' && r.legs[0].distance-early.along>330);
  assert.ok(await page.evaluate(()=>!events.speech.includes('Durağa vardınız')));
  await page.click('#nav-search');
  for (const text of ['Ev','Son','Volt']) await page.locator('#nav-results button').filter({hasText:text}).first().waitFor();
  await page.click('#nav-cancel');
  async function pick(name){
    await page.click('#nav-search');
    await page.fill('#nav-q',name);
    await page.setViewportSize({width:375,height:205});
    const first = page.locator('#nav-results button').first();
    await first.waitFor();
    assert.ok((await first.innerText()).includes(name));
    const boxes = await first.evaluate(el=>{
      const v = visualViewport, rect = e => e.getBoundingClientRect().toJSON();
      return {input:rect(document.querySelector('#nav-q')), result:rect(el), list:rect(el.parentElement),
        view:{top:v.offsetTop,left:v.offsetLeft,right:v.offsetLeft+v.width,bottom:v.offsetTop+v.height}};
    });
    const inside = (b,outer)=>b.top>=outer.top && b.bottom<=outer.bottom && b.left>=outer.left && b.right<=outer.right;
    assert.ok(boxes.input.top>=boxes.view.top+47 && boxes.list.bottom<=boxes.view.bottom-34 && inside(boxes.input,boxes.view),JSON.stringify(boxes));
    assert.ok(inside(boxes.result,boxes.list) && inside(boxes.result,boxes.view),JSON.stringify(boxes));
    await first.click();
    await page.setViewportSize({width:375,height:720});
  }
  await pick('Mola');
  await page.getByText('Durak ekle',{exact:true}).click();
  await ready();
  assert.deepEqual(requests.at(-1).points,[origin,stop,end]);
  if (kind==='valhalla') assert.ok(retried && requests.at(-1).locations.every(x=>x.radius===60));
  else assert.equal(requests.at(-1).bearings,'0,60;;');
  const hand = await page.evaluate(()=>events.handoffs.at(-1));
  assert.deepEqual(hand.v,{la:37.89,lo:32.49,n:'Mola'});
  assert.equal(JSON.parse(hand.r).routes[0].legs.length,2);
  await page.click('#nav-search');
  await page.getByText('Durağı kaldır',{exact:true}).click();
  await ready();
  assert.deepEqual(requests.at(-1).points,[origin,end]);
  await page.click('#nav-search');
  await page.getByText('Mola',{exact:true}).click();
  await page.click('#nav-add');
  await ready();
  assert.deepEqual(requests.at(-1).points,[origin,stop,end]);
  await page.evaluate(lat=>testNav.fix(lat),kind==='osrm'?37.8901:37.8899);
  assert.equal(await page.innerText('#nav-msg'),'Durağa vardınız');
  assert.equal(await page.innerText('#nav-r'),'Yol');
  assert.ok(await page.evaluate(()=>events.live.at(-1).kind==='turn' && !events.live.at(-1).first));
  await page.evaluate(()=>testNav.fix(37.8945));
  assert.equal(await page.evaluate(()=>events.speech.at(-1)),'Durağa vardınız');
  await page.clock.fastForward(3100);
  await page.evaluate(()=>testNav.fix(37.8946));
  assert.notEqual(await page.evaluate(()=>events.speech.at(-1)),'Durağa vardınız');
  await page.evaluate(()=>testNav.fix(37.896));
  assert.equal(await page.innerText('#nav-i'),'Son');
  assert.ok(await page.evaluate(()=>!testNav.state().arrived && !testNav.state().via && events.ended===0 &&
    events.speech.filter(x=>x==='Durağa vardınız').length===1));
  await page.evaluate(()=>{ for(let i=0;i<3;i++) testNav.fix(37.906); });
  await ready();
  assert.deepEqual(requests.at(-1).points,[[32.49,37.906],end]);
  await pick('Mola');
  await page.click('#nav-add');
  await ready();
  assert.deepEqual(requests.at(-1).points,[[32.49,37.906],stop,end]);
  assert.deepEqual(await page.evaluate(()=>testNav.marker()),end);
  await pick('Yeni');
  assert.ok(await page.isVisible('#nav-remove'));
  await page.getByText('Buraya git',{exact:true}).click();
  await ready();
  assert.deepEqual(requests.at(-1).points,[[32.49,37.906],other]);
  assert.equal(await page.evaluate(()=>events.handoffs.at(-1).n),'Yeni');
  assert.deepEqual(await page.evaluate(()=>testNav.marker()),other);
  assert.ok(await page.evaluate(()=>!events.handoffs.at(-1).v && !testNav.state().via));
  assert.equal(await page.evaluate(()=>events.free),1);
  assert.ok(await page.evaluate(()=>events.handoffs.slice(1).every(h=>h.edit && !h.stop && h.trip && h.trip===events.handoffs[0].trip)));
  farStop = true;
  await pick('Mola');
  await page.click('#nav-add');
  await ready();
  farStop = false;
  assert.ok(await page.evaluate(()=>!testNav.state().via && testNav.state().r.st.every(s=>s.type!=='stop')));
  assert.ok(await page.isVisible('#nav-msg'));

  fail = true;
  const dest = {la:37.93,lo:32.49,n:'Hedef'}, via = {la:37.92,lo:32.49,n:'Ara'};
  const committed = await page.evaluate(({dest,via})=>{
    carEvent({why:'edited',guiding:true,d:dest,v:via});
    const n = testNav.state();
    return [n.d,n.via,n.r,testNav.marker()];
  },{dest,via});
  assert.deepEqual(committed,[dest,via,null,[dest.lo,dest.la]]);
  await page.waitForFunction(()=>!testNav.state().busy);
  assert.deepEqual(requests.at(-1).points.slice(1),[[via.lo,via.la],[dest.lo,dest.la]]);
  await page.evaluate(()=>{ testNav.fix(37.91); });
  await page.waitForFunction(()=>!testNav.state().busy);
  assert.ok(await page.evaluate(()=>!testNav.state().arrived && !events.handoffs.some(h=>h.stop)));
  assert.deepEqual(await page.evaluate(()=>[testNav.state().d,testNav.state().via]),[dest,via]);
  await page.evaluate(()=>carEvent({guiding:false}));
  assert.equal(await page.evaluate(()=>events.live.at(-1).road),dest.n);
  fail = false;
  await page.evaluate(()=>testNav.fix(37.911,15000));
  await ready();
  assert.deepEqual(requests.at(-1).points,[[32.49,37.911],[via.lo,via.la],[dest.lo,dest.la]]);
  await page.evaluate(()=>testNav.fix(37.92,16000));
  await page.clock.fastForward(3100);
  await page.evaluate(()=>testNav.fix(37.93,20000));
  assert.ok(await page.evaluate(()=>testNav.state().arrived));
  await page.click('#nav-x');
  assert.ok(await page.isHidden('#rt'));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(kind, 'passed');
}

await run(async browser=>{
  try {
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
    await gorev6Tests(browser).catch(e=>report('görev6/tr',false,1,e.stack));
    await carTests(browser).catch(e=>report('telefon/tr araç denemesi',false,1,e.message));
    for (const kind of ['valhalla','osrm']){
      for (const test of [drive, designTests]){
        const label='sürüş/tr/'+kind+'/'+test.name;
        try { await deadline(test(browser,kind),90000); report(label,true,1); }
        catch(e){ report(label,false,1,e.stack); }
        finally { for(const c of browser.contexts()) await deadline(c.close(),5000).catch(()=>{}); }
      }
    }
  } finally {server.close();server.closeAllConnections();}
});

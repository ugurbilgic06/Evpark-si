// No live tiles or services. Each case gets a new WebView and a bounded lifetime.
import assert from 'node:assert/strict';
import {run,open,origin,stop,end,deadline,report} from './check-browser.mjs';

const second=[29.0238,41.0696], away=[29.002,41.055], ankara=[32.854,39.92];
const place=([lo,la],n)=>({lo,la,n});
const trip=(points=[],dest=end)=>({...place(dest,'Son'),me:origin.slice().reverse(),stops:points.map((p,i)=>place(p,'S'+i))});
const ready=page=>page.waitForFunction(()=>fixture.state?.r && !fixture.state.busy);
async function drive(page,points=[],dest=end){
  await page.evaluate(d=>fixture.navStart(d),trip(points,dest));
  await ready(page);
  await page.evaluate(p=>fixture.fix(p),origin);
}
async function preview(page,points=[]){
  await page.evaluate(d=>fixture.routeTo(d),trip(points));
  await page.waitForFunction(()=>fixture.plan?.alts?.length);
}
async function twice(locator){
  await locator.first().evaluate(b=>{if (b.disabled) throw Error('düğme kapalı'); b.click(); b.click();});
}
async function category(page){
  await page.click('#nav-search');
  await page.click('[data-category="2"]');
  await page.waitForSelector('#nav-results .ev-result');
}
function hold(net){
  const gate=Promise.withResolvers();
  net.onRoute=()=>{net.onRoute=null;return gate.promise;};
  return gate.resolve;
}
async function requests(net,count){
  await deadline((async()=>{
    for(let i=0;i<100 && net.routes.length<count;i++) await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(net.routes.length,count);
  })(),4000);
}
const points=net=>net.routes.at(-1)?.points;
const feature=(name,coordinates)=>({properties:{name},geometry:{coordinates}});
const size=[360,640];

await run(async browser=>{
  async function check(name,fn,options={}){
    let app;
    try{
      app=await deadline(open(browser,{size,...options}),25000);
      const detail=await deadline(fn(app),22000);
      const errors=app.errors.filter(e=>!e.includes('Failed to load resource') && !e.includes('net::ERR_'));
      assert.deepEqual(errors,[]);
      report('360x640/tr '+name,true,app.net.routes.length+' rota isteği',detail);
    }catch(e){
      report('360x640/tr '+name,false,(app?.net.routes.length||0)+' rota isteği',
        e.message+' '+JSON.stringify(points(app?.net||{routes:[]}))+' '+(app?.errors.slice(-2).join(' ')||''));
    }finally{
      if(app) await deadline(app.context.close(),4000).catch(e=>report(name+' kapatma',false,1,e.message));
    }
  }

  for (const nav of [0,1]){
    await check('karşılama / konum açıklaması '+nav,async({page})=>{
      const key='Your location sorts nearby stations by distance, on your phone. '+
        (nav?'When you draw a route or navigate in Evpark, it goes to our route server to plan the route and is not stored.':'We do not keep it.');
      const expected=await page.evaluate(k=>I18N[k][0],key);
      assert.equal(await page.textContent('#ev-location + .ev-location-info'),expected);
      assert.equal(await page.textContent('.ev-privacy .onb-p'),expected);
      assert.equal(await page.locator('#ev-hero use[href="#ev-bolt"]').count(),1);
      return expected;
    },{fresh:true,nav});
  }

  await check('karşılama / yenileme',async({page})=>{
    await page.click('[data-go="1"]');
    await page.fill('#onb-q','Tesla Model Y');
    await page.locator('#onb-res [data-car]').first().click();
    if(await page.locator('.onb-yr').count()) await page.locator('.onb-yr').first().click();
    await page.click('#ev-location');
    const choice=await page.innerText('#ev-choice');
    assert.match(choice,/Tesla Model Y/);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.fixture?.ready());
    assert.equal(await page.innerText('#ev-choice'),choice);
    assert.match(await page.innerText('#ev-location'),/✓/);
    assert.ok(await page.isVisible('#ev-start'));
    return choice+' · ✓ · Başla';
  },{fresh:true});

  await check('konum kapalı / yeniden dene ve elle başlangıç',async({page,net})=>{
    await page.evaluate(d=>fixture.routeTo({...d,me:null}),trip([stop]));
    const actions=page.locator('#rt-m button');
    await actions.first().click();
    assert.equal(await actions.count(),2);
    assert.equal(net.routes.length,0);
    await actions.last().click();
    assert.equal(await page.inputValue('#rp-b'),'Son');
    net.onPhoton=q=>[feature(q,origin)];
    await page.fill('#rp-a','Başlangıç');
    await page.click('.rp-go');
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    assert.deepEqual(points(net),[origin,stop,end]);
    return JSON.stringify(points(net));
  },{denied:true});

  await check('çevrimdışı / harita uyarısı',async({page})=>{
    await page.waitForSelector('.maplibregl-ctrl-zoom-in');
    await page.waitForSelector('#map-off');
    const result=await page.evaluate(()=>{
      const msg=document.querySelector('#map-off'),r=msg.getBoundingClientRect();
      const buttons=[...document.querySelectorAll('button,summary,[role=button]')].filter(b=>b.offsetWidth && getComputedStyle(b).visibility==='visible');
      const collisions=buttons.filter(b=>{
        const x=b.getBoundingClientRect();
        return x.left<r.right && x.right>r.left && x.top<r.bottom && x.bottom>r.top;
      }).map(b=>b.id||b.className);
      return {message:msg.innerText,buttons:buttons.length,collisions,inside:r.left>=0 && r.right<=innerWidth &&
        r.top>=0 && r.bottom<=innerHeight && msg.scrollWidth<=msg.clientWidth && msg.scrollHeight<=msg.clientHeight};
    });
    assert.ok(result.inside && result.buttons && result.message && !result.collisions.length,JSON.stringify(result));
    return JSON.stringify(result);
  },{offline:true});

  await check('durak ekleme / yanıtsız sunucu ve yeniden bağlantı',async({page,net})=>{
    await drive(page);
    const release=hold(net);
    await category(page);
    await page.locator('#nav-results .ev-yellow').first().click();
    try{
      await page.waitForSelector('#ev-retry',{timeout:15000});
      const msg=await page.innerText('#nav-msg');
      assert.equal(await page.locator('#nav-msg button').count(),2);
      assert.equal(await page.evaluate(()=>fixture.state.stops.length),0);
      release();
      await page.evaluate(()=>window.dispatchEvent(new Event('online')));
      await ready(page);
      await page.waitForSelector('#nav-msg',{state:'hidden'});
      assert.equal(await page.evaluate(()=>fixture.state.stops.length),1);
      return msg.replaceAll('\n',' ')+' → uyarı kapandı, 1 durak';
    }finally{release();}
  });

  await check('ilk aktarım / P.state ve yüklenirken açılan araç',async({page,net})=>{
    const release=hold(net);
    try{
      await page.evaluate(d=>{fixture.navStart(d);carEvent({why:'opened'});fixture.carState();},trip([stop,second]));
      await requests(net,1);
      assert.equal(await page.evaluate(()=>handoffs.length),0);
      release();await ready(page);
      const [h,s,id]=await page.evaluate(()=>[handoffs.at(-1),carStates.at(-1),fixture.state.trip]);
      assert.ok(!h.edit && h.trip===id && JSON.parse(h.r).routes[0].legs.length===2);
      assert.deepEqual([s.lang,s.ctry,s.navk,s.nav,s.mi,s.plus],['tr','tr','valhalla','e',false,false]);
      assert.ok(Array.isArray(s.favs) && s.recent[0].n==='Son' && typeof s.cam==='boolean');
      return 'ilk aktarım edit=false · '+s.lang+' '+s.navk+' '+s.recent[0].n;
    }finally{release();}
  });

  await check('yeniden rota / yazılan arama silinmez',async({page,net})=>{
    await drive(page,[stop]);
    await page.click('#nav-search');
    await page.click('[data-category="5"]');
    await page.fill('#nav-q','ko');
    await page.evaluate(p=>{for(let i=0;i<3;i++)fixture.fix(p,20000+i*1000);},away);
    await requests(net,2);await ready(page);
    assert.equal(await page.inputValue('#nav-q'),'ko');
    assert.equal(await page.getAttribute('#nav-panel','data-mode'),'text');
    return 'arama korundu';
  });

  await check('varış, yoldan sapma ve araç aktarımı',async({page,net})=>{
    await drive(page,[stop,second]);
    await page.evaluate(p=>fixture.fix(p,5000),stop);
    const count=await page.evaluate(()=>handoffs.length), release=hold(net);
    try{
      await page.evaluate(p=>{for(let i=0;i<3;i++)fixture.fix(p,20000+i*1000);carEvent({why:'opened'});},away);
      await requests(net,2);
      assert.deepEqual(points(net),[away,second,end]);
      assert.equal(await page.evaluate(()=>handoffs.length),count);
      release();await ready(page);
      const [h,id]=await page.evaluate(()=>[handoffs.at(-1),fixture.state.trip]);
      assert.equal(h.trip,id);
      assert.deepEqual(JSON.parse(h.r).routes[0].geometry.coordinates[0],away);
      await page.click('#nav-x');
      assert.ok(await page.isVisible('.ev-search'));
      assert.equal(await page.evaluate(()=>fixture.plan),null);
      assert.equal(net.routes.length,2);
      return JSON.stringify(points(net))+' · Bitir → harita';
    }finally{release();}
  });

  for(const action of ['Yol tarifi','Durak ekle','Sürüşe başla','Sil']){
    await check('çift basma / '+action,async({page,net})=>{
      if(action==='Yol tarifi'){
        await page.click('.ev-search');
        await twice(page.locator('.ev-results .ev-yellow'));
        await page.waitForFunction(()=>fixture.plan?.alts?.length);
      }else if(action==='Sürüşe başla'){
        await preview(page);
        await twice(page.locator('#rt-go'));
        await ready(page);
        assert.equal(await page.evaluate(()=>handoffs.length),1);
      }else{
        const add=action==='Durak ekle';
        await drive(page,add?[]:[stop,second]);
        net.routes.length=0;
        if(add) await category(page); else await page.click('#ev-edit-stops');
        await twice(page.locator(add?'#nav-results .ev-yellow':'#nav-results [data-move="0"]'));
        await ready(page);
        assert.deepEqual(points(net),[origin,add?stop:second,end]);
      }
      await page.waitForTimeout(200);
      assert.equal(net.routes.length,1);
      return 'tek işlem '+JSON.stringify(points(net));
    });
  }

  for(const [label,value] of [['boş','   '],['550 karakter','a'.repeat(550)],['HTML','<b>x</b>'],['emoji','🚗']]){
    await check('yazılı arama / '+label,async({page,net})=>{
      await drive(page);
      net.onPhoton=q=>[feature('Uzak',[27,40]),feature(q,stop),feature('Geride',[28.9868,41.0511])];
      await page.click('#nav-search');await page.click('[data-category="5"]');
      await page.fill('#nav-q',value);
      const expected=value.trim().slice(0,200);
      if(expected){
        await page.waitForFunction(q=>document.querySelector('#nav-results article>b')?.textContent===q,expected);
        assert.deepEqual(await page.locator('#nav-results article>b').allTextContents(),[expected]);
        assert.equal(await page.locator('#nav-results article>b b').count(),0);
      }else await page.waitForTimeout(400);
      assert.deepEqual(net.photon,expected?[expected]:[]);
      return net.photon.length+' Photon · '+expected.length+' karakter · '+expected.slice(0,12);
    });
  }

  await check('geciken Photon / yeni form ve çift gönderim',async({page,net})=>{
    const gate=Promise.withResolvers();
    net.onPhoton=async q=>{if(q==='A') await gate.promise;return [feature(q,q==='A'?stop:end)];};
    const submit=q=>page.evaluate(q=>{
      const form=document.querySelector('#rp');
      document.querySelector('#rp-b').value=q;
      form.requestSubmit();form.requestSubmit();
    },q);
    try{
      await page.evaluate(()=>fixture.view('trip'));
      await submit('A');
      await page.waitForTimeout(150);await submit('B');
      await page.waitForFunction(()=>fixture.plan?.alts?.length);
      await page.click('#rt-go');await ready(page);
      gate.resolve();await page.waitForTimeout(300);
      assert.deepEqual(net.photon,['A','B']);
      assert.equal(await page.evaluate(()=>fixture.state?.d.n),'B');
      assert.equal(net.routes.length,1);
      return 'A → B · sürüş B ile sürdü';
    }finally{gate.resolve();}
  });

  await check('çakışan etiketler / fiyat ve güç',async({page})=>{
    await page.waitForFunction(()=>fixture.map?.getLayer('st-pt') && fixture.map.loaded());
    const [power,price]=await page.evaluate(()=>fixture.collisionLabels());
    assert.deepEqual(power,['22 kW']);
    assert.equal(price.length,1);assert.match(price[0],/₺.*\/kWh/);
    return price[0];
  });

  await check('istasyon kartı / kısa ekleme',async({page,net})=>{
    const station=await page.evaluate(()=>{
      fixture.siteOpen(fixture.firstStation());
      const a=document.querySelector('.si-quick .go-rt');
      const p=[+a.dataset.lo,+a.dataset.la];
      document.querySelector('#site').close();
      return p;
    });
    const via=[station[0]+.03,station[1]],dest=[station[0]+.06,station[1]];
    await page.evaluate(d=>fixture.routeTo(d),{...trip([via],dest),me:[station[1],station[0]-.03]});
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    await page.evaluate(()=>fixture.siteOpen(fixture.firstStation()));
    await page.locator('.si-quick').getByRole('button',{name:'Durak ekle'}).click();
    await page.waitForFunction(()=>fixture.plan?.alts && fixture.plan.stops.length===2);
    assert.deepEqual(points(net).slice(1),[station,via,dest]);
    assert.equal(net.routes.length,2);assert.equal(net.detours.length,0);
    return JSON.stringify(points(net));
  });

  await check('iki düzenleme / ilk yanıt beklerken ekle',async({page,net})=>{
    await drive(page);
    const release=hold(net);
    try{
      for(const p of [stop,second]){
        await page.evaluate(p=>fixture.ui.addStop(fixture.target(p,'Mola')),p);
        await requests(net,p===stop?2:3);
      }
      await ready(page); release();await page.waitForTimeout(200);
      assert.deepEqual(points(net),[origin,stop,second,end]);
      assert.equal(await page.evaluate(()=>fixture.state.stops.length),2);
      return JSON.stringify(points(net));
    }finally{release();}
  });

  await check('varış / bekleyen silme',async({page,net})=>{
    await drive(page,[stop,second]);
    const release=hold(net);
    try{
      await page.click('#ev-edit-stops');
      await page.locator('#nav-results [data-move="0"]').last().click();
      await requests(net,2);
      await page.evaluate(p=>fixture.fix(p,5000),stop);
      await ready(page);release();await page.waitForTimeout(200);
      assert.deepEqual(points(net),[stop,end]);
      assert.equal(await page.evaluate(()=>fixture.state.stops.length),0);
      return 'varılan ve silinen durak yok '+JSON.stringify(points(net));
    }finally{release();}
  });

  await check('hedef değişikliği / vazgeç ve onayla',async({page,net})=>{
    await drive(page,[stop,second]);await category(page);
    const go=page.locator('#nav-results .ev-key').first();
    assert.equal(await go.innerText(),'Hedefi değiştir');
    await go.click();
    assert.match(await page.innerText('.ev-target p'),/duraklarınız silinecek/);
    await page.click('.ev-target .ev-actions .ev-key');
    assert.equal(net.routes.length,1);
    assert.equal(await page.evaluate(()=>fixture.state.stops.length),2);
    await go.click();await page.click('.ev-target .ev-yellow');await ready(page);
    assert.deepEqual(points(net),[origin,stop]);
    return '2 durak → vazgeç → 2 → onay → 0';
  });

  await check('önizleme / başka hedefte hata',async({page,net})=>{
    await preview(page);
    const release=hold(net);
    try{
      await page.evaluate(p=>fixture.ui.addStop(fixture.target(p,'A')),stop);
      await requests(net,2);
      net.onRoute=()=>503;
      await page.evaluate(d=>fixture.routeTo(d),trip([stop],second));
      await page.waitForFunction(()=>document.querySelector('#rt-m').textContent.includes('bağlantı') ||
        document.querySelector('#rt-m').textContent.includes('Bağlantı'));
      release();await page.waitForTimeout(200);
      assert.equal(await page.evaluate(()=>fixture.plan.lo),second[0]);
      return 'yeni hedef korundu '+second;
    }finally{release();}
  });

  for (const outside of [false,true]) await check('harici navigasyon'+(outside?' / kapsam dışı':''),async({page,net})=>{
    if(outside){
      net.onRoute=()=>400;
      await page.evaluate(d=>fixture.routeTo(d),trip([stop,second]));
      await page.waitForFunction(()=>fixture.plan?.out);
      assert.match(await page.innerText('#rt-m'),/harita uygulamanız/i);
      assert.doesNotMatch(await page.innerText('#rt-m'),/bağlantı/i);
      assert.ok(await page.isEnabled('#rt-go'));
      assert.ok(await page.locator('#rt-app option[value="e"]').isDisabled());
      assert.equal(net.publicRoutes.length,0);
    }else await preview(page,[stop,second]);
    await page.evaluate(()=>{window.links=[];window.open=url=>links.push(url);});
    for(const app of ['g','a','w']){
      await page.selectOption('#rt-app',app);
      assert.equal(await page.isVisible('.ev-external'),app!=='g');
      await page.click('#rt-go');
    }
    const [g,a,w]=(await page.evaluate(()=>links)).map(s=>new URL(s).searchParams);
    assert.equal(g.get('waypoints'),[stop,second].map(p=>p.slice().reverse().join(',')).join('|'));
    assert.equal(g.get('destination'),end.slice().reverse().join(','));
    for(const x of [a.get('daddr'),w.get('ll')]) assert.equal(x,stop.slice().reverse().join(','));
    return 'Google '+g.get('waypoints')+' · Apple/Waze '+w.get('ll');
  });

  for(const driving of [true,false]) await check('kapsam dışı durak / '+(driving?'sürüş':'önizleme'),async({page,net})=>{
    if(driving) await drive(page,[second]); else await preview(page,[second]);
    net.onRoute=()=>400;
    await page.evaluate(p=>{
      window.previous=fixture.state?.r || fixture.plan.alts[0];
      fixture.ui.addStop(fixture.target(p,'Koru'));
    },stop);
    const selector=driving?'#nav-msg':'#rt-m';
    await page.waitForSelector(selector+' .ev-alternate');
    const message=await page.innerText(selector);
    assert.match(message,/Durak eklenmedi.*Önceki rotanız/);assert.doesNotMatch(message,/bağlantı/i);
    assert.ok(await page.evaluate(()=>previous===(fixture.state?.r || fixture.plan.alts[0])));
    assert.deepEqual(await page.evaluate(()=>(fixture.state||fixture.plan).stops.map(s=>[s.lo,s.la])),[second]);
    assert.equal(net.publicRoutes.length,0);
    return message;
  });

  await check('varsayılan şarjı kapat',async({page})=>{
    await drive(page,[stop]);
    await page.evaluate(p=>{
      const n=fixture.state;
      n.plan.charges={stops:[{suggested:false,o:[.8,[p[1],p[0]]],to:75,min:20}]};
      fixture.fix(p,5000);
    },stop);
    assert.ok(await page.evaluate(()=>{
      const bottom=document.querySelector('.nav-hd').getBoundingClientRect().bottom;
      return ['#nav-3d','#nav-cmp'].every(s=>document.querySelector(s).getBoundingClientRect().top>=bottom);
    }),'harita düğmeleri üst bandın altında');
    await page.click('#ev-assumed button:last-child');
    assert.ok(await page.isHidden('#ev-assumed'));
    assert.equal(await page.evaluate(()=>fixture.state.level),75);
    return '%75';
  });

  await check('şarj / öneri, kabul, çıkış ve düzeltme',async({page,net})=>{
    await page.evaluate(d=>{
      const input=document.querySelector('#car-start');
      input.value=60;input.dispatchEvent(new Event('input'));
      fixture.routeTo(d);
    },trip([[31.59,40.73]],ankara));
    await page.waitForSelector('.ev-suggestion button');
    assert.match(await page.locator('.ev-suggestion').first().innerText(),/Öneri/);
    assert.equal(await page.locator('.ev-end-charge').count(),0);
    assert.doesNotMatch(await page.innerText('.ev-arrival'),/Şarj süresi/);
    await page.locator('.ev-suggestion button').first().click();
    await page.waitForFunction(()=>fixture.plan?.charges?.stops.some(s=>!s.suggested));
    assert.equal(points(net).length,4);
    await page.click('#rt-go');await ready(page);
    await page.waitForFunction(()=>fixture.state?.plan?.charges?.stops.some(s=>!s.suggested));
    const {to,level}=await page.evaluate(()=>{
      const n=fixture.state, charge=n.plan.charges.stops.find(s=>!s.suggested);
      const index=n.stops.findIndex(s=>s.la===charge.o[1][0] && s.lo===charge.o[1][1]);
      if(index<0 || fixture.ui.chargeSeconds(n)<=0) throw Error('şarj durağı yok');
      const stops=n.stops.slice(0,index+1);
      stops.forEach((s,i)=>fixture.fix([s.lo,s.la],10000*(i+1)));
      return {to:charge.to,level:n.level};
    });
    assert.equal(level,to);
    assert.equal(await page.innerText('#ev-assumed span'),'Planlanan %'+to+' varsayıldı');
    await page.click('#ev-assumed button:first-of-type');
    assert.equal(await page.inputValue('#ev-level'),String(to));
    await page.keyboard.press('Escape');
    await page.click('#ev-edit-stops');await page.click('#ev-drive-level');
    assert.equal(await page.inputValue('#ev-level'),String(to));
    await page.fill('#ev-level','47');await page.click('dialog:has(#ev-level) .ev-yellow');
    assert.equal(await page.evaluate(()=>fixture.state.plan.level),47);
    assert.ok(await page.isHidden('#ev-assumed'));
    return 'öneri → durak → %'+to+' → %47';
  });

  for(const store of ['fail','buy']){
    await check('Plus / '+(store==='fail'?'teklif yok':'sürüşte satın alma'),async({page})=>{
      await page.waitForFunction(()=>fixture.plusState.ready || fixture.plusState.error);
      await drive(page,[[31.59,40.73]],ankara);
      await page.click('#ev-edit-stops');
      await page.click('#ev-drive-level');
      await page.fill('#ev-level','60');await page.click('dialog:has(#ev-level) .ev-yellow');
      if(store==='buy'){
        await page.click('#ev-charging .rt-plus');await page.click('#plus-go');
        await page.waitForFunction(()=>fixture.plusState.on && !document.querySelector('#plus').open);
      }
      await page.waitForSelector('#ev-charging .rt-plan');
      assert.equal(await page.locator('#ev-charging .rt-plus').count(),0);
      assert.equal(await page.evaluate(()=>fixture.plusState.locked),false);
      await page.click('#ev-resume');await page.click('#nav-x');
      await page.click('.ev-search');await page.waitForSelector('#ev-query');
      return 'şarj planı, harita ve arama açık';
    },{store});
  }
  for(const [name,typed,keeps] of [['yeni varış','Yeni varış yeri',false],['aynı varış','Son',true]]){
    await check('formdan durak ekle / '+name,async({page,net})=>{
      await preview(page,[stop]);
      await page.evaluate(t=>{fixture.view('trip');document.querySelector('#rp-b').value=t;},typed);
      net.onPhoton=q=>[feature(q,second)];
      await page.click('#rp .ev-add');
      await page.fill('#ev-query','Zqxnokta');
      await page.locator('dialog[open] .ev-results article').filter({hasText:'Zqxnokta'}).getByRole('button',{name:'Durak ekle'}).click();
      await page.waitForTimeout(300);
      assert.equal(net.routes.length,1);
      assert.equal(await page.evaluate(()=>fixture.plan),null);
      const list=await page.innerText('#rp .ev-line');
      assert.match(list,/Zqxnokta/);
      assert.equal(/S0/.test(list),keeps);
      return 'eski rota yeniden hesaplanmadı · '+(keeps?'eski durak korundu':'liste temiz');
    });
  }
});

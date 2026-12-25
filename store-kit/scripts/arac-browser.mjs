import assert from 'node:assert/strict';
import {open,origin,end,response,languages,report,deadline} from './check-browser.mjs';

const ready=page=>page.waitForFunction(()=>fixture.state?.r && fixture.map?.getLayer('rt-ln'));
async function start(page){
  await page.evaluate(({origin,end})=>fixture.navStart({...fixture.target(end,'Son'),me:origin.slice().reverse()}),{origin,end});
  await ready(page);
  await page.evaluate(p=>fixture.fix(p),origin);
}
async function mapTap(page,index){
  // A real MapLibre hit-test on the separate part of the grey line, even when the
  // fork lies beyond the current navigation camera.
  await page.evaluate(i=>{
    const m=fixture.map, r=fixture.plan.alts[i];
    if (fixture.state) m.fire("movestart",{originalEvent:new MouseEvent("mousedown")});
    window.tapPoint=r.co[Math.floor(r.co.length*.7)];
    m.jumpTo({center:tapPoint,padding:{top:0,right:0,bottom:0,left:0},pitch:0,bearing:0,zoom:16});
  },index);
  await page.waitForFunction(i=>{
    const m=fixture.map;
    return m.queryRenderedFeatures(m.project(tapPoint),{layers:['rt-alt-ln']}).some(f=>+f.properties.i===i);
  },index);
  await page.evaluate(()=>{
    const m=fixture.map;
    m.fire('click',{point:m.project(tapPoint),lngLat:m.unproject(m.project(tapPoint)),originalEvent:new MouseEvent('click')});
  });
  await page.waitForFunction(i=>fixture.plan.ai===i,index);
}
export async function carTests(browser){
  async function check(label,fn,options={}){
    let app;
    try {
      app=await deadline(open(browser,options),25000);
      const value=await deadline(fn(app),27000);
      assert.deepEqual(app.errors,[]);
      report('390x844/'+label,true,value);
    }catch(e){report('390x844/'+label,false,1,e.message);}
    finally {if(app) await deadline(app.context.close(),4000).catch(e=>report(label+' kapatma',false,1,e.message));}
  }

  for (const voicePlatform of ['ios','android']){
    await check('ses/'+voicePlatform+' önizleme, araç, dil ve kaldırılan ses',async({page})=>{
      const panel=page.locator('#ev-voice'), voice=panel.locator('select').first(), speed=panel.locator('select').last();
      const android=voicePlatform==='android', choice=android?'tr-b':'female';
      await page.evaluate(()=>fixture.view('home'));
      await panel.locator('summary').click();
      await page.waitForFunction(()=>document.querySelector('#ev-voice summary').textContent==='Yol tarifi sesi');
      if (android) await page.waitForFunction(()=>document.querySelector('#ev-voice select').options[2]?.text==='Ses 2');
      assert.equal(await voice.inputValue(),android?'':'male');
      await voice.selectOption(choice);
      await speed.selectOption('slow');
      await panel.locator('button').click();
      const [spoken,car]=await page.evaluate(()=>[prompts.at(-1),carStates.at(-1)]);
      assert.deepEqual([spoken.text,spoken.lang,spoken.voice,spoken.speed],['300 metre sonra sağa dönün','tr-TR',choice,'slow']);
      assert.deepEqual([car.lang,car.voice,car.speed],['tr',choice,'slow']);
      await page.evaluate(()=>fixture.language('de'));
      assert.equal(await speed.inputValue(),'normal');
      assert.equal(await voice.inputValue(),android?'':'male');
      if (android) await page.evaluate(()=>installed=['tr-b']);
      await page.evaluate(()=>fixture.language('tr'));
      await page.waitForFunction(id=>document.querySelector('#ev-voice select').value===id,choice);
      assert.equal(await speed.inputValue(),'slow');
      if (android){
        await page.evaluate(()=>{installed=['tr-a'];fixture.language('de');fixture.language('tr');});
        await page.waitForFunction(()=>document.querySelector('#ev-voice select').options[1]?.value==='tr-a');
        assert.equal(await voice.inputValue(),'');
      }
      return android?7:6;
    },{voicePlatform});
  }

  for(const navk of ['valhalla','osrm']){
    await check('rota/tr/'+navk+' önizleme ve sürüşte gri çizgi',async({page,net})=>{
      let requested;
      net.routeReply=(points,q,u)=>{
        requested=Number(q?.alternates??u.searchParams.get('alternatives'));
        const data=response(points);
        for(const offset of [.004,-.004]){
          const r=structuredClone(data.routes[0]), co=r.geometry.coordinates;
          for(let i=0;i<co.length;i++){
            const t=i/(co.length-1);
            if(t>.5 && t<1) co[i][1]+=offset*Math.sin((t-.5)*2*Math.PI);
          }
          r.legs[0].steps[1].duration+=offset>0?120:240;
          data.routes.push(r);
        }
        return data;
      };
      await page.evaluate(({origin,end})=>fixture.routeTo({...fixture.target(end,'Son'),me:origin.slice().reverse()}),{origin,end});
      await page.waitForFunction(()=>fixture.plan?.alts?.length===3 && fixture.map?.getLayer('rt-alt-ln'));
      assert.equal(requested,2);
      const times=await page.locator('#rt-ways small').allTextContents();
      assert.ok(times.length===3 && times[1].includes('+2') && times[2].includes('+4'),times.join('/'));
      await mapTap(page,1);
      await page.evaluate(()=>fixture.navStart(fixture.plan));
      await ready(page);
      assert.equal(await page.evaluate(()=>fixture.state.r===fixture.plan.alts[1]),true);
      await page.evaluate(p=>fixture.fix(p),origin);
      await mapTap(page,2);
      assert.equal(await page.evaluate(()=>fixture.state.r===fixture.plan.alts[2]),true);
      await page.evaluate(()=>{
        const r=fixture.state.r;
        fixture.fix(r.co[Math.floor(r.co.length*.7)],1000);
        fixture.ui.pickWay(0);
      });
      assert.equal(await page.evaluate(()=>fixture.state.ways.until.every(x=>x==null) && fixture.state.r===fixture.plan.alts[2]),true);
      assert.equal(net.routes.length,1);
      return net.routes.length+' istek';
    },{navk});
  }

  await check('sürüş/tr son dokunuştan 10 sn sonra ortala',async({page})=>{
    await start(page);
    // Timed inside the page: on a slow machine each call from here can take seconds.
    await page.evaluate(()=>{
      window.marks=[];
      const b=document.querySelector('#nav-c');
      new MutationObserver(()=>{if(b.hidden) marks.push(['hidden',performance.now()]);}).observe(b,{attributes:true,attributeFilter:['hidden']});
    });
    const move=()=>page.evaluate(()=>{marks.push(['move',performance.now()]);fixture.map.fire('movestart',{originalEvent:new MouseEvent('mousedown')});});
    await move();await page.waitForTimeout(1800);await move();
    await page.waitForFunction(()=>marks.some(m=>m[0]==='hidden'),null,{timeout:16000});
    const marks=await page.evaluate(()=>window.marks);
    const last=marks.filter(m=>m[0]==='move').pop()[1], hidden=marks.find(m=>m[0]==='hidden')[1];
    assert.ok(hidden-last>=9900,'yeni dokunuş süreyi baştan başlatmalı: '+Math.round(hidden-last)+' ms');
    assert.ok(await page.evaluate(()=>fixture.state.follow),'süre dolunca takibe dönmeli');
    await move();await page.click('#nav-c');
    assert.ok(await page.evaluate(()=>fixture.state.follow),'Ortala düğmesi takibe döndürmeli');
    return 3;
  });
  for(const mode of ['ekle','hayır','kapalı','sınır','kayıtlı']){
    await check('varış/tr '+mode,async({page})=>{
      await page.evaluate(({mode,end})=>{
        const list=mode==='sınır'?[1,2,3].map(la=>({la,lo:29,n:'Yer'+la})):
          mode==='kayıtlı'?[fixture.target(end,'Önceden kayıtlı')]:[];
        localStorage.setItem('evpark-favs',JSON.stringify(list));
        if(mode==='kapalı') document.querySelector('#ev-ask-fav').click();
        fixture.carState();
      },{mode,end});
      assert.equal(await page.evaluate(()=>carStates.at(-1).askFav),mode!=='kapalı');
      await start(page);
      await page.evaluate(p=>fixture.fix(p,1000,5),end);
      assert.ok(await page.evaluate(()=>fixture.state.arrived));
      assert.equal(await page.isVisible('.ev-question'),false);
      await page.evaluate(p=>fixture.fix(p,2000,0),end);
      const offer=['ekle','hayır'].includes(mode);
      assert.equal(await page.isVisible('.ev-question'),offer);
      if(offer){
        await page.click('.ev-question '+(mode==='ekle'?'.ev-yellow':'.ev-key'));
        await page.evaluate(p=>fixture.fix(p,3000,0),end);
        assert.equal(await page.isVisible('.ev-question'),false);
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('evpark-favs')).length),mode==='ekle'?1:0);
      }
      return 1;
    });
  }
  await check('favoriler/tr araçtan al ve rota aç',async({page,net})=>{
    await page.evaluate(()=>{
      const p=Capacitor.Plugins.EvparkCar;
      p.state=async o=>{carStates.push(o);return {pendingFavs:o.favs.length?[]:[{n:'Ada',la:41.0696,lo:29.0238}]};};
      carEvent({why:'favourite',guiding:false});
      fixture.view('trip');
    });
    await page.waitForFunction(()=>carStates.at(-1).favs[0]?.n==='Ada');
    await page.click('.ev-favourites > button');
    await page.waitForFunction(()=>fixture.plan?.alts?.length);
    assert.deepEqual(net.routes.at(-1).points.at(-1),[29.0238,41.0696]);
    return net.routes.length;
  });
  await check('ayarlar/14 dil',async({page})=>{
    for(const lang of ['en',...languages]){
      try {
        const values=await deadline(page.evaluate(l=>{
          fixture.language(l);
          return ['.ev-ask span','#ev-question','#cam-rep','.ev-question .ev-yellow','.ev-question .ev-key']
            .map(s=>document.querySelector(s).textContent.trim());
        },lang),3000);
        const english=['Ask to add to favourites on arrival','Add this place to favourites?','Report a speed camera here','Add','No'];
        if(lang==='tr') assert.equal(values[2],'Hız kamerası bildir');
        for(const [i,v] of values.entries()){
          assert.ok(v);
          if(lang==='en') assert.equal(v,english[i]);
          else if(i<4) assert.notEqual(v,english[i]);
        }
        report('390x844/ayarlar ve varış/'+lang,true,values.length);
      } catch(e){report('390x844/ayarlar ve varış/'+lang,false,1,e.message);}
    }
    return 14;
  });
}

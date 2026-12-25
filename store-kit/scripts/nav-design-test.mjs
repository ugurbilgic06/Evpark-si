import assert from 'node:assert/strict';
import {open,origin,stop,end,deadline,report} from './check-browser.mjs';

export async function designTests(browser,navk){
  const name='sürüş/tr/'+navk;
  const {page,context,net,errors}=await open(browser,{navk});
  const check=async(label,fn)=>{
    try { await deadline(fn()); report(name+' '+label,true,1); }
    catch(e){ report(name+' '+label,false,1,e.message); }
  };
  const ready=()=>page.waitForFunction(()=>fixture.state?.r&&!fixture.state.busy);
  const a=stop,b=[29.0238,41.0696];
  const set=async points=>{
    await page.evaluate(ps=>fixture.ui.editStops(ps.map((p,i)=>fixture.target(p,'S'+i))),points);
    await ready();
  };
  const request=points=>assert.deepEqual(net.routes.at(-1).points,points);
  const close=()=>page.evaluate(()=>fixture.navSearchClose());
  const commit=async selector=>{await page.click(selector); await ready();};
  try {
    await check('başlat',async()=>{
      await page.evaluate(({origin,end})=>fixture.navStart({...fixture.target(end,'Son'),me:origin.slice().reverse()}),{origin,end});
      await ready();
      await page.evaluate(p=>{fixture.fix(p);fixture.fix(p,1000);},origin);
      request([origin,end]);
    });
    await check('güneş',async()=>{
      assert.deepEqual(await page.evaluate(()=>[0,10].map(h=>fixture.ui.nightAt([41,29],new Date(Date.UTC(2026,11,22,h))))),[true,false]);
    });
    await check('kamera, arama ve ses düğmeleri',async()=>{
      const states=await page.evaluate(()=>[false,true,false].map(v=>{
        fixture.camera(v);
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const banner=rect('.nav-hd'),search=rect('#nav-search'),voice=rect('#nav-v');
        return search.top>=banner.bottom && voice.top>=search.bottom && voice.left===search.left &&
          [search,voice].every(r=>r.width===r.height && r.width>=56 && r.bottom<=rect('#ev-edit-stops').top);
      }));
      assert.deepEqual(states,[true,true,true]);
    });
    if(navk==='valhalla') await check('sapma beklerken liste değişimi ve kapatma',async()=>{
      await page.evaluate(()=>{
        const original=window.fetch;
        window.held=[];
        window.restoreFetch=()=>{window.fetch=original;};
        window.fetch=(url,options)=>{
          const u=new URL(url,location.href);
          if (u.origin!=='https://route.vardan.systems' || !u.searchParams.has('json') ||
              JSON.parse(u.searchParams.get('json')).directions_type!=='none') return original(url,options);
          held.push(options.signal);
          return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));
        };
      });
      try{
        await page.click('#nav-search');await page.click('[data-category="5"]');
        await page.waitForFunction(()=>held.length===1);
        assert.ok(await page.locator('#nav-results .ev-yellow').first().isEnabled());
        await page.fill('#nav-q','abcdefgh');
        assert.ok(await page.evaluate(()=>held[0].aborted));
        await close();
        await page.click('#nav-search');await page.click('[data-category="0"]');
        await page.waitForFunction(()=>held.length===2);
        await page.click('#nav-cancel');
        assert.deepEqual(await page.evaluate(()=>held.map(signal=>signal.aborted)),[true,true]);
      } finally {await close();await page.evaluate(()=>restoreFetch());}
    });
    await check('yerel şarj',async()=>{
      await close(); await page.click('#nav-search'); await page.click('[data-category="0"]');
      await page.waitForSelector('#nav-results .ev-result');
      assert.equal(net.queries.length,0);
      if (navk==='valhalla') {
        await page.waitForFunction(()=>document.querySelectorAll('#nav-results .ev-extra').length===3);
        assert.equal(net.detours.length,3);
        assert.ok(net.detours.every(({url})=>new URL(url).origin==='https://route.vardan.systems' && new URL(url).pathname==='/route'));
        assert.equal(await page.locator('#nav-results article:nth-child(n+4) .ev-extra').count(),0);
      } else assert.equal(net.detours.length,0);
      assert.equal(net.publicRoutes.length,0);
    });
    for (const [id,filter] of [[1,'restaurant'],[3,'supermarket'],[4,'toilets'],[2,'cafe']]){
      await check('yol üstünde '+filter,async()=>{
        await close(); const before=net.queries.length;
        await page.click('#nav-search'); await page.click('[data-category="'+id+'"]');
        await page.waitForSelector('#nav-results .ev-result');
        if(navk==='valhalla') await page.waitForFunction(()=>document.querySelectorAll('#nav-results .ev-extra').length===2);
        assert.equal(net.queries.length,before+1);
        assert.ok(net.queries.at(-1).includes(filter));
        assert.deepEqual(await page.locator('#nav-results article>b').allTextContents(),['Koru','Ada']);
      });
    }
    await check('mesafe, hedef ve sapma önbelleği',async()=>{
      if (navk==='valhalla') await page.waitForSelector('#nav-results .ev-extra');
      const first=page.locator('#nav-results article').first();
      assert.match(await first.locator('small').innerText(),/0,8 km sonra/);
      assert.equal(await first.locator('.ev-key').innerText(),'Hedefi değiştir');
      if (navk==='valhalla') assert.match(await first.locator('.ev-yellow').innerText(),/\+1 dk/);
      assert.equal(net.detours.length,navk==='valhalla'?5:0);
      assert.equal(net.publicRoutes.length,0);
    });
    await check('ilk durağı ekle',async()=>{
      const before=net.detours.length;
      await commit('#nav-results .ev-yellow'); request([origin,a,end]);
      const detail=await page.innerText('#nav-results [data-at] small');
      assert.match(detail,/0,8 km sonra/);
      if (navk==='valhalla') assert.match(detail,/\+1 dk/);
      assert.equal(net.detours.length,before);
    });
    await check('ikinci durağı ekle',async()=>{
      await page.click('#ev-resume'); await page.click('#nav-search'); await page.click('[data-category="2"]');
      await page.locator('#nav-results article').filter({hasText:'Ada'}).locator('.ev-yellow').click(); await ready();
      request([origin,a,b,end]);
      if (navk==='osrm') assert.equal(net.routes.at(-1).bearings.split(';').length,4);
      const hand=await page.evaluate(()=>handoffs.at(-1)), r=JSON.parse(hand.r).routes[0];
      assert.deepEqual([hand.v.lo,hand.v.la],a);assert.deepEqual([hand.lo,hand.la],b);
      assert.equal(r.legs.length,2); assert.deepEqual(r.geometry.coordinates.at(-1),b);
    });
    await check('sırala ve süre',async()=>{
      // The editor hides the driving footer. Verify what the driver sees
      // here, then close it and check the footer too.
      const duration=async()=>{
        const shown=await page.innerText('#nav-results .ev-time');
        const {rem,eta,seconds}=await page.evaluate(()=>({
          rem:document.querySelector('#nav-rem').textContent,
          eta:document.querySelector('#nav-eta').textContent,
          seconds:fixture.state.r.st.reduce((sum,s)=>sum+s.dur,0)
        }));
        assert.ok(rem && eta && seconds>0);
        assert.equal(shown,eta+' · '+rem);
        return {rem,seconds};
      };
      await set([a,b]); const before=await duration();
      await commit('#nav-results [data-move="1"]'); request([origin,b,a,end]);
      const after=await duration();
      assert.ok(after.seconds>before.seconds);
      assert.notEqual(after.rem.split(' · ')[0],before.rem.split(' · ')[0]);
      await page.click('#ev-resume');
      assert.equal(await page.innerText('#nav-rem'),after.rem);
      assert.equal(await page.evaluate(()=>fixture.state.plan.km),await page.evaluate(()=>fixture.state.r.dist/1000));
    });
    await check('sil',async()=>{
      await set([a,b]); await commit('#nav-results [data-move="0"]'); request([origin,b,end]);
    });
    await check('yoldan sapma',async()=>{
      await set([a,b]); await close();
      const off=[29.002,41.055];
      await page.evaluate(p=>{for(let i=0;i<3;i++)fixture.fix(p,20000+i*1000);},off);
      await ready();request([off,a,b,end]);
    });
    await check('varış ve kalan yol',async()=>{
      await set([a,b]); await close();
      await page.evaluate(p=>fixture.fix(p,30000),a);
      assert.deepEqual(await page.evaluate(()=>fixture.state.stops.map(x=>[x.lo,x.la])),[b]);
      const hand=await page.evaluate(()=>handoffs.at(-1));
      assert.deepEqual([hand.v.lo,hand.v.la],b);
      assert.ok((await page.innerText('#ev-next')).includes('S1'));
      assert.deepEqual(JSON.parse(hand.r).routes[0].geometry.coordinates[0],a);
      await page.click('#nav-search');await page.click('[data-category="2"]');
      await page.waitForSelector('#nav-results .ev-result');
      assert.deepEqual(await page.locator('#nav-results article>b').allTextContents(),['Ada']);
      assert.ok(net.queries.at(-1).includes('around:900,41.06510,29.01480'));
    });
    await check('son duraktan sonra',async()=>{
      await close(); await page.evaluate(p=>fixture.fix(p,40000),b);
      assert.equal(await page.evaluate(()=>fixture.state.stops.length),0);
      assert.ok(await page.isHidden('#ev-next'));
      const hand=await page.evaluate(()=>handoffs.at(-1));
      assert.ok(!hand.v && JSON.parse(hand.r).routes[0].legs.length===1);
    });
    report(name+' sayfa hataları',!errors.length,errors.length,errors.slice(0,3).join(' '));
  } finally {await context.close();}
}

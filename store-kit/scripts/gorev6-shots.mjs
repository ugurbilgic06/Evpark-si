// From store-kit run node scripts/gorev6-shots.mjs. Use the same isolated context as test:nav.
import {run,open,deadline,report,save} from './check-browser.mjs';
import {preview,driving,withPlaces} from './gorev6-scenes.mjs';

async function prepare(app,screen,label){
  const {page}=app;
  if(screen==='karsilama'){
    await page.waitForSelector('#onb [data-kind="count"]');
    await page.waitForSelector('#ev-start');
    return;
  }
  await page.waitForSelector('.ev-near [data-kind="nearest"]');
  await page.waitForFunction(()=>fixture.map?.getLayer('st-pt'),null,{timeout:12000});
  if(screen==='favoriler'||screen==='harita-kayitli'){
    await withPlaces(page);
    const trip=screen==='favoriler';
    if(trip){
      await page.evaluate(()=>{
        fixture.view('trip');
        document.querySelector('.ev-favourites').scrollIntoView({block:'center'});
      });
    }
    const buttons=page.locator((trip?'.ev-favourites':'.ev-place-pills')+' [data-place]');
    await buttons.last().waitFor({state:'visible'});
    const visible=await buttons.evaluateAll(rows=>rows.filter((b,i)=>{
      const r=b.getBoundingClientRect();
      return b.querySelector('span').innerText.trim().startsWith(i?'İş':'Ev') && !b.innerText.includes('ekle') &&
        r.top>=0 && r.bottom<=document.querySelector('.tabs').getBoundingClientRect().top &&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).length);
    report(label+' kayıtlı yerler',visible===2,visible);
    if(trip) return;
  }else if(screen==='ev-ekle'){
    await page.click('.ev-place-pills [data-place="home"]');
    await page.waitForSelector('.ev-place-dialog[open]');
  }else if(screen==='rota'||screen==='surus'){
    await preview(app);
    if(screen==='surus'){
      await driving(page);
      await page.evaluate(()=>{
        const r=fixture.state.r;
        fixture.fix(r.co[Math.floor(r.co.length*.32)],10000);
      });
    }
  }
  try{
    await page.waitForFunction(()=>fixture.map.loaded() && !fixture.map.isMoving(),null,{timeout:8000});
    report(label+' harita hazır',true,1);
  }catch(e){report(label+' harita hazır',false,0,e.message);}
}
await run(async browser=>{
  for(const [size,theme] of [[[390,844],'gun'],[[360,640],'gece']]){
    const folder=size.join('x')+'-'+theme;
    for(const screen of ['harita','harita-kayitli','favoriler','rota','surus','ev-ekle','karsilama']){
      const label=folder+'/'+screen+'/tr';
      let app;
      try{
        const fresh=screen==='karsilama';
        app=await deadline(open(browser,{size,theme,fresh,denied:fresh,tiles:!fresh}),25000);
        const {page,net,errors}=app;
        await deadline(prepare(app,screen,label),36000);
        await deadline(page.evaluate(async()=>{
          await document.fonts.ready;
          await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }),4000);
        const png=await page.screenshot({animations:'disabled',timeout:7000});
        await save('ekran/'+folder+'/'+screen+'.png',png);
        report(label+' PNG',png.length>0,png.length,'bayt');
        report(label+' karo ve konsol hatası',!net.tileErrors && !errors.length,net.tileErrors+errors.length,errors.slice(0,2).join(' ').slice(0,240));
      }catch(e){ report(label,false,1,e.message.slice(0,320)); }
      finally{if(app) await deadline(app.context.close(),5000).catch(e=>report(label+' kapatma',false,1,e.message));}
    }
  }
});

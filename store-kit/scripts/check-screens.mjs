import {open,origin,stop,end,approved,deadline,report} from './check-browser.mjs';

// Name, main action, reference state. Extra app-only screens have no reference.
export const screens={
  karsilama:['#ev-start','welcome'],
  arac:['#onb-q','marka'],
  harita:['.ev-search','harita'],
  pil:['#ev-level','pil'],
  arama:['.ev-results .ev-yellow','search'],
  istasyon:['.si-quick .go-rt','kart'],
  'istasyon-fiyat':['.si-quick .go-rt'],
  hedef:['.rp-go'],
  rota:['#rt-go','rota'],
  'sarj-plani':['#rt-go','long'],
  surus:['#nav-search','drive'],
  kamera:['#nav-search','warning'],
  kategoriler:['[data-category="0"]','quick'],
  'yol-ustu':['#nav-results .ev-yellow','results'],
  'yazarak-ara':['#nav-q','text'],
  duraklar:['#ev-resume','edit'],
  topluluk:['.ev-react','topluluk'],
  tepki:['.cm-bar.ev-expanded .cm-r'],
  yorumlar:['#cm-dlg [data-a=in]'],
  araclar:['.ev-instrument','araclar'],
  fiyatlar:['#pr-code'],
  maliyet:['#c-batt'],
  isgaliye:['#pi-idle'],
  arabam:['#car-open','arabam'],
  plus:['#plus-go'],
  park:['#fmc-save'],
  ayarlar:['.ev-settings select'],
  favoriler:['#fav-list button[data-i]'],
  bildirimler:['#push-wx'],
  hesap:['#cm-acc [data-a=in]'],
  site:['#bq-dlg [data-a=new]'],
  yardim:['#help .faq details:not(.web-only) > summary'], // #fix-opts lives in a permanently hidden site section.
  rehber:['#g-cats button'],
  hava:['#wx-cities button'],
  fis:['#b-net',null,'tr'],
  ev:['#sp-m2'],
  duvar:['#sw-km']
};
export const driveNames=['surus','kamera','kategoriler','yol-ustu','yazarak-ara','duraklar'];
const dest=[32.854,39.92];
const via=[31.59,40.73];
export async function scene(page,name,lang){
  const [main]=screens[name], driving=driveNames.includes(name);
  await page.evaluate(({name,lang,driving,origin,stop,end,via,dest})=>{
    const f=fixture,$=s=>document.querySelector(s);
    if (!driving || !f.state) f.reset();
    if (document.documentElement.lang.split('-')[0]!==lang) f.language(lang);
    if (driving && f.state) f.navSearchClose();
    const home=()=>f.view('home');
    const click=s=>{const el=$(s); if (!el) throw Error(s); el.click();};
    const from=origin.slice().reverse(),long=name==='sarj-plani';
    const trip={...f.target(long?dest:end,long?'Ankara':'Beşiktaş'),me:from,stops:[f.target(long?via:[29.0108,41.0631],long?'Bolu':'Ihlamur')]};
    const level=$('#car-start');
    if (+level.value!==(long?60:80)){
      level.value=long?60:80;level.dispatchEvent(new Event('input'));
    }
    if (driving){
      if (!f.state) f.navStart(trip);
    } else if (['karsilama','arac'].includes(name)){
      click('#mc-onb'); if(name==='arac') click('[data-go="1"]');
    } else if(name==='harita'){
      f.nearFrom(from,null); $('.ev-list').scrollTop=0;
    } else if(name==='pil') click('.ev-cell');
    else if(name==='arama') click('.ev-search');
    else if(name==='istasyon') f.siteOpen(f.firstStation());
    else if(name==='istasyon-fiyat') f.siteOpen(f.pricedStation());
    else if(name==='hedef') f.view('trip');
    else if(name==='rota'||long) f.routeTo(trip);
    else if(['topluluk','tepki','yorumlar'].includes(name)) f.view('community');
    else if(['araclar','fiyatlar','maliyet','isgaliye'].includes(name)){
      f.view('pricing');
      document.querySelectorAll('#pricing details').forEach(el=>el.open=false);
      const key={fiyatlar:'pr-code',maliyet:'c-total',isgaliye:'pi-idles'}[name];
      if (key) click('[data-detail="'+key+'"]');
    } else if(name==='yardim'){
      f.view('help');
      const faq=$('#help .faq details:not(.web-only)');
      faq.open=true;
      if (!faq.querySelector('p')?.textContent.trim()) throw Error('Yardım yanıtı boş');
    }
    else if(name==='rehber') f.view('weather');
    else if(name==='ev'||name==='duvar'){
      f.view('invest'); $(name==='ev'?'#inv-pv':'#inv-wb').scrollIntoView();
    }
    else if(name==='fis'){ f.view('pricing'); click('[data-detail="bill"]'); }
    else {
      home();
      if (name==='plus') f.plus();
      if (name==='hava') click('#ev-weather');
      const parking=$('#fmc').closest('details');
      parking.open=name==='park';
      if (parking.open) parking.scrollIntoView();
      if (name==='ayarlar') $('.ev-settings').scrollIntoView();
      const id={favoriler:'fav',bildirimler:'push',hesap:'comm',site:'bq'}[name];
      if (id==='fav') f.ensureFavourite();
      if (id) click('#mc-'+id);
    }
    f.applyLang();
  },{name,lang,driving,origin,stop,end,via,dest});
  if (driving){
    await page.waitForFunction(()=>fixture.state?.r&&!fixture.state.busy);
    await page.evaluate(({name,origin})=>{
      const f=fixture;
      if(!f.state.last){ f.fix(origin);f.fix(origin,1000); }
      f.camera(name==='kamera');
      if(name==='duraklar') f.ui.editor();
      if(['kategoriler','yol-ustu','yazarak-ara'].includes(name)){
        document.querySelector('#nav-search').click();
        if(name!=='kategoriler') document.querySelector('[data-category="'+(name==='yol-ustu'?2:5)+'"]').click();
      }
    },{name,origin});
  }
  if (name==='hava') await page.waitForFunction(()=>{
    const weather=document.querySelector('.ev-weather[open]');
    return weather && weather.scrollTop===0 && weather.querySelector('#wx-temp').textContent.includes('°') &&
      weather.querySelector('.wx .card').getBoundingClientRect().bottom<=innerHeight;
  });
  // Route calculation can finish before MapLibre has fitted the new trip.
  if (name==='rota'||name==='sarj-plani') await page.waitForFunction(()=>fixture.plan?.alts?.length && document.querySelector('#map3d .rt-pin'));
  if (name==='sarj-plani') await page.waitForFunction(()=>fixture.plan?.charges?.stops.length && document.querySelector('.ev-suggestion'));
  if (name==='tepki'||name==='yorumlar'){
    await page.locator(name==='tepki'?'.ev-react':'.cm-k').first().click();
  }
  await page.locator(main).first().waitFor({state:'visible'});
  await page.evaluate(async()=>{
    fixture.applyLang();
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  if (lang==='tr' && ['harita','rota','sarj-plani','surus'].includes(name)){
    await page.waitForTimeout(350);
    await page.waitForFunction(()=>fixture.map?.loaded(),null,{timeout:3500}).catch(()=>{});
  }
}

export async function reference(page,name){
  const state=screens[name][1];
  await page.evaluate(state=>{
    // Exercise the approved page's own renderer. The reference toolbar
    // lives outside the phone and is excluded from the capture.
    document.querySelector('#controls').style.display='none';
    fit(); camera(false); s=fresh();
    if (state!=='welcome'){
      s.page='harita'; s.car={marka:D.araclar[0].marka,...D.araclar[0].modeller[4]}; s.battery=80; s.permission=true;
      if (['marka','pil','kart'].includes(state)) s.modal=state;
      else if (state==='long'){s.page='rota';s.target='ankara';s.stops=['bolu'];}
      else if (['drive','warning','quick','results','edit','text'].includes(state)){
        s.page='drive'; s.camera=state==='warning';
        if (['quick','results','edit'].includes(state)) s.mode=state;
        if (state==='results') s.category=2;
        if (state==='text'){s.mode='results';s.category=5;}
      } else s.page=state;
    }
    render();fit();
  },state);
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all(Array.from(document.querySelectorAll('#screen img'),img=>img.decode()));
  });
  return page.locator('#phone').screenshot({animations:'disabled'});
}

// One renderer per size and theme. A broken screen doesn't cancel its neighbours.
export async function matrix(browser,{sizes,themes,languages,compare=false},visit){
  for(const size of sizes) for(const theme of themes){
    const folder=size.join('x')+'-'+theme;
    let app,ref;
    const names=Object.keys(screens).filter(n=>!compare||screens[n][1]);
    try{
      app=await deadline(open(browser,{size,theme,tiles:true}),26000);
      if(compare) ref=await deadline(open(browser,{dir:approved,kind:'approved',size,theme}),18000);
      for (const lang of languages) for(const name of names){
        if (screens[name][2] && lang!==screens[name][2]) continue;
        const label=folder+'/'+name+'/'+lang;
        try{
          await deadline(scene(app.page,name,lang),13500);
          await deadline(visit({app,ref,name,label,folder,theme,lang}),15000);
          if (['harita','surus'].includes(name) && lang==='tr'){
            const ok=await deadline(app.page.evaluate(()=>!!fixture.map && fixture.map.isStyleLoaded()),3000);
            report(label+' harita',ok && !app.net.tileErrors,app.net.tileErrors,ok?'':'harita yüklenmedi');
          }
        }catch(e){report(label+' ekran',false,1,e.message.slice(0,480));}
        for (const [kind,ctx] of [['uygulama',app],['deneme',ref]]){
          if (!ctx) continue;
          const errors=ctx.errors.splice(0);
          report(label+' '+kind+' konsol hatası',!errors.length,errors.length,errors.slice(0,2).join(' ').slice(0,480));
        }
      }
    }catch(e){
      for(const lang of languages) for(const name of names) if (!screens[name][2] || lang===screens[name][2]) report(folder+'/'+name+'/'+lang+' açılış',false,1,e.message.slice(0,260));
    }finally{
      for(const ctx of browser.contexts()) await deadline(ctx.close(),5000).catch(()=>{});
    }
  }
}

import sharp from 'sharp';
import {run,open,save,deadline,base,root,report} from './check-browser.mjs';

async function capture(browser,dir,size,label){
  const {page,context,errors}=await open(browser,{dir,kind:'site',size});
  try{
    await page.waitForFunction(()=>!window.EVP_FLAGS && !document.documentElement.classList.contains('native') &&
      document.querySelector('#locations.on') && document.querySelector('#st-meta b'));
    await page.waitForSelector('.mapbox.live');
    await page.evaluate(async()=>{
      document.querySelectorAll('video').forEach(v=>{v.pause();v.currentTime=0;});
      await document.fonts.ready;
    });
    await page.waitForTimeout(1200);
    const png=await page.screenshot({animations:'disabled'});
    await save('site/'+label+'.png',png);
    const actions=await page.evaluate(()=>{
      const layer=document.querySelector('#map-lay [data-l=st]');
      const state=()=>[layer.getAttribute('aria-pressed'),localStorage.getItem('evpark-layers')];
      const steps=[state()];
      layer.click(); steps.push(state());
      layer.click(); steps.push(state());
      const from=document.querySelector('#rp-a'),to=document.querySelector('#rp-b');
      from.value='A'; to.value='B'; document.querySelector('#rp-sw').click();
      return {steps,from:from.value,to:to.value};
    });
    report(label+'/harita/tr konsol hatası',!errors.length,errors.length,errors.slice(0,2).join(' '));
    return {pixels:await sharp(png).ensureAlpha().raw().toBuffer(),actions};
  }finally{await context.close();}
}
await run(async browser=>{
  for(const [kind,size] of [['telefon',[390,844]],['masaustu',[1440,900]]]){
    const pair=[];
    for(const [name,dir] of [['taban',base],['depo',root]]){
      const label=kind+'-'+name;
      try{pair.push(await deadline(capture(browser,dir,size,label),24000));}
      catch(e){report(label+'/harita/tr açılış',false,1,e.message);}
    }
    if(pair.length!==2)continue;
    const [a,b]=pair.map(p=>p.pixels), diff=Buffer.alloc(a.length);
    const actions=pair[1].actions, [[initial],[changed],[restored]]=actions.steps;
    report(kind+'/tr katman ve rota başlangıcı',initial!==changed && initial===restored &&
      actions.from==='B' && actions.to==='A' && JSON.stringify(actions)===JSON.stringify(pair[0].actions),
      3,JSON.stringify(actions));
    let pixels=0;
    for(let i=0;i<a.length;i+=4){
      if(a.readUInt32LE(i)!==b.readUInt32LE(i)){pixels++;diff[i]=255;}
      diff[i+3]=255;
    }
    report(kind+'/harita/tr farklı piksel',pixels===0,pixels,'/ '+a.length/4);
    await save('site/'+kind+'-fark.png',await sharp(diff,{raw:{width:size[0],height:size[1],channels:4}}).png().toBuffer());
  }
});

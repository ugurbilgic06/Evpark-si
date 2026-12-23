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
    report(label+'/harita/tr konsol hatası',!errors.length,errors.length,errors.slice(0,2).join(' '));
    return sharp(png).ensureAlpha().raw().toBuffer();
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
    const [a,b]=pair, diff=Buffer.alloc(a.length);
    let pixels=0;
    for(let i=0;i<a.length;i+=4){
      if(a.readUInt32LE(i)!==b.readUInt32LE(i)){pixels++;diff[i]=255;}
      diff[i+3]=255;
    }
    report(kind+'/harita/tr farklı piksel',pixels===0,pixels,'/ '+a.length/4);
    await save('site/'+kind+'-fark.png',await sharp(diff,{raw:{width:size[0],height:size[1],channels:4}}).png().toBuffer());
  }
});

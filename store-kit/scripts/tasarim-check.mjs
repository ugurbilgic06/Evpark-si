import {run,report,save,themes,sizes,languages} from './check-browser.mjs';
import {screens,matrix,driveNames} from './check-screens.mjs';

// Run in the page so layout, fonts, occlusion and the active dictionary
// are those of this WebView. Use the weakest stop of each CSS gradient.
function inspect({name,main,lang,driving}){
  const $=s=>document.querySelector(s);
  const modal=$('dialog[open]'),panel=$('#nav-panel:not([hidden])');
  const scope=modal || panel || (driving?$('#nav'):$('#onb:not([hidden])')||document.body);
  const sx=innerWidth,sy=innerHeight,cs=getComputedStyle.bind(window);
  const label=e=>e.id || (e.tagName+'.'+e.className).slice(0,70);
  const inside=r=>r.width>0 && r.height>0 && r.top>=-.5 && r.left>=-.5 && r.right<=sx+.5 && r.bottom<=sy+.5;
  function shown(e,r=e.getBoundingClientRect()){
    if (!r.width || !r.height || r.right<=0 || r.bottom<=0 || r.left>=sx || r.top>=sy || cs(e).visibility!=='visible') return false;
    const x=(Math.max(0,r.left)+Math.min(sx,r.right))/2,y=(Math.max(0,r.top)+Math.min(sy,r.bottom))/2;
    const hit=document.elementFromPoint(x,y);
    return !!hit && (hit===e || e.contains(hit) || (cs(e).pointerEvents==='none' && hit.contains(e)));
  }
  const action=$(main),bounds=action?.getBoundingClientRect();
  const cta=!!bounds && inside(bounds) && shown(action,bounds) && !action.disabled;
  const over=[],small=[],raw=[],low=[];
  let checked=0,min=Infinity,targets=0;
  if (document.documentElement.scrollWidth>sx+1) over.push('body+'+(document.documentElement.scrollWidth-sx));
  const hidden='style,script,[hidden],.vh,.sr,.view:not(.on)';
  for(const e of scope.querySelectorAll('*')){
    if (!(e instanceof HTMLElement) || e.closest(hidden)) continue;
    const rect=e.getBoundingClientRect();
    if (!shown(e,rect)) continue;
    if ((rect.left< -1 || rect.right>sx+1) && !e.closest('.maplibregl-canvas-container,.thumbs,.sights')) over.push(label(e));
    if (e.clientWidth && e.scrollWidth>e.clientWidth+1 && !['auto','scroll'].includes(cs(e).overflowX) &&
      cs(e).textOverflow!=='ellipsis' && !e.closest('.mapbox') && cs(e).display!=='inline') over.push(label(e)+'+'+(e.scrollWidth-e.clientWidth));
    if(driving && e.matches('button,a[href],input,select,summary,[role=button]')){
      targets++;
      if (Math.min(rect.width,rect.height)<55.99) small.push(label(e)+' '+Math.round(rect.width)+'×'+Math.round(rect.height));
    }
  }
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),colors=new Map();
  function rgb(s){
    if(!colors.has(s)){
      ctx.clearRect(0,0,1,1); ctx.fillStyle=s;ctx.fillRect(0,0,1,1);
      const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;colors.set(s,[r,g,b,a/255]);
    }
    return colors.get(s);
  }
  const luminance=c=>[.2126,.7152,.0722].reduce((sum,k,i)=>{
    const a=c[i]/255;
    return sum+k*(a<=.04045?a/12.92:((a+.055)/1.055)**2.4);
  },.05);
  function mix(a,b,alpha=a[3]){return [0,1,2].map(i=>a[i]*alpha+b[i]*(1-alpha)).concat(1);}
  const bgs=new Map();
  function bg(e){
    if (!e) return [[255,255,255,1]];
    if (bgs.has(e))return bgs.get(e);
    const style=cs(e),fill=rgb(style.backgroundColor);
    let list=fill[3]===1?[fill]:fill[3]===0?bg(e.parentElement):bg(e.parentElement).map(c=>mix(fill,c));
    if(style.backgroundImage.includes('gradient(')){
      const stops=style.backgroundImage.match(/rgba?\([^)]+\)/g)?.map(rgb)||[];
      if(stops.length)list=stops.flatMap(s=>s[3]===1?[s]:list.map(c=>mix(s,c)));
    }
    bgs.set(e,list);return list;
  }
  const li=languagesIndex(lang),norm=s=>s.replace(/\d+(?:[.,:]\d+)*/g,'#').replace(/\s+/g,' ').trim();
  function languagesIndex(l){return 'tr de es fr it pt nl pl ru ar ko zh ja'.split(' ').indexOf(l);}
  const localized=new Set(Object.values(I18N).map(row=>norm(row[li]||'')));
  const phrases=Object.keys(I18N).filter(k=>k.includes('%s') && /[a-zA-Z]{4}/.test(k.replaceAll('%s','')) && I18N[k][li]!==k)
    .map(k=>new RegExp('^'+k.split('%s').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.+?')+'$'));
  function check(e,text,pseudo){
    const t=norm(text); if (!t) return;
    const credit=t==='Data from' && e.closest('.maplibregl-ctrl-attrib-inner'); // Provider licence attribution must remain verbatim.
    const unit=e.id==='c-type' && /^(AC|DC) # kW$/.test(t); // Current type and SI power unit, not English prose.
    if(!credit && !unit && /[a-z]/i.test(t) && !localized.has(t)){
      const translated=I18N[t]?.[li];
      const original=!pseudo && e.localName!=='select' && e.closest('[data-raw]')===null;
      if ((translated && norm(translated)!==t) ||
        (!translated && (phrases.some(r=>r.test(t)) || (original && /\b(the|your|you|with|please|this|from|when|will|where|how|our|here)\b/i.test(t) && /[a-z]+ [a-z]+/i.test(t))))) raw.push(t.slice(0,100));
    }
    const style=cs(e,pseudo||null),fg=rgb(style.color);
    let opacity=fg[3]*(pseudo?Number(style.opacity):1);
    for(let p=e;p;p=p.parentElement) opacity*=Number(cs(p).opacity);
    if(opacity===0)return;
    const ratio=Math.min(...bg(e).map(c=>{
      const a=luminance(c),b=luminance(mix(fg,c,opacity));return Math.max(a,b)/Math.min(a,b);
    }));
    min=Math.min(min,ratio);checked++;
    if(ratio<4.5)low.push(label(e)+' '+text.trim().slice(0,36)+' '+ratio.toFixed(2));
  }
  const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode())){
    const e=node.parentElement;
    if (!node.textContent.trim() || e.closest(hidden+',option,svg'))continue;
    const range=document.createRange();range.selectNodeContents(node);
    if ([...range.getClientRects()].some(r=>shown(e,r)))check(e,node.textContent);
  }
  for(const e of scope.querySelectorAll('input,select,textarea')){
    if (e.closest(hidden) || !shown(e) || cs(e).opacity==='0' || ['range','checkbox','radio','hidden'].includes(e.type))continue;
    const t=e.selectedOptions?.[0]?.textContent||e.value;
    if (t) check(e,t);else if(e.placeholder)check(e,e.placeholder,'::placeholder');
  }
  const functional=[];
  function overlap(a,b){
    const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
    return x.width && y.width && x.left<y.right && x.right>y.left && x.bottom>y.top && x.top<y.bottom;
  }
  if(name==='karsilama'){
    const info=$('#ev-location + .ev-location-info'), copy=$('.ev-privacy .onb-p');
    if (!info?.textContent || info.textContent!==copy?.textContent || !shown(info)) functional.push('konum açıklaması');
    if (!$('#ev-hero use[href="#ev-bolt"]') || !$('#ev-bolt path') || !shown($('.ev-art'))) functional.push('şimşek');
  }
  if (['kategoriler','yol-ustu','yazarak-ara','duraklar'].includes(name)){
    const mode=panel?.dataset.mode, quick=mode==='quick', list=$('#nav-results');
    function sheet(camera,keyboard=false){
      const {height,offsetTop}=visualViewport, rect=panel.getBoundingClientRect();
      if (Math.abs(rect.bottom-height-offsetTop)>1 || rect.height>height*.63 ||
          (!keyboard && rect.height<height*(quick ? .29 : .4))) functional.push('panel '+JSON.stringify(rect));
      if (cs(list).overflowY!=='auto' || list.clientHeight<56 || list.getBoundingClientRect().bottom>rect.bottom+1)
        functional.push('liste '+list.clientHeight);
      const guidance=$('#nav-i').classList.contains('sr')?'#nav-r':'#nav-i';
      const required=['#nav-ic','#nav-d',guidance,'.ev-speed'];
      if(camera) required.push('#nav-cam');
      for (const selector of required){
        const el=$(selector), r=el.getBoundingClientRect();
        if (!shown(el) || r.top<offsetTop-.5 || r.bottom>rect.top+.5 || !inside(r)) functional.push(selector+' '+JSON.stringify(r));
      }
      if (!$('#nav-sp b')?.textContent || overlap($('.ev-speed'),$(guidance)) ||
          (camera && overlap($('.ev-speed'),$('#nav-cam')))) functional.push('hız');
      if (mode==='text' && (!shown($('#nav-q')) || $('#nav-q').getBoundingClientRect().bottom>rect.bottom)) functional.push('klavye');
    }
    if (quick && (panel.querySelector('.ev-panel-title') || list.querySelectorAll('[data-category]').length!==6))
      functional.push('ikinci başlık');
    if (mode==='results' || mode==='text'){
      const go=list.querySelector('.ev-result .ev-key');
      if (go?.textContent!==I18N['Change destination'][li]) functional.push('hedef');
    }
    if (lang==='tr' && mode==='edit' && !list.querySelector('[data-at] small')?.textContent.includes('km sonra')) functional.push('mesafe');
    sheet(false);
    const v=visualViewport;
    try {
      fixture.camera(true); panel.fit(); sheet(true);
      if (mode==='text'){
        // Simulate the keyboard reducing and panning the visual viewport
        // without resizing the underlying layout viewport.
        Object.defineProperties(v,{height:{value:sy-Math.min(375,Math.floor(sy*.47)),configurable:true},
          offsetTop:{value:24,configurable:true}});
        v.dispatchEvent(new Event('resize'));
        sheet(true,true);
        if (document.activeElement!==$('#nav-q')) functional.push('arama odağı');
        list.scrollTop=list.scrollHeight;
        if (list.scrollHeight>list.clientHeight && !list.scrollTop) functional.push('kaydırma');
        list.scrollTop=0;
      }
    } finally {
      if(mode==='text'){delete v.height;delete v.offsetTop;}
      fixture.camera(false);panel.fit();
    }
  }
  if(name==='yol-ustu'){
    const arrow=$('#nav-panel .ev-back svg');
    if(!arrow || (cs(arrow).transform==='none')!==(lang==='ar')) functional.push('geri oku');
  }
  if(name==='hava'){
    const card=$('.ev-weather .wx .card');
    for(const el of [card,...document.querySelectorAll('#wx-cities button'),$('#wx-temp')]){
      if (!inside(el.getBoundingClientRect()) || !shown(el) || !el.textContent.trim()) functional.push('hava '+label(el));
    }
  }
  if(name==='harita'){
    for(const tag of document.querySelectorAll('.ev-tag')){
      if(!inside(tag.getBoundingClientRect()) || !shown(tag) ||
        [...document.querySelectorAll('.mapbox .maplibregl-ctrl,.ev-search,.ev-near')].some(b=>overlap(tag,b))) functional.push('fiyat '+tag.textContent);
    }
    if($('.ev-grip').offsetHeight<44) functional.push('tutamaç');
  }
  if(name==='surus'||name==='kamera'){
    const puck=$('#nav .nav-puck');
    if (!puck || !inside(puck.getBoundingClientRect()) || overlap(puck,$('#ev-next')) || overlap(puck,$('#nav .nav-hd'))) functional.push('araç oku');
    const attr=$('#nav .maplibregl-ctrl-attrib'),toggle=attr?.querySelector('summary'),inner=attr?.querySelector('.maplibregl-ctrl-attrib-inner');
    const clear=()=>{
      const r=attr.getBoundingClientRect();
      return inside(r) && shown(toggle) && !Array.from(document.querySelectorAll('#nav .nav-hd button,#nav .nav-bot button,#nav-c')).some(b=>{
        const q=b.getBoundingClientRect();
        return shown(b,q) && r.left<q.right && r.right>q.left && r.top<q.bottom && r.bottom>q.top;
      });
    };
    if(!toggle || !inner || !attr.classList.contains('maplibregl-compact') || inner.offsetHeight || !clear()) functional.push('atıf kapalı konum');
    else {
      toggle.click();
      if(!inner.offsetHeight || !inner.querySelector('a[href]') || !clear()) functional.push('atıf açma');
      for(const source of ['OpenFreeMap','OpenStreetMap']){
        if(!inner.textContent.includes(source)) functional.push('atıf '+source);
      }
      toggle.click();
      if(inner.offsetHeight) functional.push('atıf kapatma');
    }
    if(!(fixture.map?.getPitch()>0)) functional.push('sürüş eğimi');
    if(!$('#ev-next') || !shown($('#ev-next')) || !$('#ev-next small') || !$('#ev-next b')) functional.push('sıradaki durak');
  }
  if(['rota','sarj-plani','surus','kamera'].includes(name)){
    const route=fixture.map;
    if(!route?.getLayer('rt-ln') || route.getPaintProperty('rt-ln','line-color')!=='#ffc400' ||
      route.getPaintProperty('rt-cs','line-color')!=='#292c30') functional.push('rota rengi');
  }
  if(name==='rota'||name==='sarj-plani'){
    if(!$('.tabs a.on[href="#trip"]') || $('.tabs a.on[href="#locations"]')) functional.push('rota sekmesi');
    for(const id of ['st-cl','st-cn','st-pt']){
      if(fixture.map?.getLayoutProperty(id,'visibility')!=='none') functional.push('katman '+id);
    }
    for(const marker of document.querySelectorAll('.ev-pin,.ev-route-kw')){
      if(Math.min(marker.offsetWidth,marker.offsetHeight)<44) functional.push('plan işareti '+marker.textContent);
    }
    const map=fixture.map, co=fixture.plan.alts[fixture.plan.ai].co, rect=map.getContainer().getBoundingClientRect();
    for(const point of [co[0],co.at(-1)]){
      const p=map.project(point);
      if(p.x<0 || p.x>rect.width || p.y<0 || p.y>rect.height ||
         document.elementFromPoint(p.x+rect.left,p.y+rect.top)?.closest('.ev-search,.maplibregl-ctrl,#rt')) functional.push('rota ucu '+JSON.stringify(p));
    }
    if(name==='sarj-plani' && !$('.ev-suggestion .ev-transition')) functional.push('şarj yüzdeleri');
    const fast=$('#rt .ev-fast-key');
    if($('#rt-al .ev-fast a') && (!fast || !inside(fast.getBoundingClientRect()) || !shown(fast))) functional.push('hızlı şarj listesi');
  }
  if(name==='istasyon-fiyat' && !$('#site .ev-price')?.textContent.includes('/kWh')) functional.push('istasyon fiyatı');
  if(name==='pil'){
    const field=$('#ev-level'),slider=$('#ev-slide'),output=$('#ev-slide+output'),old=field.value;
    const change=(e,v)=>{e.value=v; e.dispatchEvent(new Event('input'));};
    change(field,'35'); const range=output.textContent;
    if(slider.value!=='35' || !range) functional.push('sayıdan kaydırıcıya');
    change(slider,'65');
    if(field.value!=='65' || !output.textContent || output.textContent===range) functional.push('kaydırıcıdan sayıya');
    change(field,old);
  }
  return {functional,over:[...new Set(over)],small,targets,cta,rect:bounds?.toJSON(),raw:[...new Set(raw)],low,min,checked,
    dir:document.documentElement.dir,actual:document.documentElement.lang.split('-')[0]};
}
await run(browser=>matrix(browser,{sizes,themes,languages},async({app,name,label,folder,lang})=>{
  const driving=driveNames.includes(name);
  if(lang==='tr'){
    const png=await app.page.screenshot({animations:'disabled'});
    await save('ekran/'+folder+'/'+name+'.png',png);report(label+' PNG',png.length>0,png.length,'bayt');
  }
  const m=await app.page.evaluate(inspect,{name,main:screens[name][0],lang,driving});
  const list=(key,values)=>report(label+' '+key,!values.length,values.length,values.slice(0,6).join(' | '));
  list('taşma',m.over);
  if(['karsilama','kategoriler','yazarak-ara','duraklar','harita','hava','yol-ustu','surus','kamera','rota','sarj-plani','pil','istasyon-fiyat'].includes(name)) list('işlev',m.functional);
  report(label+' ana düğme',m.cta,Number(m.cta),m.cta?'':JSON.stringify(m.rect));
  if(driving)report(label+' dokunma',m.targets>0&&!m.small.length,m.targets,m.small.join(' | '));
  report(label+' kontrast',m.checked>0&&!m.low.length,m.min.toFixed(2),m.checked+' metin '+m.low.slice(0,6).join(' | '));
  report(label+' dil ve yön',m.actual===lang && m.dir===(lang==='ar'?'rtl':'ltr'),1,m.actual+' '+m.dir);
  list('İngilizce',m.raw);
}));

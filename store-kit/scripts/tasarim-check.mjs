import {run,report,save,themes,sizes,languages} from './check-browser.mjs';
import {screens,matrix,driveNames} from './check-screens.mjs';

// Run in the page so layout, fonts, occlusion and the active dictionary
// are those of this WebView. Use the weakest stop of each CSS gradient.
function inspect({main,lang,driving}){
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
    if(/[a-z]/i.test(t) && !localized.has(t)){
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
  return {over:[...new Set(over)],small,targets,cta,rect:bounds?.toJSON(),raw:[...new Set(raw)],low,min,checked,
    dir:document.documentElement.dir,actual:document.documentElement.lang.split('-')[0]};
}
await run(browser=>matrix(browser,{sizes,themes,languages},async({app,name,label,folder,lang})=>{
  const driving=driveNames.includes(name);
  if(lang==='tr'){
    const png=await app.page.screenshot({animations:'disabled'});
    await save('ekran/'+folder+'/'+name+'.png',png);report(label+' PNG',png.length>0,png.length,'bayt');
  }
  const m=await app.page.evaluate(inspect,{main:screens[name][0],lang,driving});
  const list=(key,values)=>report(label+' '+key,!values.length,values.length,values.slice(0,6).join(' | '));
  list('taşma',m.over);
  report(label+' ana düğme',m.cta,Number(m.cta),m.cta?'':JSON.stringify(m.rect));
  if(driving)report(label+' dokunma',m.targets>0&&!m.small.length,m.targets,m.small.join(' | '));
  report(label+' kontrast',m.checked>0&&!m.low.length,m.min.toFixed(2),m.checked+' metin '+m.low.slice(0,6).join(' | '));
  report(label+' dil ve yön',m.actual===lang && m.dir===(lang==='ar'?'rtl':'ltr'),1,m.actual+' '+m.dir);
  list('İngilizce',m.raw);
}));

// store-kit/ içinden: node scripts/harita-onizleme.mjs
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= fileURLToPath(new URL('../../../pw-browsers/',import.meta.url));
const {run,open,save,report,deadline,root}=await import('./check-browser.mjs');
const {scene}=await import('./check-screens.mjs');
const {appHtml}=await import('./app-html.mjs');

// The shared HTML, icons and injection points are unchanged since the cinema build.
function cinema(flags,source){
  let html=appHtml(flags,source);
  for(const file of ['store-kit/app-design.js','store-kit/app-design.css']){
    const current=readFileSync(root+file,'utf8');
    const old=execFileSync('git',['show','c53724e:'+file],{cwd:root,encoding:'utf8'});
    if(html.split(current).length!==2) throw Error('Tasarım bölümü bulunamadı '+file);
    html=html.replace(current,()=>old);
  }
  return html;
}
const frames=[], folder='harita/';
const list='.ev-stack > .ev-list';
const settle=p=>p.evaluate(async()=>{
  await document.fonts.ready;
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
});
async function mapReady({page:p,net},name){
  await p.waitForFunction(()=>fixture.map?.loaded() && !fixture.map.isMoving() &&
    fixture.map.getLayer('st-pt'),null,{timeout:20000});
  const count=await p.evaluate(()=>{
    const m=fixture.map,s=m.getStyle().sources;
    return m.queryRenderedFeatures().filter(f=>s[f.source]?.type==='vector' && f.sourceLayer).length;
  });
  report(name+' gerçek harita',count>0 && !net.tileErrors,count,'karo hatası '+net.tileErrors);
}
async function shot(p,key,label){
  await settle(p);
  const bytes=await p.screenshot({animations:'disabled',timeout:8000});
  await save(folder+key+'.png',bytes);
  const frame={label,src:'data:image/png;base64,'+bytes.toString('base64')};
  frames.push(frame);
  return frame;
}

// Only the list viewport may crop a row in transit. Centre every item in
// turn and measure all of its text fragments, ancestors and tap targets.
async function inspectList(selector){
  const box=document.querySelector(selector),head=document.querySelector('.ev-sort');
  const search=document.querySelector('.ev-search'), rows=[...box.querySelectorAll('.st-row')];
  const errors=new Set(), rect=e=>e.getBoundingClientRect();
  const mark=(e,why)=>errors.add(why+' '+(e.id||e.className||e.localName)+' '+e.textContent.trim().slice(0,40));
  const inside=(a,b)=>a.left>=b.left-1 && a.right<=b.right+1 && a.top>=b.top-1 && a.bottom<=b.bottom+1;
  const viewport={left:0,top:0,right:innerWidth,bottom:rect(document.querySelector('nav.tabs')).top};
  const hit=(e,r)=>e.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2));
  const top=rect(head).top, searchTop=rect(search).top, frame=rect(box);
  if(rows.length!==5 || !inside(frame,viewport) || frame.height<innerHeight*.45 ||
    frame.top<rect(head).bottom-1 || rect(search).bottom>top+1) errors.add('Liste veya başlık boyutu');
  if(box.scrollWidth>box.clientWidth+1 || document.documentElement.scrollWidth>innerWidth+1) errors.add('Yatay taşma');
  function check(el,bounds){
    const r=rect(el);
    if(!r.width || !r.height || !inside(r,bounds)) mark(el,'Kesik kutu');
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange(),lines=[];
    for(let n;n=walker.nextNode();){
      const parent=n.parentElement;
      if(!n.data.trim() || parent.closest('svg')) continue;
      // The full sheet intentionally uses a search field without the map wordmark.
      if(el===search && parent.closest('.ev-brand')) continue;
      range.selectNodeContents(n);
      const parts=[...range.getClientRects()].filter(a=>a.width>0 && a.height>0);
      if(!parts.length) mark(parent,'Gizli metin');
      for(const a of parts){
        if(!inside(a,r) || !inside(a,bounds) || !hit(parent,a)) mark(parent,'Örtülü veya kesik metin');
        for(let node=parent;node && node!==el;node=node.parentElement){
          const s=getComputedStyle(node);
          if(s.visibility!=='visible' || +s.opacity===0 ||
            ((s.overflowX!=='visible'||s.overflowY!=='visible') && !inside(a,rect(node)))) mark(node,'Metin kırpıldı');
        }
        if(lines.some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
          Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)) mark(parent,'Metin çakışması');
        lines.push(a);
      }
    }
    for(const e of [el,...el.querySelectorAll('*')]){
      if(!(e instanceof HTMLElement)) continue;
      if(e.clientWidth && e.scrollWidth>e.clientWidth+1) mark(e,'Yatay taşma');
      if(e.matches('a,button') && (!hit(e,rect(e)) || Math.min(rect(e).width,rect(e).height)<43.99)) mark(e,'Erişilemeyen düğme');
    }
  }
  if(!search.querySelector('.ev-well span')?.innerText.trim() || head.querySelectorAll('button').length!==3)
    errors.add('Eksik arama veya sıralama');
  const initial=box.scrollTop;
  let max=0;
  for(const el of box.querySelectorAll('.st-row,.st-bar,.ev-discover h3,[data-explore]')){
    box.scrollTop+=rect(el).top-frame.top-(frame.height-rect(el).height)/2;
    await new Promise(requestAnimationFrame);
    max=Math.max(max,box.scrollTop);
    if(Math.abs(rect(head).top-top)>.5 || Math.abs(rect(search).top-searchTop)>.5 || Math.abs(rect(box).top-frame.top)>.5)
      errors.add('Başlık kaydı');
    if(el.matches('.st-row')){
      for(const s of ['b','.kw-c+span small','.kw','.kw-c small','.go-rt','.fav-st']){
        if(!el.querySelector(s)?.textContent.trim()) mark(el,'Eksik alan '+s);
      }
    }
    check(el,frame);
    check(head,viewport);
    check(search,viewport);
  }
  box.scrollTop=initial;
  if(max<frame.height/2) errors.add('Liste kaymadı');
  return [...errors];
}

async function capture(browser,size,theme,mode){
  const denied=mode==='denied',old=mode==='before',small=size[0]===360;
  const prefix=size.join('x')+'-'+theme+'-', caption=(theme==='gece'?'Gece':'Gündüz')+' · ';
  const app=await deadline(open(browser,{size,theme,tiles:true,denied,build:old?cinema:appHtml}),30000);
  const {page:p,context,net,errors}=app;
  const take=(id,text)=>shot(p,prefix+id,(small?'360×640 · ':'')+caption+text);
  const state=s=>p.waitForSelector('.ev-near[data-size='+s+']');
  try{
    if(!denied) await scene(p,'harita','tr');
    await p.waitForSelector('.ev-near [data-kind='+(denied?'count':'nearest')+']');
    await settle(p);
    await mapReady(app,prefix+mode);
    if(denied){
      await p.click('#st-near');
      await state('full');
      await p.waitForFunction(()=>document.querySelector('#st-list').innerText.includes('Konum'));
      await take('konumsuz','Yakınımdaki istasyonlar · konum kapalı');
      return;
    }
    if(old) return await shot(p,prefix+'onceki','Önceki (sinema)');
    const closed=await take('kapali','Kapalı');
    const cards=await p.locator('.ev-near .ev-highlight:visible').count();
    report(prefix+'kapalı',await p.isHidden(list) && cards===1,cards);
    await p.click('.ev-grip');
    await state('half');
    await mapReady(app,prefix+'yarım');
    const halfY=(await p.locator('.ev-near').boundingBox()).y;
    if(!small) await take('yarim','Yarım');
    const visible=await p.locator(list).evaluate(el=>{
      const r=el.getBoundingClientRect();
      const rows=[...el.querySelectorAll('.st-row')].filter(e=>e.offsetHeight);
      return rows.length && rows.every(e=>e.getBoundingClientRect().bottom<=r.bottom+1) && getComputedStyle(el).overflowY==='clip';
    });
    report(prefix+'yarım satırlar',!!visible,+!!visible);
    const wheel=async delta=>{
      const b=await p.locator(list).boundingBox();
      await p.mouse.move(b.x+b.width/2,b.y+b.height/2);
      await p.mouse.wheel(0,delta);
    };
    await wheel(220);
    await state('full');
    await settle(p);
    const offset=await p.locator(list).evaluate(el=>el.scrollTop);
    report(prefix+'önce genişleme',offset===0,offset);
    await take('tam','Tam');
    for(const id of ['nearest','cheapest','power']){
      await p.click('[data-sort='+id+']');
      await settle(p);
      const problems=await p.evaluate(inspectList,list);
      report(prefix+id+' kaydırma ve metin',!problems.length,problems.length,problems.join(' | '));
    }
    await p.click('[data-sort=nearest]');
    if(!small){
      for(const [i,delta] of [130,140].entries()){
        const before=await p.locator(list).evaluate(el=>el.scrollTop);
        await wheel(delta);
        await p.waitForFunction(([s,n])=>document.querySelector(s).scrollTop>n+50,[list,before]);
        await take('kaydir-'+(i+1),'Kaydırma '+(i+1));
      }
      await p.locator(list).evaluate(el=>el.scrollTop+=el.querySelector('.ev-discover').getBoundingClientRect().top-el.getBoundingClientRect().top);
      await take('kesfet','Keşfet');
      await p.click('[data-explore=filters]');
      await p.waitForSelector('#loc-filters [data-f=dc]');
      await take('suzgecler','Keşfet · Süzgeçler');
      await p.click('.ev-near .ev-section-back');
      const y=await p.locator(list).evaluate(el=>el.scrollTop);
      report(prefix+'Keşfet dönüşü',y>0,y);
    }
    // Every header control must drag even when the list has scrolled.
    for(const selector of ['.ev-grip','.ev-sheet-search','[data-sort=power]']){
      await p.locator(list).evaluate(el=>el.scrollTop=el.scrollHeight);
      const r=await p.locator(selector).boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
      await p.mouse.move(x,y);
      await p.mouse.down();
      await p.mouse.move(x,y+halfY*.7,{steps:8});
      await p.mouse.up();
      await state('half');
      await p.click('.ev-grip');
      await state('full');
    }
    await p.click('.ev-grip');
    await state('closed');
    return closed;
  }finally{
    report(prefix+mode+' ağ ve konsol',!net.tileErrors && !errors.length,net.tileErrors+errors.length,errors.slice(0,3).join(' | '));
    await context.close();
  }
}

// Compose locally in a blank tab in the same Playwright session. No image tools or CDN.
async function montage(browser,name,items,cols){
  const p=await browser.newPage();
  try{
    const jpeg=await p.evaluate(async({items,cols})=>{
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
      canvas.width=cols*414+24;canvas.height=Math.ceil(items.length/cols)*910+24;
      c.fillStyle='#10151e';c.fillRect(0,0,canvas.width,canvas.height);
      c.fillStyle='#f3f5fb';c.textAlign='center';c.font='600 18px system-ui';
      for(const [i,{src,label}] of items.entries()){
        const img=new Image();img.src=src;await img.decode();
        const x=219+i%cols*414,y=24+Math.floor(i/cols)*910;
        c.drawImage(img,x-img.width/2,y+(844-img.height)/2);
        c.fillText(label,x,y+(844+img.height)/2+33,390);
      }
      return canvas.toDataURL('image/jpeg',.95).split(',')[1];
    },{items,cols});
    await save(folder+name+'.jpg',Buffer.from(jpeg,'base64'));
  }finally{await p.close();}
}
await run(async browser=>{
  const large=[390,844];
  let night;
  for(const theme of ['gece','gun']){
    const closed=await capture(browser,large,theme,'map');
    if(theme==='gece') night=closed;
    await capture(browser,large,theme,'denied');
  }
  await capture(browser,[360,640],'gece','map');
  const before=await capture(browser,large,'gece','before');
  const after={...night,label:'Yeni (geri dönen)'};
  frames.push(after);
  await montage(browser,'karsilastirma',[before,after],2);
  await montage(browser,'harita-onizleme',frames,4);
  report('Toplu önizleme',frames.length===20,frames.length);
});

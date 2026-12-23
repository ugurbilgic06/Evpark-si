// Online only. Run with node store-kit/scripts/night-preview.mjs after checking out the web sources.
import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const table = JSON.parse(await readFile(new URL('night-map.json', root), 'utf8'));
const out = new URL('store-kit/dist/onizleme/', root);
const views = [
  {name:'konya', center:[32.493,37.872], zoom:15},
  {name:'ankara-motorway', center:[32.82,39.83], zoom:13, motorway:true},
  {name:'amsterdam', center:[4.895,52.373], zoom:15}
];

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
try {
  await mkdir(out,{recursive:true});
  for (const view of views) {
    const page = await browser.newPage({viewport:{width:1280,height:720}, deviceScaleFactor:1});
    page.on('pageerror', e => console.error(e.message));
    await page.setContent('<style>body{margin:0}#map{height:100vh}</style><div id="map"></div>');
    await page.addStyleTag({path:fileURLToPath(new URL('vendor/maplibre-gl.css', root))});
    await page.addScriptTag({path:fileURLToPath(new URL('vendor/maplibre-gl.js', root))});
    await page.evaluate(async ({view,t}) => {
      const map = new maplibregl.Map({container:'map', style:'https://tiles.openfreemap.org/styles/dark',
        center:view.center, zoom:view.motorway ? 9.5 : view.zoom, interactive:false, fadeDuration:0, preserveDrawingBuffer:true});
      const idle = () => new Promise((resolve,reject) => {
        const timer = setTimeout(()=>reject(new Error('Map did not settle for '+view.name)),60000);
        map.once('idle',()=>{ clearTimeout(timer); resolve(); });
        map.triggerRepaint();
      });
      await idle();
      const layers = map.getStyle().layers;
      const road = new RegExp(t.roadPattern), excluded = new RegExp(t.excludePattern);
      const place = new RegExp(t.placePattern), water = new RegExp(t.waterPattern);
      const key = l => (l.id+' '+(l['source-layer'] || '')).toLowerCase();
      const roads = l => road.test(key(l)) && !excluded.test(key(l));
      const ids = layers.filter(l=>l.type==='line' && roads(l)).map(l=>l.id);
      // Sample the actual roads once. Find a motorway in the Ankara overview before zooming in.
      function sample() {
        const size = map.getContainer(), w = size.clientWidth/2, h = size.clientHeight/2;
        let best, score = -Infinity;
        for (const f of map.queryRenderedFeatures({layers:ids})) {
          const cls = f.properties.class;
          if (view.motorway ? cls!=='motorway' : !/^(primary|secondary|tertiary|minor|trunk)$/.test(cls)) continue;
          const lines = f.geometry.type==='LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
          for (const line of lines) for (let i=1;i<line.length;i++) {
            const a=map.project(line[i-1]), b=map.project(line[i]);
            const x=(a.x+b.x)/2, y=(a.y+b.y)/2;
            const s = Math.min(220,a.dist(b)) - Math.hypot(w-x,h-y);
            if (s>score) {
              score=s;
              best={line, point:map.unproject([x,y]), angle:Math.atan2(b.x-a.x,a.y-b.y)*180/Math.PI};
            }
          }
        }
        if (!best) throw new Error('No matching road tiles for '+view.name);
        return best;
      }
      if (view.motorway) {
        map.jumpTo({center:sample().point,zoom:view.zoom});
        await idle();
      }
      const route=sample();
      map.jumpTo({center:route.point});
      await idle();
      map.addSource('sample',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:route.line}}});
      for (const [id,color,width] of [['casing','#FFFFFF',12],['route','#2F6BFF',7]]) {
        map.addLayer({id,type:'line',source:'sample',layout:{'line-cap':'round','line-join':'round'},
          paint:{'line-color':color,'line-width':width}});
      }
      const el=document.createElement('div');
      el.innerHTML='<svg width="48" height="48" viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="white"/><circle cx="48" cy="48" r="33" fill="#2F6BFF"/><path fill="white" d="M48 22L66 66L48 56L30 66Z"/></svg>';
      new maplibregl.Marker({element:el,rotation:route.angle}).setLngLat(route.point).addTo(map);
      window.renderNight = async after => {
        map.resize();
        if (after) {
          for (const l of layers) {
            const k=key(l);
            const paint = (p,v)=>map.setPaintProperty(l.id,p,v);
            if (l.id===t.hide) map.removeLayer(l.id);
            else if (l.type==='background') paint('background-color',t.land);
            else if (l.type==='fill' && water.test(k)) {
              paint('fill-color',t.water); paint('fill-opacity',1);
            } else if (l.type==='line' && roads(l)) {
              paint('line-color',t.roadColor); paint('line-width',t.roadWidth); paint('line-opacity',1);
            } else if (l.type==='symbol' && (roads(l)||place.test(k))) {
              paint('text-color',t.text); paint('text-opacity',1);
              paint('text-halo-color',t.halo); paint('text-halo-width',t.haloWidth);
              map.setLayoutProperty(l.id,'text-size',place.test(k)?t.placeSize:t.roadSize);
            }
          }
          for (const id of ['route','casing']) {
            map.setPaintProperty(id,'line-color',t[id]);
            map.setPaintProperty(id,'line-width',t[id+'Width']);
          }
        }
        await idle();
      };
    },{view,t:table});
    for (const stage of ['before','after']) {
      for (const [width,height] of [[1280,720],[800,480]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(apply=>window.renderNight(apply), stage==='after' && width===1280);
        const file = view.name+'-'+width+'x'+height+'-'+stage+'.png';
        await page.screenshot({path:fileURLToPath(new URL(file,out))});
        console.log(file);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}

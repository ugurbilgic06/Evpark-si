import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

// The device bundle and the browser checks use exactly the same injection points.
export function appHtml(flags, html = read('../index.html')) {
  const anchor = '<script src="i18n.js"></script>';
  const slot = '/* APP_DESIGN */';
  for (const marker of [anchor, slot]) {
    if (html.split(marker).length !== 2) throw new Error('Missing or ambiguous ' + marker);
  }
  if (html.lastIndexOf('</style>') > html.indexOf(anchor)) throw new Error('Unexpected late style');
  // Hooks in the bundled copy only. Fail the build if a shared call site changes.
  if (flags.design) {
    const hook = (from, to) => {
      if (html.split(from).length !== 2) throw Error('App hook missing or ambiguous ' + from);
      html = html.replace(from, () => to);
    };
    hook('favs:favs().slice(0, 12)', 'askFav:cmGet("evpark-ask-fav",true), favs:favs().slice(0, 50)');
    hook("op:f.op || ''}; })}).catch", "op:f.op || ''}; })}).then(r=>cockpit?.receiveFavourites(r)).catch");
    hook("var w = e && e.why; CARG", "var w = e && e.why; if (w === 'favourite') return carState(); CARG");
    // A failed storage write must not acknowledge a pending car favourite or start a state loop.
    hook('catch(e){} favDraw(); carState(); if (PUSHON)', 'catch(e){ return; } favDraw(); cockpit?.routeFavourites(); carState(); if (PUSHON)');
    hook('d && !NV && d.alts || []', 'd && d.alts || []');
    hook('return i === (d.ai || 0) ? null', 'return !r || i === (d.ai || 0) ? null');
    hook("hesc(i ? '+' + fmtMin", "hesc(i && t>t0 ? '+' + fmtMin");
    hook("MAP.on('click', 'rt-alt-ln', function(e){", "MAP.on('click', 'rt-alt-ln', function(e){ if (MAP.queryRenderedFeatures(e.point,{layers:['rt-ln']}).length) return;");
    hook("if (f && RT && RT.pick && !NV)", "if (f && NV) return cockpit?.pickWay(+f.properties.i); if (f && RT && RT.pick && !NV)");
    hook('ks.forEach(function(k){ stGet(k, function(dd){ got[k]', 'ks.forEach(function(k){ if(d.cachedOnly && ST[k]===undefined){ if(!--wait) draw(); return; } stGet(k, function(dd){ got[k]');
    hook("'line-color':'#8E98A6', 'line-width':5", "'line-color':'#707985', 'line-width':7");
    hook('navStep(); navCamCheck(); navShow();', 'navStep(); navCamCheck(); navShow(); cockpit?.progress(n);');
    hook('navCred(); if (NV.last) navFix(NV.last.g, true);',
      'navCred(); if (NV.mk) navFollow(NV.mk.getLngLat(), NV.mk.getRotation());');
    hook('setTimeout(function(){ if (NV === n && n.arrived === arrived) navEnd(); }, 15000);',
      'n.closeArrival = setTimeout(function(){ if (NV === n && n.arrived === arrived) navEnd(); }, cockpit ? cockpit.arrivalDelay(n, quiet) : 15000);');
    hook('navSearchClose(); NV = null; liveEnd();', 'navSearchClose(); cockpit?.leaveDrive(n); NV = null; liveEnd();');
  }
  const css = flags.design ? '<style id="app-design">\n' + read('app-design.css') + '</style>\n' : '';
  if (flags.design) html = html.replace(anchor, () => read('app-icons.svg') + '\n' + anchor);
  return html.replace(anchor, () => css + '<script>window.EVP_FLAGS = ' + JSON.stringify(flags) + ';</script>\n' + anchor)
    .replace(slot, () => flags.design ? read('app-design.js') : '');
}

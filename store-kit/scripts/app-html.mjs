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
    hook('favs:favs().slice(0, 12)', 'askFav:cmGet("evpark-ask-fav",true), favs:(cockpit ? cockpit.carFavourites() : favs().slice(0, 50))');
    hook("op:f.op || ''}; })}).catch", "op:f.op || ''}; })}).then(r=>cockpit?.receiveFavourites(r)).catch");
    hook("var w = e && e.why; CARG", "var w = e && e.why; if (w === 'favourite') return carState(); CARG");
    // A failed storage write must not acknowledge a pending car favourite or start a state loop.
    hook('catch(e){} favDraw(); carState(); if (PUSHON)', 'catch(e){ return; } favDraw(); cockpit?.routeFavourites(); carState(); if (PUSHON)');
    hook("var b = $('rt-fav'), on = !!RT && favHas([RT.la, RT.lo], RT.n);",
      "var b = $('rt-fav'), saved = !!RT && !!cockpit?.isPlace(RT), on = saved || !!RT && favHas([RT.la, RT.lo], RT.n); b.disabled = saved;");
    hook('if (!RT) return; favToggle([RT.la, RT.lo]', 'if (!RT || cockpit?.isPlace(RT)) return; favToggle([RT.la, RT.lo]');
    hook('d && !NV && d.alts || []', 'd && d.alts || []');
    hook('return i === (d.ai || 0) ? null', 'return !r || i === (d.ai || 0) ? null');
    hook("MAP.on('click', 'rt-alt-ln', function(e){ var f = e.features && e.features[0]; if (f && RT && RT.pick && !NV) RT.pick(+f.properties.i); });", '');
    hook('if (cockpit && NV) return;\n    if (hit)', 'if (cockpit && !hit && cockpit.tapWay(e)) return;\n    if (cockpit && NV) return;\n    if (hit)');
    hook('if (rtAlong.last && rtAlong.last[1] === RT) rtAlong(rtAlong.last[0], RT);',
      'if (rtAlong.last && rtAlong.last[1] === RT) rtAlong(rtAlong.last[0], RT); else if (cockpit && myCar && cockpit.entered() && RT.alts) rtAlong(RT.alts[RT.ai].co, RT);');
    hook('function rtWays(d){', 'function rtWays(d){ if (cockpit) return cockpit.ways(d);');
    hook("s += ' · ' + (left >= 0 ?", "if (!cockpit || left < 0) s += ' · ' + (left >= 0 ?");
    hook("$('rt-m').textContent = s; }", "$('rt-m').textContent = s; if (cockpit && RT) cockpit.routeLevel(RT); }");
    hook("if (cockpit && !$('nav-panel').hidden) cockpit.editorTime();", "if (cockpit){ cockpit.driveLevel(n); if (!$('nav-panel').hidden) cockpit.editorTime(); }");
    hook("NV.level = +$('car-start').value;", "NV.level = +$('car-start').value; cockpit.driveLevel(NV);");
    hook('function prAt(d, x, k){', 'function prAt(d, x, k, numeric){');
    hook('if (v && cockpit && t && t.cur', 'if (numeric) return v; if (v && cockpit && t && t.cur');
    hook('function stMeta(){', 'function stMeta(){ cockpit?.scheduleSlides();');
    hook('if (use !== stShown) stHere(use);', 'nearFrom.country = use; if (use !== stShown) stHere(use);');
    hook('function followMe(me, l){ NEARME = me;', 'function followMe(me, l){ NEARME = me; cockpit?.scheduleSlides();');
    hook('TAR = j.countries || {};', 'TAR = j.countries || {}; cockpit?.scheduleSlides();');
    // Use a per-way key even when two roads have the same rounded time and length.
    hook("d.wxk = Math.round(r.distance / 100) + '|' + Math.round(r.duration / 60);", "d.wxk = d.alts ? 'way'+d.ai : 'direct';");
    hook('function rtWx(co, d, k, min){ var key = d.wxk;', 'function rtWx(co, d, k, min, key=d.wxk){');
    hook('use = function(b){ var e = 0; seg.forEach', 'use = cockpit && w ? b=>cockpit.chargeUsed(d,0,b) : function(b){ var e = 0; seg.forEach');
    // An alternative can be selected while its preview forecast is still in flight.
    hook('if (RT !== d || d.wxk !== key) return;',
      "if (NV?.d === d && NV.plan?.cachedOnly && key === 'way'+d.ai) return cockpit.remainingPlan(NV,true); "+
      'if (RT !== d) return; if (d.wxk !== key) return cockpit?.ways(d);');
    hook('ks.forEach(function(k){ stGet(k, function(dd){ got[k]', 'ks.forEach(function(k){ if(d.cachedOnly && ST[k]===undefined){ if(!--wait) draw(); return; } stGet(k, function(dd){ got[k]');
    hook("'line-color':'#8E98A6', 'line-width':5", "'line-color':'#707985', 'line-width':7");
    hook('navStep(); navCamCheck(); navShow();', 'navStep(); navCamCheck(); navShow(); cockpit?.progress(n);');
    hook('navCred(); if (NV.last) navFix(NV.last.g, true);',
      'navCred(); if (NV.mk) navFollow(NV.mk.getLngLat(), NV.mk.getRotation());');
    hook('setTimeout(function(){ if (NV === n && n.arrived === arrived) navEnd(); }, 15000);',
      'n.closeArrival = setTimeout(function(){ if (NV === n && n.arrived === arrived) navEnd(); }, cockpit ? cockpit.arrivalDelay(n, quiet) : 15000);');
    hook('navSearchClose(); NV = null; liveEnd();', 'navSearchClose(); cockpit?.leaveDrive(n); NV = null; liveEnd();');
  }
  // The page's content policy must allow the one host the Plus voice packs come from.
  if (/^https:\/\//.test(flags.voicePacks)) {
    if (html.split("connect-src 'self'").length !== 2) throw Error('Missing or ambiguous connect-src');
    html = html.replace("connect-src 'self'", () => "connect-src 'self' " + new URL(flags.voicePacks).origin);
  }
  const css = flags.design ? '<style id="app-design">\n' + read('app-design.css') + '</style>\n' : '';
  if (flags.design) html = html.replace(anchor, () => read('app-icons.svg') + '\n' + anchor);
  return html.replace(anchor, () => css + '<script>window.EVP_FLAGS = ' + JSON.stringify(flags) + ';</script>\n' + anchor)
    .replace(slot, () => flags.design ? read('app-design.js') : '');
}

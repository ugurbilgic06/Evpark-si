// Uses the Android app in an emulator like a driver: first launch without a network that comes back later, welcome, stations near me, a station's card, the back key,
// a route, Evpark's own navigation with the screen locked, dark mode, landscape and large text. Started by store-kit-android-trial.yml:
// node android-trial.mjs trial.apk OUT (VIDEO=1 also films the navigation: OUT/navigation.mp4, for Google Play's foreground service form).
// The page is reached through the WebView's debugger; the back key, the lock and the position go through adb, as on a phone.
// The anonymous counters are blocked (on the wire and in the page), and nothing is sent to the Community, the alerts or the reports.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , APK, OUT = 'out'] = process.argv, APP = 'si.evpark.app', PORT = 9333, HOME = [4.945, 52.2925];
mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 180e3 });
const sh = (...a) => adb('shell', ...a), quiet = (f, or = '') => { try { return f(); } catch { return or; } };
const lines = []; let failed = 0, passed = 0, shots = 0;
const log = s => { lines.push(s); console.log(s); writeFileSync(OUT + '/result.txt', lines.join('\n') + '\n'); };
const is = (name, ok, more) => { ok ? passed++ : failed++; log((ok ? 'ok    ' : 'NOT OK ') + name + (more === undefined || more === '' ? '' : '  · ' + String(typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 700))); return ok; };
const shot = name => { const b = quiet(() => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6, timeout: 60e3 }), null); if (b) writeFileSync(`${OUT}/${String(++shots).padStart(2, '0')}-${name}.png`, b); };
const start = () => quiet(() => sh('am', 'start', '-W', '-n', APP + '/.MainActivity'));
const front = () => quiet(() => sh('dumpsys', 'activity', 'activities')).match(/(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*? ([\w.]+)\/[\w.$]+/)?.[1] ?? '';
// Android 15 keeps Wi-Fi on in airplane mode when it was turned on there before, so Wi-Fi and mobile data are switched too
const plane = on => { sh('cmd', 'connectivity', 'airplane-mode', on ? 'enable' : 'disable'); for (const n of ['wifi', 'data']) quiet(() => sh('svc', n, on ? 'disable' : 'enable')); };
const key = k => sh('input', 'keyevent', String(k));
const at = ([lo, la]) => quiet(() => adb('emu', 'geo', 'fix', lo.toFixed(6), la.toFixed(6)));
const until = async (f, s = 20) => { const end = Date.now() + s * 1000; let v; do { v = await Promise.resolve().then(f).catch(() => null); if (v) return v; await wait(400); } while (Date.now() < end); return v; };

// ---- the page, through the WebView's debugger ----
const MUTE = `(() => { try { localStorage.setItem('evpark-cnt-day', new Date(Date.now() + 108e5).toISOString().slice(0, 10)); } catch {}
  if (window.__mute) return; window.__mute = 1; const f = window.fetch; window.fetch = (u, o) => /evpark-count/.test(String(u && u.url || u)) ? Promise.resolve(new Response(null, { status: 204 })) : f(u, o); })()`;
let ws, no = 0; const open = new Map(), errors = [], replies = new Map();
const send = (method, params = {}) => new Promise((ok, bad) => { const id = ++no; open.set(id, [ok, bad]); setTimeout(() => open.delete(id) && bad(new Error(method + ': no answer')), 60e3); ws.send(JSON.stringify({ id, method, params })); });
const js = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
async function connect() {
  for (let i = 0; i < 150; i++) {
    if (i && i % 50 === 0) start();
    const pid = quiet(() => sh('pidof', APP).trim().split(/\s+/)[0]);
    if (pid) {
      quiet(() => adb('forward', 'tcp:' + PORT, 'localabstract:webview_devtools_remote_' + pid));
      const p = (await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).catch(() => [])).find(x => x.type === 'page' && /localhost/.test(x.url));
      if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((ok, bad) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', () => bad(new Error('debugger refused')), { once: true }); });
        ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id) { const o = open.get(m.id); open.delete(m.id); if (o) m.error ? o[1](new Error(m.error.message)) : o[0](m.result); }
          else if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
          else if (m.method === 'Network.responseReceived') replies.set(m.params.response.url, m.params.requestId); });
        for (const d of ['Runtime', 'Page', 'Network']) await send(d + '.enable');
        await send('Page.addScriptToEvaluateOnNewDocument', { source: MUTE }); await js(MUTE);
        await send('Network.setBlockedURLs', { urls: ['*evpark-count*'] }).catch(() => send('Network.setBlockedURLs', { urlPatterns: [{ urlPattern: 'https://evpark-count.vardan.systems/*', block: true }] })).catch(() => {});
        return; } }
    await wait(500); }
  throw new Error('the WebView cannot be reached'); }
const seen = sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!(e && e.getClientRects().length); })()`);
const size = sel => js(`(() => { const r = document.querySelector(${JSON.stringify(sel)})?.getBoundingClientRect(); return r && [r.width, r.height, innerWidth, innerHeight].map(Math.round); })()`);
const full = async sel => { const z = await size(sel); return !!z && z[0] >= z[2] * .95 && z[1] >= z[3] * .9; };
const click = sel => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.scrollIntoView({ block: 'center' }); e.click(); return true; })()`);
const text = sel => js(`(document.querySelector(${JSON.stringify(sel)})?.textContent || '').replace(/\\s+/g, ' ').trim()`);
const go = async h => { await js(`location.hash = ${JSON.stringify(h)}; scrollTo(0, 0)`); await wait(1200); };
const back = async () => { key(4); await wait(1500); };
let bar = 0; const tap = async sel => { const p = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [(r.left + r.width / 2) * devicePixelRatio, (r.top + r.height / 2) * devicePixelRatio]; })()`); await wait(400); sh('input', 'tap', String(Math.round(p[0])), String(Math.round(p[1] + bar))); await wait(600); };

// ---- the line of a route: polyline6 or GeoJSON, and a point on it ----
const metres = (a, b) => Math.hypot((b[0] - a[0]) * Math.cos((a[1] + b[1]) * Math.PI / 360), b[1] - a[1]) * 111195;
const decode = s => { const out = []; let i = 0, la = 0, lo = 0; while (i < s.length) { for (const k of [0, 1]) { let r = 0, h = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << h; h += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } out.push([lo / 1e6, la / 1e6]); } return out; };
const along = (co, d) => { for (let i = 0; i < co.length - 1; i++) { const l = metres(co[i], co[i + 1]); if (d <= l && l) return [0, 1].map(k => co[i][k] + (co[i + 1][k] - co[i][k]) * d / l); d -= l; } return co.at(-1); };

async function trial() {
  const api = +sh('getprop', 'ro.build.version.sdk').trim(), web = quiet(() => sh('dumpsys', 'webviewupdate').match(/Current WebView package[^\n]*?, ([\d.]+)\)/)?.[1]) || '?';
  log(`Android ${sh('getprop', 'ro.build.version.release').trim()} (API ${api}), WebView ${web}`);
  quiet(() => adb('uninstall', APP)); sh('settings', 'put', 'secure', 'location_mode', '3'); plane(true); adb('logcat', '-c'); adb('install', APK);
  for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']) quiet(() => sh('pm', 'grant', APP, 'android.permission.' + p));
  // a slow emulator's own "Pixel Launcher isn't responding" would lie over the app and take every key
  quiet(() => sh('settings', 'put', 'global', 'hide_error_dialogs', '1')); quiet(() => sh('am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS'));
  // right after its boot the emulator is busy with itself: a first start then can take longer than Android allows, and the app is ended for it
  const load = () => +quiet(() => sh('cat', '/proc/loadavg'), '9').split(' ')[0]; const l0 = load(); await until(() => load() < 3, 75); log(`      load ${l0} after the boot, ${load()} at the first launch`);
  // 1. first launch without a network
  start(); await connect();
  is('first launch without a network shows the welcome', await until(() => seen('.onb-s[data-s="0"] .onb-b'), 30)); await wait(1500); shot('welcome'); is('the welcome fills the screen', await full('#onb'), await size('#onb'));
  for (let i = 0; i < 5 && /Application Not Responding/.test(quiet(() => sh('dumpsys', 'window', 'windows'))); i++) { log('      the emulator shows "not responding" over the app'); quiet(() => sh('am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS')); await wait(4000); }
  const bars = quiet(() => sh('dumpsys', 'window')), high = +(bars.match(/type=(?:ITYPE_STATUS_BAR|statusBars)[^\n]*?frame=\[0,0\]\[\d+,(\d+)\]/)?.[1] || 0), H = +(sh('wm', 'size').match(/x(\d+)\s*$/)?.[1] || 0);
  bar = high; const page = await js('({ h: innerHeight * devicePixelRatio, top: document.getElementById("onb").getBoundingClientRect().top, d: devicePixelRatio })');
  is('the page stays clear of the clock', !high || H - page.h >= high - 2, { screen: H, page: Math.round(page.h), bar: high });
  await back(); is('back on the first step of the first launch leaves the app', front() !== APP, front()); start(); await wait(1500);
  is('and it comes back where it was', front() === APP && await seen('.onb-s[data-s="0"] .onb-b'));
  const find = async w => { await js(`(() => { const q = document.getElementById("onb-q"); q.value = ${JSON.stringify(w)}; q.dispatchEvent(new Event("input", { bubbles: true })); })()`); await wait(700); return until(() => text('#onb-res .onb-row'), 10); };
  await click('.onb-s[data-s="0"] .onb-b'); await wait(900); const kia = await find('kia ev3 81'); is('the car search finds a Kia in the list of the package', /Kia/.test(kia || ''), kia); shot('car');
  await back(); is('back goes from the car to the first step', await seen('.onb-s[data-s="0"] .onb-b') && front() === APP, front());
  plane(false); at(HOME); await until(() => js('fetch("https://evpark.si/cars.json", { cache: "no-store" }).then(r => r.ok).catch(() => 0)'), 60);
  if (!is('the counters are blocked in this trial', await js('fetch("https://evpark-count.vardan.systems/", { mode: "no-cors" }).then(r => r.status === 204 ? 1 : 0, () => 1)') === 1)) return;
  at(HOME);
  // 2. welcome: car, year, location, the nearest stations
  await until(() => seen('.onb-s[data-s="0"] .onb-b'), 30); await click('.onb-s[data-s="0"] .onb-b'); await wait(900);
  await find('model y'); await click('#onb-res .onb-row'); await wait(700); if (await seen('.onb-yr')) { await click('.onb-yr'); await wait(700); }
  is('the location step', await seen('#onb-loc')); shot('location'); at(HOME); await click('#onb-loc');
  const rows = await until(async () => { at(HOME); await wait(1200); return (await js('document.querySelectorAll("#st-list .st-row").length')) >= 5 && 1; }, 60); is('the nearest stations', rows, await text('#st-list'));
  await wait(6000); shot('map'); is('the map is drawn, without a restart since the network came back', await js('!!document.querySelector(".mapbox.live canvas")'));
  await go('#community'); is('the news load', await until(() => js('document.querySelectorAll("#community article, #community li").length > 3'), 20)); await wait(1500); shot('community'); await go('#locations');
  // 3. a station's card and the back key
  await js('document.querySelector("#st-list .st-row b").click()'); await wait(1500); is('a station card opens', await js('document.getElementById("site").open'), await text('#si-name')); shot('station');
  await back(); is('back closes the card and stays in the app', front() === APP && !await js('document.getElementById("site").open'), front());
  await go('#mycar'); shot('my-car'); is('Evpark Plus is not offered (not on sale on Android yet)', !await js('[...document.querySelectorAll("#mycar *")].some(e => !e.children.length && /Evpark Plus/.test(e.textContent) && e.getClientRects().length)'));
  await back(); is('back goes to the map', front() === APP && await js('location.hash') === '#locations', await js('location.hash'));
  await js('window.__mark = 1'); await back(); is('back on the map leaves the app', front() !== APP, front()); start(); await wait(1500); is('and the page is still there', await js('window.__mark') === 1);
  await js('location.href = "privacy.html"'); await wait(3000); is('the privacy page opens', /privacy/.test(await js('location.pathname'))); await back(); await wait(2500); is('back returns from it to the app', front() === APP && !/privacy/.test(await js('location.pathname')), await js('location.pathname'));
  // 4. a route and Evpark's own navigation, also with the screen locked
  let film = null; at(HOME); await go('#trip'); if (process.env.VIDEO) { sh('settings', 'put', 'system', 'show_touches', '1'); film = spawn('adb', ['shell', 'screenrecord', '--size', '720x1600', '--bit-rate', '2000000', '--time-limit', '175', '/sdcard/navigation.mp4'], { stdio: 'ignore' }); await wait(2000); }
  await js('(() => { const q = document.getElementById("rp-b"); q.closest("details") && (q.closest("details").open = true); q.scrollIntoView({ block: "center" }); q.value = "Utrecht Centraal"; q.dispatchEvent(new Event("input", { bubbles: true })); })()'); await wait(1800);
  await js('document.activeElement?.blur()'); await tap('#rp [type="submit"]');
  is('a route', await until(async () => /·/.test(await text('#rt-m')), 40), await text('#rt-m')); await wait(3500); shot('route'); is('the button starts Evpark\'s navigation', /Evpark/.test(await text('#rt-go')), await text('#rt-go'));
  await tap('#rt-go'); await until(() => seen('#nav'), 30); const url = [...replies.keys()].filter(u => u.startsWith('https://route.vardan.systems/route')).at(-1); let co = null;
  if (url) { const r = await send('Network.getResponseBody', { requestId: replies.get(url) }).catch(() => null); const g = r && JSON.parse(r.base64Encoded ? Buffer.from(r.body, 'base64').toString() : r.body).routes?.[0]?.geometry; co = typeof g === 'string' ? decode(g) : g?.coordinates; }
  if (!is('the navigation starts', co && await seen('#nav'), url)) return; let d = 0; const drive = async (n, v = 14) => { for (let i = 0; i < n; i++) { at(along(co, d += v)); await wait(850); } };
  await drive(14); shot('navigation'); const r1 = await text('#nav-rem'), note = () => new RegExp('NotificationRecord\\([^\\n]*pkg=' + APP.replaceAll('.', '\\.') + '\\b').test(quiet(() => sh('dumpsys', 'notification'))); // not the archive of gone notices that Android 11 prints below them
  is('the navigation fills the screen', await full('#nav'), await size('#nav')); is('a notice while it runs', await until(note, 10)); is('the location service runs in the foreground', /isForeground=true/.test(quiet(() => sh('dumpsys', 'activity', 'services', APP))), (quiet(() => sh('dumpsys', 'activity', 'services', APP)).match(/foregroundServiceType=\S+|types=\S+/) || [''])[0]);
  sh('cmd', 'statusbar', 'expand-notifications'); await drive(3); shot('notice'); sh('cmd', 'statusbar', 'collapse'); await drive(3);
  await back(); is('back leaves the app and the navigation goes on', front() !== APP && !await js('document.getElementById("nav").hidden'), front()); await drive(3); start(); await drive(3); is('the app shows the navigation again', front() === APP && await seen('#nav'));
  if (film) { quiet(() => sh('pkill', '-INT', 'screenrecord')); await wait(4000); quiet(() => adb('pull', '/sdcard/navigation.mp4', OUT + '/navigation.mp4')); sh('settings', 'put', 'system', 'show_touches', '0'); }
  const r2 = await text('#nav-rem'); key(223); await drive(16); const r3 = await text('#nav-rem'); is('with the screen locked the way left goes on', r3 !== r2, [r1, r2, r3]); key(224); await wait(1500); await drive(2); shot('lock-screen'); sh('wm', 'dismiss-keyguard'); await drive(5); shot('navigation-after');
  is('unlocked, the navigation is still there', front() === APP && await seen('#nav')); await click('#nav-x'); await wait(2500); is('End closes it, the notice goes', !await seen('#nav') && await until(() => !note(), 30)); shot('after-end');
  is('the location service has stopped', !/isForeground=true/.test(quiet(() => sh('dumpsys', 'activity', 'services', APP))));
  // 5. dark mode, landscape, large text
  sh('cmd', 'uimode', 'night', 'yes'); await go('#locations'); await wait(1500); shot('dark'); sh('cmd', 'uimode', 'night', 'no'); await wait(1200);
  sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); sh('settings', 'put', 'system', 'user_rotation', '1'); await wait(3000); shot('landscape'); is('nothing wider than the screen in landscape', await js('document.documentElement.scrollWidth <= innerWidth + 1')); sh('settings', 'put', 'system', 'user_rotation', '0'); await wait(2500);
  // 6. leaving the app while Android asks for the camera, and coming back from its icon
  await go('#locations'); await click('#fmc-ph'); const asked = await until(() => /permission|packageinstaller/.test(front()), 10); shot('camera-question');
  if (is('"Add a photo" asks for the camera', asked, front())) { const pid = sh('pidof', APP).trim(); key(3); await wait(1500); quiet(() => sh('monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1')); await wait(4000);
    is('coming back from the icon without an answer, the app is still running', quiet(() => sh('pidof', APP).trim()) === pid && front() === APP, [pid, quiet(() => sh('pidof', APP).trim()), front()]); shot('camera-question-after'); if (front() !== APP) { key(4); await wait(1000); start(); await wait(2000); }
    quiet(() => sh('pm', 'grant', APP, 'android.permission.CAMERA')); await click('#fmc-ph'); is('with the permission it opens the camera', await until(() => /camera/i.test(front()), 10), front()); await wait(1500); shot('camera'); for (let i = 0; i < 3 && front() !== APP; i++) await back(); start(); await wait(1500); }
  // 7. large text; Android starts the page again for it
  plane(true); sh('settings', 'put', 'system', 'font_scale', '1.5'); await wait(3500); await connect(); await wait(1500);
  for (const h of ['#locations', '#trip', '#mycar']) { await go(h); is('large text fits: ' + h, await js('document.documentElement.scrollWidth <= innerWidth + 1'), await js('[document.documentElement.scrollWidth, innerWidth]')); if (h !== '#trip') shot('large-text' + h.replace('#', '-')); }
  await go('#locations'); is('without a network the map says so', await seen('#map-off'), await text('#map-off')); plane(false); is('and comes by itself when the network is back', await until(() => js('!!document.querySelector(".mapbox.live canvas")'), 40)); await wait(2500); shot('map-back'); sh('settings', 'put', 'system', 'font_scale', '1.0'); }

try { await trial(); } catch (e) { is('the trial ran to its end', false, String(e.stack || e)); shot('stopped'); }
const crash = quiet(() => adb('logcat', '-d', '-b', 'crash')), all = quiet(() => adb('logcat', '-d', '-v', 'brief'));
is('no crash', !crash.includes(APP), crash.includes(APP) ? crash : ''); is('no "not responding"', !all.includes('ANR in ' + APP));
if (all.includes('ANR in ' + APP)) { // why the app did not answer: the reason, and what its main thread was doing
  for (const m of all.matchAll(/ANR in si\.evpark\.app[^\n]*\n(?:[^\n]*\n){0,6}/g)) log('       ' + (m[0].match(/Reason: ([^\n]*)/) || [, m[0]])[1].slice(0, 300));
  const rows = all.split('\n'), i = rows.findIndex(l => l.includes('ANR in ' + APP)); writeFileSync(OUT + '/not-responding-log.txt', rows.slice(Math.max(0, i - 300), i + 60).join('\n'));
  quiet(() => adb('root')); await wait(4000); quiet(() => adb('wait-for-device'));
  for (const f of quiet(() => sh('ls', '-t', '/data/anr')).split(/\s+/).filter(Boolean)) { const t = quiet(() => sh('cat', '/data/anr/' + f)); if (!t.includes('Cmd line: ' + APP)) continue; writeFileSync(`${OUT}/not-responding-${f}.txt`, t.slice(0, 400e3));
    const m = t.match(/"main" prio[\s\S]*?\n\n/); if (m) log(m[0].split('\n').filter(l => /state=|^  (at|-)/.test(l)).slice(0, 25).map(l => '         ' + l.trim()).join('\n')); } }
is('no missing class or plugin', !/ClassNotFoundException|NoClassDefFoundError|NoSuchMethodError|PluginLoadException/.test(all.split('\n').filter(l => /Capacitor|AndroidRuntime/.test(l)).join('\n')));
const bad = [...new Set(errors)].filter(e => !/fromNative/.test(e)); is('no page errors', !bad.length, bad.slice(0, 4)); // fromNative: Capacitor answers a page that is just being left
log(`${passed} ok, ${failed} not ok`); process.exit(0);

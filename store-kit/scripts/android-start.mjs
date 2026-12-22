// Cold starts in an emulator: the same app with and without the store SDK's key, without and with a network. Started by
// store-kit-android-trial.yml when store-kit/.android-trial-run says "start": 1. node android-start.mjs KEY.apk NOKEY.apk OUT key|nokey
// (the last word: which of the two is the first start after the boot; key-trace or nokey-trace also looks every second at what the main thread does). For every start it writes how long the page took to answer, the longest
// stall of the main thread, and for every "not responding" its reason, the load and the stack of the main thread (OUT/anr-*.txt).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , KEY, NOKEY, OUT = 'out', HOW = 'key'] = process.argv, [FIRST, TRACE] = HOW.split('-'), APP = 'si.evpark.app', PORT = 9334;
mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 180e3, stdio: ['ignore', 'pipe', 'ignore'] });
const sh = (...a) => adb('shell', ...a), quiet = (f, or = '') => { try { return f(); } catch { return or; } };
const lines = [], log = s => { lines.push(s); console.log(s); writeFileSync(OUT + '/result.txt', lines.join('\n') + '\n'); };
const plane = on => { quiet(() => sh('cmd', 'connectivity', 'airplane-mode', on ? 'enable' : 'disable')); for (const n of ['wifi', 'data']) quiet(() => sh('svc', n, on ? 'disable' : 'enable')); };

// seconds until the page itself answers a question
async function answers(limit) {
  const t0 = Date.now();
  while (Date.now() - t0 < limit) {
    const pid = quiet(() => sh('pidof', APP).trim().split(/\s+/)[0]);
    if (pid) {
      quiet(() => adb('forward', 'tcp:' + PORT, 'localabstract:webview_devtools_remote_' + pid));
      const p = (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(3000) }).then(r => r.json()).catch(() => [])).find(x => x.type === 'page' && /localhost/.test(x.url));
      if (p) {
        const ok = await new Promise(done => { const ws = new WebSocket(p.webSocketDebuggerUrl), end = v => { try { ws.close(); } catch {} done(v); }; setTimeout(() => end(false), 4000);
          ws.addEventListener('error', () => end(false)); ws.addEventListener('open', () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '!!document.querySelector(".onb-b")', returnByValue: true } })));
          ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id === 1) end(m.result?.result?.value === true); }); });
        if (ok) return ((Date.now() - t0) / 1000).toFixed(1);
      }
    }
    await wait(400);
  }
  return null;
}

// what the main thread is doing, once a second for the first 16 seconds (SIGQUIT writes the stacks of all threads to /data/anr)
async function look(name, t0) {
  const when = []; for (let i = 0; i < 16; i++) { const pid = quiet(() => sh('pidof', APP).trim().split(/\s+/)[0]); if (pid) { quiet(() => sh('kill', '-3', pid)); when.push(((Date.now() - t0) / 1000).toFixed(1)); } await wait(1000 - (Date.now() - t0) % 1000); }
  await wait(1500); const files = quiet(() => sh('ls', '-tr', '/data/anr')).split(/\s+/).filter(f => f && !seen.has(f)); let i = 0;
  for (const f of files) { seen.add(f); const t = quiet(() => sh('cat', '/data/anr/' + f)), m = t.includes('Cmd line: ' + APP) && t.match(/"main" prio[\s\S]*?\n\n/); if (!m) continue;
    const at = m[0].split('\n').filter(l => /^  (at|native)/.test(l)).map(l => l.trim().replace(/^at |^native: #\d+ pc \S+ +/, '').replace(/\(.*/, '')), java = at.filter(l => /^[a-z]+\.\w/.test(l)), own = java.filter(l => /revenuecat|capacitor|evpark|billing|firebase|gms|chromium|maplibre/i.test(l));
    log(`       ${name} ~${when[Math.min(i++, when.length - 1)]} s ${(m[0].match(/state=(\w)|"main" prio=\d+ tid=\d+ (\w+)/) || []).slice(1).filter(Boolean).join('')}: ${java.slice(0, 3).join(' < ')} | ${own.slice(0, 3).join(' < ')}`);
    if (i === 6) writeFileSync(`${OUT}/stacks-${name.replace(' ', '')}-${n++}.txt`, t.slice(0, 300e3)); }
}

let seen = new Set(), n = 0;
async function round(name, apk, net) {
  quiet(() => adb('uninstall', APP)); plane(!net); await wait(net ? 4000 : 1000); adb('install', apk); quiet(() => adb('logcat', '-c'));
  const t0 = Date.now(), first = quiet(() => sh('am', 'start', '-W', '-n', APP + '/.MainActivity')).match(/TotalTime: (\d+)/)?.[1];
  const keys = setInterval(() => quiet(() => execFileSync('adb', ['shell', 'input', 'keyevent', '0'], { timeout: 1500, stdio: 'ignore' })), 2500);
  if (TRACE) { clearInterval(keys); await look(name, t0); } const page = await answers(50e3); while (Date.now() - t0 < 30e3) await wait(500); clearInterval(keys);
  const all = quiet(() => adb('logcat', '-d', '-v', 'threadtime')), pid = all.match(/Start proc (\d+):si\.evpark\.app\//)?.[1];
  const stalls = [...all.matchAll(/^\S+ \S+ +(\d+) .*?Skipped (\d+) frames/gm)].filter(m => m[1] === pid).map(m => Math.round(m[2] / 60 * 10) / 10);
  const anr = [...all.matchAll(/ANR in si\.evpark\.app[^\n]*\n(?:[^\n]*\n){0,6}/g)].map(m => (m[0].match(/Reason: ([^\n]*)/) || [, '?'])[1]);
  log(`${name.padEnd(6)} ${net ? 'network ' : 'offline '} first frame ${first || '?'} ms, page answers after ${page ?? 'never'} s, stalls ${stalls.length ? stalls.join(' ') + ' s' : 'none'}, not responding ${anr.length}`);
  for (const r of anr) log('       reason: ' + r.slice(0, 260));
  if (anr.length) {
    const rows = all.split('\n'), i = rows.findIndex(l => l.includes('ANR in ' + APP)); writeFileSync(`${OUT}/anr-${++n}-${name}-log.txt`, rows.slice(Math.max(0, i - 260), i + 60).join('\n'));
    for (const f of quiet(() => sh('ls', '-t', '/data/anr')).split(/\s+/).filter(Boolean)) if (!seen.has(f)) { seen.add(f); const t = quiet(() => sh('cat', '/data/anr/' + f)); if (!t.includes(APP)) continue;
      writeFileSync(`${OUT}/anr-${n}-${name}-${f}.txt`, t.slice(0, 400e3)); const m = t.match(/"main" prio[\s\S]*?\n\n/); if (m) log(m[0].split('\n').filter(l => /state=|^  (at|-)/.test(l)).slice(0, 28).map(l => '         ' + l.trim()).join('\n')); }
  }
}

quiet(() => adb('root')); await wait(3000); quiet(() => adb('wait-for-device')); await wait(1000);
log(`Android ${sh('getprop', 'ro.build.version.release').trim()} (API ${sh('getprop', 'ro.build.version.sdk').trim()}), first after the boot: ${FIRST}`);
quiet(() => sh('settings', 'put', 'global', 'hide_error_dialogs', '1')); for (const f of quiet(() => sh('ls', '/data/anr')).split(/\s+/)) seen.add(f);
const two = FIRST === 'key' ? [['key', KEY], ['no key', NOKEY]] : [['no key', NOKEY], ['key', KEY]];
for (const net of TRACE ? [false, true] : [false, false, true]) for (const [name, apk] of two) await round(name, apk, net);
process.exit(0);

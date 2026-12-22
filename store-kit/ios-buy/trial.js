// iPhone purchase trial (run.sh): goes into the app's page before its own script; the app's code stays as it ships. The store plugin is the
// real one. Only its server is an imitation on this computer (revenuecat.mjs), and the plugin starts when Xcode's test store is ready.
// Nothing is counted: the counters get no message from here.
(() => {
  const who = JSON.parse(localStorage.getItem('trial') || '{"lang":"nl","ui":"en"}'), put = (k, v) => localStorage.setItem(k, v);
  put('evpark-onb', '1'); put('evpark-lang', who.lang); put('evpark-ui', who.ui); put('evpark-car', 'Dacia|Spring|2025');
  put('evpark-cnt-day', new Date(Date.now() + 108e5).toISOString().slice(0, 10));
  const real = window.fetch.bind(window); window.fetch = (u, o) => /evpark-count/.test(String(u && u.url || u)) ? Promise.resolve(new Response(null, { status: 204 })) : real(u, o);
  const errors = [], said = []; addEventListener('error', e => errors.push(String(e.message).slice(0, 200))); addEventListener('unhandledrejection', e => errors.push(String(e.reason && e.reason.message || e.reason).slice(0, 200)));
  let open; const store = new Promise(ok => { open = ok; }); window.__storeReady = () => (open(), 'ready');
  const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Purchases;
  if (P) { const start = P.configure.bind(P), buy = P.purchasePackage.bind(P);
    P.configure = async o => { await store; await P.setProxyURL({ url: 'http://127.0.0.1:8095' }); return start(o); };
    P.purchasePackage = o => buy(o).then(r => { said.push('bought ' + r.productIdentifier); return r; }, e => { said.push('refused, code ' + (e && e.code) + ': ' + (e && e.message)); throw e; }); }
  // What the test presses and reads
  const text = e => (e ? e.innerText : '').replace(/\s+/g, ' ').trim(), $ = id => document.getElementById(id);
  window.__press = (sel, words = '') => { const b = [...document.querySelectorAll(sel)].find(x => text(x).includes(words)); if (!b) return 'missing'; if (b.disabled) return 'waits'; b.scrollIntoView({ block: 'center' }); b.click(); return 'pressed'; };
  window.__trip = (a, b) => { location.hash = '#trip'; $('rp-a').value = a; $('rp-b').value = b; $('rp').requestSubmit(); return 'asked'; };
  window.__see = () => JSON.stringify({ row: !!$('mc-plus') && !$('mc-plus').hidden, active: text($('mc-plus-s')), sheet: !!$('plus') && $('plus').open, why: text($('plus-ctx')), plans: [...document.querySelectorAll('#plus-body .plus-p')].map(text),
    button: text($('plus-go')), waits: !!$('plus-go') && $('plus-go').disabled, terms: text(document.querySelector('#plus-body .plus-d')), message: text(document.querySelector('#plus-body .plus-msg')), locked: !!$('rt-plus'), trip: text($('rt-m')),
    stops: [...document.querySelectorAll('#rt-al .rt-plan li')].map(text), said, errors });
})();

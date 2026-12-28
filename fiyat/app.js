import { networks, carEnergy } from './core.js';
import { panel, readJSON } from './panel.js';

const KEY = 'evpark-fiyat';
function watches() {
  try {
    const items = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(items)) return items.filter(w => w?.country && w.network && Number.isFinite(w.since));
  } catch {}
  return [];
}
const matches = (w,n) => w.country === n.country && w.network === n.name;
const local = n => watches().some(w => matches(w,n));
// Older watches have just one cutoff. Keep it as the baseline for both
// types, then advance only the history actually opened by the driver.
const unread = (w,e) => e && Date.parse(e.published) > Math.max(w.since, w.read?.[e.type] || 0);

export function setup(ctx) {
  const {button,native,push,Tf,pct} = ctx;
  let feed, pending, loaded = 0, notice, latestRates, fetched = Date.now();
  async function read(path) {
    if (native) {
      try { return await readJSON('https://evpark.si/'+path); } catch {}
    }
    return readJSON(path);
  }
  function load(country,force = false) {
    const rates = latestRates || ctx.rates();
    const fresh = Date.now()-loaded < 3600000;
    if (!force && feed && fresh && rates.countries[country]) return Promise.resolve({rates,feed});
    if (!pending) pending = Promise.all([
      read('data/fiyat.json').catch(() => null),
      force || !rates.countries[country] || Date.now()-fetched >= 3600000
        ? read('tariffs.json').catch(() => null) : null
    ]).then(([data,update]) => {
      if (Array.isArray(data?.changes)) { feed = data; loaded = Date.now(); }
      if (update?.countries?.[country] && update.checked >= (rates.checked || '')) {
        latestRates = update; fetched = Date.now();
      }
      return {rates:latestRates || ctx.rates(),feed};
    }).finally(() => { pending = null; });
    return pending;
  }
  // In a build without Firebase the same opt-in stays on the device.
  // A notice in Tools opens the exact change and retains other unread ones.
  function refresh() {
    const country = ctx.country(), list = watches().filter(w => w.country === country);
    button.textContent = Tf('Compare prices and history');
    notice = null;
    if (!list.length) return;
    load(country).then(({rates,feed}) => {
      if (ctx.country() !== country) return;
      const nets = networks(rates,feed,country);
      for (const w of watches()) {
        const net = nets.find(n => matches(w,n));
        const item = [net?.dc?.rows[0],net?.ac?.rows[0]].find(e => unread(w,e));
        if (!item) continue;
        notice = {country,network:w.network,type:item.type};
        button.textContent = Tf('Price changes at %s',w.network);
        return;
      }
    });
  }
  function topic(n) {
    const topics = push && push.state().t;
    return topics && Object.keys(topics).find(k => {
      const e = topics[k];
      return e?.k === 'pr' && e.c === n.country && e.n === n.name;
    });
  }
  const follow = {
    local:n => !push || local(n),
    has:n => !!topic(n) || local(n),
    async toggle(n) {
      const base = topic(n);
      if (base) return await push.off(base) === false ? Tf('Unavailable right now') : '';
      const list = watches();
      if (!local(n) && push) {
        const hash = await push.hex(n.country+'|'+n.name);
        const result = await push.on('pr_'+n.country+'_'+hash,{k:'pr',c:n.country,n:n.name});
        return result === true ? '' : push.why(result);
      }
      if (local(n)) localStorage.setItem(KEY,JSON.stringify(list.filter(w => !matches(w,n))));
      else localStorage.setItem(KEY,JSON.stringify([...list,{country:n.country,network:n.name,since:Date.now()}]));
      refresh();
    }
  };
  function acknowledge(a,type) {
    const latest = a[type].rows[0];
    if (!latest) return;
    const list = watches();
    const w = list.find(w => matches(w,a));
    if (!w || !unread(w,latest)) return;
    w.read = {...w.read,[type]:Date.parse(latest.published)};
    try { localStorage.setItem(KEY,JSON.stringify(list)); } catch {}
    refresh();
  }
  async function open(request) {
    if (notice && !request.network) request = notice;
    const {country,network,type,refresh:force} = request;
    const previous = document.getElementById('fiyat-dialog');
    if (previous?.open && !force) return;
    previous?.close(); previous?.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'fiyat-dialog'; dialog.className = 'ev-modal ev-deck';
    dialog.setAttribute('aria-labelledby','fp-heading');
    dialog.innerHTML = '<div class="ev-dialog-head"><b id="fp-heading" data-raw></b><button type="button" class="btn ev-key">×</button></div><div class="fp" data-raw></div>';
    dialog.querySelector('b').textContent = Tf('Compare prices and history')+' · '+ctx.region(country);
    const close = dialog.querySelector('button'), body = dialog.querySelector('.fp');
    close.setAttribute('aria-label',Tf('Close'));
    close.onclick = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    body.textContent = Tf('Loading…');
    document.body.append(dialog); dialog.showModal();
    const {rates,feed:data} = await load(country,force);
    if (!dialog.open) return;
    const nets = networks(rates,data,country);
    if (!nets.length || (network && !nets.some(n => n.name === network))) {
      body.textContent = Tf('Unavailable right now'); return;
    }
    const car = ctx.car();
    if (car) {
      car.kwh = carEnergy(car.capacity,car.from,car.to);
      car.label = car.name+' · '+pct(car.from)+' → '+pct(car.to);
    }
    panel(body,{...ctx,nets,lang:ctx.lang(),car,follow,hasFeed:!!data,
      initial:{type:type || (car?.acOnly ? 'ac' : 'dc'),network,kwh:car?.kwh},
      changed:params => acknowledge(nets.find(n => n.name === params.network),params.type)});
  }
  document.addEventListener('visibilitychange',() => { if (!document.hidden && watches().length) refresh(); });
  window.addEventListener('online',() => { loaded = fetched = 0; if (watches().length) refresh(); });
  refresh();
  return {open,refresh};
}

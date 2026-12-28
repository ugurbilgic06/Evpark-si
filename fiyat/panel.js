import { energy, cost, difference, selection, shareURL } from './core.js';

const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const source = (name, href) => {
  const el = node(href ? 'a' : 'span',name);
  el.dir = 'auto';
  if (href) { el.href = href; el.target = '_blank'; el.rel = 'noopener noreferrer'; }
  return el;
};

export function amounts({fx,sym}, currency) {
  function money(value, unit, signed) {
    const whole = currency === '¥' || currency === '₩';
    const digits = unit ? Math.max(whole ? 0 : 2,Number(Math.abs(value).toFixed(4)).toString().split('.')[1]?.length || 0) : whole ? 0 : 2;
    const rounded = Math.round((Math.abs(value) + 1e-9) * 10**digits) / 10**digits;
    const sign = rounded && signed ? value < 0 ? '−' : '+' : '';
    return sign + sym(fx(rounded,digits),currency);
  }
  return (pair,unit=false,signed=false) => {
    const a = money(pair[0],unit,signed), b = money(pair[1],unit,signed);
    return (a === b ? a : a + ' – ' + b) + (unit ? ' /kWh' : '');
  };
}

export async function shareLink(url, nativeShare, title, status, copied) {
  status.textContent = '';
  try {
    if (nativeShare) return await nativeShare.share({url,dialogTitle:title});
    if (navigator.share) return await navigator.share({url,title});
  } catch (e) {
    if (/abort|cancel|progress/i.test(String(e?.name)+' '+e?.message)) return;
  }
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = copied;
  } catch {
    const input = node('input');
    input.className = 'ev-well'; input.readOnly = true; input.value = url;
    input.setAttribute('aria-label',title);
    status.replaceChildren(input);
    input.select();
  }
}

// Same controls in the app sheet and on /fiyat/. Only public network names,
// language, country, connector and the energy amount can enter the fragment.
export function panel(root, options) {
  const {nets,lang,Tf,car,follow,share,initial,changed} = options;
  root.setAttribute('data-raw','');
  root.innerHTML = `
    <div class="fp-pair">
      <label><span></span><select class="ev-well" id="fp-a" dir="auto"></select></label>
      <label><span></span><select class="ev-well" id="fp-type" dir="ltr"></select></label>
    </div>
    <div id="fp-price"></div>
    <button type="button" id="fp-follow" class="btn primary" hidden></button>
    <small id="fp-status" role="status"></small>
    <div class="fp-pair">
      <label><span></span><select class="ev-well" id="fp-b" dir="auto"></select></label>
      <label><span></span><input class="ev-well" id="fp-kwh" type="text" inputmode="decimal" maxlength="8" dir="ltr" autocomplete="off"></label>
    </div>
    <small id="fp-car"></small>
    <div id="fp-compare" aria-live="polite"></div>
    <button type="button" id="fp-share" class="btn"></button>
    <small id="fp-copy" role="status"></small>
    <small id="fp-note"></small>
    <section id="fp-history"></section>`;
  const field = id => root.querySelector('#fp-'+id);
  const select = field('a'), type = field('type'), other = field('b'), input = field('kwh');
  const track = field('follow'), status = field('status'), shareButton = field('share');
  select.previousElementSibling.textContent = Tf('Network');
  type.previousElementSibling.textContent = Tf('Charger');
  other.previousElementSibling.textContent = Tf('Compare with');
  input.previousElementSibling.textContent = Tf('Energy')+' (kWh)';
  field('note').textContent = Tf('Energy only. Check the rate at the station.');
  shareButton.textContent = Tf('Share the link');
  const dateFormat = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang,{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});
  const date = d => dateFormat.format(new Date(d));
  const format = amounts(options,nets[0].cur);
  const price = p => format(p,true);
  const delta = (pair,kwh) => format(pair,!kwh,true);
  let state = selection(initial,nets), busy = false, edited = false;
  function current() {
    return {country:state.a.country,lang,type:state.type,network:state.a.name,other:state.b?.name,kwh:energy(input.value)};
  }
  function quote(net) {
    const entry = net[state.type];
    const row = node('div',null,'fp-row');
    row.append(source(net.name,net.link || entry.rows[0]?.source),node('strong',price(entry.prices)));
    const box = node('div',null,'fp-quote');
    box.append(row);
    const note = entry.verified ? Tf('Last verified %s',date(entry.verified)) :
      net.checked ? Tf('List checked %s',date(net.checked)) : '';
    const label = [note,entry.pending && Tf('Awaiting confirmation')].filter(Boolean).join(' · ');
    if (label) box.append(node('small',label));
    return box;
  }
  function line(parent, text, value, cls='') {
    const row = node('div',null,'fp-row '+cls);
    row.append(node('bdi',text),node('strong',value));
    parent.append(row);
  }
  function drawHistory(a,kwh) {
    const box = field('history'), rows = a[state.type].rows;
    box.replaceChildren(node('h3',Tf('Price history')+' · '+a.name+' · '+state.type.toUpperCase()));
    if (!options.hasFeed) { box.append(node('small',Tf('Unavailable right now'))); return; }
    if (!rows.length) { box.append(node('small',Tf('No verified changes yet.'))); return; }
    const peak = rows.reduce((max,e) => Math.max(max,e.to[1],e.from[1]),0);
    for (const e of rows) {
      const block = node('div',null,'fp-change');
      block.append(source(date(e.effective),e.source));
      const prices = node('div',price(e.from)+' → '+price(e.to));
      prices.dir = 'ltr'; block.append(prices);
      // Each bar is the recorded interval on this date, starting at zero.
      // The adjacent values also describe it without colour or a graphic.
      const bar = node('div',null,'fp-bar'), floor = node('i');
      bar.setAttribute('aria-hidden','true');
      bar.style.width = 100*e.to[1]/peak+'%';
      floor.style.width = 100*e.to[0]/e.to[1]+'%';
      bar.append(floor); block.append(bar);
      if (kwh) {
        const low = (e.to[0]-e.from[0])*kwh, high = (e.to[1]-e.from[1])*kwh;
        if (Math.abs(low-high) < 1e-9) line(block,Tf('Change per charge'),delta([low,low],kwh));
        else {
          line(block,Tf('At the lower rate'),delta([low,low],kwh));
          line(block,Tf('At the upper rate'),delta([high,high],kwh));
        }
      }
      box.append(block);
    }
  }
  function calculate() {
    const {a,b,type:t} = state, p = a[t].prices, kwh = energy(input.value);
    const invalid = !!input.value.trim() && !kwh;
    input.setAttribute('aria-invalid',String(invalid));
    const noDC = car?.acOnly && t === 'dc';
    field('car').textContent = invalid ? Tf('Enter more than 0 and up to 1000 kWh.') :
      noDC ? Tf('This car has no fast charging (DC).') : !edited && car?.kwh ? car.label : '';
    const output = field('compare');
    output.replaceChildren();
    if (b) output.append(quote(b));
    if (kwh) {
      line(output,a.name,format(cost(p,kwh)),'fp-total');
      if (b) line(output,b.name,format(cost(b[t].prices,kwh)),'fp-total');
      if (p[0] !== p[1]) {
        const spread = (p[1]-p[0])*kwh;
        line(output,Tf('Rate spread at %s',a.name),format([spread,spread]));
      }
    }
    if (b && !invalid) {
      line(output,a.name+' − '+b.name,delta(difference(b[t].prices,p,kwh || 1),kwh),'fp-delta');
    }
    shareButton.disabled = invalid;
    field('copy').textContent = '';
    drawHistory(a,kwh);
    if (!invalid) changed?.(current());
  }
  function followLabel() {
    if (!follow) return;
    const on = follow.has(state.a);
    track.hidden = false;
    track.disabled = busy;
    track.setAttribute('aria-pressed',String(on));
    track.textContent = Tf(on ? 'Stop following' : 'Follow price changes');
    if (!status.textContent && follow.local(state.a)) status.textContent = Tf('Updates appear in Tools.');
  }
  function draw() {
    const {a,b,type:t,available} = state;
    select.replaceChildren(...available.map(n => new Option(n.name,n.name,false,n === a)));
    type.replaceChildren(...['dc','ac'].filter(k => nets.some(n => n[k])).map(k => new Option(k.toUpperCase(),k,false,k===t)));
    other.replaceChildren(...available.filter(n => n!==a).map(n => new Option(n.name,n.name,false,n===b)));
    other.parentElement.hidden = !b;
    field('price').replaceChildren(quote(a));
    if (!edited) input.value = !initial.kwh || (car?.acOnly && t === 'dc') ? '' :
      options.fx(initial.kwh,String(initial.kwh).split('.')[1]?.length || 0);
    status.textContent = '';
    followLabel();
    calculate();
  }
  input.oninput = () => { edited = true; calculate(); };
  type.onchange = () => {
    const network = state.a[type.value] ? state.a.name : undefined;
    state = selection({type:type.value,network,other:other.value},nets);
    draw();
  };
  select.onchange = () => {
    state = selection({type:type.value,network:select.value,other:select.value===other.value ? state.a.name : other.value},nets);
    draw();
  };
  other.onchange = () => { state.b = nets.find(n => n.name === other.value); calculate(); };
  track.onclick = async () => {
    if (!follow || busy) return;
    const net = state.a;
    busy = true; track.disabled = true; status.textContent = '';
    try {
      const message = await follow.toggle(net);
      if (state.a === net) status.textContent = message || '';
    } catch {
      if (state.a === net) status.textContent = Tf('Unavailable right now');
    } finally { busy = false; followLabel(); }
  };
  shareButton.onclick = () => shareLink(shareURL(current()),share,Tf('Share the link'),field('copy'),Tf('Link copied.'));
  draw();
}

export async function readJSON(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(),6000);
  try {
    const r = await fetch(url,{cache:'no-cache',signal:controller.signal});
    if (!r.ok) throw new Error('HTTP '+r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}

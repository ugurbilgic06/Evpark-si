import {calculate, acFactor, hours, nights} from './core.js';

const title = 'Residential charging report';
const notice = 'Preliminary feasibility estimate only. Engineering approval is separate.';
const digits = cur=>cur==='₩' || cur==='¥' ? 0 : 2;

function defaultUse(Tf,fx,use) {
  return Tf('The default per car assumes 50 km a day at %s kWh/100 km.',fx(use*100,0));
}

// One set of translated lines for the screen, print and the native PDF.
export function report(r, {Tf,fx,nf,sym,cur,bqIso,use}) {
  const num = n=>fx(n,(String(n).split('.')[1] || '').length);
  const kw = n=>num(n)+' kW';
  const kwh = n=>num(n)+' kWh';
  const price = sym(fx(r.rate,Math.max(digits(cur),(String(r.rate).split('.')[1] || '').length)),cur);
  const cost = sym(fx(r.cost,digits(cur)),cur);
  const charge = nf(r.units)+' × '+kw(r.power);
  return {
    title:Tf(title), notice:Tf(notice)+' '+Tf('An electrician must check the current limit on each phase.'),
    building:Tf('Flats')+' · '+nf(r.flats)+'     '+Tf('Electric vehicles')+' · '+nf(r.cars),
    results:[
      [Tf('Recommended charge points'), nf(r.units)],
      [Tf('Simultaneous charging load'), kw(r.charging)],
      [Tf('Total night load'), kw(r.total)],
      [Tf(r.margin<0 ? 'Insufficient capacity · shortfall' : 'Total power remaining'), kw(Math.abs(r.margin))],
      [Tf('Monthly charging per flat'), fx(r.share,2)+' kWh · '+cost]
    ],
    method:Tf('Assumptions and calculations'),
    assumptions:(r.energy===50*use ? defaultUse(Tf,fx,use)+' ' : '')+
      Tf('Cars take turns at full power for 8 hours each night. Allow 8% extra for AC charging. Split energy costs equally over 30 nights.'),
    formulas:[
      [Tf('Grid energy per car per night'), kwh(r.energy)+' × '+num(acFactor)+' = '+kwh(r.grid)],
      [Tf('Cars per point, rounded down'), kw(r.power)+' × '+hours+' '+Tf('h')+' ÷ '+kwh(r.grid)+' → '+nf(r.perPoint)],
      [Tf('Charge points, rounded up'), nf(r.cars)+' ÷ '+nf(r.perPoint)+' → '+nf(r.units)],
      [Tf('Other night load + charging'), kw(r.night)+' + '+charge+' = '+kw(r.total)],
      [Tf('Capacity − total load'), kw(r.capacity)+' − '+kw(r.total)+' = '+kw(r.margin)],
      [Tf('Monthly energy cost per flat'), nf(r.cars)+' × '+kwh(r.grid)+' × '+nights+' × '+price+'/kWh ÷ '+nf(r.flats)+' = '+cost]
    ],
    permits:Tf('Permit checklist · Türkiye'),
    checks:[
      Tf('Check the decision of the flat owners.'),
      Tf('Have an engineer review the electrical design.'),
      Tf('Check connection requirements with the distribution company.'),
      Tf('Confirm required permits with the relevant authority.')
    ],
    source:Tf('Resmî Gazete, %s, issue %s, Decision %s',bqIso('10.12.2026'),bqIso('33456'),bqIso('12111'))
  };
}

export function pdfText(doc, checked, iso) {
  const lines = rows=>rows.map(([key,value])=>key+'   '+iso(value)).join('\n');
  return [doc.notice, doc.building+'\n'+lines(doc.results), doc.method+'\n'+doc.assumptions, lines(doc.formulas),
    doc.permits+'\n'+doc.checks.map((text,i)=>(checked[i]?'[x] ':'[  ] ')+text).join('\n'), doc.source].join('\n\n');
}

function el(tag, text, cls, id) {
  const node = document.createElement(tag);
  if (text!=null) node.textContent = text;
  if (cls) node.className = cls;
  if (id) node.id = 'siterapor-'+id;
  return node;
}

function page(doc, checked, paper=false) {
  const article = el('article',null,'sr-page',paper?'paper':'preview');
  article.dataset.raw = '';
  if (paper) article.append(el('h3',doc.title));
  article.append(el('p',doc.notice,'sr-notice'),el('p',doc.building,'sr-building'));
  function rows(items, cls) {
    const list = el('dl',null,cls);
    for (const [label,value] of items) {
      const row = el('div'), dd = el('dd',value);
      dd.dir = 'ltr';
      row.append(el('dt',label),dd);
      list.append(row);
    }
    article.append(list);
  }
  rows(doc.results,'sr-results');
  article.append(el('h4',doc.method),el('p',doc.assumptions));
  rows(doc.formulas,'sr-formulas');
  article.append(el('h4',doc.permits));
  doc.checks.forEach((text,i)=>{
    if (paper) {
      article.append(el('p',(checked[i]?'[x] ':'[  ] ')+text,'sr-check'));
    } else {
      const label = el('label',null,'cm-chk');
      const field = el('input');
      field.type = 'checkbox';
      field.checked = checked[i];
      field.onchange = ()=>{ checked[i] = field.checked; };
      label.append(field,el('span',text));
      article.append(label);
    }
  });
  article.append(el('p',doc.source,'cm-small'));
  return article;
}

export function open(ui) {
  const {Tf,fx,cur,powers,use,native,bqKw,bqIso,cmHere,cmStill,cmVV,cmFocus} = ui;
  const dlg = el('dialog',null,'cm-dlg cm-acc','dialog');
  dlg.dataset.raw = '';
  dlg.setAttribute('aria-labelledby','siterapor-title');
  const head = el('div',null,'cm-top');
  const close = el('button','×','rt-x','close');
  close.setAttribute('aria-label',Tf('Close'));
  close.onclick = ()=>dlg.close();
  const back = el('button',Tf('Back'),'bq-lk','back');
  back.onclick = edit;
  head.append(back,el('h3',Tf(title),'','title'),close);
  const body = el('div',null,'cm-list'), foot = el('div',null,'cm-comp');
  const message = el('p',null,'cm-msg','message');
  message.setAttribute('role','alert');
  const form = el('form',null,'','form');
  form.autocomplete = 'off';
  form.noValidate = true;
  const grid = el('div',null,'sr-fields'), fields = {};
  function field(key, name, unit, type='decimal') {
    const label = el('label',Tf(name));
    if (unit) label.append(' ',el('bdi','('+unit+')'));
    const input = fields[key] = el(type==='select'?'select':'input',null,'cm-in',key);
    if (type!=='select') input.inputMode = type;
    input.dir = 'ltr';
    input.required = true;
    input.autocomplete = 'off';
    input.setAttribute('aria-describedby',message.id);
    label.append(input);
    grid.append(label);
    return input;
  }
  field('flats','Flats',null,'numeric');
  field('cars','Electric vehicles',null,'numeric');
  field('capacity','Building capacity','kW');
  field('night','Other peak night load','kW');
  const power = field('power','AC point power',null,'select');
  for (const k of powers) power.add(new Option(bqKw(k),k));
  power.value = '11';
  field('energy','Nightly battery use per car','kWh').value = fx(50*use,0);
  field('rate','Price per kWh',cur);
  form.append(grid,el('p',defaultUse(Tf,fx,use),'cm-small'));
  form.oninput = e=>{
    e.target.removeAttribute('aria-invalid');
    message.textContent = '';
  };
  const calculateButton = el('button',Tf('Show report'),'cm-btn cm-pri','calculate');
  calculateButton.type = 'submit';
  calculateButton.setAttribute('form',form.id);
  const checked = [false,false,false,false];
  let paper;
  function clearPaper() {
    if (!paper) return;
    document.documentElement.classList.remove('siterapor-print');
    paper.remove();
    paper = null;
  }
  function view(content, action) {
    back.hidden = content===form;
    body.replaceChildren(content);
    message.textContent = '';
    foot.replaceChildren(message,action);
    body.scrollTop = 0;
    if (dlg.open) cmFocus(dlg);
  }
  function edit() {
    clearPaper();
    view(form,calculateButton);
  }
  form.onsubmit = e=>{
    e.preventDefault();
    if (!form.isConnected) return;
    const raw = Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]));
    const result = calculate(raw,powers,digits(cur));
    if (result.invalid) {
      for (const [key,input] of Object.entries(fields))
        input.setAttribute('aria-invalid',String(result.invalid.includes(key)));
      message.textContent = result.maxEnergy!=null ?
        Tf('At this power each car can receive at most %s kWh in 8 hours.',fx(result.maxEnergy,2)) :
        Tf('Check the highlighted values.');
      fields[result.invalid[0]].focus();
      return;
    }
    const doc = report(result,ui);
    const preview = page(doc,checked);
    const save = el('button',Tf(native?'Save PDF':'Print or save PDF'),'cm-btn cm-pri','print');
    if (!native) {
      // A separate, non-modal page avoids printing a clipped, scrolled
      // dialog. Keep keyboard printing in sync with the four checkboxes.
      paper = page(doc,checked,true);
      document.body.append(paper);
      document.documentElement.classList.add('siterapor-print');
      preview.onchange = ()=>{ const next = page(doc,checked,true); paper.replaceWith(next); paper = next; };
    }
    save.onclick = async ()=>{
      if (save.disabled) return;
      save.disabled = true;
      message.textContent = '';
      try {
        if (native) await window.Capacitor.Plugins.EvparkCsv.saveReport({
          title:doc.title, text:pdfText(doc,checked,bqIso), rtl:document.documentElement.dir==='rtl'
        });
        else window.print();
      } catch {
        if (save.isConnected) message.textContent = Tf('Could not export the report. Try again.');
      } finally { save.disabled = false; }
    };
    view(preview,save);
  };
  dlg.oncancel = e=>{ if (!back.hidden) { e.preventDefault(); edit(); } };
  dlg.onclose = ()=>{ clearPaper(); dlg.remove(); };
  dlg.append(head,body,foot);
  edit();
  cmHere();
  cmStill(dlg);
  document.body.append(dlg);
  dlg.showModal();
  cmFocus(dlg);
  cmVV();
}

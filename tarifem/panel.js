import {cardName,change,compare,digits,energy,fee,rate,read} from './core.js';

function el(tag, text, cls, id) {
  const node = document.createElement(tag);
  if (text!=null) node.textContent = text;
  if (cls) node.className = cls;
  if (id) node.id = 'tarifem-'+id;
  return node;
}
function button(id, text, action, primary=false) {
  const b = el('button',text,primary ? 'btn primary ev-yellow' : 'btn ev-key',id);
  b.type = action ? 'button' : 'submit';
  b.onclick = action;
  return b;
}
function pair(...nodes) {
  const box = el('div',null,'tm-pair');
  box.append(...nodes);
  return box;
}
function formFor(save) {
  const form = el('form');
  form.autocomplete = 'off';
  form.noValidate = true;
  form.onsubmit = e=>{
    e.preventDefault();
    if (form.isConnected) save();
  };
  return form;
}

export function open({Tf,fx,sym,cur,native,plusGate,plusOpen},chargers) {
  const dlg = el('dialog',null,'sheet ev-modal ev-deck','dialog');
  dlg.dataset.raw = '';
  dlg.setAttribute('aria-labelledby','tarifem-title');
  const close = ()=>dlg.close();
  const message = el('small',null,'','message');
  message.setAttribute('role','alert');
  const note = el('small',Tf('Energy and monthly fees only. Check prices at the station.'));
  const places = n=>(String(n).split('.')[1] || '').length;
  const money = n=>sym(fx(n,digits(cur)),cur);
  const unit = n=>sym(fx(n,Math.max(digits(cur),places(n))),cur)+'/kWh';
  const selection = new Set();
  let back;
  dlg.onclose = ()=>dlg.remove();
  dlg.oncancel = e=>{ e.preventDefault(); back(); };
  function view(title, leave=close) {
    back = leave;
    const head = el('div',null,'ev-dialog-head');
    const b = button('back',leave===close ? '×' : Tf('Back'),leave);
    if (leave===close) b.setAttribute('aria-label',Tf('Close'));
    head.append(el('b',Tf(title),'','title'),b);
    message.textContent = '';
    dlg.replaceChildren(head);
    dlg.scrollTop = 0;
    if (dlg.open) b.focus({preventScroll:true});
  }
  function input(id,title,kind='decimal') {
    const label = el('label',title);
    const field = el('input',null,'ev-well',id);
    field.inputMode = kind;
    field.dir = kind==='text' ? 'auto' : 'ltr';
    field.autocomplete = 'off';
    field.oninput = ()=>{
      field.removeAttribute('aria-invalid');
      message.textContent = '';
    };
    label.append(field);
    return field;
  }
  function check(pairs,focus=true) {
    for (const [field,v] of pairs) field.setAttribute('aria-invalid',String(v==null));
    const first = pairs.find(([,v])=>v==null);
    if (!first) { message.textContent = ''; return true; }
    message.textContent = Tf('Check the highlighted values.');
    if (focus) first[0].focus();
    return false;
  }
  function memberFields(card) {
    const monthly = input('fee',Tf('Monthly fee')+' ('+cur+')',digits(cur)?'decimal':'numeric');
    const price = input('rate',Tf('With membership')+' ('+cur+'/kWh)');
    if (card) {
      monthly.value = fx(card.fee,digits(cur));
      price.value = fx(card.rate,places(card.rate));
    }
    const fields = pair(monthly.parentNode,price.parentNode);
    const values = ()=>({fee:fee(monthly.value,cur),rate:rate(price.value)});
    const checks = v=>[[monthly,v.fee],[price,v.rate]];
    return {fields,values,checks};
  }

  // Keep a manual reference and the monthly volume for this dialog only.
  // A change of charger always clears the previous price and card choices.
  const base = input('base',Tf('Without membership')+' ('+cur+'/kWh)');
  const volume = input('kwh',Tf('Monthly kWh (optional)'));
  const reference = pair(base.parentNode,volume.parentNode);
  const picker = el('select',null,'ev-well','charger');
  picker.setAttribute('aria-label',Tf('Charger'));
  const source = el('div',null,'tm-source');
  for (const [i,c] of chargers.entries()) picker.add(new Option(c.name,i));
  function selectCharger() {
    const c = chargers[picker.selectedIndex];
    if (!c) return;
    selection.clear();
    source.replaceChildren(chargers.length>1 ? picker : el('bdi',c.name));
    base.value = c.price==null ? '' : fx(c.price,places(c.price));
    base.removeAttribute('aria-invalid');
    if (c.price==null) source.append(el('small',Tf('price not in our list')));
    if (c.low!=null && c.price>c.low) source.append(el('bdi',unit(c.low)+' – '+unit(c.price)));
    if (c.url) {
      const link = el('a',Tf('Check the price on their site'),'netlnk');
      link.href = c.url;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      source.append(link);
    }
  }
  selectCharger();
  const kwh = ()=>energy(volume.value);
  const common = (count=1)=>[
    [base,count>1 && !base.value.trim() ? true : rate(base.value)],
    [volume,volume.value.trim()?kwh():true]
  ];
  function threshold(row) {
    if (row.threshold===null) return Tf(row.price===rate(base.value) && !row.card.fee
      ? 'Same cost at any usage' : 'No savings with membership');
    return row.threshold===0 && !row.card.fee ? Tf('Cheaper from the first kWh')
      : Tf('Cheaper above %s kWh a month',fx(row.threshold,places(row.threshold)));
  }

  const single = memberFields();
  function calculator() {
    view('My tariffs');
    const result = el('div',null,'tm-answer','answer');
    result.setAttribute('role','status');
    function calculate() {
      result.replaceChildren();
      const card = single.values();
      if (!check([...common(),...single.checks(card)])) return;
      const rows = compare(rate(base.value),[card],kwh(),cur);
      result.append(el('strong',threshold(rows.find(r=>r.card))));
      if (kwh()!=null) {
        for (const row of rows) {
          const line = el('div',null,'tm-line');
          line.append(el('span',Tf(row.card?'With membership':'Without membership')),el('bdi',money(row.total)));
          result.append(line);
        }
      }
    }
    const form = formFor(calculate);
    form.oninput = ()=>result.replaceChildren();
    picker.onchange = ()=>{ selectCharger(); result.replaceChildren(); message.textContent=''; };
    const go = button('calculate',Tf('Calculate'),null,true);
    const actions = native ? pair(go,button('cards',Tf('My cards'),cards)) : go;
    actions.classList.add('tm-actions');
    form.append(source,reference,single.fields,note,result,message,actions);
    dlg.append(form);
  }

  const storageError = ()=>{ message.textContent = Tf('Could not update cards on this device.'); };
  function edit(card,initial) {
    view(card?'Edit card':'Add card',cards);
    const name = input('name',Tf('Card name'),'text');
    name.maxLength = 48;
    name.spellcheck = false;
    name.value = card?.name || '';
    const fields = memberFields(card || initial);
    const form = formFor(()=>{
      const values = fields.values(), text = cardName(name.value);
      if (!check([[name,text||null],...fields.checks(values)])) return;
      try {
        change(localStorage,card,{name:text,cur,...values});
        if (card) selection.delete(card.name);
        selection.add(text);
        cards();
      } catch (e) {
        if (e.message==='Duplicate card') {
          message.textContent = Tf('Use a different card name.');
          name.focus();
        } else storageError();
      }
    });
    const save = button('save',Tf('Save'),null,true);
    form.append(name.parentNode,fields.fields,message,save);
    if (card) form.append(button('delete',Tf('Delete'),()=>{
      const cancel = ()=>{
        view('Edit card',cards);
        save.before(message);
        dlg.append(form);
      };
      view('Delete this card?',cancel);
      dlg.append(el('bdi',card.name),message,button('confirm',Tf('Delete'),()=>{
        try {
          change(localStorage,card,null);
          selection.delete(card.name);
          cards();
        } catch { storageError(); }
      },true),button('cancel',Tf('Cancel'),cancel));
    }));
    dlg.append(form);
  }

  function cards() {
    view('My cards',calculator);
    let list;
    try { list = read(localStorage).filter(c=>c.cur===cur); }
    catch { dlg.append(message,button('retry',Tf('Try again'),cards,true)); storageError(); return; }
    const draft = single.values();
    const add = button('add',Tf('Add card'),()=>edit(null,
      !list.length && draft.fee!=null && draft.rate!=null ? draft : null),!list.length);
    if (!list.length) {
      dlg.append(el('small',Tf('No cards saved in %s.',cur)),add);
      return;
    }
    const prompt = el('small',Tf('Select the cards that work here.'));
    const form = formFor(()=>{
      const selected = list.filter(c=>selection.has(c.name));
      if (!selected.length) { message.textContent = prompt.textContent; return; }
      if (!check(common(selected.length))) return;
      const show = ()=>{
        if (dlg.open && form.isConnected && !plusGate()) results(selected);
      };
      if (plusGate()) plusOpen('tarifem',show);
      else show();
    });
    const go = button('compare',Tf('Compare cards')+(plusGate()?' · Plus':''),null,true);
    picker.onchange = ()=>{ selectCharger(); cards(); };
    form.append(source,reference,prompt);
    for (const card of list) {
      const item = el('div',null,'tm-card');
      const label = el('label');
      const use = el('input');
      use.type = 'checkbox';
      use.checked = selection.has(card.name);
      use.onchange = ()=>{
        if (use.checked) selection.add(card.name);
        else selection.delete(card.name);
        message.textContent = '';
      };
      const title = el('span');
      title.append(el('bdi',card.name),el('small',unit(card.rate)+' · '+money(card.fee)+' '+Tf('per month')));
      label.append(use,title);
      item.append(label,button('',Tf('Edit card'),()=>edit(card)));
      form.append(item);
    }
    const actions = pair(go,add);
    actions.classList.add('tm-actions');
    form.append(message,actions);
    dlg.append(form);
  }

  function results(selected) {
    view('Compare cards',cards);
    const output = el('div',null,'tm-results','results');
    output.setAttribute('role','status');
    function draw(focus=true) {
      output.replaceChildren();
      if (plusGate()) return cards();
      if (!check(common(selected.length),focus)) return;
      const price = rate(base.value);
      if (price==null) output.append(el('small',Tf('Enter the non-member price to see the break-even point.')));
      for (const row of compare(price,selected,kwh(),cur)) {
        const item = el('div',null,'tm-result'), line = el('div',null,'tm-line');
        const amount = row.total==null ? unit(row.price) : money(row.total);
        line.append(el('bdi',row.card ? row.card.name : Tf('Without membership')),el('strong',amount));
        item.append(line);
        const details = [];
        if (row.total!=null) details.push(unit(row.price));
        if (row.card) details.push(money(row.card.fee)+' '+Tf('per month'));
        if (details.length) item.append(el('small',details.join(' · ')));
        if (row.lowest) item.append(el('b',Tf('Lowest per kWh'),'tm-low'));
        if (row.cheapestMonth) item.append(el('b',Tf('Lowest monthly total'),'tm-month'));
        if (row.card && price!=null) item.append(el('small',threshold(row),'tm-threshold'));
        output.append(item);
      }
    }
    const form = formFor(draw);
    form.oninput = e=>{ if (e.target!==picker) draw(false); };
    picker.onchange = ()=>{ selectCharger(); cards(); };
    const done = button('done',Tf('Close'),close,true);
    done.classList.add('tm-actions');
    form.append(source,reference,note,message,output,done);
    dlg.append(form);
    draw();
  }

  calculator();
  document.body.append(dlg);
  dlg.showModal();
}

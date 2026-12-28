import {change, csv, dayOf, decimal, digits, read, summary, validDay} from './core.js';
export {stopped} from './core.js';

function el(tag, text, cls, id) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  if (id) node.id = id;
  return node;
}
function button(id, text, action, cls='btn') {
  const b = el('button',text,cls,id);
  b.type = 'button';
  b.onclick = action;
  return b;
}

export function open(ctx, session) {
  const {Tf,fx,sym,locale,native,plusGate,plusOpen} = ctx;
  const dlg = el('dialog',null,'sheet ev-modal ev-deck','defter-dialog');
  dlg.dataset.raw = '';
  dlg.setAttribute('aria-labelledby','defter-title');
  const today = dayOf(new Date());
  let month = today.slice(0,7), back;
  const close = ()=>dlg.close();
  dlg.onclose = ()=>dlg.remove();
  dlg.oncancel = e=>{ e.preventDefault(); back(); };
  const message = el('small',null,'','defter-message');
  message.setAttribute('role','alert');
  function view(title, leave=close) {
    back = leave;
    const head = el('div',null,'ev-dialog-head');
    const x = button('defter-close','×',back,'btn ev-key');
    x.setAttribute('aria-label',Tf('Close'));
    head.append(el('b',Tf(title),'','defter-title'),x);
    message.textContent = '';
    dlg.replaceChildren(head);
    dlg.scrollTop = 0;
    if (dlg.open) x.focus({preventScroll:true});
  }
  const money = (n,cur)=>sym(fx(n,digits(cur)),cur);
  const number = n=>fx(n,(String(n).split('.')[1] || '').length);
  const energy = k=>number(k)+' kWh';
  const place = home=>Tf(home?'At home':'Away from home');
  const estimate = r=>[r.estKwh != null && energy(r.estKwh),r.estCost != null && money(r.estCost,r.cur)].filter(Boolean).join(' · ');
  const fmt = options=>new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone:'UTC',...options});
  const monthName = fmt({month:'long',year:'numeric'}), dateName = fmt({day:'numeric',month:'short'});
  const shortMonth = fmt({month:'short',year:'numeric'});
  const monthLabel = (m,format=monthName)=>format.format(new Date(m+'-01T00:00:00Z'));
  const error = ()=>{ message.textContent = Tf('Could not update the charging history on this device.'); };

  function edit(row, mode) {
    const finish = mode === 'finish', editing = mode === 'edit';
    const cancel = finish ? close : ()=>history(month);
    view(finish ? 'Confirm charge' : editing ? 'Edit charge' : 'Add a charge',cancel);
    const form = el('form');
    form.noValidate = true;
    form.autocomplete = 'off';
    dlg.append(form);
    if (row.op) form.append(el('bdi',row.op,'df-name'));
    if (estimate(row)) form.append(el('small',Tf('Estimate')+' · '+estimate(row),'','defter-estimate'));
    function field(parent, title, id, type, value) {
      const label = el('label',Tf(title));
      const input = el(type==='select'?'select':'input',null,'ev-well','defter-'+id);
      if (type==='select') {
        for (const home of [true,false]) input.add(new Option(place(home),home?'home':'away'));
      } else {
        input.type = type;
        input.dir = 'ltr';
        if (type==='text') input.inputMode = 'decimal';
      }
      input.value = value;
      label.append(input);
      parent.append(label);
      return input;
    }
    const when = el('div',null,'df-pair'), actual = el('div',null,'df-pair');
    form.append(when,actual);
    const location = field(when,'Charging location','place','select',row.home?'home':'away');
    const date = field(when,'Charge date','date','date',row.day);
    date.max = today;
    const kwh = field(actual,'Actual kWh','kwh','text',editing?number(row.kwh):'');
    const cost = field(actual,'Amount paid','cost','text',editing?fx(row.cost,digits(row.cur)):'');
    cost.parentElement.firstChild.textContent += ' ('+row.cur+')';
    if (!digits(row.cur)) cost.inputMode = 'numeric';
    date.required = kwh.required = cost.required = true;
    const km = field(form,'Distance driven (km, optional)','km','text',row.km?number(row.km):'');
    const save = el('button',Tf('Save'),'btn primary ev-yellow','defter-save');
    save.type = 'submit';
    form.append(message,save);
    if (finish) form.append(button('defter-skip',Tf('Finish without saving'),()=>{
      try { ctx.finish(); close(); } catch { error(); }
    },'df-link'));
    if (editing) form.append(button('defter-delete',Tf('Delete'),()=>{
      const restore = ()=>{
        view('Edit charge',cancel);
        save.before(message);
        dlg.append(form);
      };
      view('Delete this charge?',restore);
      dlg.append(message,button('defter-confirm',Tf('Delete'),()=>{
        try { change(localStorage,row,null); history(month); } catch { error(); }
      },'btn primary ev-yellow'),button('defter-cancel',Tf('Cancel'),restore));
    },'df-link'));
    form.onsubmit = e=>{
      e.preventDefault();
      if (save.disabled || !form.isConnected) return;
      const entry = {...row,home:location.value==='home',day:date.value,
        kwh:decimal(kwh.value,3),cost:decimal(cost.value,digits(row.cur),true),
        km:km.value.trim()?decimal(km.value,2):null};
      const invalid = [[date,!validDay(entry.day) || entry.day>today],[kwh,entry.kwh==null],
        [cost,entry.cost==null],[km,!!km.value.trim() && entry.km==null]];
      for (const [field,bad] of invalid) field.setAttribute('aria-invalid',String(bad));
      const first = invalid.find(([,bad])=>bad);
      if (first) {
        message.textContent = Tf('Check the highlighted values.');
        first[0].focus();
        return;
      }
      save.disabled = true;
      try {
        if (finish && !ctx.current()) throw Error('Charge changed');
        change(localStorage,editing?row:null,entry);
        if (finish) ctx.finish();
        history(entry.day.slice(0,7));
      } catch { error(); save.disabled = false; }
    };
  }

  function total(g, year) {
    const box = el('div',null,'df-total');
    box.append(el('strong',money(g.cost,g.cur)),el('span',energy(g.kwh)));
    const peak = Math.max(...g.bars);
    if (peak) {
      const chart = el('div',null,'df-chart');
      chart.setAttribute('role','img');
      chart.setAttribute('aria-label',Tf(year?'Monthly spending':'Daily spending'));
      for (const amount of g.bars) {
        const bar = el('i');
        bar.style.height = amount/peak*100+'%';
        chart.append(bar);
      }
      box.append(chart);
    }
    const line = (label,value)=>{
      const item = el('div',null,'df-line');
      item.append(el('span',label),el('bdi',value));
      box.append(item);
    };
    for (const home of [true,false]) {
      const type = home?'home':'away';
      if (g[type+'Kwh']) line(place(home),energy(g[type+'Kwh'])+' · '+money(g[type],g.cur));
    }
    if (g.perKm != null) {
      const decimals = g.perKm>0 && g.perKm<0.01 ? 4 : 2;
      line(Tf('Cost per km'),sym(fx(g.perKm,decimals),g.cur)+' · '+number(g.km)+' km');
    }
    if (g.partial) box.append(el('small',Tf('Cost per km only includes charges with a distance.')));
    return box;
  }

  function line(title, detail, amount, action) {
    const item = button('',null,action,'df-row');
    const left = el('span');
    left.append(el('bdi',title),el('small',detail));
    item.append(left,el('bdi',amount));
    return item;
  }
  function entry(r) {
    const name = place(r.home)+(r.op?' · '+r.op:'');
    const info = [dateName.format(new Date(r.day+'T00:00:00Z')),energy(r.kwh)];
    if (r.km) info.push(number(r.km)+' km');
    const item = line(name,info.join(' · '),money(r.cost,r.cur),()=>edit(r,'edit'));
    if (estimate(r)) {
      item.lastChild.prepend(el('small',Tf('Amount paid')));
      item.append(el('small',Tf('Estimate')+' · '+estimate(r),'df-est'));
    }
    return item;
  }
  function premium(action) {
    if (!native) return;
    if (plusGate()) return plusOpen('defter',()=>{ if (dlg.open && !plusGate()) action(); });
    action();
  }
  async function exportAll(b) {
    if (b.disabled) return;
    b.disabled = true;
    message.textContent = '';
    try {
      const text = csv(read(localStorage),Tf);
      await window.Capacitor.Plugins.EvparkCsv.save({csv:text});
    } catch { message.textContent = Tf('Could not export CSV.'); }
    finally { b.disabled = false; }
  }
  function history(period) {
    const year = period.length===4;
    if (year && (!native || plusGate())) return history(month);
    if (!year) month = period;
    view(year?'Annual analysis':'Charging history',year ? ()=>history(month) : close);
    let rows;
    try { rows = read(localStorage); } catch { dlg.append(message); error(); return; }
    const months = [...new Set([today.slice(0,7),month,...rows.map(r=>r.day.slice(0,7))])].sort().reverse();
    const switcher = el('div',null,'df-pair');
    const select = el('select',null,'ev-well','defter-period');
    select.setAttribute('aria-label',Tf(year?'Annual analysis':'Monthly spending'));
    for (const p of year ? new Set(months.map(m=>m.slice(0,4))) : months)
      select.add(new Option(year?p:monthLabel(p,shortMonth),p));
    select.value = period;
    select.onchange = ()=>history(select.value);
    switcher.append(select);
    const paid = key=>Tf(key)+(plusGate()?' · Plus':'');
    if (native) switcher.append(button('defter-annual',year?Tf('Monthly spending'):paid('Annual analysis'),
      ()=>year ? history(month) : premium(()=>history(month.slice(0,4)))));
    const add = button('defter-add',Tf('Add a charge'),()=>edit({
      id:'m'+Date.now()+'-'+Math.floor(Math.random()*1e9),day:today,cur:ctx.cur,home:true,op:'',
      estKwh:null,estCost:null
    },'new'),'btn primary ev-yellow');
    const actions = el('div',null,'df-pair');
    actions.append(add);
    if (native && rows.length) {
      const b = button('defter-export',paid('Export all as CSV'),()=>premium(()=>exportAll(b)));
      actions.append(b);
    }
    dlg.append(switcher,actions,message);
    const groups = summary(rows,period);
    if (!groups.length) dlg.append(el('p',Tf('No charges recorded for this period.')));
    for (const g of groups) {
      dlg.append(total(g,year));
      if (year) {
        for (const m of months.filter(m=>m.startsWith(period+'-'))) {
          const [part] = summary(g.entries,m);
          if (part) dlg.append(line(monthLabel(m),energy(part.kwh),money(part.cost,g.cur),()=>history(m)));
        }
      } else for (const r of g.entries) dlg.append(entry(r));
    }
  }

  if (session) edit(session,'finish');
  else history(month);
  document.body.append(dlg);
  dlg.showModal();
}

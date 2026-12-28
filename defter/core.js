// A local calendar date stays in its charging month even after a time-zone change.
export const key = 'evpark-defter';
const pad = n => String(n).padStart(2,'0');
export const dayOf = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
export const digits = cur => cur === '¥' || cur === '₩' ? 0 : 2;
const codes = {'€':'EUR','£':'GBP','$':'USD','CA$':'CAD','A$':'AUD','S$':'SGD','NT$':'TWD',
  '₺':'TRY','zł':'PLN','¥':'JPY','₩':'KRW','₽':'RUB','د.إ':'AED'};

export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return false;
  const date = new Date(day+'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === day;
}

// A blank price is unknown. An explicit zero means a free charge.
export function decimal(raw, places, zero = false) {
  const s = String(raw).trim().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16).replace(/[,٫]/g,'.');
  if (!/^\d{1,9}(?:\.\d+)?$/.test(s) || (s.split('.')[1] || '').length > places) return null;
  return +s > 0 || zero ? +s : null;
}

// Project the stopped timer onto a small draft. Never copy coordinates, vehicle,
// power, target, parking limits or any other fields from evpark-charge.
export function stopped(s, kwh, currency) {
  const estimated = Number.isFinite(kwh) && kwh >= 0 ? +kwh.toFixed(3) : null;
  // Older timers may lack a currency. Ask for the payment in the selected
  // currency, but never label an unknown rate with today's currency.
  const known = typeof s.cur === 'string' && Object.hasOwn(codes,s.cur);
  const cost = known && s.price > 0 && estimated != null ? kwh*s.price : NaN;
  return {
    id:'s'+s.t0, day:dayOf(new Date(s.t1)), cur:known ? s.cur : currency, home:false,
    op:String(s.op || '').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,160),
    estKwh:estimated, estCost:Number.isFinite(cost) ? +cost.toFixed(digits(s.cur)) : null
  };
}

function valid(r) {
  return r && typeof r.id === 'string' && /^[sm][\d-]+$/.test(r.id) && validDay(r.day) &&
    typeof r.op === 'string' && r.op.length <= 160 && typeof r.home === 'boolean' &&
    typeof r.cur === 'string' && Object.hasOwn(codes,r.cur) &&
    typeof r.kwh === 'number' && decimal(r.kwh,3) === r.kwh &&
    typeof r.cost === 'number' && decimal(r.cost,digits(r.cur),true) === r.cost &&
    (r.km === null || typeof r.km === 'number' && decimal(r.km,2) === r.km) &&
    [r.estKwh,r.estCost].every(v=>v === null || Number.isFinite(v) && v >= 0);
}

export function read(store) {
  const rows = JSON.parse(store.getItem(key) ?? '[]');
  if (!Array.isArray(rows) || !rows.every(valid) || new Set(rows.map(r=>r.id)).size !== rows.length)
    throw Error('Invalid charge history');
  return rows;
}

// Re-read before editing. A failed write must leave the form and timer intact.
export function change(store, before, after) {
  const rows = read(store);
  const index = rows.findIndex(r=>r.id === (before || after).id);
  if (before) {
    if (JSON.stringify(rows[index]) !== JSON.stringify(before) || (after && after.id !== before.id))
      throw Error('Entry changed');
    rows.splice(index,1);
  } else if (index >= 0) throw Error('Already saved');
  if (after) {
    if (!valid(after)) throw Error('Invalid charge');
    rows.unshift(after);
  }
  if (rows.length) store.setItem(key,JSON.stringify(rows));
  else store.removeItem(key);
}

// Add minor currency units, Wh and hundredths of km. The denominator and
// numerator for cost/km must cover exactly the same set of confirmed charges.
export function summary(rows, period) {
  const groups = new Map();
  const year = period.length === 4;
  const count = year ? 12 : new Date(Date.UTC(+period.slice(0,4),+period.slice(5),0)).getUTCDate();
  for (const r of rows) {
    if (!r.day.startsWith(period+'-')) continue;
    if (!groups.has(r.cur)) groups.set(r.cur,{
      cur:r.cur, cost:0, kwh:0, home:0, away:0, homeKwh:0, awayKwh:0, km:0, withKm:0, partial:false,
      bars:Array(count).fill(0), entries:[]
    });
    const g = groups.get(r.cur), cost = Math.round(r.cost*100);
    g.entries.push(r);
    g.cost += cost;
    g.kwh += Math.round(r.kwh*1000);
    g[r.home ? 'home' : 'away'] += cost;
    g[r.home ? 'homeKwh' : 'awayKwh'] += Math.round(r.kwh*1000);
    g.bars[+(year ? r.day.slice(5,7) : r.day.slice(8))-1] += cost;
    if (r.km) {
      g.km += Math.round(r.km*100);
      g.withKm += cost;
    } else g.partial = true;
  }
  for (const g of groups.values()) {
    g.perKm = g.km ? g.withKm/g.km : null;
    g.cost /= 100;
    g.home /= 100;
    g.away /= 100;
    g.km /= 100;
    g.kwh /= 1000;
    g.homeKwh /= 1000;
    g.awayKwh /= 1000;
    g.bars = g.bars.map(n=>n/100);
    g.entries.sort((a,b)=>b.day.localeCompare(a.day));
  }
  return [...groups.values()];
}

function cell(value) {
  let s = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g,' ');
  // Quotes delimit the cell. A leading apostrophe also stops spreadsheet formulas.
  if (/^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)) s = "'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}

export function csv(rows, Tf) {
  const header = ['Charge date','Charging location','Network','Currency','Actual kWh',
    'Amount paid','Estimated kWh','Estimated cost','Distance (km)','Cost per km'].map(k=>Tf(k));
  const data = rows.map(r=>[r.day,Tf(r.home?'At home':'Away from home'),r.op,codes[r.cur],
    r.kwh,r.cost.toFixed(digits(r.cur)),r.estKwh,r.estCost?.toFixed(digits(r.cur)),r.km,
    r.km ? (r.cost/r.km).toFixed(4) : null]);
  return '\ufeff'+[header,...data].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

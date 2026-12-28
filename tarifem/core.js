// Unit prices can have four decimal places (e.g. CA). The monthly amount
// is in Wh × ten-thousandths, so 0.30 - 0.20 gives an exact break-even.
export const key = 'evpark-tarifem';
export const digits = cur => cur === '¥' || cur === '₩' ? 0 : 2;

function decimal(raw, whole, places) {
  const s = String(raw).trim().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)%16)
    .replace(/[,٫]/g,'.').replace(/^\./,'0.');
  const [a,b=''] = s.split('.');
  return /^\d+(\.\d+)?$/.test(s) && a.length<=whole && b.length<=places ? +s : null;
}
export const rate = raw => decimal(raw,4,4);
export const fee = (raw,cur) => decimal(raw,7,digits(cur));
export const energy = raw => decimal(raw,4,3) || null;
const units = price => Math.round(price*10000);
const known = n => n!=null && rate(n)===n;

// The last 0.001 kWh step at which membership is not cheaper. In particular,
// exactly reaching the break-even amount is not a saving.
export function breakEven(base, card) {
  if (!known(base)) return null;
  const difference = units(base)-units(card.rate);
  if (difference<=0) return null;
  return Math.floor(units(card.fee)*1000/difference)/1000;
}

// Only already-selected cards reach this function. Compare the marginal
// price at the plug separately from a whole month including the fixed fee.
export function compare(base, cards, kwh, cur) {
  if ((base===null ? cards.length<2 : !known(base)) || (kwh!==null && energy(kwh)!==kwh) ||
      !cards.every(c=>known(c.rate) && c.fee!=null && fee(c.fee,cur)===c.fee && (!c.cur || c.cur===cur)))
    throw Error('Invalid comparison');
  const scale = 10**digits(cur);
  const rows = (base===null ? cards : [null,...cards]).map(card=>{
    const price = card ? card.rate : base;
    const cost = units(card ? card.fee : 0)*1000 + units(price)*Math.round(kwh*1000);
    return {card,price,threshold:card ? breakEven(base,card) : null,
      total:kwh===null ? null : Math.round(cost/(1e7/scale))/scale};
  });
  const min = Math.min(...rows.map(r=>r.price));
  rows.sort((a,b)=>kwh===null ? a.price-b.price : a.total-b.total);
  for (const row of rows) {
    row.lowest = row.price===min;
    row.cheapestMonth = kwh!==null && row.total===rows[0].total;
  }
  return rows;
}

export function cardName(text) {
  if (typeof text!=='string' || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(text)) return '';
  const name = text.trim();
  return name.length<=48 ? name : '';
}
function valid(card) {
  return card && typeof card.cur==='string' && !!card.cur && card.cur.length<=6 &&
    card.name && card.name===cardName(card.name) &&
    Number.isFinite(card.fee) && card.fee===fee(card.fee,card.cur) &&
    Number.isFinite(card.rate) && card.rate===rate(card.rate);
}
const sameName = (a,b)=>a.cur===b.cur && a.name===b.name;

export function read(store) {
  const cards = JSON.parse(store.getItem(key) ?? '[]');
  if (!Array.isArray(cards) || !cards.every(valid) ||
      new Set(cards.map(c=>c.cur+'\n'+c.name)).size!==cards.length) throw Error('Invalid cards');
  return cards;
}

// Re-read on save and delete. Never overwrite a stale edit, another
// currency's cards or a damaged record. No station or consumption is saved.
export function change(store, before, after) {
  const cards = read(store);
  if (before) {
    const i = cards.findIndex(c=>sameName(c,before));
    if (i<0 || cards[i].rate!==before.rate || cards[i].fee!==before.fee ||
        after && before.cur!==after.cur) throw Error('Card changed');
    cards.splice(i,1);
  }
  if (after) {
    if (!valid(after)) throw Error('Invalid card');
    if (cards.some(c=>sameName(c,after))) throw Error('Duplicate card');
    const {cur,name,fee,rate} = after;
    cards.unshift({cur,name,fee,rate});
  }
  if (cards.length) store.setItem(key,JSON.stringify(cards));
  else store.removeItem(key);
}

// Build the recording list from the shipped wording and rounding rules. No network.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const languages = 'tr en de es fr it pt nl pl ru ar ko zh ja'.split(' ');
const LANGS = ['en','tr', ...languages.slice(2)];
const html = read('index.html'), ios = read('store-kit/ios/App/App/CarNav.swift');
const car = 'store-kit/android/app/src/carnav/java/si/evpark/app/car/';
const android = read(car+'NavText.java');
const ctx = vm.createContext({LANGS, ctry:'gb', mi:()=>ctx.miles});
const between = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
vm.runInContext(read('i18n.js')+'\n'+['Tf','fx'].map(fn=>between('function '+fn+'(', '\n')).join('\n')+
  '\n'+between('var NAVTTS =','function nvLc(')+between('function nvLc(', '\n')+
  '\n'+between('function navTxt(', '/* Which way')+between('function navVd(', '/* The phone and'),ctx);
const limits = new Set();
for (const file of fs.readdirSync(path.join(root,'cams')).filter(f=>f.endsWith('.json')).sort()) {
  for (const [,,limit] of JSON.parse(read('cams/'+file)).c) {
    if (/^[1-9]\d{0,2}( mph)?$/.test(limit)) limits.add(String(limit));
  }
}
const keys = new Set();
const translate = ctx.Tf;
ctx.Tf = (k,...args) => { keys.add(k); return translate(k,...args); };
function catalogue(lang) {
  ctx.lang = lang;
  const rows = new Map(), tf = ctx.Tf;
  function add(text, kind, aliases=[]) {
    if (!rows.has(text)) rows.set(text,{text,kind,keys:[...new Set([text,...aliases])]});
  }
  // 400 / 1000 / 2000 m. Include every rounding bucket, even the short
  // distances currently suppressed by the 35 m near-prompt cutoff.
  for (ctx.miles of [false,true]) for (let m=0;m<=2000;m++) {
    const prefix = tf('In %s, %s',ctx.navVd(m),'');
    // CarPlay/Auto omit trailing zeroes, and Android ar-SA may use Arabic digits.
    const short = ctx.miles ? prefix.replace(/1[.,]0(?!\d)/,'1') : prefix;
    const aliases = [short];
    if (lang==='ar' && ctx.miles && m*1.09361>=450) {
      for (const s of [prefix,short]) aliases.push(s.replace('.', '٫').replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]));
    }
    add(prefix,'prefix',aliases);
  }
  const steps = new Set();
  for (const type of ['depart','arrive','roundabout','exit roundabout','fork','merge','on ramp','off ramp','end of road','turn'])
    for (const mod of ['left','right','straight','uturn','sharp left','sharp right','slight left','slight right'])
      steps.add(ctx.navTxt({type,mod}));
  for (let exit=1;exit<=8;exit++) steps.add(ctx.navTxt({type:'roundabout',mod:'',exit}));
  for (const text of steps) add(text,'instruction');
  for (const text of steps) add(tf('Then %s',ctx.nvLc(text)),'then');
  for (const key of ['Speed camera ahead','Rerouting…','You have reached the stop']) add(tf(key),'alert');
  for (const limit of [...limits].sort((a,b)=>parseInt(a)-parseInt(b)||a.localeCompare(b))) add(tf('Speed limit %s',limit),'limit');
  return [...rows.values()];
}
const lists = Object.fromEntries(languages.map(l=>[l,catalogue(l)]));
for (const code of [html,ios,read(car+'NavScreen.java')]) {
  if (!code.includes('v > 25 ? 2000 : v > 14 ? 1000 : 400')) throw Error('Mesafe eşiği değişti');
}
for (const [source,re] of [[ios,/^ +"([^"]+)": \[(.*)\],?$/gm],[android,/T.put\("([^"]+)", new String\[\]\{(.*?)\}\);/g]]) {
  const translations = new Map([...source.matchAll(re)].map(([,k,v])=>[k,v]));
  for (const key of keys) {
    const row = ctx.I18N[key];
    if (row?.length!==13 || row.some(s=>!s) || !translations.has(key) ||
        JSON.stringify(row)!==JSON.stringify(JSON.parse('['+translations.get(key)+']')))
      throw Error('Araç/telefon çevirisini kontrol edin: '+key);
  }
}
function estimate(rows, usdMinute=0.0135, usdMillion=1) {
  // Planning scenario only. Count longer pauses and spoken numbers in short prompts.
  const seconds = rows.reduce((t,{text})=>t+0.45+text.replace(/\d+(?:[.,]\d+)?/g,'number').replace(/[\u3040-\u9fff\uac00-\ud7af]/g,'xxx').trim().length/14,0);
  const tokens = rows.reduce((t,{text})=>t+65+Buffer.byteLength(text),0);
  return {seconds,usd:seconds/60*usdMinute+tokens/1e6*usdMillion};
}
module.exports={lists,estimate};
if (require.main===module) {
  const out = Object.fromEntries(languages.map(l=>[l,lists[l].map(r=>r.text)]));
  const dest = process.argv[3] || process.argv[2] || path.join(__dirname,'cumleler.json');
  if (!dest.endsWith('.json')) throw Error('Çıktı .json olmalı');
  fs.writeFileSync(dest,JSON.stringify(out,null,1)+'\n');
  const rows = Object.values(lists).flat(), {seconds,usd} = estimate(rows);
  console.log(languages.map(l=>l+' '+lists[l].length).join(', '));
  console.log(rows.length,'metin, 6 ses,',rows.length*6,'kayıt. Tahmin',Math.ceil(seconds*6/60),'dk,', (usd*6).toFixed(2),'USD (varsayım 0,0135 USD/dk ve 1 USD/milyon girdi tokenı).');
}

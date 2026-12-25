// From the repository root: NEWS_OUT=../cikti/news node .github/scripts/fetch-news.mjs
// Publisher feed addresses and reuse notes are in KAYNAKLAR.md.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pickStories } from './stories.mjs';

const countries = {en:'GB',tr:'TR',de:'DE',es:'ES',fr:'FR',it:'IT',pt:'PT',nl:'NL',pl:'PL',ru:'RU',ar:'AE',ko:'KR',zh:'TW',ja:'JP'};
export const sources = {
  en: [
    ['electrive','https://www.electrive.com/feed/'],
    ['CleanTechnica','https://cleantechnica.com/category/clean-transport-2/electric-vehicles/feed/']
  ],
  tr: [
    ['DonanımHaber','https://www.donanimhaber.com/rss/tum/'],
    ['Otohaber','https://www.otohaber.com.tr/rss/haberler.xml'],
    ['Otomobilir','https://www.otomobilir.com/feed'],
    ['DijiSeyir','https://www.dijiseyir.com/otomobil/rss.xml']
  ],
  de: [
    ['Elektroauto-News','https://www.elektroauto-news.net/feed'],
    ['Kfz.net','https://www.kfz.net/feed/'],
    ['openPR','https://www.openpr.de/rss/openpr-tourismus-auto-verkehr.xml']
  ],
  es: [
    ['Diariomotor','https://www.diariomotor.com/feed/'],
    ['AUTOS F1LATAM','https://www.f1latam.com/autos/rss/rss.php'],
    ['Honda','https://hondanews.eu/es/es/cars/rss/pressreleases/feed.rss']
  ],
  fr: [
    ['Journal du Geek','https://www.journaldugeek.com/feed/'],
    ['Moteur Actu','https://moteur-actu.fr/feed/'],
    ['La Presse','https://www.lapresse.ca/auto/voitures-electriques/rss'],
    ['Libération','https://www.liberation.fr/arc/outboundfeeds/rss/tags_slug/voitures-electriques/?outputType=xml']
  ],
  it: [
    ['Vaielettrico','https://www.vaielettrico.it/feed/'],
    ['SICURAUTO.it','https://www.sicurauto.it/feed/'],
    ['Honda','https://hondanews.eu/it/it/cars/rss/pressreleases/feed.rss']
  ],
  pt: [
    ['Pplware','https://pplware.sapo.pt/feed/'],
    ['Autoesporte','https://autoesporte.globo.com/rss/autoesporte'],
    ['Carsughi','https://carsughi.uol.com.br/feed/'],
    ['Honda','https://hondanews.eu/pt/pt/cars/rss/pressreleases/feed.rss']
  ],
  nl: [
    ['Autoblog','https://www.autoblog.nl/feed/news.xml'],
    ['PlateScout','https://platescout.nl/rss/elektrisch-rijden.xml'],
    ['Honda','https://hondanews.eu/nl/nl/cars/rss/pressreleases/feed.rss']
  ],
  pl: [
    ['Elektrowóz','https://elektrowoz.pl/feed']
  ],
  ru: [
    ['3DNews','https://3dnews.ru/news/rss/'],
    ['Журнал АвтоДела','https://www.autodela.ru/rss'],
    ['32CARS.RU','https://www.32cars.ru/rss.xml']
  ],
  ar: [
    ['الشروق','https://www.shorouknews.com/auto/rss'],
    ['تليجراف مصر','https://www.egypttelegraph.com/rss/section/11493.xml'],
    ['اليوم','https://www.alyaum.com/rssFeed/1006/100'],
    ['السومرية','https://www.alsumaria.tv/Rss/News/ar/61/عالم-السيارات']
  ],
  ko: [
    ['삼성전자 뉴스룸','https://news.samsung.com/kr/feed'],
    ['기아 · 뉴스와이어','https://www.newswire.co.kr/companyNews?content=rss&no=4057'],
    ['현대자동차 · 뉴스와이어','https://www.newswire.co.kr/companyNews?content=rss&no=1287'],
    ['Autel Energy · 뉴스와이어','https://www.newswire.co.kr/companyNews?content=rss&no=42789']
  ],
  zh: [
    ['科技新報','https://technews.tw/feed/'],
    ['Mobile01','https://www.mobile01.com/rss/categorynews6.xml'],
    ['每日科技网','https://www.newskj.org/rss/16.xml']
  ],
  ja: [
    ['くるまのニュース','https://kuruma-news.jp/feed'],
    ['国沢光宏','https://kunisawa.net/feed/atom/'],
    ['SUBARU','https://www.subaru.co.jp/press/news/feed/']
  ]
};
// Keep generic words out of the similarity score, as with the former search terms.
const subject = {
  en:'EV electric cars vehicles charging battery', tr:'elektrikli araç otomobil şarj batarya',
  de:'Elektroauto Laden Batterie', es:'coche eléctrico recarga batería', fr:'voiture électrique recharge batterie',
  it:'auto elettriche ricarica batteria', pt:'carro elétrico carregamento bateria', nl:'elektrische auto laden batterij',
  pl:'samochody elektryczne ładowanie bateria', ru:'электромобиль зарядка аккумулятор', ar:'السيارات الكهربائة شحن بطارية',
  ko:'전기차 충전 배터리', zh:'電動車 充電 電池', ja:'電気自動車 充電 バッテリー'
};
const cats = ['Charging','Battery','Energy','Future','Cars'];
// Use explicit vehicle terminology, especially in languages without ASCII word boundaries.
const ev = [
  /\b(?:BEVs?|EREVs?|PHEVs?|EVs?|V2[GHXL]|superchargers?|EVSE|wallbox|electromobility|e-mobility)\b/iu,
  /\b(?:elektroautos?|elektro-suvs?|ladenetz\w*|schnelllade\w*|ladepark\w*|ladesäul\w*|elektrobus\w*|elektrofahrzeug\w*|elektromobilit[aä]t|elektro-pkw|e-autos?|laadstation\w*|laadpal\w*|laadpaal|elektryki|elektromobilno\p{L}*)\b/iu,
  /электромобил|электрокар|электробус|электрокроссовер|электрическ\p{L}* (?:автомобил|кроссовер|внедорожник|седан|грузовик)/iu,
  /전기\s*(?:(?:승용|상용|화물|자동)?차|버스|트럭|SUV|택시)|급속\s*충전소|아이오닉|기아\s*(?:PV[57]|EV[2-9])/iu,
  /電動車|新能源汽?[车車]|電動(?:巴士?|(?:私家|商用|\d+人|汽|貨)車)|电动(?:汽?车|巴士|货车|SUV)|純電|纯电|充[电電][桩樁站]|快充站/iu,
  /車載電池|電動バス|電気自動車|充電スタンド|電動自動車|(?:車|新型)EV|EV(?:車|の|向け|充電|を|に|が|で|用|は|と|も|へ|「)/iu,
  /شحن السيارات|محطات شحن المركبات/iu
];
const electric = /électri|electri[cq]|elektri|eléctric|elettri|elétric|elektrycz|كهربائ/iu;
const car = /(?<!\p{L})(?:cars?|autos?|buses|bus|autobus\p{L}*|camion\p{L}*|camión|caminhão|ônibus|automobil\w*|vehicl\w*|vans?|trucks?|SUVs?|coche\w*|vehículo\w*|voitur\w*|véhicul\w*|veicol\w*|carro\w*|veícul\w*|wagen\w*|samoch\p{L}*)(?!\p{L})|otomobil|araç|arac[ıa]|otomotiv|otobüs|kamyon|minibüs|araba|fahrzeug|سيار|مركب|شاحن(?:ة|ات)|حافل(?:ة|ات)/iu;
const models = /\b(?:Tesla|Togg|Rivian|Polestar|Nio|Zeekr|Xpeng|Ioniq|EV[2-9]|iX[123]|ID\.[3-7]|T10[XF]|Cybertruck|Taycan|Kona Electric|BYD Seal|BYD Atto)\b|比[亚亞]迪|蔚来|小鹏|特斯拉|テスラ|테슬라|تسلا|Тесла/iu;
const topics = [
  /charg(?:e|ing)|recharg|şarj|ladest|laden|lades|ladenetz|ladepark|recarg|ricaric|carreg|opladen|laad|ładow|заряд|شحن|충전|充電|充电|快充|wallbox/iu,
  /batter|bat[ae]r|pil\b|akku|accu|akumulator|батар|аккумуля|بطاري|배터리|電池|电池|バッテリー|\bLFP\b|solid.state/iu,
  /energy|enerji|energi|energí|énergie|grid|şebeke|stromnetz|réseau|rede elétrica|stroomnet|sieć|энерг|طاقة|에너지|電網|電力|V2[GHXL]/iu,
  /future|gelece|zukunft|futur|avenir|toekomst|przysz|будущ|مستقبل|미래|未來|未来|autonom(?!ie)|203[0-9]/iu
];
const makes = /\b(?:BMW|Renault|Peugeot|Citroën|Porsche|Volkswagen|VW|Audi|Mercedes|Toyota|Nissan|Kia|Hyundai|Volvo|BYD|Fiat|Ford|Opel|Honda|Mazda|Škoda|Skoda|Leapmotor|Stellantis|Dacia|MG)\b|مازدا|هيونداي|كيا|مرسيدس|تويوتا|بي إم دبليو|نيسان|현대차|기아차|トヨタ|日産|ホンダ/iu;
const charging = /şarj (?:istasyon|ağı|noktası)|puntos? de recarga|bornes? de recharge|(?:colonnin\w*|hub) di ricarica|(?:postos?|pontos?) de carregamento|stacj\p{L}* ładowania|зарядн\p{L}* станци/iu;
export function category(t,lang) {
  t = t.normalize('NFKC').replace(/\s+/g,' ');
  if (lang === 'tr') {
    // EV alone also means house, especially in all-capitals headlines.
    t = t.replace(/İ/g,'i').replace(/\bEV(?=\s+(?:şarj|batarya|menzil|model))/giu,
      word=>word==='EV' ? 'elektrikli araç' : ' ')
      .replace(/\bev\b/gi,' ');
    if (/telefon|kulaklık|akıllı saat|tablet|powerbank/iu.test(t) && !models.test(t)) return -1;
  }
  if (lang === 'ar') t = t.replace(/[\u0640\u064b-\u065f]/g,'');
  if (/\be-bikes?\b|electric bike|elektrikli bisiklet|電動自行車|電動機車|电动自行车|전기자전거|전기 오토바이|electric scooter/iu.test(t)) return -1;
  const vehicle = car.test(t) || makes.test(t);
  const powered = lang === 'tr' ? /elektrikli|elektrifikasyon|tam elektrik/iu.test(t) : electric.test(t);
  if (!(ev.some(re=>re.test(t)) || models.test(t) || charging.test(t) ||
        (vehicle && (powered || topics[0].test(t) || topics[1].test(t))))) return -1;
  const i = topics.findIndex(re=>re.test(t));
  return i < 0 ? 4 : i;
}

const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',ndash:'–',mdash:'—'};
function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(m,k)=>{
    if (!k.startsWith('#')) return Object.hasOwn(entities,k) ? entities[k] : m;
    const n = /^#x/i.test(k) ? parseInt(k.slice(2),16) : +k.slice(1);
    return n>0 && n<=0x10ffff ? String.fromCodePoint(n) : '';
  }).trim();
}
function entries(xml) {
  // Body fields and escaped HTML must never supply metadata or extra items.
  const safe = xml.replace(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>/g,(_,data)=>data?.replaceAll('<','&lt;') || '')
    .replace(/<(content:encoded|content|description|summary)\b[^>]*?(?<!\/)>([\s\S]*?)<\/\1>/gi,'');
  return Array.from(safe.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi),m=>m[2]);
}
function metadata(x,s,feed) {
  const tag = k=>decode(x.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1] || '');
  // Samsung permits its own newsroom articles only. Skip absent or external bylines.
  const author = tag('dc:creator') || tag('name') || tag('author');
  if (s === '삼성전자 뉴스룸' && !/^(삼성전자 뉴스룸|Samsung Newsroom(?: Korea)?)$/i.test(author)) return null;
  // This publisher asks for a byline alongside the source link.
  if (s === 'Journal du Geek') {
    if (!author || /[<>@]/.test(author)) return null;
    s += ' · '+author;
  }
  const t = tag('title').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
  const date = new Date(tag('pubDate') || tag('published') || tag('dc:date') || tag('updated'));
  const alt = x.match(/<link\b[^>]*>/gi)?.find(a=>/\bhref\s*=/i.test(a) && (!/\brel\s*=/i.test(a) || /\brel\s*=\s*["']alternate["']/i.test(a)));
  const link = alt ? decode(alt.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1] || '') : tag('link');
  if (!t || !link || link.length>2000 || isNaN(date)) return null;
  try {
    const url = new URL(link,feed);
    if (url.protocol!=='https:' || url.username || url.password) return null;
    return {t,s,u:url.href,d:date.toISOString()};
  } catch { return null; }
}
export function parse(xml,s,feed) {
  return entries(xml).map(x=>metadata(x,s,feed)).filter(Boolean);
}
async function fetchFeed(lang,[source,url]) {
  let status='okunamadı', count=0, rows=[];
  try {
    const r=await fetch(url,{signal:AbortSignal.timeout(18000),headers:{'user-agent':'EVpark-News/1.0 (+https://evpark.si)'}});
    status=r.status;
    if (r.ok) {
      const xml=await r.text(), raw=entries(xml);
      count=raw.length;
      rows=raw.map(x=>metadata(x,source,r.url || url)).filter(row=>row && category(row.t,lang)>=0 &&
        Date.parse(row.d)>=Date.now()-14*86400e3 && Date.parse(row.d)<=Date.now()+3600e3);
    }
  } catch(e) { status+=' '+(e.cause?.code || e.name); }
  console.log(lang,url,'HTTP',status,'madde',count,'geçen',rows.length);
  return rows;
}
// Only widen the window for languages which would otherwise keep a stale file.
export function refreshLanguage(file,lang,country,all,old,now=Date.now()) {
  const previous=new Set(old.items.map(r=>r.u));
  for (const days of [7,14]) {
    const rows=all.filter(r=>Date.parse(r.d)>=now-days*86400e3 && Date.parse(r.d)<=now+3600e3);
    const found=cats.map(()=>[]);
    for (const row of rows) {
      const c=category(row.t,lang);
      if (c>=0) found[c].push(row);
    }
    for (const list of found) list.sort((a,b)=>b.d.localeCompare(a.d));
    const items=pickStories(found,previous,lang,[subject[lang]],6)
      .flatMap((list,i)=>list.map(r=>({c:cats[i],...r})));
    if (items.length<5 && days===7) continue;
    const kept=items.length<5;
    if (!kept && JSON.stringify(old.items)!==JSON.stringify(items))
      writeFileSync(file,JSON.stringify({updated:new Date(now).toISOString(),country,items}));
    return {count:items.length,days,kept};
  }
}
export async function refreshNews(out=process.env.NEWS_OUT || 'news') {
  mkdirSync(out,{recursive:true});
  let ok=0, latest=0, english=null;
  // Four feeds at a time so a slow publisher cannot stall every language.
  const jobs=Object.entries(sources).flatMap(([l,feeds])=>feeds.map(src=>[l,src]));
  const collected=Object.fromEntries(Object.keys(countries).map(l=>[l,[]]));
  for (let i=0;i<jobs.length;i+=4) {
    const group=jobs.slice(i,i+4);
    const results=await Promise.all(group.map(([lang,src])=>fetchFeed(lang,src)));
    group.forEach(([lang],j)=>collected[lang].push(...results[j]));
  }
  for (const [lang,country] of Object.entries(countries)) {
    const file=join(out,lang+'.json'), old=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{items:[]};
    latest=Math.max(latest,Date.parse(old.updated)||0);
    const rows=collected[lang];
    const result=refreshLanguage(file,lang,country,rows,old);
    console.log(lang,'toplam',rows.length,'seçilen',result.count,'pencere',result.days,'gün');
    if (lang==='en' && !result.kept) english=JSON.parse(readFileSync(file,'utf8')).items;
    // Too few stories in this language: show the English publishers' headlines (countries lists en first).
    if (result.kept && english) {
      if (old.from!=='en' || JSON.stringify(old.items)!==JSON.stringify(english))
        writeFileSync(file,JSON.stringify({updated:new Date().toISOString(),country,from:'en',items:english}));
      console.warn('::warning::'+lang+' yetersiz. İngilizce yayıncı haberleri yazıldı: '+file);
    }
    else if (result.kept) console.warn('::warning::'+lang+' yetersiz. '+(existsSync(file)
      ? 'Eski dosya korunuyor, Google News bağlantıları kalabilir: '+file+' ('+(old.updated || 'tarih yok')+')'
      : 'Önceki dosya yok, yeni dosya yazılmadı: '+file));
    else ok++;
  }
  if (!ok) {
    console.warn('::warning::Son yenilemede hiçbir dilde beş başlık seçilemedi.');
    if (Date.now()-latest>12*3600e3) process.exitCode=1;
  }
}
if (process.argv[1]?.endsWith('fetch-news.mjs')) await refreshNews();

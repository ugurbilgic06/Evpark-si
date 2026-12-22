// Fetches EV headlines per language/country from Google News RSS and writes news/<lang>.json.
// Only headline, source name, date and link are stored; every item opens the original article.
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { pickStories } from './stories.mjs';

const ED = { en: ['en-GB', 'GB', 'GB:en'], tr: ['tr', 'TR', 'TR:tr'], de: ['de', 'DE', 'DE:de'], es: ['es', 'ES', 'ES:es'],
  fr: ['fr', 'FR', 'FR:fr'], it: ['it', 'IT', 'IT:it'], pt: ['pt-PT', 'PT', 'PT:pt-150'], nl: ['nl', 'NL', 'NL:nl'],
  pl: ['pl', 'PL', 'PL:pl'], ru: ['ru', 'RU', 'RU:ru'], ar: ['ar', 'AE', 'AE:ar'],
  ko: ['ko', 'KR', 'KR:ko'], zh: ['zh-TW', 'TW', 'TW:zh-Hant'], ja: ['ja', 'JP', 'JP:ja'] };
const CATS = ['Charging', 'Battery', 'Energy', 'Future', 'Cars'];
const Q = {
  en: ['EV charging car park', 'EV charging network', 'EV battery technology', 'new electric car'],
  tr: ['elektrikli araç otopark şarj', 'elektrikli araç şarj istasyonu', 'elektrikli araç batarya teknolojisi', 'yeni elektrikli otomobil'],
  de: ['Parkhaus Elektroauto laden', 'Ladestation Elektroauto Ladenetz', 'Elektroauto Batterie Technologie', 'neues Elektroauto'],
  es: ['aparcamiento recarga coche eléctrico', 'puntos de recarga coche eléctrico', 'batería coche eléctrico tecnología', 'nuevo coche eléctrico'],
  fr: ['parking borne de recharge voiture électrique', 'bornes de recharge voiture électrique', 'batterie voiture électrique technologie', 'nouvelle voiture électrique'],
  it: ['parcheggio colonnine ricarica auto elettrica', 'colonnine di ricarica auto elettriche', 'batteria auto elettrica tecnologia', 'nuova auto elettrica'],
  pt: ['estacionamento carregamento carro elétrico', 'postos de carregamento carros elétricos', 'bateria carro elétrico tecnologia', 'novo carro elétrico'],
  nl: ['parkeren laadpaal', 'laadpalen elektrische auto', 'batterij elektrische auto technologie', 'nieuwe elektrische auto'],
  pl: ['parking ładowanie elektryków', 'stacje ładowania samochodów elektrycznych', 'bateria samochód elektryczny technologia', 'nowy samochód elektryczny'],
  ru: ['парковка зарядка электромобиль', 'зарядные станции электромобили', 'аккумулятор электромобиль технология', 'новый электромобиль'],
  ar: ['مواقف شحن السيارات الكهربائية', 'محطات شحن السيارات الكهربائية', 'بطاريات السيارات الكهربائية تقنية', 'سيارة كهربائية جديدة'],
  ko: ['주차장 전기차 충전', '전기차 충전소', '전기차 배터리 기술', '신형 전기차'],
  zh: ['停車場 電動車 充電', '電動車 充電站', '電動車 電池 技術', '新款 電動車'],
  ja: ['駐車場 EV 充電', 'EV 充電スタンド', 'EV バッテリー 技術', '新型 電気自動車'] };
// Old order was [parks, charging, tech, cars]; the topics are now charging, battery industry, energy, where EVs are heading, cars.
const NEWQ = {"en": ["EV battery industry", "electric vehicle grid energy V2G", "future of electric vehicles"], "tr": ["elektrikli araç batarya sektörü", "elektrikli araç enerji şebeke", "elektrikli araçların geleceği"], "de": ["Elektroauto Akku", "Elektroauto Stromnetz Energie bidirektional", "Zukunft Elektroauto"], "es": ["industria baterías coche eléctrico", "coche eléctrico red eléctrica energía", "futuro coche eléctrico"], "fr": ["industrie batteries voiture électrique", "voiture électrique réseau énergie", "avenir voiture électrique"], "it": ["industria batterie auto elettriche", "auto elettrica rete energia", "futuro auto elettrica"], "pt": ["indústria baterias carro elétrico", "carro elétrico rede energia", "futuro carro elétrico"], "nl": ["batterij industrie elektrische auto", "elektrische auto stroomnet energie", "toekomst elektrische auto"], "pl": ["przemysł baterii samochody elektryczne", "samochód elektryczny sieć energia", "przyszłość samochodów elektrycznych"], "ru": ["производство аккумуляторов электромобили", "электромобиль энергосеть энергия", "будущее электромобилей"], "ar": ["صناعة بطاريات السيارات الكهربائية", "السيارات الكهربائية الشبكة الطاقة", "مستقبل السيارات الكهربائية"], "ko": ["전기차 배터리 산업", "전기차 전력망 에너지", "전기차 미래"], "zh": ["電動車 電池 產業", "電動車 電網 能源", "電動車 未來"], "ja": ["EV 電池 産業", "EV 電力網 エネルギー", "EV 未来"]};
for (const l of Object.keys(Q)) Q[l] = [Q[l][1], ...NEWQ[l], Q[l][3]];
const PER_CAT = 6;
// A headline must mention the subject in its own language; aggregators that republish machine-translated copy are skipped.
const KEY = { en: /\b(ev|evs|electric|charg\w*|battery|batteries)\b/i, tr: /elektrikli|şarj|batarya|pil/i, de: /elektro|e-auto|lade|laden|akku|batterie/i,
  es: /eléctric|recarga|carga|batería/i, fr: /électrique|recharge|borne|batterie/i, it: /elettric|ricarica|colonnin|batteri/i,
  pt: /elétric|carregamento|carregador|bateria|recarga/i, nl: /elektrisch|laadpa|laden|batterij|accu|\bev\b/i,
  pl: /elektry|ładowa|bateri|akumulator/i, ru: /электро|заряд|аккумулятор|батаре/i, ar: /كهربائي|شحن|بطاري/,
  ko: /전기차|충전|배터리|EV/i, zh: /電動|充電|電池|EV/i, ja: /EV|電気自動車|充電|電池|バッテリー/i };
const SKIP = /vietnam\.vn/i;

const dec = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (x, t) => { const m = x.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')); return m ? dec(m[1]) : ''; };

export function parse(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => {
    const x = m[1], s = tag(x, 'source'); let t = tag(x, 'title');
    if (s && t.endsWith(' - ' + s)) t = t.slice(0, -(s.length + 3));
    if (t.length > 150) t = t.slice(0, 147).trimEnd() + '…';
    const d = new Date(tag(x, 'pubDate'));
    return { t, s, u: tag(x, 'link'), d: isNaN(d) ? '' : d.toISOString() };
  }).filter(i => i.t && i.d && /^https:\/\//.test(i.u));
}

async function rss(q, ed) {
  const url = 'https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:7d') + '&hl=' + ed[0] + '&gl=' + ed[1] + '&ceid=' + encodeURIComponent(ed[2]);
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; evpark-news/1.0)' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return parse(await r.text());
}

// The headlines of each topic that may be shown, newest first. A topic that cannot be fetched is empty.
async function found(lang) {
  const all = [];
  for (let i = 0; i < CATS.length; i++) {
    try { all.push((await rss(Q[lang][i], ED[lang])).filter(r => KEY[lang].test(r.t) && !SKIP.test(r.s)).sort((a, b) => b.d.localeCompare(a.d))); }
    catch (e) { all.push([]); console.log('fail', lang, CATS[i], String(e.message || e)); }
  }
  return all;
}

async function main() {
  mkdirSync('news', { recursive: true });
  let okLangs = 0;
  for (const lang of Object.keys(ED)) {
    const file = 'news/' + lang + '.json', now = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).items : [];
    const items = pickStories(await found(lang), new Set(now.map(i => i.u)), lang, Q[lang], PER_CAT).flatMap((rows, i) => rows.map(r => ({ c: CATS[i], ...r })));
    if (items.length < 5) { console.log('skip', lang, items.length, 'items; keeping previous file'); continue; }
    okLangs++;
    if (JSON.stringify(now) === JSON.stringify(items)) { console.log('same', lang); continue; }
    writeFileSync(file, JSON.stringify({ updated: new Date().toISOString(), country: ED[lang][1], items }));
    console.log('wrote', lang, items.length);
  }
  if (okLangs) return;
  // Now and then Google answers nobody for an hour: the headlines of the hour before stay. Half a day without any is a fault.
  const at = Math.max(0, ...Object.keys(ED).map(l => { try { return Date.parse(JSON.parse(readFileSync('news/' + l + '.json', 'utf8')).updated) || 0; } catch { return 0; } }));
  console.log('::warning::No headlines could be fetched. The page keeps those of ' + new Date(at).toISOString());
  if (Date.now() - at > 12 * 3600e3) process.exit(1);
}
if (process.argv[1] && process.argv[1].endsWith('fetch-news.mjs')) main();

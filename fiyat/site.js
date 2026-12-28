import { networks, energy, shareURL } from './core.js';
import { panel, readJSON } from './panel.js';

const langs = ['en','tr','de','es','fr','it','pt','nl','pl','ru','ar','ko','zh','ja'];
const regions = {en:'GB',ar:'AE',ko:'KR',zh:'TW',ja:'JP'};
const box = document.querySelector('.fp'), countryMenu = document.querySelector('#fp-country'), langMenu = document.querySelector('#fp-lang');
const params = new URLSearchParams(location.hash.slice(1,1025));
let lang = [params.get('l'),navigator.language.split('-')[0],'en'].find(l => langs.includes(l));

// Keep the site's small, standalone page on the same i18n.js keys, number
// separators and currency placement as index.html (including mixed locales).
function Tf(key,...values) {
  const words = I18N[key]?.[langs.indexOf(lang)-1] || key;
  return words.replace(/%s/g,() => values.shift());
}
function fx(v,d) {
  return /^(tr|de|es|fr|it|pt|nl|pl|ru)$/.test(lang) ? v.toFixed(d).replace('.',',') : v.toFixed(d);
}
function sym(t,s) {
  return ['zł','د.إ','₽'].includes(s) || /^(de|es|fr|it|pt|pl|ru)$/.test(lang)
    ? t+'\u00a0'+s : (lang === 'nl' ? s+'\u00a0' : s)+t;
}
function title() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant-TW' : lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = Tf('Compare prices and history')+' · Evpark';
  document.querySelector('h1').textContent = Tf('Compare prices and history');
  document.querySelector('main').hidden = false;
}
async function start() {
  const flags = window.EVP_FLAGS ?? await readJSON('../store-kit/app-flags.json').catch(() => null);
  if (flags?.fiyat !== 1) { location.replace('../#pricing'); return; }
  title();
  box.textContent = Tf('Loading…');
  const [tariffs,data] = await Promise.all([readJSON('../tariffs.json'),readJSON('../data/fiyat.json').catch(() => null)]);
  const countries = Object.keys(tariffs.countries).filter(c => networks(tariffs,data,c).length);
  let country = [params.get('c'),lang,'tr',countries[0]].find(c => countries.includes(c));
  let initial = {network:params.get('a'),other:params.get('b'),type:params.get('t'),kwh:energy(params.get('k'))};
  function render() {
    title();
    const regionsInLang = new Intl.DisplayNames([document.documentElement.lang],{type:'region'});
    countryMenu.setAttribute('aria-label',Tf('Country'));
    countryMenu.replaceChildren(...countries.map(c => new Option(regionsInLang.of(regions[c] || c.toUpperCase()),c,false,c === country)));
    langMenu.setAttribute('aria-label',Tf('Language'));
    langMenu.replaceChildren(...langs.map(l => new Option(new Intl.DisplayNames([l],{type:'language'}).of(l),l,false,l === lang)));
    const nets = networks(tariffs,data,country);
    if (!nets.length) { box.textContent = Tf('Unavailable right now'); return; }
    panel(box,{nets,lang,Tf,fx,sym,initial,hasFeed:Array.isArray(data?.changes),changed:values => {
      initial = values;
      const hash = new URL(shareURL(values)).hash;
      if (location.hash !== hash) history.replaceState(null,'',hash);
    }});
    const share = box.querySelector('#fp-share');
    share.classList.add('primary');
    box.querySelector('#fp-compare').before(share,box.querySelector('#fp-copy'));
  }
  countryMenu.onchange = () => { country = countryMenu.value; initial = {kwh:initial.kwh,type:initial.type}; render(); };
  langMenu.onchange = () => { lang = langMenu.value; render(); };
  render();
}
start().catch(() => { box.textContent = Tf('Unavailable right now'); });

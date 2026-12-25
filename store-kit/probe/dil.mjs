// The dictionary (i18n.js and the app's own part in app-design.js): are all thirteen texts there and in the right script?
// node store-kit/probe/dil.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const HERE = new URL('../../', import.meta.url).pathname, read = f => readFileSync(HERE + f, 'utf8'), design = read('store-kit/app-design.js'), from = design.indexOf('Object.assign(I18N, {');
const box = { window: { EVP_FLAGS: { design: 1 } } }; vm.createContext(box); vm.runInContext(read('i18n.js') + '\n' + design.slice(from, design.indexOf('\n  });', from) + 6) + '\nthis.all = I18N;', box);
const I = box.all, L = 'tr de es fr it pt nl pl ru ar ko zh ja'.split(' '), bad = [], say = (what, lang, key, text) => bad.push(what + ' | ' + lang + ' | ' + key.slice(0, 80) + (text ? ' | ' + text.slice(0, 80) : ''));
const count = (s, r) => (s.match(r) || []).length, holes = /%\d*\$?[sd]|\{\w+\}|#/g, tags = /<[^>]+>/g;
// Characters that only simplified Chinese uses: the app's Chinese is the traditional one (zh-Hant, Taiwan)
const SIMPLIFIED = /[费网电车为国关时间个这种边对应于从还进过动价钱选择设号标县楼际么实线图买卖运输据观显历务页单双离达钟旧写说话语请让变较处终结续总额联轻静声饭广场门户云风龙马鱼鸟划开]/;
const SCRIPT = { ru: /[а-яё]/i, ar: /[\u0600-\u06ff]/, ko: /[\uac00-\ud7af]/, zh: /[\u4e00-\u9fff]/, ja: /[\u3040-\u30ff\u4e00-\u9fff]/ };
for (const k in I) { if (!Array.isArray(I[k]) || I[k].length !== 13) { say('not 13 texts', '-', k); continue; }
  I[k].forEach((t, i) => { const l = L[i]; if (typeof t !== 'string' || !t.trim()) return say('empty', l, k);
    if (count(t, holes) !== count(k, holes)) say('placeholders differ', l, k, t); if (count(t, tags) !== count(k, tags)) say('tags differ', l, k, t); if (/\ufffd/.test(t)) say('broken character', l, k, t);
    for (const o in SCRIPT) if (o !== l && !(o === 'zh' && l === 'ja') && !(o === 'ja' && l === 'zh') && SCRIPT[o].test(t) && !SCRIPT[o].test(k)) say('letters of ' + o, l, k, t);
    if (l === 'zh' && (SIMPLIFIED.test(t) || /[\u3040-\u30ff]/.test(t)) && !/計劃|系統/.test(t)) say('not traditional Chinese', l, k, t);
    // Every other text in Spanish says tú; the offer to a buyer keeps usted
    if (l === 'es' && !/^evpark\.si, transferred/.test(k) && /\b(usted|su coche|su plaza|su casa|su tejado|su ubicación)\b/.test(t)) say('usted among tú', l, k, t); }); }
for (const f of ['index.html', 'store-kit/app-design.js']) for (const m of read(f).matchAll(/\bTf\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) { const k = m[2].replace(/\\(['"])/g, '$1'); if (/[a-z]{2}/i.test(k) && !I[k] && !I[k.replace(/\d+(?:[.,:]\d+)*/g, '#')]) say('no translation for a text in ' + f, 'all', k); }
console.log(Object.keys(I).length + ' texts, 13 languages'); bad.slice(0, 40).forEach(x => console.log('kaldı ' + x)); console.log(bad.length ? 'kaldı ' + bad.length : 'geçti'); process.exit(bad.length ? 1 : 0);

// What the two city guide scripts share: polite requests, and cutting an article's opening to whole sentences.
export const UA = 'evpark-guide/1.0 (https://evpark.si; info@vardan.systems)';
export const LANGS = ['en', 'tr', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'pl', 'ru', 'ar', 'ko', 'zh', 'ja']; // the page's languages
export const OWN = { us: 'en', ca: 'en', au: 'en', sg: 'en' }; // countries of the English site read the English Wikipedia
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); return c.slice(0, c.lastIndexOf(' ')) + '…'; };
const LONG = { zh: 130, ja: 130, ko: 170 }; // these say more in fewer characters; 240 elsewhere
// What Wikipedia's summary leaves behind when it drops the pronunciation in brackets, and reference marks.
export function tidy(s, lang) {
  s = String(s || '').replace(/^[\s\u200b-\u200f\ufeff]+/, '').replace(/\[\d+\]/g, '')
    .replace(/\s*\[[^[\]]{1,90}\]/g, m => /[\u0250-\u02ff\u0303\u0329\u032f]/.test(m) ? '' : m).replace(/[,;]?\s*[^(),;:（）]{2,40}:\s*(?=[)）])/g, '') // phonetic signs, and the "pronounced:" before them
    .replace(/([(（])\s*[,;，、\s]+/g, '$1').replace(/\s*(\(\s*\)|（\s*）)/g, '').replace(/\s+/g, ' ');
  for (let i = 0, open = 0; i < s.length; i++) { // a closing bracket whose opening one is gone: "The Centennial Hall ; German: Jahrhunderthalle), formerly…"
    if (/[(（]/.test(s[i])) open++; else if (/[)）]/.test(s[i])) { if (open) { open--; continue; } if (/(^|\s)[\p{L}\d]{1,2}$/u.test(s.slice(0, i))) continue; // "1)" counts something
      const m = s.slice(0, i).match(/ ;[^.!?;]{0,90}$/), a = m ? m.index : i; s = s.slice(0, a).trimEnd() + s.slice(i + 1); i = a - 1; } }
  s = s.replace(lang === 'fr' ? / +(?=[,.](\s|$))/g : / +(?=[,.;](\s|$))/g, '');
  return (lang === 'zh' || lang === 'ja' ? s.replace(/([\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef]) (?=[\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])/g, '$1') : s).trim(); }
// Whole sentences up to that length. "I.", "St.", "a.k.a." or "n. Chr." in the middle of a sentence is not an end; Chinese and Japanese put no space after theirs.
export function story(s, lang) {
  s = tidy(s, lang); const n = LONG[lang] || 240; let end = 0;
  for (const m of s.matchAll(/[.!?](?=\s|$)|[。！？]/g)) { const w = s.slice(0, m.index).split(/[ (]/).pop();
    if (/[.!?]/.test(m[0]) && (w.length < 3 || /\../.test(w) || /^[IVXLC]+$/.test(w) || /^(St|Dr|Mr|Mrs|vs|ca|yy|MÖ|MS|ul|pl|św|bl|nr|ok|tzw|ap|av|Av|Pr|Bd|Chr|Jhd|Jh|bzw|sog|geb|etc|Inc|Ltd|Pty|Nr|No|Mt|Ste|Fr|Sr|Jr|тыс|млн|гг|ум|род|англ|нем|фр)$/.test(w)) && m.index + 1 < s.length) continue;
    if (m.index + 1 > n) break; end = m.index + 1; }
  if (end) return s.slice(0, end);
  return LONG[lang] && s.length > n ? s.slice(0, n) + '…' : clip(s, n); }
// Not worth showing: the coordinates, a heading or the bare name, which is all some articles open with.
export const thin = (s, lang) => { const n = s.replace(/[^\p{L}]/gu, '').length; return n < (LONG[lang] ? 8 : 20) || (n < 40 && !/[.!?…。！？؟]$/.test(s)); };
export async function json(url, opt = {}) {
  for (let i = 0; ; i++) { const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(90000) });
    if (r.ok) return r.json();
    if (i > 1 || (r.status !== 429 && r.status < 500)) throw new Error('HTTP ' + r.status);
    await sleep(10000 * (i + 1)); }
}
// The opening of a Wikipedia article, or null when there is nothing to show. Chinese comes in the characters used in Taiwan.
export async function article(lang, title) {
  const w = await json('https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), lang === 'zh' ? { headers: { 'accept-language': 'zh-TW' } } : {});
  if (w.type === 'disambiguation' || !w.extract) return null;
  const text = story(w.extract, lang); let name = w.title || title;
  if (thin(text, lang)) return null;
  if (lang === 'zh') { const m = text.match(/^[^\s，。、（(「《是為]{2,}/); if (m && m[0].length === name.length) name = m[0]; } // the title keeps the characters of whoever wrote the article
  return { title: name, text, url: (w.content_urls && w.content_urls.desktop && w.content_urls.desktop.page) || '' };
}

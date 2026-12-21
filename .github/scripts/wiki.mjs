// What the two city guide scripts share: polite requests, and cutting an article's opening to whole sentences.
export const UA = 'evpark-guide/1.0 (https://evpark.si; info@vardan.systems)';
export const LANGS = ['en', 'tr', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'pl', 'ru', 'ar', 'ko', 'zh', 'ja']; // the page's languages
export const OWN = { us: 'en', ca: 'en', au: 'en', sg: 'en' }; // countries of the English site read the English Wikipedia
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n); return c.slice(0, c.lastIndexOf(' ')) + '…'; };
const LONG = { zh: 130, ja: 130, ko: 170 }; // these say more in fewer characters; 240 elsewhere
// Whole sentences up to that length. "I." or "St." in the middle of a sentence is not an end; Chinese and Japanese put no space after theirs.
export function story(s, lang) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); const n = LONG[lang] || 240; let end = 0;
  for (const m of s.matchAll(/[.!?](?=\s|$)|[。！？]/g)) { const w = s.slice(0, m.index).split(' ').pop();
    if (/[.!?]/.test(m[0]) && (w.length < 3 || /^[IVXLC]+$/.test(w) || /^(St|Dr|Mr|Mrs|vs|ca|yy|MÖ|MS|ul|pl|św|bl|nr|ok|tzw|ap|av|Av|Pr|Bd)$/.test(w))) continue;
    if (m.index + 1 > n) break; end = m.index + 1; }
  if (end) return s.slice(0, end);
  return LONG[lang] && s.length > n ? s.slice(0, n) + '…' : clip(s, n); }
export async function json(url, opt = {}) {
  for (let i = 0; ; i++) { const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, ...(opt.headers || {}) }, signal: AbortSignal.timeout(90000) });
    if (r.ok) return r.json();
    if (i > 1 || (r.status !== 429 && r.status < 500)) throw new Error('HTTP ' + r.status);
    await sleep(10000 * (i + 1)); }
}
// The opening of a Wikipedia article, or null when there is nothing to show. Chinese comes in the characters used in Taiwan.
export async function article(lang, title) {
  const w = await json('https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), lang === 'zh' ? { headers: { 'accept-language': 'zh-TW' } } : {});
  return w.type === 'disambiguation' || !w.extract ? null : { title: w.title || title, text: story(w.extract, lang), url: (w.content_urls && w.content_urls.desktop && w.content_urls.desktop.page) || '' };
}

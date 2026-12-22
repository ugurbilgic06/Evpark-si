// One headline per story for the news list: several papers report the same thing in other words.

// The words of a headline that say what the story is about: cut to six letters so that endings do not matter (Turkish, Polish, Russian ...),
// names in capitals (BYD, VW) and numbers kept, years left out. Chinese and Japanese have no spaces: pairs of characters.
export function words(t, lang) {
  t = t.normalize('NFKC').replace(/[’'`´]\p{L}{1,4}(?!\p{L})/gu, '');
  const caps = t === t.toLocaleUpperCase(lang), out = new Set();
  for (const w0 of t.match(/[\p{L}\p{M}]+|\d[\d.,]*/gu) || []) {
    const w = w0.toLocaleLowerCase(lang);
    if (/^\d/.test(w)) { const n = w.replace(/[.,]/g, ''); if (n.length > 1 && !/^20[23]\d$/.test(n)) out.add(n); }
    else if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w)) { const c = [...w]; for (let i = 0; i < c.length - 1; i++) out.add(c[i] + c[i + 1]); }
    else if (/\p{Script=Hangul}/u.test(w)) { if (w.length > 1) out.add(w.slice(0, 3)); }
    else if (/\p{Script=Arabic}/u.test(w)) { const a = w.replace(/^(وال|بال|كال|فال|لل|ال|و)(?=.{3})/u, ''); if (a.length > 2) out.add(a.slice(0, 5)); }
    else if (w.length > 3 || (w.length > 1 && !caps && w0 === w0.toLocaleUpperCase(lang))) out.add(w.slice(0, 6));
  }
  return out;
}

// Tells whether two headlines report the same story: they share two words or more, and these are at least half of what the shorter one says
// (two thirds when it is only two words). A word counts for more when few other headlines have it; the words that were searched for do not count.
export function sameStory(all, lang, subject) {
  const own = words(subject.join(' '), lang), df = new Map(), known = new Map();
  const of = t => { let w = known.get(t); if (!w) known.set(t, w = [...words(t, lang)].filter(x => !own.has(x))); return w; };
  for (const t of new Set(all)) for (const w of of(t)) df.set(w, (df.get(w) || 0) + 1);
  const sum = a => a.reduce((s, w) => s + Math.log((df.size && all.length + 1) / (df.get(w) + .5)), 0);
  return (a, b) => {
    const A = of(a), B = of(b), both = A.filter(w => B.includes(w));
    return a === b || (both.length > 1 && sum(both) >= (both.length > 2 ? .5 : .65) * Math.min(sum(A), sum(B)));
  };
}

// At most `per` stories for each topic, the one told last first. `found` holds the headlines of each topic, newest first. Of several headlines on
// one story the one that is on the site now stays, because people's reactions and comments belong to its link; otherwise the newest is taken.
export function pickStories(found, now, lang, subject, per) {
  const rows = [], topic = new Map(), stories = [];
  found.forEach((list, c) => list.forEach(r => { if (!topic.has(r.u)) { topic.set(r.u, c); rows.push(r); } }));
  const same = sameStory(rows.map(r => r.t), lang, subject);
  for (const r of rows.sort((a, b) => b.d.localeCompare(a.d))) {
    const s = stories.find(s => s.some(x => same(x.t, r.t)));
    if (s) s.push(r); else stories.push([r]);
  }
  const shown = found.map(() => []);
  for (const s of stories) { const r = s.find(x => now.has(x.u)) || s[0], list = shown[topic.get(r.u)]; if (list.length < per) list.push(r); }
  return shown;
}

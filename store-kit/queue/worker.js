// Evpark shared chargers (the app's Site charging, flag "bq"): a page for the charge points that the residents of a site or a
// building share. One resident opens it and shares its link in the residents' group; everyone then sees which point is free,
// who is plugged in until about when, and who waits next. When a point comes free, the first in the queue is told (with two free,
// the first two), and when they leave the queue, the one after them.
// No account: a resident picks a nickname and, if they like, a block or flat; their phone keeps a random key for their place on
// the page and we keep only its SHA-256. No IP address, phone number or device ID is stored. Anyone with the link can open the
// page, so it is meant for the residents' own group. A page nobody used for 90 days is deleted with everything on it; a resident
// can leave it, and whoever holds the page's admin key can remove a resident or delete the page. We take no money and do not
// split electricity bills: the price per kWh is the residents' own figure, shown so each can see the cost of their own charge.
// Deployed as the Cloudflare Worker "evpark-queue" at https://evpark-queue.vardan.systems (workers.dev off, logs off), with the
// D1 database "evpark-queue-db" bound as DB (schema.sql) and a rate limit per address bound as RL (120 requests a minute:
// phones of one mobile network can share an address).
// Optional service binding PUSH to the Worker "evpark-push" (store-kit/push): "your turn" for whoever's turn has just come.
//   GET  /q/s?id=CODE                                    -> page, 404 when there is none (deleted, expired or a wrong code)
//   POST /q/new   {"n","u":[kW,...],"p","c","nick","b"}   -> {"ak","m","k", ...page}   (whoever opens it is the first resident)
//   POST /q/join  {"id","nick","b"}                       -> {"m","k", ...page}
//   POST /q/act   {"id","m","k","a", ...}                 -> page, with "next":[member, nick, point] when someone's turn came with it
//          a = plug {"i","e":minutes} | until {"i","e":minutes} (a new end for one's own plug-in) | unplug {"i"} | queue | unqueue |
//              used {"i"} (someone who is not on this page is plugged in) | free {"i"} (such a point, or one past its expected end) |
//              broken {"i"} | fixed {"i"} | me {"nick","b"} | leave
//   POST /q/admin {"id","ak","a", ...}                    -> page (204 after del)
//          a = check | edit {"n","u","p","c"} | kick {"m"} | free {"i"} | del
//   POST /q/report {"id","why"}                           -> 204   (to Evpark, for abuse; we look at the page and may delete it)
// page: {"id","v","now","n","p","c","u":[[kW, state, member, from, until]],"q":[[member, since]],"r":[[member, nick, block]]}
//   state 0 free, 1 in use (member plugged in at from, done at about until; no member: someone who is not on this page),
//   2 out of order (member who said so, from when);
//   p the price per kWh in currency c, or null; times are minutes since 1970. Errors: 400, 403 (wrong key), 404, 409 {"e":why}, 429.
const CODE = /^[2-9A-HJKMNP-Z]{7}$/, MID = /^[a-km-np-z2-9]{4}$/, KEY = /^[A-Za-z0-9_-]{43}$/, CUR = /^[A-Z]{3}$/;
const ALPH = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', MALPH = 'abcdefghijkmnpqrstuvwxyz23456789';
// Minutes: a page and a resident go after 90 days unused; a plug-in ends by itself 12 hours after its expected end, a queue place after 12 hours
const DAY = 1440, KEEP = 90 * DAY, STALE = 720, FLAGS = 400 * DAY;
const MAXU = 12, MAXR = 300, MAXQ = 60, NEWCAP = 200, FLAGCAP = 20;   // points a page, residents a page, places in the queue, new pages an hour from everyone, abuse reports a page a day of each kind
const WHY = new Set(['abuse', 'personal', 'spam', 'other']);
const OPEN = { 'Access-Control-Allow-Origin': '*' };
const none = (status) => new Response(null, { status, headers: OPEN });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...OPEN, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status, e) => json({ e }, status);
// The same strong words as the Community Worker, and no links, e-mail addresses or phone numbers in names
const BAD = new RegExp('(?<![\\p{L}\\p{N}])(amk|amq|aq|oç|orospu\\p{L}*|piç\\p{L}*|siktir\\p{L}*|sikeyim|sikerim|yarra[kğ]\\p{L}*|amına|amina|ananı|anani|' +
  'pezeven\\p{L}*|kahpe\\p{L}*|fuck\\p{L}*|cunt\\p{L}*|nigg\\p{L}*|fagg?ot\\p{L}*|whore\\p{L}*|hurensohn\\p{L}*|kanker\\p{L}*|kurwa|' +
  'putain|connard\\p{L}*|pendej\\p{L}*|cazz\\p{L}*|puta)(?![\\p{L}\\p{N}])', 'iu');
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|io|app|me|ru|xyz|top|info|biz|co|tr|nl|de|eu|ly|gl|gg|link|site|online|shop)\b)/i;
const MAIL = /[\w.+-]+@[\w-]+\.[\w.]+/, PHONE = /\+?\d[\d\s().-]{8,}\d/;

// The address a limit counts: an IPv6 customer holds a whole /64 (and can change the rest at will), so its first half is the key
const who = req => { const a = req.headers.get('CF-Connecting-IP') || '-'; if (!a.includes(':')) return a;
  const [h, t] = a.toLowerCase().split('::'), H = h ? h.split(':') : [], T = t ? t.split(':') : [], full = t === undefined ? H : [...H, ...Array(Math.max(0, 8 - H.length - T.length)).fill('0'), ...T];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64'; };
// A body that says it is too long is not read at all
const long = (req, max) => +(req.headers.get('Content-Length') || 0) > max * 4;
const enc = new TextEncoder();
async function sha(s) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))); return [...d].map(x => x.toString(16).padStart(2, '0')).join(''); }
function pick(alph, n) { let s = ''; const top = 256 - 256 % alph.length;
  while (s.length < n) for (const x of crypto.getRandomValues(new Uint8Array(n * 2))) if (x < top && s.length < n) s += alph[x % alph.length];
  return s; }
function newKey() { let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(32))) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
// One line of text from min to max characters, or null
function text(v, min, max) {
  if (v == null) v = ''; if (typeof v !== 'string') return null;
  v = v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  const n = [...v].length; if (n < min || n > max) return null;
  return v && (BAD.test(v) || LINK.test(v) || MAIL.test(v) || PHONE.test(v)) ? null : v; }
function points(u) {
  if (!Array.isArray(u) || u.length < 1 || u.length > MAXU) return null;
  const out = []; for (const k of u) { const x = Math.round(Number(k) * 10) / 10; if (!(x >= 2 && x <= 150)) return null; out.push(x); } return out; }
function price(p, c) {
  if (p == null || p === '' || p === 0) return [null, null];
  const x = Math.round(Number(p) * 100) / 100; return x > 0 && x < 10000 && CUR.test(String(c || '')) ? [x, String(c)] : null; }
const unit = (d, i) => Number.isInteger(i) && i >= 0 && i < d.u.length ? d.u[i] : null;
function free(u) { u.s = 0; delete u.m; delete u.f; delete u.e; }
// A resident leaves: their plug-in ends and their queue place goes; a point they said was out of order stays so
function gone(d, m) { delete d.r[m]; d.q = d.q.filter(x => x[0] !== m); for (const u of d.u) if (u.m === m) { if (u.s === 1) free(u); else delete u.m; } }
// What time ends by itself: residents not seen for 90 days, plug-ins 12 hours past their end, queue places after 12 hours
function tidy(d, now) {
  let ch = false;
  for (const m of Object.keys(d.r)) if (d.r[m][3] < now - KEEP) { gone(d, m); ch = true; }
  for (const u of d.u) if (u.s === 1 && u.e + STALE < now) { free(u); ch = true; }
  const q = d.q.filter(x => x[1] + STALE >= now); if (q.length !== d.q.length) { d.q = q; ch = true; }
  return ch; }
function page(id, v, d, now) {
  return { id, v, now, n: d.n, p: d.p, c: d.c, u: d.u.map(u => [u.k, u.s, u.m || null, u.f || null, u.e || null]),
    q: d.q.map(x => [x[0], x[1]]), r: Object.keys(d.r).map(m => [m, d.r[m][0], d.r[m][1]]) }; }
async function load(env, id) {
  const row = await env.DB.prepare('SELECT doc, ak, v, seen FROM sites WHERE id = ?1').bind(id).first();
  return row ? { d: JSON.parse(row.doc), ak: row.ak, v: row.v, seen: row.seen } : null; }
// Read, change and write back unless someone changed the page in between (then again, up to four times).
// fn returns an error response, {del: 1} to delete the page, or nothing; was is whose turn it was before.
async function change(env, id, now, fn) {
  for (let i = 0; i < 4; i++) {
    const s = await load(env, id); if (!s) return { res: none(404) };
    const was = turn(s.d); tidy(s.d, now);
    const r = fn(s) || {}; if (r instanceof Response) return { res: r };
    if (r.del) { const x = await env.DB.prepare('DELETE FROM sites WHERE id = ?1 AND v = ?2').bind(id, s.v).run(); if (x.meta.changes === 1) return { del: true }; continue; }
    const x = await env.DB.prepare('UPDATE sites SET doc = ?1, v = v + 1, seen = ?2 WHERE id = ?3 AND v = ?4').bind(JSON.stringify(s.d), now, id, s.v).run();
    if (x.meta.changes === 1) return { s: { ...s, v: s.v + 1 }, was };
  }
  return { res: fail(409, 'busy') };
}
// Whose turn it is: with two points free (f), the first two in the queue (m)
const turn = d => { const f = d.u.flatMap((u, i) => u.s === 0 ? [i] : []); return { f, m: d.q.slice(0, f.length).map(x => x[0]) }; };
// Whose turn has just come: each gets an alert (when their phone asked for one) that names a point that has just come free, or else
// a free one. The first of them goes to the app of whoever made the change (by), which offers to tell the group as well.
function tell(env, ctx, id, d, was, by) {
  const t = turn(d), fresh = t.f.filter(i => !was.f.includes(i)), due = t.m.filter(m => m !== by && !was.m.includes(m)).map((m, j) => [m, d.r[m][0], fresh[j] ?? t.f[0]]);
  if (env.PUSH) for (const [m, , i] of due) ctx.waitUntil(env.PUSH.fetch('https://push.internal/sq', { method: 'POST', body: JSON.stringify({ b: 'sq_' + id + '_' + m, n: d.n, u: i + 1 }) }).catch(() => {}));
  return due[0]; }

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, now = Math.floor(Date.now() / 60000);
    if (!path.startsWith('/q/')) return new Response('Not found', { status: 404 });
    if (env.RL) { const { success } = await env.RL.limit({ key: who(req) }); if (!success) return none(429); }
    if (req.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      if (path !== '/q/s' || !CODE.test(id)) return none(path === '/q/s' ? 400 : 404);
      const s = await load(env, id); if (!s) return none(404);
      // Opening the page counts as using it (written at most once a day); what ended by itself is written back
      const was = turn(s.d);
      if (tidy(s.d, now) || now - s.seen > DAY) {
        const x = await env.DB.prepare('UPDATE sites SET doc = ?1, v = v + 1, seen = ?2 WHERE id = ?3 AND v = ?4').bind(JSON.stringify(s.d), now, id, s.v).run();
        if (x.meta.changes === 1) { s.v++; tell(env, ctx, id, s.d, was); } }
      return json(page(id, s.v, s.d, now));
    }
    if (req.method !== 'POST') return none(405);
    if (long(req, 2000)) return none(413);
    const t = await req.text(); if (t.length > 2000) return none(413);
    let b; try { b = JSON.parse(t); } catch (e) { return none(400); }
    if (!b || typeof b !== 'object') return none(400);
    const id = String(b.id || '');

    if (path === '/q/new') {
      // Two new pages a minute per address, when bound as RLNEW: one address then makes 120 an hour at most and cannot use up everyone's 200
      if (env.RLNEW) { const { success } = await env.RLNEW.limit({ key: who(req) }); if (!success) return none(429); }
      const n = text(b.n, 2, 40), u = points(b.u), pc = price(b.p, b.c), nick = text(b.nick, 1, 20), blk = text(b.b, 0, 12);
      if (n == null || !u || !pc || nick == null || blk == null) return none(400);
      const made = await env.DB.prepare('SELECT COUNT(*) AS n FROM sites WHERE made > ?1').bind(now - 60).first('n');
      if (made >= NEWCAP) return none(429);
      const ak = newKey(), m = pick(MALPH, 4), k = newKey();
      const d = { n, p: pc[0], c: pc[1], u: u.map(k => ({ k, s: 0 })), q: [], r: { [m]: [nick, blk, await sha(k), now] } };
      for (let i = 0; i < 5; i++) {
        const code = pick(ALPH, 7);
        const x = await env.DB.prepare('INSERT OR IGNORE INTO sites (id, doc, ak, made, seen, v) VALUES (?1, ?2, ?3, ?4, ?4, 1)').bind(code, JSON.stringify(d), await sha(ak), now).run();
        if (x.meta.changes === 1) return json({ ak, m, k, ...page(code, 1, d, now) });
      }
      return none(503);
    }
    if (!CODE.test(id)) return none(400);

    if (path === '/q/report') {
      if (!WHY.has(b.why)) return none(400);
      if (await env.DB.prepare('SELECT 1 AS x FROM sites WHERE id = ?1').bind(id).first('x') && await env.DB.prepare('SELECT COUNT(*) AS n FROM flags WHERE id = ?1 AND t > ?2 AND why = ?3').bind(id, now - DAY, b.why).first('n') < FLAGCAP) await env.DB.prepare('INSERT INTO flags (id, why, t) VALUES (?1, ?2, ?3)').bind(id, b.why, now).run();
      return none(204);
    }

    if (path === '/q/join') {
      const nick = text(b.nick, 1, 20), blk = text(b.b, 0, 12); if (nick == null || blk == null) return none(400);
      const k = newKey(), kh = await sha(k); let m = '';
      const out = await change(env, id, now, s => {
        if (Object.keys(s.d.r).length >= MAXR) return fail(409, 'full');
        do m = pick(MALPH, 4); while (s.d.r[m]);
        s.d.r[m] = [nick, blk, kh, now]; });
      return out.res || json({ m, k, ...page(id, out.s.v, out.s.d, now) });
    }

    if (path === '/q/act') {
      const m = String(b.m || ''), k = String(b.k || ''), a = String(b.a || ''), i = b.i;
      if (!MID.test(m) || !KEY.test(k)) return none(400);
      const kh = await sha(k);
      let nick, blk;
      if (a === 'me') { nick = text(b.nick, 1, 20); blk = text(b.b, 0, 12); if (nick == null || blk == null) return none(400); }
      const e = Math.round(Number(b.e));
      if ((a === 'plug' || a === 'until') && !(e >= 10 && e <= 1440)) return none(400);
      const out = await change(env, id, now, s => {
        const d = s.d, me = d.r[m]; if (!me || me[2] !== kh) return none(403);
        me[3] = now;
        const mine = d.u.some(u => u.s === 1 && u.m === m), p = unit(d, i);
        switch (a) {
          case 'plug':
            if (!p) return none(400); if (mine) return fail(409, 'mine'); if (p.s !== 0) return fail(409, 'taken');
            d.q = d.q.filter(x => x[0] !== m); p.s = 1; p.m = m; p.f = now; p.e = now + e; return;
          case 'until':
            if (!p) return none(400); if (p.s !== 1 || p.m !== m) return fail(409, 'notyours'); p.e = now + e; return;
          case 'unplug':
            if (!p) return none(400); if (p.s !== 1 || p.m !== m) return fail(409, 'notyours'); free(p); return;
          case 'used':
            if (!p) return none(400); if (p.s !== 0) return fail(409, 'taken'); p.s = 1; p.f = p.e = now; return;
          case 'free':
            if (!p) return none(400); if (p.s === 0) return; if (p.s !== 1 || p.m && p.m !== m && p.e > now) return fail(409, 'notyours'); free(p); return;
          case 'queue':
            if (mine) return fail(409, 'mine'); if (d.q.some(x => x[0] === m)) return; if (d.q.length >= MAXQ) return fail(409, 'full');
            d.q.push([m, now]); return;
          case 'unqueue': d.q = d.q.filter(x => x[0] !== m); return;
          case 'broken':
            if (!p) return none(400); if (p.s === 2) return; p.s = 2; p.m = m; p.f = now; delete p.e; return;
          case 'fixed':
            if (!p) return none(400); if (p.s !== 2) return; free(p); return;
          case 'me': me[0] = nick; me[1] = blk; return;
          case 'leave': gone(d, m); return;
          default: return none(400);
        } });
      if (out.res) return out.res;
      return json({ ...page(id, out.s.v, out.s.d, now), next: tell(env, ctx, id, out.s.d, out.was, m) });
    }

    if (path === '/q/admin') {
      const ak = String(b.ak || ''), a = String(b.a || ''), i = b.i;
      if (!KEY.test(ak)) return none(400);
      const akh = await sha(ak);
      let n, u, pc;
      if (a === 'edit') { n = text(b.n, 2, 40); u = points(b.u); pc = price(b.p, b.c); if (n == null || !u || !pc) return none(400); }
      const out = await change(env, id, now, s => {
        const d = s.d; if (s.ak !== akh) return none(403);
        switch (a) {
          case 'check': return;
          case 'edit':
            d.n = n; d.p = pc[0]; d.c = pc[1];
            d.u = u.map((k, j) => d.u[j] ? Object.assign(d.u[j], { k }) : { k, s: 0 }); return;
          case 'kick': if (!d.r[String(b.m)]) return none(404); gone(d, String(b.m)); return;
          case 'free': { const p = unit(d, i); if (!p) return none(400); if (p.s === 0) return; free(p); return; }
          case 'del': return { del: 1 };
          default: return none(400);
        } });
      if (out.res) return out.res;
      if (out.del) return none(204);
      return json({ ...page(id, out.s.v, out.s.d, now), next: tell(env, ctx, id, out.s.d, out.was) });
    }
    return new Response('Not found', { status: 404 });
  },
  // Every day: pages nobody used for 90 days go, with everything on them; abuse reports go after 400 days
  async scheduled(ev, env) {
    const now = Math.floor(Date.now() / 60000);
    await env.DB.prepare('DELETE FROM sites WHERE seen < ?1').bind(now - KEEP).run();
    await env.DB.prepare('DELETE FROM flags WHERE t < ?1').bind(now - FLAGS).run();
  }
};

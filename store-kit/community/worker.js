// Evpark Community (the app's Topluluk tab, flag "comm"): reactions and comments under the daily EV news.
// Reading and reacting need no account. A reaction is kept as the SHA-256 of the news item and a random device key, so one
// device cannot be followed from item to item. Commenting needs Sign in with Apple (iOS) or Google (Android), accepted
// community rules and a nickname; the provider's user id is kept only as a SHA-256 hash. Every comment passes a word list
// and an automatic check (Workers AI) before others see it; a held comment waits for review, and so does a comment that
// three devices report. Users can block other users and delete their account with everything they wrote.
// Turkish law 5651 asks hosts to keep traffic data for one to two years: the address and minute of each comment stay in
// "traffic" for 400 days, apart from the comment text. Reports and the moderation log go after 400 days too.
// Deployed as the Cloudflare Worker "evpark-community" at https://evpark-community.vardan.systems (workers.dev off, logs off)
// with the D1 database "evpark-community-db" bound as DB (schema.sql), Workers AI as AI and a rate limit per address as RL.
// Optional service binding PUSH to the Worker "evpark-push" (store-kit/push): an alert to a comment's author on a reply.
// Variables: APPLE_AUD (the app's bundle id), GOOGLE_AUD (OAuth client ids, comma separated). To revoke Apple's tokens when an
// account is deleted, Apple requires the Sign in with Apple key: secrets SIWA_KEY (.p8 text) and variables SIWA_KID, APPLE_TEAM.
//   GET    /c/n?i=id,id,...                     -> {"r":{id:[useful, like, surprised, dislike]}, "k":{id:comments}}
//   POST   /c/r {"i","r":0-3 or -1,"d"}         -> 204
//   GET    /c/c?i=id                             -> {"now":minute, "c":[[id, top, pid, nick, text, minute, mine, state, why], ...]}
//   POST   /c/c {"i","l","x","p","h","u"}        -> {"id", "s":"ok"|"held"}               (signed in)
//   DELETE /c/c/<id>                             -> 204                                    (signed in, own comment)
//   POST   /c/report {"c","k","d"}               -> 204
//   POST   /c/block {"u":pid, "off":1}           -> 204                                    (signed in)
//   POST   /c/in {"p":"apple"|"google", "t":id token, "n":nonce, "c":Apple code}  -> {"s":session, "n", "r", "pid", "ban"}
//   GET    /c/me                                 -> {"n", "r", "pid", "ban", "b":[[pid, nick], ...]}   (signed in)
//   POST   /c/me {"n":nickname, "r":1}           -> {"n", "r"}                             (signed in)
//   DELETE /c/me                                 -> 204: account, comments, blocks and sessions go   (signed in)
//   POST   /c/out                                -> 204
const LANGS = new Set(['en', 'tr', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'pl', 'ru', 'ar', 'ko', 'zh', 'ja']);
const ITEM = /^[0-9a-f]{16}$/, DEV = /^[A-Za-z0-9_-]{16,64}$/, PID = /^[A-Za-z0-9_-]{11}$/, BEARER = /^Bearer ([A-Za-z0-9_-]{43})$/;
const KINDS = new Set(['abuse', 'hate', 'sexual', 'spam', 'illegal', 'other']);
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const RULE = "You check short comments that people post under electric-car news in a phone app. They write in any language, often Turkish. " +
  'Answer with one line only: OK, or BLOCK:<reason> where reason is one of insult, hate, sexual, violence, selfharm, illegal, personal, spam. ' +
  'Opinions, complaints, criticism of brands, companies or politicians, mild slang and disagreement are OK. Block insults or harassment aimed at a person, ' +
  "slurs or hate against a group, sexual content, threats or praise of violence, self-harm, illegal offers, someone else's personal data " +
  "(phone number, home address, a named person's plate) and advertising.";
const NICK = 'You check nicknames for a public profile in an electric-car app. Answer with one line only: OK, or BLOCK:<reason> where reason ' +
  'is one of insult, hate, sexual, impersonation, spam. Ordinary names, car names, place names and playful words are OK. ' +
  'Names that pose as the app, its staff, a brand or a public authority are impersonation.';
// Strong swear words and slurs in the app's main languages; anything milder is left to the model.
const BAD = new RegExp('(?<![\\p{L}\\p{N}])(amk|amq|aq|oç|orospu\\p{L}*|piç\\p{L}*|siktir\\p{L}*|sikeyim|sikerim|yarra[kğ]\\p{L}*|amına|amina|ananı|anani|' +
  'pezeven\\p{L}*|kahpe\\p{L}*|fuck\\p{L}*|cunt\\p{L}*|nigg\\p{L}*|fagg?ot\\p{L}*|whore\\p{L}*|hurensohn\\p{L}*|kanker\\p{L}*|kurwa|' +
  'putain|connard\\p{L}*|pendej\\p{L}*|cazz\\p{L}*|puta)(?![\\p{L}\\p{N}])', 'iu');
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|io|app|me|ru|xyz|top|info|biz|co|tr|nl|de|eu|ly|gl|gg|link|site|online|shop)\b)/i;
const MAIL = /[\w.+-]+@[\w-]+\.[\w.]+/, PHONE = /\+?\d[\d\s().-]{8,}\d/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' };
const JWKS = { apple: 'https://appleid.apple.com/auth/keys', google: 'https://www.googleapis.com/oauth2/v3/certs' };
const ISS = { apple: ['https://appleid.apple.com'], google: ['https://accounts.google.com', 'accounts.google.com'] };

const json = (o, status = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': cache } });
const none = (status = 204) => new Response(null, { status, headers: CORS });
const minute = () => Math.floor(Date.now() / 60000);
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(String(s))));
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const unb64u = s => bytes(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4));
const rand = n => b64u(crypto.getRandomValues(new Uint8Array(n)));

// Word list, links, e-mail addresses and phone numbers: held for review without asking the model.
function pre(x) {
  const a = x.normalize('NFKC');
  if (BAD.test(a.toLowerCase()) || BAD.test(a.toLocaleLowerCase('tr'))) return 'insult';
  if (LINK.test(a)) return 'link';
  if (MAIL.test(a) || PHONE.test(a)) return 'personal';
  return '';
}
// '' when the model finds nothing, its reason when it blocks, 'check' when it cannot answer (the comment then waits for review).
async function judge(env, rule, text) {
  if (!env.AI) return 'check';
  try {
    const r = await env.AI.run(MODEL, { messages: [{ role: 'system', content: rule }, { role: 'user', content: text }], max_tokens: 12, temperature: 0 });
    const a = String((r && (r.response ?? r.choices?.[0]?.message?.content)) || '').trim().toUpperCase();
    if (/^OK\b/.test(a)) return '';
    const m = a.match(/^BLOCK:\s*([A-Z]+)/);
    return m ? m[1].toLowerCase() : 'check';
  } catch (e) { return 'check'; }
}

// Apple and Google ID tokens (RS256), checked against the providers' published keys.
const keyCache = {};
async function keys(p, fresh) {
  const c = keyCache[p];
  if (c && !fresh && c.until > Date.now()) return c.keys;
  const r = await fetch(JWKS[p]);
  if (!r.ok) throw new Error('keys');
  keyCache[p] = { keys: (await r.json()).keys || [], until: Date.now() + 3600e3 };
  return keyCache[p].keys;
}
async function verify(p, token, aud) {
  const [h, b, s] = String(token || '').split('.');
  if (!h || !b || !s) return null;
  let head, body;
  try { head = JSON.parse(dec.decode(unb64u(h))); body = JSON.parse(dec.decode(unb64u(b))); } catch (e) { return null; }
  if (head.alg !== 'RS256') return null;
  let jwk = (await keys(p)).find(k => k.kid === head.kid);
  if (!jwk) jwk = (await keys(p, true)).find(k => k.kid === head.kid);  // the providers rotate their keys
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(s), enc.encode(h + '.' + b))) return null;
  const auds = String(aud || '').split(',').map(x => x.trim()).filter(Boolean), got = Array.isArray(body.aud) ? body.aud : [body.aud];
  if (!ISS[p].includes(body.iss) || !(body.exp > Date.now() / 1000) || !body.sub || !got.some(x => auds.includes(x))) return null;
  return body;
}
// Sign in with Apple REST calls (token, revoke) with a client secret signed by the SIWA key.
async function apple(env, path, form) {
  const der = bytes(String(env.SIWA_KEY).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const jwt = b64u(enc.encode(JSON.stringify({ alg: 'ES256', kid: env.SIWA_KID }))) + '.' +
    b64u(enc.encode(JSON.stringify({ iss: env.APPLE_TEAM, iat: now, exp: now + 600, aud: 'https://appleid.apple.com', sub: env.APPLE_AUD })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(jwt));
  return fetch('https://appleid.apple.com/auth/' + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.APPLE_AUD, client_secret: jwt + '.' + b64u(sig), ...form }) });
}

// Removes comments; one that others replied to stays as an empty "deleted" line (without its author when forget is set).
async function drop(env, ids, forget) {
  for (const id of ids) {
    const c = await env.DB.prepare('SELECT p, (SELECT COUNT(*) FROM comments k WHERE k.p = ?1) AS n FROM comments WHERE id = ?1').bind(id).first();
    if (!c) continue;
    if (c.n) await env.DB.prepare(`UPDATE comments SET s = 'del', x = '', why = NULL${forget ? ", u = ''" : ''} WHERE id = ?1`).bind(id).run();
    else {
      await env.DB.prepare('DELETE FROM comments WHERE id = ?1').bind(id).run();
      // An empty top comment goes too once its last reply is deleted.
      if (c.p) await env.DB.prepare("DELETE FROM comments WHERE id = ?1 AND s = 'del' AND NOT EXISTS (SELECT 1 FROM comments k WHERE k.p = ?1)").bind(c.p).run();
    }
  }
}

async function handle(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname, now = minute(), M = req.method;
  if (M === 'OPTIONS') return none();
  if (M !== 'GET' && env.RL) {
    const { success } = await env.RL.limit({ key: req.headers.get('CF-Connecting-IP') || '-' });
    if (!success) return none(429);
  }
  let b = {};
  if (M === 'POST') {
    const t = await req.text();
    if (t.length > 6000) return none(413);
    try { b = JSON.parse(t || '{}'); } catch (e) { return none(400); }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return none(400);
  }
  const auth = (req.headers.get('Authorization') || '').match(BEARER), sess = auth ? await sha(auth[1]) : '';
  const me = sess ? await env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.u WHERE s.h = ?1').bind(sess).first() : null;

  if (path === '/c/n' && M === 'GET') {
    const ids = [...new Set((url.searchParams.get('i') || '').split(',').filter(x => ITEM.test(x)))].slice(0, 60), out = { r: {}, k: {} };
    if (ids.length) {
      const q = ids.map((x, k) => '?' + (k + 1)).join(',');
      const [r, k] = await env.DB.batch([
        env.DB.prepare(`SELECT i, r, COUNT(*) AS n FROM reactions WHERE i IN (${q}) GROUP BY i, r`).bind(...ids),
        env.DB.prepare(`SELECT i, COUNT(*) AS n FROM comments WHERE i IN (${q}) AND s = 'ok' GROUP BY i`).bind(...ids)]);
      for (const x of r.results) (out.r[x.i] = out.r[x.i] || [0, 0, 0, 0])[x.r] = x.n;
      for (const x of k.results) out.k[x.i] = x.n;
    }
    return json(out, 200, 'public, max-age=30');
  }

  if (path === '/c/r' && M === 'POST') {
    const i = String(b.i || ''), d = String(b.d || ''), r = b.r;
    if (!ITEM.test(i) || !DEV.test(d) || !(r === -1 || [0, 1, 2, 3].includes(r))) return none(400);
    const h = await sha(i + ':' + d);
    if (r < 0) await env.DB.prepare('DELETE FROM reactions WHERE i = ?1 AND d = ?2').bind(i, h).run();
    else await env.DB.prepare('INSERT INTO reactions (i, d, r, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (i, d) DO UPDATE SET r = ?3, t = ?4').bind(i, h, r, now).run();
    return none();
  }

  if (path === '/c/c' && M === 'GET') {
    const i = url.searchParams.get('i') || '', uid = me ? me.id : '#';
    if (!ITEM.test(i)) return none(400);
    const rows = await env.DB.prepare(
      `SELECT c.id, c.p, c.u, c.x, c.s, c.why, c.t, u.pid, u.nick FROM comments c LEFT JOIN users u ON u.id = c.u
       WHERE c.i = ?1 AND (c.s IN ('ok', 'del') OR c.u = ?2) AND c.u NOT IN (SELECT b FROM blocks WHERE u = ?2)
       ORDER BY c.t, c.id LIMIT 400`).bind(i, uid).all();
    return json({ now, c: rows.results.map(x => [x.id, x.p || 0, x.pid || '', x.nick || '', x.s === 'del' ? '' : x.x, x.t,
      x.u === uid ? 1 : 0, x.s, x.u === uid ? x.why || '' : '']) }, 200, me ? 'private, no-store' : 'public, max-age=15');
  }

  if (path === '/c/c' && M === 'POST') {
    if (!me) return none(401);
    if (me.ban) return json({ e: 'ban' }, 403);
    if (!me.rules || !me.nick) return json({ e: 'setup' }, 403);
    const i = String(b.i || ''), l = String(b.l || ''), x = String(b.x || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!ITEM.test(i) || !LANGS.has(l) || !x || [...x].length > 500) return none(400);
    let p = b.p ? Number(b.p) : 0;
    if (p) {
      const top = await env.DB.prepare('SELECT p, i FROM comments WHERE id = ?1').bind(p).first();
      if (!top || top.i !== i) return none(400);
      if (top.p) p = top.p;  // a reply to a reply goes under the same top comment
    }
    const lim = await env.DB.prepare('SELECT COALESCE(SUM(t > ?2), 0) AS h, COUNT(*) AS d FROM comments WHERE u = ?1 AND t > ?3').bind(me.id, now - 60, now - 1440).first();
    if (lim.h >= 10 || lim.d >= 50) return json({ e: 'slow' }, 429);
    const h = String(b.h || '').trim().slice(0, 300), link = String(b.u || '');
    if (h && /^https:\/\/\S{1,2000}$/.test(link)) await env.DB.prepare('INSERT OR IGNORE INTO items (i, l, h, u, t) VALUES (?1, ?2, ?3, ?4, ?5)').bind(i, l, h, link, now).run();
    const why = pre(x) || await judge(env, RULE, x), s = why ? 'held' : 'ok';
    const row = await env.DB.prepare('INSERT INTO comments (i, l, p, u, x, s, why, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id')
      .bind(i, l, p || null, me.id, x, s, why || null, now).first();
    const add = [env.DB.prepare('INSERT INTO traffic (c, u, ip, t) VALUES (?1, ?2, ?3, ?4)').bind(row.id, me.id, req.headers.get('CF-Connecting-IP') || '', now)];
    if (why) add.push(env.DB.prepare("INSERT INTO log (t, a, c, u, note) VALUES (?1, 'held', ?2, ?3, ?4)").bind(now, row.id, me.id, why));
    await env.DB.batch(add);
    // A reply others can see: the push Worker alerts the top comment's author if they follow it (service binding PUSH),
    // unless the reply is their own, their comment is gone, or they blocked the one replying.
    if (s === 'ok' && p && env.PUSH && ctx) ctx.waitUntil((async () => {
      const top = await env.DB.prepare('SELECT u, s FROM comments WHERE id = ?1').bind(p).first();
      if (!top || !top.u || top.u === me.id || top.s === 'del' || top.s === 'gone') return;
      if (await env.DB.prepare('SELECT 1 FROM blocks WHERE u = ?1 AND b = ?2').bind(top.u, me.id).first()) return;
      await env.PUSH.fetch('https://push.internal/cm', { method: 'POST', body: JSON.stringify({ top: p, i }) });
    })().catch(() => {}));
    return json({ id: row.id, s });
  }

  const del = path.match(/^\/c\/c\/(\d{1,12})$/);
  if (del && M === 'DELETE') {
    if (!me) return none(401);
    const id = Number(del[1]), c = await env.DB.prepare('SELECT u FROM comments WHERE id = ?1').bind(id).first();
    if (!c || c.u !== me.id) return none(404);
    await drop(env, [id]);
    await env.DB.prepare("INSERT INTO log (t, a, c, u) VALUES (?1, 'delete', ?2, ?3)").bind(now, id, me.id).run();
    return none();
  }

  if (path === '/c/report' && M === 'POST') {
    const c = b.c, k = String(b.k || 'other'), d = String(b.d || '');
    if (!Number.isInteger(c) || c < 1 || !KINDS.has(k) || !DEV.test(d)) return none(400);
    const row = await env.DB.prepare('SELECT s FROM comments WHERE id = ?1').bind(c).first();
    if (!row) return none(404);
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO reports (c, k, d, t) VALUES (?1, ?2, ?3, ?4)').bind(c, k, await sha(c + ':' + d), now).run();
    if (ins.meta.changes) {
      await env.DB.prepare("INSERT INTO log (t, a, c, note) VALUES (?1, 'report', ?2, ?3)").bind(now, c, k).run();
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE c = ?1 AND done = 0').bind(c).first();
      // Three reports from different devices take a comment off the page until a moderator looks at it.
      if (row.s === 'ok' && n.n >= 3) await env.DB.batch([
        env.DB.prepare("UPDATE comments SET s = 'held', why = 'reports' WHERE id = ?1").bind(c),
        env.DB.prepare("INSERT INTO log (t, a, c, note) VALUES (?1, 'held', ?2, 'reports')").bind(now, c)]);
    }
    return none();
  }

  if (path === '/c/block' && M === 'POST') {
    if (!me) return none(401);
    const pid = String(b.u || '');
    if (!PID.test(pid)) return none(400);
    const t = await env.DB.prepare('SELECT id FROM users WHERE pid = ?1').bind(pid).first();
    if (!t || t.id === me.id) return none(404);
    if (b.off) await env.DB.prepare('DELETE FROM blocks WHERE u = ?1 AND b = ?2').bind(me.id, t.id).run();
    else await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO blocks (u, b, t) VALUES (?1, ?2, ?3)').bind(me.id, t.id, now),
      env.DB.prepare("INSERT INTO log (t, a, u, note) VALUES (?1, 'block', ?2, ?3)").bind(now, t.id, pid)]);
    return none();
  }

  if (path === '/c/in' && M === 'POST') {
    const p = b.p === 'apple' || b.p === 'google' ? b.p : '';
    if (!p || !b.n) return none(400);
    const tok = await verify(p, b.t, p === 'apple' ? env.APPLE_AUD : env.GOOGLE_AUD);
    // The app asks the provider with the SHA-256 of a one-time value and sends the value itself here.
    if (!tok || tok.nonce !== await sha(b.n)) return none(401);
    const id = (p === 'apple' ? 'a:' : 'g:') + await sha(tok.sub);
    await env.DB.prepare('INSERT OR IGNORE INTO users (id, pid, t, ban) VALUES (?1, ?2, ?3, COALESCE((SELECT t FROM bans WHERE id = ?1), 0))').bind(id, rand(8), now).run();
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first();
    if (p === 'apple' && b.c && env.SIWA_KEY && !u.rt) {
      let why = '';
      try {
        const r = await apple(env, 'token', { code: String(b.c).slice(0, 300), grant_type: 'authorization_code' }), j = await r.json().catch(() => ({}));
        if (j.refresh_token) await env.DB.prepare('UPDATE users SET rt = ?2 WHERE id = ?1').bind(id, j.refresh_token).run();
        else why = String(j.error || r.status).slice(0, 40);
      } catch (e) { why = 'no answer'; }
      // Without this token the account cannot be revoked at Apple later: the daily check looks for this line (invalid_client = our key).
      if (why) await env.DB.prepare("INSERT INTO log (t, a, note) VALUES (?1, 'apple-token', ?2)").bind(now, why).run();
    }
    const s = rand(32);
    await env.DB.prepare('INSERT INTO sessions (h, u, t) VALUES (?1, ?2, ?3)').bind(await sha(s), id, now).run();
    return json({ s, n: u.nick || '', r: u.rules ? 1 : 0, pid: u.pid, ban: u.ban ? 1 : 0 });
  }

  if (path === '/c/me' && M === 'GET') {
    if (!me) return none(401);
    const bl = await env.DB.prepare('SELECT u.pid, u.nick FROM blocks b JOIN users u ON u.id = b.b WHERE b.u = ?1 ORDER BY b.t').bind(me.id).all();
    return json({ n: me.nick || '', r: me.rules ? 1 : 0, pid: me.pid, ban: me.ban ? 1 : 0, b: bl.results.map(x => [x.pid, x.nick || '']) });
  }

  if (path === '/c/me' && M === 'POST') {
    if (!me) return none(401);
    let n = me.nick || '';
    if (b.n !== undefined) {
      n = String(b.n).normalize('NFKC').trim();
      if (!/^[\p{L}\p{N}._-]{3,20}$/u.test(n)) return json({ e: 'nick' }, 400);
      if (n.toLowerCase() !== (me.nick || '').toLowerCase()) {
        const why = pre(n) || await judge(env, NICK, n);
        if (why && why !== 'check') return json({ e: 'nick', why }, 400);
        if (await env.DB.prepare('SELECT 1 FROM users WHERE nk = ?1 AND id != ?2').bind(n.toLowerCase(), me.id).first()) return json({ e: 'taken' }, 409);
      }
    }
    const r = b.r ? me.rules || now : me.rules;
    try { await env.DB.prepare('UPDATE users SET nick = ?2, nk = ?3, rules = ?4 WHERE id = ?1').bind(me.id, n || null, n ? n.toLowerCase() : null, r).run(); }
    catch (e) { if (/UNIQUE/i.test(String(e && e.message))) return json({ e: 'taken' }, 409); throw e; }
    return json({ n, r: r ? 1 : 0 });
  }

  if (path === '/c/me' && M === 'DELETE') {
    if (!me) return none(401);
    const mine = await env.DB.prepare('SELECT id FROM comments WHERE u = ?1 ORDER BY p IS NULL, id').bind(me.id).all();
    await drop(env, mine.results.map(x => x.id), true);
    let apl = me.rt ? 'not revoked' : '';
    if (me.rt && env.SIWA_KEY) {
      try { const r = await apple(env, 'revoke', { token: me.rt, token_type_hint: 'refresh_token' }); apl = r.ok ? 'revoked' : 'not revoked ' + r.status; } catch (e) { apl = 'not revoked, no answer'; }
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM blocks WHERE u = ?1 OR b = ?1').bind(me.id),
      env.DB.prepare('DELETE FROM sessions WHERE u = ?1').bind(me.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(me.id),
      env.DB.prepare("INSERT INTO log (t, a, u, note) VALUES (?1, 'account-deleted', ?2, ?3)").bind(now, me.id, apl)]);
    return none();
  }

  if (path === '/c/out' && M === 'POST') {
    if (sess) await env.DB.prepare('DELETE FROM sessions WHERE h = ?1').bind(sess).run();
    return none();
  }
  return none(404);
}

export default {
  async fetch(req, env, ctx) {
    try { return await handle(req, env, ctx); } catch (e) { return none(500); }
  },
  // Once a day (Cron Trigger "23 3 * * *"): traffic data, reports and the log after 400 days, reactions and sessions after a year.
  async scheduled(ev, env) {
    const now = minute();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM traffic WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM reports WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM log WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM reactions WHERE t < ?1').bind(now - 365 * 1440),
      env.DB.prepare('DELETE FROM sessions WHERE t < ?1').bind(now - 365 * 1440)]);
  }
};

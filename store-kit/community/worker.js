// Evpark Community (the app's Topluluk tab, flag "comm"): news reactions, comments and per-language forums.
// Upgrade existing databases with migrate-forum.sql. The moderation queue and actions are at the top of schema.sql.
// A topic or reply uses one comments row, with the same id for reports, logs, traffic and ownership checks.
// Reading and reacting need no account. A reaction is kept as the SHA-256 of the news item and a random device key, so one
// device cannot be followed from item to item. Commenting needs Sign in with Apple (iOS) or Google (Android), accepted
// community rules and a nickname; the provider's user id is kept only as a SHA-256 hash. Every comment passes a word list
// and an automatic check (Workers AI) before others see it; a held comment waits for review, and so does a comment that
// three devices on distinct IP addresses report. Users can block other users and delete their account with everything they wrote.
// Turkish law 5651 asks hosts to keep traffic data for one to two years: the address and minute of each comment stay in
// "traffic" for 400 days, apart from the comment text. Reports and the moderation log go after 400 days too.
// Deployed as the Cloudflare Worker "evpark-community" at https://evpark-community.vardan.systems (workers.dev off, logs off)
// with the D1 database "evpark-community-db" bound as DB (schema.sql), Workers AI as AI and a rate limit per address as RL.
// Optional service binding PUSH to the Worker "evpark-push" (store-kit/push): an alert to a comment's author on a reply.
// Variables: APPLE_AUD (the app's bundle id), GOOGLE_AUD (OAuth client ids, comma separated). To revoke Apple's tokens when an
// account is deleted, Apple requires the Sign in with Apple key: secrets SIWA_KEY (.p8 text) and variables SIWA_KID, APPLE_TEAM.
//   GET    /c/forum?l=tr[&section=1&car=...][&before=id] or &id=topic for replies, newest first
//   POST   /c/forum {l,section:1..5,title,x,car?} or {l,p:topic,x}. Delete and report via /c/c/<id> and /c/report.
//   POST   /c/useful {c:topic,d,off?:1}  |  /c/user-report {u:pid,d,k}. See schema.sql for moderation SQL.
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
const RULE = "You check short comments that people post in an electric-car forum (including the title and optional car) or under electric-car news in a phone app. They write in any language, often Turkish. " +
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
// The address a limit or a vote counts: an IPv6 customer holds a whole /64 (and can change the rest at will), so its first half is the key
const who = req => { const a = req.headers.get('CF-Connecting-IP') || '-'; if (!a.includes(':')) return a;
  const [h, t] = a.toLowerCase().split('::'), H = h ? h.split(':') : [], T = t ? t.split(':') : [], full = t === undefined ? H : [...H, ...Array(Math.max(0, 8 - H.length - T.length)).fill('0'), ...T];
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64'; };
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
// A nickname with the app's own name is never allowed; one that sounds like staff is refused when the model cannot answer.
const plain = n => n.toLocaleLowerCase('tr').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').replace(/ı/g, 'i');
const OURS = /[e3]vp[a4]rk/, STAFF = /admin|moderat|official|resmi|destek|support|yonetici|yetkili/;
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

// Keep an empty parent only while replies from other people remain. Use one transaction
// for account removal, even if the author has more posts than the D1 per-request query limit.
function removePosts(db, uid, id) {
  const match = id ? 'u=?1 AND id=?2' : 'u=?1';
  const args = id ? [uid,id] : [uid];
  return [
    db.prepare(`DELETE FROM comments WHERE ${match} AND p IS NOT NULL`).bind(...args),
    db.prepare(`UPDATE comments SET s='del',x='',why=NULL,
      u=CASE WHEN i GLOB 'f:*' OR ${id ? 0 : 1} THEN '' ELSE u END WHERE ${match}`).bind(...args),
    db.prepare("DELETE FROM comments WHERE s='del' AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.p=comments.id)")
  ];
}

const validId = n => Number.isSafeInteger(n) && n >= 1 && n <= 999999999999;
const carName = s => typeof s === 'string' && s === s.trim() && /^[\p{L}\p{M}\p{N} °()/.:+&#!-]{0,100}$/u.test(s);
const visible = "(c.s='ok' OR c.u=?2) AND c.u NOT IN (SELECT b FROM blocks WHERE u=?2)";
const postFields = "c.id,c.x,c.t,c.s,u.pid,u.nick,(c.u=?2) AS mine,CASE WHEN c.u=?2 THEN c.why END AS why";
const topicFields = `SELECT ${postFields},f.title,f.section,f.car,
  (SELECT count(DISTINCT origin) FROM useful WHERE c=f.c) AS votes,
  (SELECT count(*) FROM comments r WHERE r.p=f.c AND r.s='ok' AND r.u NOT IN (SELECT b FROM blocks WHERE u=?2)) AS replies
  FROM comments c JOIN topics f ON f.c=c.id LEFT JOIN users u ON u.id=c.u
  WHERE c.l=?1 AND c.p IS NULL AND c.i GLOB 'f:*' AND ((${visible} AND c.s!='del') OR
    (c.s IN ('held','gone') AND c.u NOT IN (SELECT b FROM blocks WHERE u=?2)
      AND EXISTS (SELECT 1 FROM comments r WHERE r.p=f.c AND r.u=?2)) OR
    (c.s='del' AND EXISTS (SELECT 1 FROM comments c2 WHERE c2.p=f.c AND (c2.s='ok' OR c2.u=?2) AND c2.u NOT IN (SELECT b FROM blocks WHERE u=?2))))`;

// A respondent can still find and delete their own replies under a moderated topic.
function publicTopic(t) {
  if (t.mine || t.s==='ok' || t.s==='del') return t;
  return {id:t.id,section:t.section,s:'hidden'};
}

async function forumRead(db, params, me, now) {
  const l = params.get('l'), uid = me?.id || '#', car = params.get('car') || '';
  const section = params.get('section') ?? '0', before = params.get('before') ?? '999999999999', id = params.get('id');
  if (!LANGS.has(l) || !carName(car) || !/^[0-5]$/.test(section) ||
      !/^[1-9]\d{0,11}$/.test(before) || (id !== null && !/^[1-9]\d{0,11}$/.test(id))) return none(400);
  const page = rows => ({ now, rows: rows.slice(0,20), next: rows.length > 20 ? rows[19].id : 0 });
  if (id === null) {
    const result = await db.prepare(topicFields + ` AND c.id<?3 AND (?4=0 OR f.section=?4) AND (?5='' OR (f.car=?5 AND (c.u=?2 OR c.s='ok')))
      ORDER BY c.id DESC LIMIT 21`).bind(l,uid,+before,+section,car).all();
    return json(page(result.results.map(publicTopic)));
  }
  const [head, replies] = await db.batch([
    db.prepare(topicFields + ' AND c.id=?3').bind(l,uid,+id),
    db.prepare(`SELECT ${postFields} FROM comments c JOIN users u ON u.id=c.u
      WHERE c.l=?1 AND c.p=?3 AND c.id<?4 AND ${visible}
        AND (c.u=?2 OR EXISTS (SELECT 1 FROM comments t WHERE t.id=?3 AND (t.u=?2 OR t.s IN ('ok','del'))))
      ORDER BY c.id DESC LIMIT 21`).bind(l,uid,+id,+before)
  ]);
  if (!head.results.length) return none(404);
  return json({ topic: publicTopic(head.results[0]), ...page(replies.results) });
}

const forumParent = "SELECT 1 FROM topics f JOIN comments t ON t.id=f.c WHERE f.c=?1 AND t.l=?2 AND t.s='ok' AND t.u NOT IN (SELECT b FROM blocks WHERE u=?3)";

// Both writers use deletion-independent traffic counts. Recheck the same session,
// parent and quota inside the write transaction after waiting for the model.
async function savePost(req, env, me, sess, {i,l,p,x,title,section,car,h,link}) {
  const db = env.DB, start = minute();
  const lim = await db.prepare("SELECT count(*) AS d, sum(t>?2) AS h FROM traffic WHERE u=?1 AND t>?3")
    .bind(me.id,start-60,start-1440).first();
  if (lim.h >= 10 || lim.d >= 50) return null;
  const fields = [title,x,car].filter(Boolean);
  const why = fields.map(pre).find(Boolean) || await judge(env, RULE, fields.join('\n'));
  const s = why ? 'held' : 'ok', now = minute();
  // A private key identifies this insert for all dependent writes in the batch.
  // For news replace it with the public item id before committing.
  const key = 'f:' + rand(16);
  const parent = i ? 'SELECT 1 FROM comments WHERE id=?1 AND i=?10 AND p IS NULL' : forumParent;
  const args = [p,l,me.id,key,x,s,why||null,now,sess];
  if (i) args.push(i);
  const ops = [
    db.prepare(`INSERT INTO comments (i,l,p,u,x,s,why,t) SELECT ?4,?2,?1,?3,?5,?6,?7,?8
      WHERE EXISTS (SELECT 1 FROM users u JOIN sessions a ON a.u=u.id
        WHERE u.id=?3 AND a.h=?9 AND u.ban=0 AND u.rules>0 AND u.nick IS NOT NULL)
      AND (?1 IS NULL OR EXISTS (${parent}))
      AND (SELECT count(*) FROM traffic WHERE u=?3 AND t>?8-60)<10
      AND (SELECT count(*) FROM traffic WHERE u=?3 AND t>?8-1440)<50`).bind(...args),
    db.prepare('INSERT INTO traffic(c,u,ip,t) SELECT id,u,?2,t FROM comments WHERE i=?1').bind(key,req.headers.get('CF-Connecting-IP')||''),
    db.prepare('SELECT id FROM comments WHERE i=?1').bind(key)
  ];
  if (!i || why) ops.push(db.prepare("INSERT INTO log(t,a,c,u,note) SELECT t,CASE WHEN s='held' THEN 'held' WHEN p IS NULL THEN 'topic' ELSE 'reply' END,id,u,why FROM comments WHERE i=?1").bind(key));
  if (i) {
    if (h && /^https:\/\/\S{1,2000}$/.test(link)) ops.push(db.prepare('INSERT OR IGNORE INTO items(i,l,h,u,t) SELECT ?2,l,?3,?4,t FROM comments WHERE i=?1').bind(key,i,h,link));
    ops.push(db.prepare('UPDATE comments SET i=?2 WHERE i=?1').bind(key,i));
  } else if (!p) ops.push(db.prepare('INSERT INTO topics(c,section,title,car) SELECT id,?2,?3,?4 FROM comments WHERE i=?1').bind(key,section,title,car));
  const row = (await db.batch(ops))[2].results[0];
  return row ? {id:row.id,s} : false;
}

const writeError = row => row === null ? json({e:'slow'},429) : none(409);

async function forumWrite(req, env, me, b, sess) {
  if (!me) return none(401);
  if (me.ban || !me.rules || !me.nick) return json({ e: me.ban ? 'ban' : 'setup' },403);
  const { l, section, car = '', p = null } = b, reply = p !== null;
  if (Object.keys(b).some(k => !(reply ? ['l','p','x'] : ['l','section','title','x','car']).includes(k))) return none(400);
  const clean = s => typeof s === 'string' ? s.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim() : '';
  const title = clean(b.title), x = clean(b.x);
  if (!LANGS.has(l) || !x || [...x].length > (reply ? 500 : 1500) || !carName(car) ||
      (reply ? !validId(p) :
        ![1,2,3,4,5].includes(section) || !title || title.includes('\n') || [...title].length > 90)) return none(400);
  const db = env.DB;
  if (reply && !await db.prepare(forumParent).bind(p,l,me.id).first()) return none(404);
  const row = await savePost(req,env,me,sess,{l,p,x,title,section,car});
  return row ? json(row) : writeError(row);
}

async function handle(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname, now = minute(), M = req.method;
  if (M === 'OPTIONS') return none();
  if (M !== 'GET' && env.RL) {
    const { success } = await env.RL.limit({ key: who(req) });
    if (!success) return none(429);
  }
  // Reading has a much wider limit of its own, when bound as RLGET
  if (M === 'GET' && env.RLGET) {
    const { success } = await env.RLGET.limit({ key: who(req) });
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

  if (path === '/c/forum') {
    if (M === 'GET') return forumRead(env.DB,url.searchParams,me,now);
    if (M === 'POST') return forumWrite(req,env,me,b,sess);
  }
  if (path === '/c/useful' && M === 'POST') {
    const {c,d,off=0} = b;
    if (!validId(c) || typeof d !== 'string' || !DEV.test(d) || ![0,1].includes(off)) return none(400);
    const h = await sha('useful:'+c+':'+d), origin = await sha('vote-ip:'+c+':'+who(req));
    const change = off ? env.DB.prepare('DELETE FROM useful WHERE c=?1 AND d=?2').bind(c,h) :
      env.DB.prepare("INSERT OR IGNORE INTO useful(c,d,origin) SELECT f.c,?2,?3 FROM topics f JOIN comments t ON t.id=f.c WHERE f.c=?1 AND t.s='ok'").bind(c,h,origin);
    const [head,,votes] = await env.DB.batch([
      env.DB.prepare("SELECT 1 FROM topics f JOIN comments t ON t.id=f.c WHERE f.c=?1 AND t.s='ok'").bind(c),
      change,
      env.DB.prepare('SELECT count(DISTINCT origin) AS votes FROM useful WHERE c=?1').bind(c)
    ]);
    return head.results.length ? json(votes.results[0]) : none(404);
  }
  if (path === '/c/user-report' && M === 'POST') {
    const {u,d,k} = b;
    if (typeof u !== 'string' || !PID.test(u) || typeof d !== 'string' || !DEV.test(d) || !KINDS.has(k)) return none(400);
    if (!await env.DB.prepare('SELECT 1 FROM users WHERE pid=?1').bind(u).first()) return none(404);
    const result = await env.DB.prepare('INSERT OR IGNORE INTO user_reports(pid,d,k,t) VALUES(?1,?2,?3,?4)')
      .bind(u,await sha('user:'+u+':'+d),k,now).run();
    if (result.meta.changes) await env.DB.prepare("INSERT INTO log(t,a,note) VALUES(?1,'user-report',?2)").bind(now,u+':'+k).run();
    return none();
  }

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
    const h = String(b.h || '').trim().slice(0,300), link = String(b.u || '');
    const row = await savePost(req,env,me,sess,{i,l,p:p||null,x,h,link});
    if (!row) return writeError(row);
    const { s } = row;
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
    await env.DB.batch([...removePosts(env.DB,me.id,id),
      env.DB.prepare("INSERT INTO log (t,a,c,u) VALUES (?1,'delete',?2,?3)").bind(now,id,me.id)]);
    return none();
  }

  if (path === '/c/report' && M === 'POST') {
    const c = b.c, k = String(b.k || 'other'), d = String(b.d || '');
    if (!validId(c) || typeof b.d !== 'string' || !KINDS.has(k) || !DEV.test(d)) return none(400);
    const row = await env.DB.prepare('SELECT s FROM comments WHERE id = ?1').bind(c).first();
    if (!row) return none(404);
    const device = await sha(c + ':' + d), origin = await sha('report-ip:'+c+':'+who(req));
    // Keep every report for review. Only distinct per-post IP hashes advance the automatic hold.
    await env.DB.batch([
      env.DB.prepare('INSERT OR IGNORE INTO reports(c,k,d,t) VALUES(?1,?2,?3,?4)').bind(c,k,device,now),
      env.DB.prepare('INSERT INTO report_origins(r,origin) SELECT id,?3 FROM reports WHERE c=?1 AND d=?2 AND changes()=1').bind(c,device,origin),
      env.DB.prepare("INSERT INTO log(t,a,c,note) SELECT ?1,'report',?2,?3 WHERE changes()=1").bind(now,c,k),
      env.DB.prepare(`UPDATE comments SET s='held',why='reports' WHERE id=?1 AND s='ok' AND changes()=1
        AND (SELECT count(DISTINCT o.origin) FROM reports r JOIN report_origins o ON o.r=r.id WHERE r.c=?1 AND r.done=0)>=3`).bind(c),
      env.DB.prepare("INSERT INTO log(t,a,c,note) SELECT ?1,'held',?2,'reports' WHERE changes()=1").bind(now,c)
    ]);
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
        // Each new nickname asks the model: a few tries a minute per account, when bound as RLNICK
        if (env.RLNICK) { const { success } = await env.RLNICK.limit({ key: me.id }); if (!success) return json({ e: 'slow' }, 429); }
        const why = pre(n) || (OURS.test(plain(n)) ? 'impersonation' : await judge(env, NICK, n));
        if (why && (why !== 'check' || STAFF.test(plain(n)))) return json({ e: 'nick', why: why === 'check' ? 'impersonation' : why }, 400);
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
    let apl = me.rt ? 'not revoked' : '';
    if (me.rt && env.SIWA_KEY) {
      try { const r = await apple(env, 'revoke', { token: me.rt, token_type_hint: 'refresh_token' }); apl = r.ok ? 'revoked' : 'not revoked ' + r.status; } catch (e) { apl = 'not revoked, no answer'; }
    }
    await env.DB.batch([
      ...removePosts(env.DB,me.id),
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
      env.DB.prepare('DELETE FROM user_reports WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM reports WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM log WHERE t < ?1').bind(now - 400 * 1440),
      env.DB.prepare('DELETE FROM reactions WHERE t < ?1').bind(now - 365 * 1440),
      env.DB.prepare('DELETE FROM sessions WHERE t < ?1').bind(now - 365 * 1440)]);
  }
};

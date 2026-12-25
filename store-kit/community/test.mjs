// Local test of the Evpark Community Worker (node --no-warnings store-kit/community/test.mjs, Node 22+, no packages):
// D1 on node:sqlite, fake Apple and Google keys, fake Workers AI and fake Apple token endpoints.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const W = (await import(new URL('./worker.js', import.meta.url))).default;
const db = new DatabaseSync(':memory:');
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const migration = readFileSync(new URL('./migrate-forum.sql', import.meta.url), 'utf8');
db.exec(schema);
class Stmt { constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a); }
  async all() { return { results: db.prepare(this.sql).all(...this.args), success: true, meta: {} }; }
  async first(col) { const r = db.prepare(this.sql).get(...this.args); return r === undefined ? null : col ? r[col] : r; }
  async run() { const r = db.prepare(this.sql).run(...this.args); return { results: [], success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; } }
const DB = { prepare: sql => new Stmt(sql), batch: async list => { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(/^\s*SELECT/i.test(s.sql) ? await s.all() : await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
const enc = new TextEncoder();
const b64u = b => Buffer.from(b).toString('base64url');
const sha = async s => Buffer.from(await crypto.subtle.digest('SHA-256', enc.encode(s))).toString('hex');
// Provider keys
const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = await crypto.subtle.exportKey('jwk', rsa.publicKey);
const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
let JW = { keys: [{ ...pub, kid: 'k1', alg: 'RS256', use: 'sig' }] }, jwksCalls = 0;
const ec = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', ec.privateKey)).toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----';
const appleCalls = []; let appleSays = null;
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  if (url === 'https://appleid.apple.com/auth/keys' || url === 'https://www.googleapis.com/oauth2/v3/certs') { jwksCalls++; return new Response(JSON.stringify(JW)); }
  if (url.startsWith('https://appleid.apple.com/auth/')) {
    const f = new URLSearchParams(o.body.toString()), [h, b, s] = f.get('client_secret').split('.');
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, ec.publicKey, Buffer.from(s, 'base64url'), enc.encode(h + '.' + b));
    appleCalls.push({ path: url.split('/').pop(), ok, head: JSON.parse(Buffer.from(h, 'base64url')), body: JSON.parse(Buffer.from(b, 'base64url')), form: Object.fromEntries(f) });
    if (appleSays === 'down') throw new TypeError('network'); if (appleSays) return new Response(JSON.stringify({ error: appleSays }), { status: 400 });
    return new Response(JSON.stringify(url.endsWith('/token') ? { refresh_token: 'rt-' + f.get('code') } : {}));
  }
  throw new Error('unexpected fetch ' + url);
};
async function idToken({ iss = 'https://appleid.apple.com', aud = 'si.evpark.app', sub = 'apple-1', exp = Date.now() / 1000 + 600, nonce, kid = 'k1', key = rsa.privateKey } = {}) {
  const h = b64u(JSON.stringify({ alg: 'RS256', kid })), b = b64u(JSON.stringify({ iss, aud, sub, exp, nonce }));
  return h + '.' + b + '.' + b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(h + '.' + b)));
}
let rlOk = true, aiCalls = 0;
const env = { DB, APPLE_AUD: 'si.evpark.app', GOOGLE_AUD: 'web-client.apps.googleusercontent.com, other-client', SIWA_KEY: pem, SIWA_KID: 'KID123', APPLE_TEAM: 'TEAM123',
  RL: { limit: async () => ({ success: rlOk }) },
  AI: { run: async (m, { messages }) => { aiCalls++; const t = messages[1].content; return { choices: [{ message: { content: /gerizekal|defol/i.test(t) ? 'BLOCK:insult' : /Admin_Evpark/i.test(t) ? 'BLOCK:impersonation' : /bozuk/.test(t) ? 'hmm' : 'OK' } }] }; } } };
const ctx = { waitUntil: p => p };
const H = 'https://evpark-community.vardan.systems';
async function call(method, path, body, tok, ip = '1.2.3.4') {
  const headers = { 'CF-Connecting-IP': ip }; if (tok) headers.Authorization = 'Bearer ' + tok;
  const r = await W.fetch(new Request(H + path, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, ctx);
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  return { st: r.status, j, h: Object.fromEntries(r.headers) };
}
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } };
const I1 = 'a1b2c3d4e5f60718', I2 = '0f1e2d3c4b5a6978', D1 = 'deviceKeyAAAAAAAAAAA1', D2 = 'deviceKeyBBBBBBBBBBB2', D3 = 'deviceKeyCCCCCCCCCCC3', D4 = 'deviceKeyDDDDDDDDDDD4';

// CORS, routing, bodies
let r = await call('OPTIONS', '/c/c'); ok(r.st === 204 && /Authorization/.test(r.h['access-control-allow-headers']), 'options');
r = await call('GET', '/nope'); ok(r.st === 404, '404');
r = await call('POST', '/c/r', '{bad'); ok(r.st === 400, 'bad json');
r = await call('POST', '/c/r', '[1]'); ok(r.st === 400, 'array body');
r = await call('POST', '/c/r', 'x'.repeat(7000)); ok(r.st === 413, 'too big');
rlOk = false; r = await call('POST', '/c/r', { i: I1, r: 0, d: D1 }); ok(r.st === 429, 'rate limit'); rlOk = true;
// Reactions
r = await call('GET', '/c/n?i=zz,' + I1); ok(r.st === 200 && JSON.stringify(r.j) === '{"r":{},"k":{}}' && /max-age=30/.test(r.h['cache-control']), 'empty counts', r.j);
ok((await call('POST', '/c/r', { i: I1, r: 0, d: D1 })).st === 204, 'react');
ok((await call('POST', '/c/r', { i: I1, r: 2, d: D2 })).st === 204, 'react 2');
ok((await call('POST', '/c/r', { i: I1, r: 1, d: D1 })).st === 204, 'react change');
ok((await call('POST', '/c/r', { i: I1, r: '1', d: D3 })).st === 400, 'react string');
ok((await call('POST', '/c/r', { i: I1, r: 4, d: D3 })).st === 400, 'react 4');
ok((await call('POST', '/c/r', { i: I1, r: 1, d: 'short' })).st === 400, 'react bad device');
r = await call('GET', '/c/n?i=' + I1 + ',' + I2); ok(JSON.stringify(r.j.r[I1]) === '[0,1,1,0]', 'counts', r.j);
ok((await call('POST', '/c/r', { i: I1, r: -1, d: D2 })).st === 204, 'unreact');
r = await call('GET', '/c/n?i=' + I1); ok(JSON.stringify(r.j.r[I1]) === '[0,1,0,0]', 'counts after unreact', r.j);
ok(db.prepare('SELECT d FROM reactions').all().every(x => /^[0-9a-f]{64}$/.test(x.d) && x.d !== D1), 'device key hashed');
// Sign in
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Merhaba' }); ok(r.st === 401, 'comment needs sign-in');
const n1 = 'nonce-one-123';
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha('other') }), n: n1 }); ok(r.st === 401, 'wrong nonce');
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1), aud: 'x' }), n: n1 }); ok(r.st === 401, 'wrong aud');
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1), exp: Date.now() / 1000 - 5 }), n: n1 }); ok(r.st === 401, 'expired');
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1), iss: 'https://evil' }), n: n1 }); ok(r.st === 401, 'wrong iss');
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1), key: other.privateKey }), n: n1 }); ok(r.st === 401, 'bad signature');
const before = jwksCalls; r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1), kid: 'k9' }), n: n1 }); ok(r.st === 401 && jwksCalls === before + 1, 'unknown kid refetches once', jwksCalls - before);
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1) }) }); ok(r.st === 400, 'no nonce');
r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ nonce: await sha(n1) }), n: n1, c: 'code-1' });
ok(r.st === 200 && /^[A-Za-z0-9_-]{43}$/.test(r.j.s) && r.j.n === '' && r.j.r === 0 && /^[A-Za-z0-9_-]{11}$/.test(r.j.pid) && r.j.ban === 0, 'apple sign-in', r.j);
const A = r.j.s, pidA = r.j.pid;
ok(appleCalls.length === 1 && appleCalls[0].ok && appleCalls[0].path === 'token' && appleCalls[0].head.kid === 'KID123' && appleCalls[0].body.iss === 'TEAM123' && appleCalls[0].body.sub === 'si.evpark.app' && appleCalls[0].form.code === 'code-1', 'apple code exchange signed', appleCalls[0]);
ok(db.prepare('SELECT rt, id FROM users').get().rt === 'rt-code-1', 'refresh token kept');
ok(!db.prepare('SELECT id FROM users').all().some(x => x.id.includes('apple-1')), 'provider id hashed');
r = await call('POST', '/c/in', { p: 'google', t: await idToken({ iss: 'https://accounts.google.com', aud: 'other-client', sub: 'g-2', nonce: await sha('n2') }), n: 'n2' });
ok(r.st === 200, 'google sign-in', r); const G = r.j.s;
r = await call('POST', '/c/in', { p: 'google', t: await idToken({ iss: 'https://appleid.apple.com', aud: 'other-client', sub: 'g-2', nonce: await sha('n2') }), n: 'n2' }); ok(r.st === 401, 'google wrong iss');
// Setup: rules and nickname
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Merhaba' }, A); ok(r.st === 403 && r.j.e === 'setup', 'needs setup');
r = await call('POST', '/c/me', { n: 'ab' }, A); ok(r.st === 400 && r.j.e === 'nick', 'short nick');
r = await call('POST', '/c/me', { n: 'iki kelime' }, A); ok(r.st === 400, 'nick with space');
r = await call('POST', '/c/me', { n: 'Admin_Evpark' }, A); ok(r.st === 400 && r.j.why === 'impersonation', 'nick judged', r.j);
r = await call('POST', '/c/me', { n: 'orospucocugu' }, A); ok(r.st === 400 && r.j.why === 'insult', 'nick word list', r.j);
r = await call('POST', '/c/me', { n: 'Şimşek_34', r: 1 }, A); ok(r.st === 200 && r.j.n === 'Şimşek_34' && r.j.r === 1, 'nick set', r.j);
r = await call('POST', '/c/me', { n: 'şimşek_34', r: 1 }, G); ok(r.st === 409 && r.j.e === 'taken', 'nick taken any case', r.j);
r = await call('POST', '/c/me', { n: 'Volt-Ayşe', r: 1 }, G); ok(r.st === 200, 'nick 2');
// Staff names with and without the model, a limit on nickname tries, a limit on reading, IPv6 by its /64
{ const ai = env.AI; env.AI = { run: async () => { throw new Error('down'); } };
  for (const n of ['EvparkResmi', 'Ev.Park_TR', 'EVPARK', 'Destek_Ekibi', 'Yönetici1']) { r = await call('POST', '/c/me', { n }, G); ok(r.st === 400 && r.j.why === 'impersonation', 'staff nick without the model ' + n, r); }
  r = await call('POST', '/c/me', { n: 'Volt-Ayşe2' }, G); ok(r.st === 200, 'ordinary nick without the model', r); env.AI = ai;
  r = await call('POST', '/c/me', { n: 'EvparkResmi' }, G); ok(r.st === 400 && r.j.why === 'impersonation', 'our name with a model that says OK', r);
  const keys = []; env.RLNICK = { limit: async o => { keys.push(o.key); return { success: false }; } }; let ask = aiCalls;
  r = await call('POST', '/c/me', { n: 'Baska_Ad' }, G); ok(r.st === 429 && aiCalls === ask && /^g:/.test(keys[0]), 'nickname tries limited per account', r);
  r = await call('POST', '/c/me', { r: 1 }, G); ok(r.st === 200, 'no limit without a new nickname', r); delete env.RLNICK;
  r = await call('POST', '/c/me', { n: 'Volt-Ayşe' }, G); ok(r.st === 200, 'nick 2 back', r);
  const got = []; env.RLGET = { limit: async o => { got.push(o.key); return { success: got.length < 3 }; } };
  await call('GET', '/c/n?i=' + I1, undefined, undefined, '2001:db8:1:2:3:4:5:6'); await call('GET', '/c/n?i=' + I1, undefined, undefined, '2001:DB8:1:2::9');
  r = await call('GET', '/c/n?i=' + I1, undefined, undefined, '1.2.3.4'); ok(r.st === 429 && got[0] === got[1] && got[2] === '1.2.3.4', 'reading limited, one IPv6 network one key', got); delete env.RLGET; }
r = await call('GET', '/c/me', undefined, A); ok(r.j.n === 'Şimşek_34' && r.j.r === 1 && r.j.pid === pidA && r.j.b.length === 0, 'me', r.j);
// Comments
const aiBefore = aiCalls;
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: '  Kışın menzil yarıya düşüyor, haber doğru.  ', h: 'Elektrikli araçlarda kış', u: 'https://news.example/a' }, A, '5.6.7.8');
ok(r.st === 200 && r.j.s === 'ok' && aiCalls === aiBefore + 1, 'comment ok', r.j); const C1 = r.j.id;
ok(db.prepare('SELECT x FROM comments WHERE id = ?').get(C1).x === 'Kışın menzil yarıya düşüyor, haber doğru.', 'trimmed');
ok(db.prepare('SELECT h FROM items WHERE i = ?').get(I1).h === 'Elektrikli araçlarda kış', 'headline kept');
ok(db.prepare('SELECT ip FROM traffic WHERE c = ?').get(C1).ip === '5.6.7.8', 'traffic kept');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Yazar gerizekalı' }, A); ok(r.j.s === 'held', 'AI holds');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'AMK bu ne fiyat' }, A); ok(r.j.s === 'held', 'word list holds');
ok(db.prepare("SELECT why FROM comments WHERE x LIKE 'AMK%'").get().why === 'insult', 'word list reason');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'SİKTİR git' }, A); ok(r.j.s === 'held', 'Turkish capital İ');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Ucuz kart için www.kart-sat.com' }, A); ok(r.j.s === 'held', 'link holds');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Beni ara 0532 123 45 67' }, A); ok(r.j.s === 'held', 'phone holds');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'bozuk cevap' }, A); ok(r.j.s === 'held' && db.prepare("SELECT why FROM comments WHERE x = 'bozuk cevap'").get().why === 'check', 'unclear AI answer holds');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Sık sık şarj ediyorum, 2023 2024 modeller aynı' }, A); ok(r.j.s === 'ok', 'no false positive', r.j);
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'x'.repeat(501) }, A); ok(r.st === 400, 'too long');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'ş'.repeat(500) }, A); ok(r.st === 200, '500 letters ok');
r = await call('POST', '/c/c', { i: I1, l: 'xx', x: 'hi' }, A); ok(r.st === 400, 'bad lang');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: '   ' }, A); ok(r.st === 400, 'empty');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Katılıyorum', p: C1 }, G); ok(r.j.s === 'ok', 'reply'); const R1 = r.j.id;
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'Ben de', p: R1 }, A); ok(r.j.s === 'ok' && db.prepare('SELECT p FROM comments WHERE id = ?').get(r.j.id).p === C1, 'reply to reply goes under top'); const R2 = r.j.id;
r = await call('POST', '/c/c', { i: I2, l: 'tr', x: 'Başka haber', p: C1 }, A); ok(r.st === 400, 'reply on another item');
r = await call('POST', '/c/c', { i: I1, l: 'tr', x: 'limit' }, A); ok(r.st === 429 && r.j.e === 'slow', '10 an hour', r);
// Listing
r = await call('GET', '/c/c?i=' + I1); const anon = r.j.c;
ok(anon.every(c => c[7] === 'ok' && c[6] === 0 && c[8] === '') && anon.length === 5 && /public/.test(r.h['cache-control']), 'anonymous sees ok only', anon.map(c => c[7]));
r = await call('GET', '/c/c?i=' + I1, undefined, A); const mine = r.j.c;
ok(mine.length === 11 && mine.filter(c => c[7] === 'held').every(c => c[6] === 1 && c[8]) && /private/.test(r.h['cache-control']), 'author sees own held with reason', mine.length);
ok(anon[0][2] === pidA && anon[0][3] === 'Şimşek_34', 'pid and nick shown');
r = await call('GET', '/c/n?i=' + I1); ok(r.j.k[I1] === 5, 'comment count', r.j);
// Reports
const C3 = db.prepare("SELECT id FROM comments WHERE x LIKE 'Sık sık%'").get().id;
ok((await call('POST', '/c/report', { c: C3, k: 'abuse', d: D1 })).st === 204, 'report');
ok((await call('POST', '/c/report', { c: C3, k: 'abuse', d: D1 })).st === 204, 'same device again');
ok((await call('POST', '/c/report', { c: C3, k: 'nope', d: D2 })).st === 400, 'bad kind');
ok((await call('POST', '/c/report', { c: 99999, k: 'spam', d: D2 })).st === 404, 'no comment');
ok((await call('POST', '/c/report', { c: C3, k: 'spam', d: D2 },undefined,'1.2.3.5')).st === 204, 'report 2');
ok(db.prepare('SELECT s FROM comments WHERE id = ?').get(C3).s === 'ok', 'two reports keep it');
await call('POST','/c/report',{c:C3,k:'spam',d:D4});
ok(db.prepare('SELECT s FROM comments WHERE id=?').get(C3).s==='ok' &&
   db.prepare('SELECT count(*) n FROM reports WHERE c=?').get(C3).n===3,'#9 news keeps three reports from two IPs for manual review');
await call('POST', '/c/report', { c: C3, k: 'hate', d: D3 },undefined,'1.2.3.6');
ok(db.prepare('SELECT s, why FROM comments WHERE id = ?').get(C3).why === 'reports', 'three reports hold it');
// Blocks
r = await call('POST', '/c/block', { u: pidA }, G); ok(r.st === 204, 'block');
r = await call('GET', '/c/c?i=' + I1, undefined, G); ok(r.j.c.every(c => c[2] !== pidA), 'blocked user hidden', r.j.c.map(c => c[2]));
r = await call('GET', '/c/me', undefined, G); ok(r.j.b.length === 1 && r.j.b[0][0] === pidA && r.j.b[0][1] === 'Şimşek_34', 'block list');
r = await call('POST', '/c/block', { u: pidA, off: 1 }, G); r = await call('GET', '/c/c?i=' + I1, undefined, G); ok(r.j.c.some(c => c[2] === pidA), 'unblock');
r = await call('POST', '/c/block', { u: r.j.c.find(c => c[6] === 1)[2] }, G); ok(r.st === 404, 'cannot block self');
// Deleting comments
r = await call('DELETE', '/c/c/' + C1, undefined, G); ok(r.st === 404, 'not mine');
r = await call('DELETE', '/c/c/' + C1, undefined, A); ok(r.st === 204 && db.prepare('SELECT s, x FROM comments WHERE id = ?').get(C1).s === 'del', 'top with replies stays empty');
r = await call('GET', '/c/c?i=' + I1); ok(r.j.c.find(c => c[0] === C1)[4] === '', 'empty text shown');
await call('DELETE', '/c/c/' + R2, undefined, A); ok(db.prepare('SELECT COUNT(*) AS n FROM comments WHERE id = ?').get(C1).n === 1, 'other reply keeps empty top');
await call('DELETE', '/c/c/' + R1, undefined, G); ok(db.prepare('SELECT COUNT(*) AS n FROM comments WHERE id = ?').get(C1).n === 0, 'empty top goes with last reply');
ok((await call('POST','/c/c',{i:I2,l:'tr',x:'deleted quota'},A)).st===429,'#11 deleted comments still count');
db.exec('UPDATE traffic SET t=t-61');
// Ban and account deletion
r = await call('POST', '/c/c', { i: I2, l: 'tr', x: 'Yeni yorum' }, G); ok(r.j.s === 'ok', 'G comments'); const CG = r.j.id;
r = await call('POST', '/c/c', { i: I2, l: 'tr', x: 'Cevabım', p: CG }, A); ok(r.j.s === 'ok', 'A replies to G');
const gid = db.prepare("SELECT id FROM users WHERE id LIKE 'g:%'").get().id, M = Math.floor(Date.now() / 60000);
db.prepare('UPDATE users SET ban = ? WHERE id = ?').run(M, gid); db.prepare('INSERT INTO bans (id, t, why) VALUES (?, ?, ?)').run(gid, M, 'test');
r = await call('POST', '/c/c', { i: I2, l: 'tr', x: 'Yasaklıyım' }, G); ok(r.st === 403 && r.j.e === 'ban', 'banned cannot comment');
r = await call('DELETE', '/c/me', undefined, G); ok(r.st === 204, 'banned can delete account');
ok(db.prepare('SELECT u, s, x FROM comments WHERE id = ?').get(CG).u === '' && db.prepare('SELECT s FROM comments WHERE id = ?').get(CG).s === 'del', 'G top with reply kept empty without author');
ok(!db.prepare('SELECT 1 FROM users WHERE id = ?').get(gid) && !db.prepare('SELECT 1 FROM sessions WHERE u = ?').get(gid), 'G gone');
r = await call('GET', '/c/me', undefined, G); ok(r.st === 401, 'old session dead');
r = await call('POST', '/c/in', { p: 'google', t: await idToken({ iss: 'accounts.google.com', aud: 'web-client.apps.googleusercontent.com', sub: 'g-2', nonce: await sha('n3') }), n: 'n3' });
ok(r.st === 200 && r.j.ban === 1, 'ban survives account deletion', r.j);
const traffic = db.prepare('SELECT COUNT(*) AS n FROM traffic').get().n;
r = await call('DELETE', '/c/me', undefined, A); ok(r.st === 204, 'A deletes');
ok(db.prepare("SELECT COUNT(*) AS n FROM comments WHERE u LIKE 'a:%'").get().n === 0, 'A comments gone');
ok(appleCalls.length === 2 && appleCalls[1].path === 'revoke' && appleCalls[1].ok && appleCalls[1].form.token === 'rt-code-1', 'apple token revoked', appleCalls[1]);
ok(db.prepare('SELECT COUNT(*) AS n FROM traffic').get().n === traffic, 'traffic data stays');
ok(db.prepare("SELECT COUNT(*) AS n FROM log WHERE a = 'account-deleted'").get().n === 2, 'deletions logged');
ok(db.prepare("SELECT note FROM log WHERE a = 'account-deleted' ORDER BY rowid DESC").get().note === 'revoked' && !db.prepare("SELECT 1 FROM log WHERE a = 'apple-token'").get(), 'log says revoked');
// Apple refuses our key or does not answer: the sign-in and the deletion still work, and the log says so
for (const [says, tok, del] of [['invalid_client', 'invalid_client', 'not revoked 400'], ['down', 'no answer', 'not revoked, no answer']]) {
  const n = 'nx-' + says; appleSays = says; r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ sub: 'apple-x', nonce: await sha(n) }), n, c: 'code-x' });
  ok(r.st === 200 && db.prepare("SELECT note FROM log WHERE a = 'apple-token' ORDER BY rowid DESC").get()?.note === tok && !db.prepare('SELECT rt FROM users WHERE pid = ?').get(r.j.pid).rt, 'token refused: ' + says, r);
  appleSays = null; r = await call('POST', '/c/in', { p: 'apple', t: await idToken({ sub: 'apple-x', nonce: await sha(n) }), n, c: 'code-y' }); ok(db.prepare('SELECT rt FROM users WHERE pid = ?').get(r.j.pid).rt === 'rt-code-y', 'next sign-in brings the token');
  appleSays = says; const X = r.j.s; r = await call('DELETE', '/c/me', undefined, X); ok(r.st === 204 && db.prepare("SELECT note FROM log WHERE a = 'account-deleted' ORDER BY rowid DESC").get().note === del, 'revoke refused: ' + says); appleSays = null; }
r = await call('POST', '/c/out', undefined, A); ok(r.st === 204, 'sign out');
// Daily clean-up
db.prepare("INSERT INTO traffic (c, u, ip, t) VALUES (1, 'x', '9.9.9.9', ?)").run(M - 401 * 1440);
db.prepare("INSERT INTO reactions (i, d, r, t) VALUES ('ffffffffffffffff', 'x', 0, ?)").run(M - 366 * 1440);
db.prepare("INSERT INTO reports (c, k, d, t) VALUES (1, 'spam', 'old-report', ?)").run(M - 401 * 1440);
db.prepare("INSERT INTO log (t, a, note) VALUES (?, 'report', 'old-log')").run(M - 401 * 1440);
const keptReports = db.prepare('SELECT COUNT(*) AS n FROM reports').get().n - 1, keptLog = db.prepare('SELECT COUNT(*) AS n FROM log').get().n - 1;
await W.scheduled({}, env);
ok(!db.prepare("SELECT 1 FROM traffic WHERE ip = '9.9.9.9'").get() && !db.prepare("SELECT 1 FROM reactions WHERE d = 'x'").get(), 'clean-up');
ok(!db.prepare("SELECT 1 FROM reports WHERE d = 'old-report'").get() && !db.prepare("SELECT 1 FROM log WHERE note = 'old-log'").get(), 'old reports and log go');
ok(db.prepare('SELECT COUNT(*) AS n FROM reports').get().n === keptReports && db.prepare('SELECT COUNT(*) AS n FROM log').get().n === keptLog, 'recent reports and log stay');
// Without AI the comment waits for review
const noAI = { ...env, AI: undefined };
r = await W.fetch(new Request(H + '/c/in', { method: 'POST', body: JSON.stringify({ p: 'apple', t: await idToken({ sub: 'apple-3', nonce: await sha('n4') }), n: 'n4' }) }), noAI, ctx); const T3 = (await r.json()).s;
await W.fetch(new Request(H + '/c/me', { method: 'POST', headers: { Authorization: 'Bearer ' + T3 }, body: JSON.stringify({ n: 'Üçüncü', r: 1 }) }), noAI, ctx);
r = await W.fetch(new Request(H + '/c/c', { method: 'POST', headers: { Authorization: 'Bearer ' + T3 }, body: JSON.stringify({ i: I2, l: 'tr', x: 'Selam' }) }), noAI, ctx);
ok((await r.json()).s === 'held', 'no AI holds');
// Reply notifications through the PUSH binding (the evpark-push Worker)
const pending = [], pushCalls = [];
let pushFail = false;
const ctx2 = { waitUntil: p => { pending.push(p); } };
const envP = { ...env, PUSH: { fetch: async (u, o) => { pushCalls.push({ u: String(u), m: o.method, b: JSON.parse(o.body) }); if (pushFail) throw new Error('down'); return new Response(null, { status: 204 }); } } };
async function callP(method, path, body, tok, e = envP) {
  const headers = { 'CF-Connecting-IP': '1.2.3.4' }; if (tok) headers.Authorization = 'Bearer ' + tok;
  const res = await W.fetch(new Request(H + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), e, ctx2);
  const t = await res.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (x) {}
  while (pending.length) await pending.shift();
  return { st: res.status, j };
}
const I3 = '1122334455667788';
const gIn = async (sub, n) => (await callP('POST', '/c/in', { p: 'google', t: await idToken({ iss: 'https://accounts.google.com', aud: 'web-client.apps.googleusercontent.com', sub, nonce: await sha(n) }), n })).j.s;
const P1 = await gIn('g-10', 'n10'), P2 = await gIn('g-11', 'n11');
await callP('POST', '/c/me', { n: 'Hilal_EV', r: 1 }, P1); await callP('POST', '/c/me', { n: 'Cemal_EV', r: 1 }, P2);
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Şarj fiyatları yine arttı', h: 'Şarj fiyatları', u: 'https://news.example/c' }, P1); const T1 = r.j.id;
ok(r.j.s === 'ok' && pushCalls.length === 0, 'top comment sends nothing', pushCalls);
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Bence de pahalı', p: T1 }, P2); const RP = r.j.id;
ok(r.j.s === 'ok' && pushCalls.length === 1 && pushCalls[0].u === 'https://push.internal/cm' && pushCalls[0].m === 'POST' && pushCalls[0].b.top === T1 && pushCalls[0].b.i === I3 && Object.keys(pushCalls[0].b).length === 2, 'reply tells the top author', pushCalls);
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Katılıyorum', p: RP }, P2);
ok(r.j.s === 'ok' && pushCalls.length === 2 && pushCalls[1].b.top === T1, 'reply to a reply goes to the top author', pushCalls[1]);
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Teşekkürler', p: T1 }, P1);
ok(r.j.s === 'ok' && pushCalls.length === 2, 'own thread: no push');
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Ucuz şarj için www.sarj-sat.com', p: T1 }, P2);
ok(r.j.s === 'held' && pushCalls.length === 2, 'held reply: no push');
const pid2 = (await callP('GET', '/c/me', undefined, P2)).j.pid;
ok((await callP('POST', '/c/block', { u: pid2 }, P1)).st === 204, 'top author blocks the replier');
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Yine ben', p: T1 }, P2);
ok(r.j.s === 'ok' && pushCalls.length === 2, 'blocked replier: no push');
await callP('POST', '/c/block', { u: pid2, off: 1 }, P1);
pushFail = true;
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Sunucu kapalıyken', p: T1 }, P2);
ok(r.st === 200 && r.j.s === 'ok' && pushCalls.length === 3, 'push server down: the reply is still saved', r);
pushFail = false;
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Bağ yokken', p: T1 }, P2, env);
ok(r.st === 200 && r.j.s === 'ok' && pushCalls.length === 3, 'no PUSH binding: nothing sent');
ok((await callP('DELETE', '/c/c/' + T1, undefined, P1)).st === 204 && db.prepare('SELECT s FROM comments WHERE id = ?').get(T1).s === 'del', 'top deleted, kept for its replies');
r = await callP('POST', '/c/c', { i: I3, l: 'tr', x: 'Silinene cevap', p: T1 }, P2);
ok(pushCalls.length === 3, 'deleted top: no push', r);

// Forum shares the global comment id space and moderation infrastructure.
ok(schema.endsWith(migration),'upgrade matches clean schema');
const old = new DatabaseSync(':memory:');
old.exec(schema.slice(0,-migration.length));
old.exec("INSERT INTO comments(i,l,u,x,s,t) VALUES('a1b2c3d4e5f60718','tr','a','önce','ok',1)");
old.exec(migration);
old.exec(migration);
ok(old.prepare('PRAGMA integrity_check').get().integrity_check==='ok' && !old.prepare('PRAGMA foreign_key_check').get(),'upgrade integrity and foreign keys');
ok(old.prepare('SELECT x FROM comments').get().x==='önce' && !old.prepare('SELECT 1 FROM topics').get(),'repeatable migration preserves news');
old.close();
const F = '/c/forum', topic = { l:'tr', section:2, title:'Kış menzili', x:'Kışın menziliniz nasıl?', car:'BMW i5 eDrive40' };
const post = (body,tok) => call('POST',F,body,tok);
const read = (query='',tok) => call('GET',F+'?l=tr'+query,undefined,tok);
const author = await gIn('forum-a','f1'), otherUser = await gIn('forum-b','f2');
ok((await post(topic)).st===401,'anonymous cannot publish');
ok((await post(topic,author)).j.e==='setup','setup first');
await call('POST','/c/me',{n:'Kutup'},author);
ok((await post(topic,author)).st===403,'rules first');
await call('POST','/c/me',{r:1},author);
await call('POST','/c/me',{n:'Mavi',r:1},otherUser);
for (const bad of [{l:'xx'},{section:0},{section:6},{section:'1'},{title:[]},{title:'  '},{title:'a'.repeat(91)},
  {x:'x'.repeat(1501)},{x:42},{x:' '},{p:0},{p:'1'},{car:'<img>'},{car:['Tesla']},{photo:'x'},{p:null}])
  ok((await post({...topic,...bad},author)).st===400,'invalid topic '+Object.keys(bad));
for (const q of ['&section=9','&before=-1','&id=NaN','&car=%3C']) ok((await read(q)).st===400,'bad query '+q);
rlOk=false;
ok((await post(topic,author)).st===429 && (await call('POST','/c/useful',{c:1,d:D1})).st===429,'address limit');
rlOk=true;
const published=await post(topic,author), tid=published.j.id, detail='&id='+tid;
ok(published.j.s==='ok' && db.prepare('SELECT ip FROM traffic WHERE c=?').get(tid).ip==='1.2.3.4','topic and traffic');
const top=(await read('&section=2&car=BMW%20i5%20eDrive40')).j.rows[0];
ok(top.id===tid && !top.mine && top.nick==='Kutup' && !top.u && top.title===topic.title,'topic fields');
ok(!(await read('&section=4')).j.rows.length && !(await read('&car=Tesla')).j.rows.length,'filters');
ok((await call('GET',F+'?l=en'+detail)).st===404,'isolated');
const reply={l:'tr',p:tid,x:'Azaldı.'};
ok((await post({...reply,l:'en'},otherUser)).st===404,'language mismatch');
ok((await post({...reply,x:'x'.repeat(501)},otherUser)).st===400,'long reply');
ok((await post({...reply,p:T1},otherUser)).st===404,'news cannot receive forum reply');
const rid=(await post(reply,otherUser)).j.id;
ok((await post({...reply,p:rid},author)).st===404,'single level');
ok((await read(detail)).j.rows[0].id===rid && (await read()).j.rows[0].replies===1,'reply count');
const respondent=(await read(detail)).j.rows[0].pid;
await call('POST','/c/block',{u:respondent},author);
ok(!(await read(detail,author)).j.rows.length && !(await read('',author)).j.rows[0].replies,'blocked replies excluded from thread and count');
await call('POST','/c/block',{u:respondent,off:1},author);
const held=(await post({...topic,title:'defol'},author)).j;
ok(held.s==='held' && (await read('&id='+held.id)).st===404 && (await read('&id='+held.id,author)).j.topic.why==='insult','model title and visibility');
ok((await post({...topic,title:'www.example.com'},author)).j.s==='held','pre title');
ok((await post({...topic,x:'defol'},author)).j.s==='held','model body');
ok((await post({...topic,car:'defol'},author)).j.s==='held','model car label');
const maxTopic=(await post({...topic,title:'ş'.repeat(90),x:'😀'.repeat(1500)},author)).j;
ok(maxTopic.s==='ok','inclusive limits by code point');
ok((await call('DELETE','/c/c/'+maxTopic.id,undefined,author)).st===204 &&
   (await read('&id='+maxTopic.id,author)).st===404,'delete own topic');
ok((await post({...reply,p:held.id},otherUser)).st===404,'cannot reply to held topic');
const ownReply=await post(reply,author);
ok((await call('DELETE','/c/c/'+ownReply.j.id,undefined,author)).st===204 &&
  !db.prepare('SELECT id FROM comments WHERE id=?').get(ownReply.j.id),'delete own reply');
ok((await post({...reply,x:'www.example.com'},otherUser)).j.s==='held' && (await read(detail)).j.rows.length===1 &&
  (await read(detail,otherUser)).j.rows.length===2,'held reply');
const vote=(c,d,off=0,ip)=>call('POST','/c/useful',{c,d,off},undefined,ip);
await vote(tid,D1);
ok((await vote(tid,D1)).j.votes===1 && (await vote(tid,D2,0,'1.2.3.5')).j.votes===2 && (await vote(tid,D1,1)).j.votes===1,'anonymous unique votes and undo');
ok((await vote(rid,D1)).st===404 && (await vote(held.id,D1)).st===404 && (await vote(tid,[D1])).st===400,'invalid votes');
const reportUser=(u,k,d)=>call('POST','/c/user-report',{u,k,d});
await reportUser(top.pid,'abuse',D1);
ok((await reportUser(top.pid,'hate',D1)).st===204 && db.prepare('SELECT count(*) n FROM user_reports').get().n===1,'unique user report');
ok((await reportUser(top.pid,'bogus',D1)).st===400 && (await reportUser('bad','spam',D1)).st===400,'invalid user report');
await call('POST','/c/block',{u:top.pid},otherUser);
ok((await read(detail,otherUser)).st===404 && (await post(reply,otherUser)).st===404,'blocked topic');
await call('POST','/c/block',{u:top.pid,off:1},otherUser);
ok((await read(detail)).j.topic.s==='ok' && db.prepare("SELECT count(*) AS n FROM log WHERE a='user-report'").get().n===1,'user reports independent of posts');
for (const d of [D1,D3,D4]) await vote(tid,d);
ok((await vote(tid,D1,0,'192.0.2.1')).j.votes===2,'#9 same key on a second IP remains one vote');
ok((await read(detail)).j.topic.votes===2 && (await read()).j.rows[0].votes===2,'#9 three keys on one IP add only one vote');
ok((await post({...reply,x:'This reply must disappear with the topic'},author)).j.s==='ok','public reply before moderation');
for (const c of [rid,tid]) {
  for (const d of [D1,D2,D3]) await call('POST','/c/report',{c,d,k:'spam'});
  ok(db.prepare('SELECT s FROM comments WHERE id=?').get(c).s==='ok','#9 three keys on one IP cannot hide a post');
  for (const d of [D1,D2]) await call('POST','/c/report',{c,d:d+'x',k:'spam'},undefined,d===D1?'1.2.3.5':'1.2.3.6');
  ok(db.prepare('SELECT s FROM comments WHERE id=?').get(c).s==='held','three reports hold '+c);
}
ok((await read(detail)).st===404 && (await read(detail,author)).j.topic.s==='held','held by reports');
ok(!(await read('&car=BMW%20i5%20eDrive40',otherUser)).j.rows.length,'#1 hidden topic cannot reveal car via filter');
const masked=(await read(detail,otherUser)).j;
ok(masked.topic.s==='hidden' && !masked.topic.title && !masked.topic.pid && !masked.topic.car && !masked.topic.x &&
  (await read('',otherUser)).j.rows.some(t=>t.id===tid && t.s==='hidden'),'#1 respondent can find anonymous placeholder');
const ownHeld=masked.rows.find(t=>t.why==='link');
ok(ownHeld?.mine && ownHeld.s==='held' && masked.rows.every(t=>t.mine) &&
  (await call('DELETE','/c/c/'+ownHeld.id,undefined,otherUser)).st===204,'#1 respondent sees and deletes held reply');
ok((await call('DELETE','/c/c/'+tid,undefined,otherUser)).st===404,'owner only');
await call('DELETE','/c/me',undefined,author);
ok(db.prepare('SELECT title,car FROM topics WHERE c=?').get(tid).title==='' && !db.prepare('SELECT 1 FROM useful WHERE c=?').get(tid) &&
  (await read(detail,otherUser)).j.topic.pid===null,'account deletion clears title, votes and car association');
await call('DELETE','/c/me',undefined,otherUser);
ok(!db.prepare('SELECT 1 FROM topics WHERE c=?').get(tid),'empty thread removed');
const writer=await gIn('writer','writer');
await call('POST','/c/me',{n:'Kırmızı',r:1},writer);
for (let i=0;i<21;i++) {
  if(i%10===0) db.exec('UPDATE traffic SET t=t-61');
  await post({...topic,title:'Başlık '+i},writer);
  if(i===9) ok((await post(topic,writer)).st===429,'forum rate limit');
}
const pageOne=(await read()).j, pageTwo=(await read('&before='+pageOne.next)).j;
ok(pageOne.rows.length===20 && pageTwo.rows.length===1 && pageTwo.rows[0].id<pageOne.next && !pageTwo.next,'keyset pagination');
for (let i=0;i<21;i++) {
  if(i%10===0) db.exec('UPDATE traffic SET t=t-61');
  await post({...reply,p:pageOne.rows[0].id},writer);
}
const threadQuery='&id='+pageOne.rows[0].id, firstPage=(await read(threadQuery)).j;
ok(firstPage.rows.length===20 && (await read(threadQuery+'&before='+firstPage.next)).j.rows.length===1,'reply pagination');
db.exec("UPDATE users SET ban=1 WHERE nick='Kırmızı'; UPDATE user_reports SET t=0");
ok((await post(topic,writer)).j.e==='ban','forum ban');
await W.scheduled({},env);
ok(!db.prepare('SELECT 1 FROM user_reports').get(),'purge user reports');
// A session can disappear while the AI request is in flight.
for (const forum of [true,false]) {
  const user=await gIn('race','race');
  await call('POST','/c/me',{n:'Onceki',r:1},user);
  const entered=Promise.withResolvers(), finish=Promise.withResolvers(), ai=env.AI;
  env.AI={run:()=>{entered.resolve(); return finish.promise;}};
  const x=forum?'ilk konu':'ilk yorum';
  const inFlight=forum?post({...topic,x},user):call('POST','/c/c',{i:I1,l:'tr',x},user);
  await entered.promise;
  env.AI=ai;
  await call('DELETE','/c/me',undefined,user);
  if (forum) await call('POST','/c/me',{n:'Sonraki',r:1},await gIn('race','race2'));
  const count=db.prepare('SELECT count(*) n FROM traffic').get().n;
  finish.resolve({response:'OK'});
  ok((await inFlight).st===409 && !db.prepare('SELECT 1 FROM comments WHERE x=?').get(x) &&
     count===db.prepare('SELECT count(*) n FROM traffic').get().n,forum?'#7 recreated account':'#8 deleted account');
}
const quotaUser=await gIn('quota','quota');
await call('POST','/c/me',{n:'Limit',r:1},quotaUser);
for(let i=0;i<10;i++){
  const sent=await post({...topic,title:'Model yılı 2026',x:'100000 km sonra durum nasıl?'},quotaUser);
  if (!i) ok(sent.j.s==='ok','#12 separate fields do not make a phone number');
  await call('DELETE','/c/c/'+sent.j.id,undefined,quotaUser);
}
ok((await post(topic,quotaUser)).st===429 && (await call('POST','/c/c',{i:I1,l:'tr',x:'yeni'},quotaUser)).st===429,'#11 shared quota after ten deletions');

// Run the actual sheet functions with deferred requests, no browser or network.
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../app-design.css',import.meta.url),'utf8');
function sheetFunctions(...names){
  return names.map(name=>{
    const start=html.indexOf('function '+name+'(');
    if(start<0) throw Error(name);
    return html.slice(start,html.indexOf('\nfunction ',start)).split('\n/*')[0];
  }).join('\n');
}
const {runInNewContext}=await import('node:vm');
const nodes={'cm-list':{querySelector:()=>null,appendChild(){}},'cm-comp':{},'fo-list':{},'cm-ta':{value:'ilk'}};
const drafts=new Map(), pushed=[], CM={s:{pid:'A'},item:I1,n:{},blk:[],hid:[]};
const FORUM={sheet:null,rows:[],sections:[],serial:0};
const ui={CM,FORUM,lang:'tr',URLSearchParams,$:k=>nodes[k],Tf:x=>x,hesc:String,esc:String,nf:String,
  document:{querySelector:()=>null,createElement:()=>({setAttribute(){}})}, cmRow:()=>({t:'haber',u:'https://example.org'}),
  cmGet:(key,fallback)=>drafts.get(key)??fallback,cmPut:(key,v)=>drafts.set(key,v),unesc:String,
  cmAgo:()=>'',cmTa(){},cmTo(){},cmLoad(){},cmSave(){},cmComp(){},cmAccDraw(){},forumRefresh(){},
  PUSHON:true,pushS:()=>({cm:1}),pushOn:key=>pushed.push(key)};
runInNewContext(sheetFunctions('cmDraftKey','cmSend','pushCmAsk','cmCount','cmMe','cmC','forumThread',
  'forumList','forumMore','forumPage','forumVisible','forumCard'),ui);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const msg={parentNode:null,isConnected:false}, button={parentNode:{parentNode:{querySelector:()=>msg}}};
for (const close of [true,false]){
  CM.item=I1;
  const req=Promise.withResolvers(), key=ui.cmDraftKey();
  ui.cmApi=()=>req.promise;
  drafts.set(key,{x:'ilk'});
  ui.cmSend(button);
  if(close) CM.item='';
  else {nodes['cm-ta'].value='ikinci'; drafts.set(key,{x:'ikinci'});}
  req.resolve({id:close?13:14,s:'ok'}); await settle();
  if(close) ok(CM.n[I1].k===1 && pushed[0]==='cm_13','#4 close during comment send');
  else ok(nodes['cm-ta'].value==='ikinci' && drafts.get(key)?.x==='ikinci','#5 later comment draft survives');
}
FORUM.sheet={id:0};
drafts.set(ui.cmDraftKey(),{x:'private'});
const profile=Promise.withResolvers();
ui.cmApi=()=>profile.promise; ui.cmMe();
CM.s=null; CM.s={pid:'B',s:'new'};
profile.resolve({pid:'A',b:[['blocked','name']]}); await settle();
ok(CM.s.pid==='B' && !drafts.has(ui.cmDraftKey()) && !CM.blk.length,'#6 stale profile cannot switch draft owner');
const replyRow={id:4,x:'text',s:'ok',mine:1,pid:'B'};
for(const s of ['del','hidden','ok']){
  FORUM.sheet={id:3,topic:{s,id:3},rows:[replyRow]};
  ui.forumThread();
  ok(nodes['cm-list'].innerHTML.includes('data-a="reply"')===(s==='ok') && nodes['cm-list'].innerHTML.includes('data-a="del"'),'#2 reply button under '+s);
}
for(const before of [0,4]){
  FORUM.sheet={id:3,serial:0,topic:{id:3,title:'old'},rows:[replyRow],page:4};
  FORUM.rows=[FORUM.sheet.topic];
  nodes['cm-list'].textContent='old';
  ui.cmApi=()=>Promise.reject({status:404}); ui.forumPage(true,before); await settle();
  ok(!FORUM.rows.length && !FORUM.sheet.topic && !FORUM.sheet.rows.length && !FORUM.sheet.page &&
    nodes['cm-list'].textContent==='This post is unavailable.' && nodes['cm-comp'].hidden,'#10 404 clears thread and card '+before);
}
function luminance(rgb){
  const channels=rgb.match(/../g).map(hex=>parseInt(hex,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return channels.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
const ink=css.match(/--on-accent:#([\da-f]{6})/i)[1];
ok(css.includes('html.native .cm-dlg .cm-send{color:var(--on-accent)}') && html.includes('.cm-send svg{') &&
  ['ffc629','ffab24'].every(bg=>(luminance(bg)+.05)/(luminance(ink)+.05)>=4.5),'#3 send icon contrast in both themes');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

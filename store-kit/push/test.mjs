// Local test of the Evpark push Worker (node --no-warnings store-kit/push/test.mjs, Node 22+, no packages):
// D1 on node:sqlite, a fake Google token endpoint that checks the signed JWT, a fake FCM endpoint and a fake weather Worker.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const W = (await import(new URL('./worker.js', import.meta.url))).default, M = await import(new URL('./texts.js', import.meta.url));
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
class Stmt { constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a); }
  async all() {
    const results = db.prepare(this.sql).all(...this.args);
    if (/FROM json_each/.test(this.sql)) pricePages.push(results.length);
    return { results, success: true, meta: {} };
  }
  async first(col) { const r = db.prepare(this.sql).get(...this.args); return r === undefined ? null : col ? r[col] : r; }
  async run() { const r = db.prepare(this.sql).run(...this.args); return { results: [], success: true, meta: { changes: Number(r.changes) } }; } }
const DB = { prepare: sql => new Stmt(sql), batch: async list => { db.exec('BEGIN'); try { const out = []; for (const s of list) out.push(/^\s*SELECT/i.test(s.sql) ? await s.all() : await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
const enc = new TextEncoder();
const sha16 = async s => Buffer.from(await crypto.subtle.digest('SHA-256', enc.encode(s))).toString('hex').slice(0, 16);

// The service account: a fresh RSA key; the token endpoint checks the JWT with its public half
const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', rsa.privateKey)).toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n';
const SA = JSON.stringify({ type: 'service_account', project_id: 'evpark-test', client_email: 'push@evpark-test.iam.gserviceaccount.com', private_key: pem });

let NOW = Date.UTC(2026, 11, 22, 15, 0, 0); const realNow = Date.now; Date.now = () => NOW;
const tokens = [], sent = []; let fcmFail = false, priceReads = 0;
const priceFeed = { changes:[] }, pricePages = [];
const live = {}, liveReads = [], stations = {};
let failTopic = '';
const rates = { countries:{tr:{cur:'₺',nets:[['Test',5,8]]}} };
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  const item = /^(?:https:\/\/raw\.githubusercontent\.com\/ugurbilgic06\/Evpark-si\/live\/(fr|nl)\.json\?t=\d+|https:\/\/evpark\.si\/stations\/(fr|nl)\.json)$/.exec(url);
  if (item) {
    if (item[1]) liveReads.push(item[1]);
    const feed = item[1] ? live[item[1]] : stations[item[2]];
    return feed ? Response.json(feed) : new Response(null, {status:503});
  }
  if (url === 'https://evpark.si/data/fiyat.json') { priceReads++; return Response.json(priceFeed); }
  if (url === 'https://evpark.si/tariffs.json') return Response.json(rates);
  if (url === 'https://oauth2.googleapis.com/token') {
    const f = new URLSearchParams(o.body), [h, b, s] = f.get('assertion').split('.');
    const good = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', rsa.publicKey, Buffer.from(s, 'base64url'), enc.encode(h + '.' + b));
    const c = JSON.parse(Buffer.from(b, 'base64url'));
    tokens.push({ good, grant: f.get('grant_type'), c });
    return new Response(JSON.stringify({ access_token: 'tok-' + tokens.length, expires_in: 3599 }));
  }
  const m = url.match(/^https:\/\/fcm\.googleapis\.com\/v1\/projects\/([^/]+)\/messages:send$/);
  if (m) { const msg = JSON.parse(o.body).message; sent.push({ project: m[1], auth: o.headers.Authorization, ...msg }); return fcmFail || msg.topic === failTopic ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ name: 'projects/x/messages/1' })); }
  throw new Error('unexpected fetch ' + url);
};
// Weather: the night's temperature per place, set by the test; hours from now for 60 hours, z from the longitude
const NIGHT = {}, wxCalls = [];
const WX = { fetch: async (u) => { const q = new URL(u), la = +q.searchParams.get('la'), lo = +q.searchParams.get('lo'); wxCalls.push([la, lo]);
  const z = Math.round(lo / 15), t0 = Math.floor(NOW / 3600000) * 3600, key = la.toFixed(1) + ',' + lo.toFixed(1), h = [];
  for (let i = 0; i < 60; i++) { const t = t0 + i * 3600, lh = Math.floor(((t + z * 3600) % 86400) / 3600); h.push([t, (lh >= 23 || lh <= 7) ? (NIGHT[key] ?? 5) : (NIGHT[key] ?? 5) + 6, 3, 90, 0, 3]); }
  return new Response(JSON.stringify({ u: t0, z, h, d: [] })); } };
let rlOk = true;
const env = { DB, WX, FCM_SA: SA, RL: { limit: async () => ({ success: rlOk }) } };
const ctx = { waitUntil: p => p };
const H = 'https://evpark-push.vardan.systems';
async function call(method, url, body) {
  const r = await W.fetch(new Request(url, { method, headers: { 'CF-Connecting-IP': '1.2.3.4' }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env, ctx);
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  return { st: r.status, j, h: Object.fromEntries(r.headers) };
}
const run = async (t) => { NOW = t; let p; await W.scheduled({ scheduledTime: t }, env, { waitUntil: x => { p = x; } }); await p; };
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); } };

// Public endpoint: only POST /sub, with CORS; everything else 404
let r = await call('OPTIONS', H + '/sub'); ok(r.st === 204 && r.h['access-control-allow-origin'] === '*' && /POST/.test(r.h['access-control-allow-methods']), 'options');
r = await call('GET', H + '/sub'); ok(r.st === 405, 'GET /sub 405');
r = await call('GET', H + '/'); ok(r.st === 404, 'root 404');
r = await call('POST', H + '/st', { c: 'tr', k: '41.0123,28.9876', s: 'broken' }); ok(r.st === 404, 'internal path from the internet: 404');
r = await call('POST', H + '/cm', { top: 1, i: 'a1b2c3d4e5f60718' }); ok(r.st === 404, 'internal reply path from the internet: 404');
r = await call('POST', H + '/sub', '{bad'); ok(r.st === 400, 'bad json');
r = await call('POST', H + '/sub', { s: [] }); ok(r.st === 400, 'empty list');
r = await call('POST', H + '/sub', { s: [['st_0123456789abcdeg', 'tr']] }); ok(r.st === 400, 'bad station topic');
r = await call('POST', H + '/sub', { s: [['st_0123456789abcdef', 'xx']] }); ok(r.st === 400, 'bad language');
r = await call('POST', H + '/sub', { s: [['cold_39.95_32.9', 'tr']] }); ok(r.st === 400, 'place with two decimals refused');
r = await call('POST', H + '/sub', { s: [['cm_12a', 'tr']] }); ok(r.st === 400, 'bad comment topic');
r = await call('POST', H + '/sub', { s: Array.from({ length: 21 }, (_, i) => ['cm_' + (i + 1), 'tr']) }); ok(r.st === 400, 'more than 20');
r = await call('POST', H + '/sub', 'x'.repeat(2001)); ok(r.st === 413, 'too large');
rlOk = false; r = await call('POST', H + '/sub', { s: [['cm_1', 'tr']] }); ok(r.st === 429, 'rate limited'); rlOk = true;
ok(db.prepare('SELECT COUNT(*) AS n FROM subs').get().n === 0, 'nothing stored from refused requests');

// Station alerts: nobody follows -> nothing; then Turkish and English followers
const K = '41.0123,28.9876', ST = 'st_' + await sha16('tr|' + K);
const internal = (p, b) => call('POST', 'https://push.internal' + p, b);
r = await internal('/st', { c: 'tr', k: K, s: 'broken' }); ok(r.st === 200 && r.j.n === 0 && r.j.why === 'nobody', 'station nobody follows', r.j);
ok(sent.length === 0 && tokens.length === 0, 'no FCM call and no token when nobody follows');
r = await call('POST', H + '/sub', { s: [[ST, 'tr'], [ST, 'en']] }); ok(r.st === 204, 'subscribe station tr+en');
r = await call('POST', H + '/sub', { s: [[ST, 'tr']] }); ok(r.st === 204 && db.prepare('SELECT COUNT(*) AS n FROM subs').get().n === 2, 'renewal keeps one row per topic and language');
r = await internal('/st', { c: 'tr', k: K, s: 'ok' }); ok(r.j.n === 0 && r.j.why === 'bad', '"working" sends nothing');
r = await internal('/st', { c: 'tr', k: '41.01,28.98', s: 'broken' }); ok(r.j.why === 'bad', 'bad place');
r = await internal('/st', { c: 'tr', k: K, s: 'broken' }); ok(r.j.n === 2, 'out of order: sent to two languages', r.j);
const tr = sent.find(m => m.topic === ST + '_tr'), en = sent.find(m => m.topic === ST + '_en');
ok(tr && tr.notification.title === 'Favori istasyonunuz arızalı bildirildi' && /dokunun/.test(tr.notification.body), 'Turkish text', tr);
ok(en && en.notification.title === 'Favourite charger reported out of order', 'English text', en);
ok(tr && tr.data.t === 'st' && tr.data.c === 'tr' && tr.data.k === K && tr.data.kind === 'broken', 'data to open the station', tr && tr.data);
ok(tr && tr.android.notification.channel_id === 'alerts' && tr.android.ttl === '10800s' && tr.apns.headers['apns-collapse-id'] === ST && tr.apns.payload.aps.sound === 'default', 'android channel, ttl, apns collapse id', tr);
ok(tr && tr.project === 'evpark-test' && tr.auth === 'Bearer tok-1', 'project and bearer token');
ok(tokens.length === 1 && tokens[0].good && tokens[0].grant === 'urn:ietf:params:oauth:grant-type:jwt-bearer' && tokens[0].c.iss === 'push@evpark-test.iam.gserviceaccount.com' && tokens[0].c.scope === 'https://www.googleapis.com/auth/firebase.messaging' && tokens[0].c.aud === 'https://oauth2.googleapis.com/token', 'signed JWT with the right claims', tokens[0]);
r = await internal('/st', { c: 'tr', k: K, s: 'broken' }); ok(r.j.n === 0 && r.j.why === 'recent', 'second report within 3 hours: nothing');
r = await internal('/st', { c: 'tr', k: K, s: 'queue' }); ok(r.j.n === 2 && sent.slice(-2).every(m => m.data.kind === 'queue') && sent.find(m => m.topic === ST + '_tr' && m.data.kind === 'queue').notification.title === 'Favori istasyonunuzda sıra var', 'queue is its own alert', r.j);
ok(tokens.length === 1, 'one token for both alerts within the hour');
NOW += 3 * 3600000 + 1000; r = await internal('/st', { c: 'tr', k: K, s: 'broken' }); ok(r.j.n === 2, 'after 3 hours: sent again');
ok(tokens.length === 2, 'a new token once the old one has expired');
NOW += 3 * 3600000 + 1000; r = await internal('/st', { c: 'tr', k: K, s: 'queue' }); ok(r.j.n === 2 && tokens.length === 3, 'and again after the next expiry');
fcmFail = true; NOW += 4 * 3600000; r = await internal('/st', { c: 'tr', k: K, s: 'broken' }); ok(r.j.n === 0, 'FCM refusing: none counted as sent'); fcmFail = false;
r = await internal('/st', 'nope'); ok(r.st === 400, 'internal bad json');
r = await call('GET', 'https://push.internal/st'); ok(r.st === 405, 'internal GET 405');

// Replies: the comment's author follows it in German
const I = 'a1b2c3d4e5f60718';
r = await internal('/cm', { top: 123, i: I }); ok(r.j.why === 'nobody', 'reply nobody follows');
await call('POST', H + '/sub', { s: [['cm_123', 'de']] });
r = await internal('/cm', { top: 123, i: I }); ok(r.j.n === 1, 'reply sent');
let de = sent[sent.length - 1]; ok(de.topic === 'cm_123_de' && de.notification.title === 'Neue Antwort auf Ihren Kommentar' && de.data.t === 'cm' && de.data.i === I && de.data.c === '123' && de.android.ttl === '86400s', 'German reply alert', de);
r = await internal('/cm', { top: 123, i: I }); ok(r.j.why === 'recent', 'second reply within 10 minutes: nothing');
NOW += 11 * 60000; r = await internal('/cm', { top: 123, i: I }); ok(r.j.n === 1, 'after 10 minutes: sent');
r = await internal('/cm', { top: 0, i: I }); ok(r.j.why === 'bad', 'bad comment id');
r = await internal('/cm', { top: 5, i: 'zz' }); ok(r.j.why === 'bad', 'bad item');

// "Your turn" at a shared charger page: one resident's place in one page's queue
r = await call('POST', H + '/sub', { s: [['sq_K7P2QXM_ab3d', 'tr']] }); ok(r.st === 204, 'subscribe a queue place');
r = await call('POST', H + '/sub', { s: [['sq_K7P2QXI_ab3d', 'tr']] }); ok(r.st === 400, 'a page code with I refused');
r = await call('POST', H + '/sub', { s: [['sq_K7P2QXM_ab3l', 'tr']] }); ok(r.st === 400, 'a resident id with l refused');
r = await internal('/sq', { b: 'sq_K7P2QXM_zzzz', n: 'Bahar Sitesi', u: 1 }); ok(r.j.n === 0 && r.j.why === 'nobody', 'nobody follows that place');
r = await internal('/sq', { b: 'sq_K7P2QXM_ab3d', n: 'Bahar Sitesi', u: 13 }); ok(r.j.why === 'bad', 'point 13 refused');
r = await internal('/sq', { b: 'sq_K7P2QXM_ab3d', n: '', u: 2 }); ok(r.j.why === 'bad', 'a page needs its name');
{ const n1 = sent.length; r = await internal('/sq', { b: 'sq_K7P2QXM_ab3d', n: 'Bahar Sitesi', u: 2 }); const sq = sent[sent.length - 1];
  ok(r.j.n === 1 && sent.length === n1 + 1 && sq.topic === 'sq_K7P2QXM_ab3d_tr' && sq.notification.title === 'Bahar Sitesi: sıra sende' && /^2 numaralı ünite boşaldı/.test(sq.notification.body) &&
    sq.data.t === 'sq' && sq.data.s === 'K7P2QXM' && sq.data.kind === 'turn' && sq.android.ttl === '7200s', 'your turn: in Turkish, with the page and the point', sq); }
r = await internal('/sq', { b: 'sq_K7P2QXM_ab3d', n: 'Bahar Sitesi', u: 3 }); ok(r.j.why === 'recent', 'a second point within 5 minutes: one alert');
NOW += 5 * 60000 + 1000; r = await internal('/sq', { b: 'sq_K7P2QXM_ab3d', n: 'Bahar Sitesi', u: 1 }); ok(r.j.n === 1, 'after 5 minutes: alerted again');

// Cold nights. Ankara (32.9 E: UTC+2 by longitude) in Turkish and English, Amsterdam (4.9 E: UTC+0) in Dutch
const ANK = 'cold_39.9_32.9', AMS = 'cold_52.4_4.9';
await call('POST', H + '/sub', { s: [[ANK, 'tr'], [ANK, 'en'], [AMS, 'nl']] });
NIGHT['39.9,32.9'] = -6; NIGHT['52.4,4.9'] = -2;
let n0 = sent.length; wxCalls.length = 0;
await run(Date.UTC(2026, 11, 23, 14, 0));   // Ankara 16:00 by longitude: not yet
ok(sent.length === n0 && wxCalls.length === 0, 'before 17:00 nothing is checked');
await run(Date.UTC(2026, 11, 23, 15, 0));   // Ankara 17:00, Amsterdam 15:00
let cold = sent.slice(n0); ok(cold.length === 2 && wxCalls.length === 1, 'Ankara checked and alerted in two languages, Amsterdam not yet', { cold: cold.map(m => m.topic), wx: wxCalls });
const ctr = cold.find(m => m.topic === ANK + '_tr'), cen = cold.find(m => m.topic === ANK + '_en');
ok(ctr && ctr.notification.title === 'Bu gece don bekleniyor, en düşük -6°C' && ctr.notification.body === 'Sabah menzil yaklaşık %25 kısa olur. Mümkünse aracı fişteyken ısıtın.', 'Turkish cold text with -6°C and 25 %', ctr && ctr.notification);
ok(cen && cen.notification.title === 'Frost tonight, down to -6°C (21°F)' && /about 25% less range/.test(cen.notification.body), 'English cold text with °F', cen && cen.notification);
ok(ctr && ctr.data.t === 'cold' && ctr.data.b === ANK && ctr.android.ttl === '50400s', 'cold data and ttl');
n0 = sent.length; wxCalls.length = 0; await run(Date.UTC(2026, 11, 23, 16, 0));
ok(sent.length === n0 && wxCalls.length === 0, 'Ankara is checked once a day; Amsterdam still before 17:00');
await run(Date.UTC(2026, 11, 23, 17, 0));
ok(sent.length === n0 + 1 && sent[sent.length - 1].topic === AMS + '_nl' && /Vannacht vorst, tot -2°C/.test(sent[sent.length - 1].notification.title) && /20%/.test(sent[sent.length - 1].notification.body), 'Amsterdam alerted at its 17:00 in Dutch', sent[sent.length - 1]);
NIGHT['39.9,32.9'] = -5; n0 = sent.length; await run(Date.UTC(2026, 11, 24, 15, 0));
ok(sent.length === n0, 'next night -5 °C: not again within three days');
NIGHT['39.9,32.9'] = -9; await run(Date.UTC(2026, 11, 25, 15, 0));
ok(sent.length === n0 + 2 && /-9°C/.test(sent[sent.length - 1].notification.title + sent[sent.length - 2].notification.title), 'a night 3 °C colder: alerted again');
NIGHT['39.9,32.9'] = 2; n0 = sent.length; await run(Date.UTC(2026, 11, 29, 15, 0));
ok(sent.length === n0, 'a mild night: nothing');
NIGHT['39.9,32.9'] = -1; await run(Date.UTC(2026, 11, 30, 15, 0));
ok(sent.length === n0 + 2, 'more than three days later, -1 °C: alerted');
// At most 12 places a run; the rest in the next run
const many = Array.from({ length: 15 }, (_, i) => ['cold_' + (37 + i * 0.1).toFixed(1) + '_30.0', 'tr']);
await call('POST', H + '/sub', { s: many }); many.forEach(x => { NIGHT[x[0].slice(5).replace('_', ',')] = -3; });
n0 = sent.length; wxCalls.length = 0; await run(Date.UTC(2026, 12, 2, 15, 0));
ok(wxCalls.length === 12, '12 places in one run', wxCalls.length);
await run(Date.UTC(2026, 12, 2, 15, 10)); ok(wxCalls.length === 15 + 1, 'the other three (and Ankara) in the next run', wxCalls.length);
db.prepare("DELETE FROM subs WHERE b LIKE 'cold!_3_.__30.0' ESCAPE '!'").run(); ok(db.prepare("SELECT COUNT(*) AS n FROM subs WHERE b LIKE 'cold%'").get().n === 3, 'test places removed');
// Without the service account key nothing is sent or marked as sent
const sa = env.FCM_SA; delete env.FCM_SA; NIGHT['39.9,32.9'] = -15; n0 = sent.length;
await run(Date.UTC(2027, 0, 8, 15, 0)); ok(sent.length === n0 && db.prepare('SELECT v FROM sent WHERE k = ?').get(ANK).v === -1, 'no key: nothing sent, last alert kept');
env.FCM_SA = sa; await run(Date.UTC(2027, 0, 9, 15, 0)); ok(sent.length === n0 + 2, 'with the key again: alerted');

// Tidying: followers not renewed for 60 days and old send records go
db.prepare('INSERT INTO subs (b, l, seen) VALUES (?, ?, ?)').run('cm_999', 'tr', Math.floor(Date.UTC(2026, 9, 1) / 86400000));
db.prepare('INSERT INTO sent (k, t) VALUES (?, ?)').run('cm_999', Date.UTC(2026, 9, 1));
await run(Date.UTC(2027, 0, 10, 3, 5));
ok(!db.prepare("SELECT 1 FROM subs WHERE b = 'cm_999'").get() && !db.prepare("SELECT 1 FROM sent WHERE k = 'cm_999'").get(), 'old rows deleted at 03:00');
ok(db.prepare("SELECT COUNT(*) AS n FROM subs WHERE b = ?").get(ANK).n === 2, 'renewed followers kept');
// The operator feed is public, but nobody can send an alert through /sub.
const pr = 'pr_tr_' + await sha16('tr|Test'), follow = l => call('POST',H+'/sub',{s:[[pr,l]]});
ok((await follow('tr')).st === 400 && !priceReads, 'prices off by default');
env.FIYAT = '1';
ok((await call('POST',H+'/sub',{s:[['pr_tr_x','tr']]})).st === 400, 'bad price topic');
const counts = () => db.prepare('SELECT (SELECT count(*) FROM subs) AS subs, (SELECT count(*) FROM sent) AS sent').get();
const initial = counts();
for (const fake of ['pr_zz_'+await sha16('zz|Test'),'pr_tr_'+await sha16('tr|Missing')]) {
  r = await call('POST',H+'/sub',{s:[[pr,'tr'],[fake,'en']]});
  ok(r.st === 400 && counts().subs === initial.subs && counts().sent === initial.sent, 'unknown price topic rejects entire batch without writes');
}
ok((await call('POST',H+'/pr',{})).st === 404, 'no public price send');
await run(Date.UTC(2027,0,10,6));
ok(priceReads === 0, 'no price feed request without a follower');
await follow('tr'); await follow('de');
n0 = sent.length;
const change = {country:'tr',network:'Test',type:'dc',kind:'price',confirmed:true,
  effective:'2027-01-10',verified:'2027-01-10',source:'https://example.invalid/rates',
  published:'2027-01-10T05:00:00Z',from:[7,7],to:[8,8]};
priceFeed.changes = [change];
await run(NOW + 3600000);
ok(sent.length === n0 && priceReads === 1, 'no historical alerts on first follow');
change.published = '2027-01-10T07:30:00Z'; change.kind = 'correction';
await run(NOW + 3600000);
ok(sent.length === n0, 'corrections never trigger price alerts');
change.kind = 'price'; change.confirmed = false;
await run(NOW + 3600000);
ok(sent.length === n0, 'unverified price ignored');
change.confirmed = true; rates.countries.tr.nets[0][2] = 9;
await run(NOW + 3600000);
ok(sent.length === n0, 'tariff and change must agree');
rates.countries.tr.nets[0][2] = 8;
await follow('tr'); await follow('ja');
fcmFail = true;
await run(NOW + 3600000);
ok(sent.length === n0+2, 'only the two languages following before publication');
fcmFail = false;
await Promise.all([run(NOW),run(NOW)]);
const priceMessages = sent.slice(n0+2);
ok(priceMessages.length === 2 && priceMessages.every(m=>m.data.t==='pr' && m.data.b===pr && m.data.type==='dc') &&
  priceMessages.some(m=>m.topic===pr+'_tr' && m.notification.title==='Test fiyatları değişti') &&
  priceMessages.some(m=>m.topic===pr+'_de' && /Sie/.test(m.notification.body)), 'retry per language and atomic claim',priceMessages);
await run(NOW + 3600000);
ok(sent.length === n0+4, 'price sent once');
change.published = '2027-01-10T12:30:00Z';
await run(Date.UTC(2027,0,15,6));
ok(sent.length === n0+4, 'no stale alert after a delay');
{
  // A later publication of a stale AC tariff cannot hide today's DC event.
  const dc = {...change,effective:'2027-01-15',published:'2027-01-15T05:00:00Z'};
  const ac = {...change,type:'ac',from:[4,4],to:[5,5],published:'2027-01-15T05:30:00Z'};
  priceFeed.changes = [ac,dc];
  db.prepare('UPDATE sent SET c=NULL WHERE k=?').run(pr+'_de'); // legacy single cutoff
  const before = sent.length;
  await run(NOW+3600000);
  const fresh = sent.slice(before);
  ok(fresh.length===3 && fresh.every(m=>m.data.type==='dc'), 'fresh DC despite newer publication of stale AC');
  ac.effective='2027-01-15'; ac.published='2027-01-15T04:00:00Z';
  await run(NOW+3600000);
  const later = sent.slice(before+3);
  ok(later.length===3 && later.every(m=>m.data.type==='ac' && fresh.some(d=>d.topic===m.topic &&
    d.android.notification.tag!==m.android.notification.tag && d.apns.headers['apns-collapse-id']!==m.apns.headers['apns-collapse-id'])),
    'earlier unread AC follows DC, independent cutoffs and notification tags');
  await call('POST',H+'/sub',{s:M.LANGS.map(l=>[pr,l])});
  dc.published=ac.published='2027-01-15T08:30:00Z';
  const next = sent.length;
  pricePages.length=0;
  for (let i=0;i<6;i++) await run(NOW+3600000);
  const batch = sent.slice(next);
  ok(pricePages.join(',')==='6,6,6,6,4,0', 'only one bounded price page read per poll',pricePages);
  ok(batch.length===28 && new Set(batch.map(m=>m.topic+m.data.type)).size===28,
    'all languages and both price types delivered exactly once across pages');
}
delete env.FIYAT;
ok((await follow('tr')).st === 400, 'server off again');

// FR/NL availability, using only this in-memory database and official-shaped fixtures.
{
  const fr = [48.85653,2.35271], other = [48.85753,2.35271], nl = [52.37,4.89];
  const a = 'av_fr_5371_' + await sha16('fr|48.85653,2.35271');
  const b = 'av_nl_0000_' + await sha16('nl|52.37000,4.89000');
  const full = [0,2,0,0,0,0], free = [1,1,0,0,0,0], broken = [0,0,2,0,0,0], partial = [0,1,0,1,0,0];
  const source = (c, counts, time = NOW) => {
    const p = counts ? [[...(c === 'fr' ? fr : nl), ...counts]] : [];
    if (c === 'fr') p.push([...other,...free]); // nearby, same hint, different pin
    live[c] = {d:new Date(time).toISOString(),n:p.length,p};
  };
  stations.fr = {s:[[...other,22,2,0,'Voisin'],[...fr,22,2,0,'Gare']]};
  const sub = (base, lang='tr') => call('POST',H+'/sub',{s:[[base,lang]]});
  const events = () => sent.filter(x => x.data.t === 'av');
  const step = 15 * 60000;
  NOW = Date.UTC(2027,0,16,10);
  ok((await sub(a)).st === 400, 'availability off by default');
  env.BOSALINCA = '1';
  await run(NOW);
  ok(!liveReads.length, 'no feed reads with no followers');
  for (const invalid of [a.replace('fr','de'), a+'x', a.replace('5371','53'), b.replace('0000','null')])
    ok((await sub(invalid)).st === 400, 'reject invalid topic ' + invalid);
  ok((await call('POST',H+'/av',{b:a})).st === 404 && (await internal('/av',{b:a})).st === 404, 'no client or report send route');
  rlOk = false;
  ok((await sub(a)).st === 429 && !liveReads.length, 'rate limit runs before any availability read');
  rlOk = true;
  source('fr',full,NOW-3600000);
  ok((await sub(a)).st === 503, 'stale data cannot seed an alert');
  for (const bad of [null,broken,partial,[0,0,0,0,0,0],[-1,1,0,0,0,0]]) {
    source('fr',bad);
    ok((await sub(a)).st === 400, 'reject missing or ambiguous pin ' + bad);
  }
  ok(!db.prepare("SELECT 1 FROM subs WHERE b GLOB 'av_*'").get(), 'refused subscriptions not recorded');
  source('fr',full);
  ok((await call('POST', H+'/sub', {s:[[a,'tr'],[a,'fr']]})).st === 204, 'two languages follow on a full reading');
  const count = liveReads.length;
  await sub(a);
  ok(liveReads.length === count, 'renew without fetching or advancing the baseline');
  NOW += step;
  source('fr',broken);
  const existing = await sub(a,'tr'), unseen = await sub(a,'de');
  ok(existing.st===400 && JSON.stringify(existing)===JSON.stringify(unseen) &&
    !db.prepare('SELECT 1 FROM subs WHERE b=? AND l=?').get(a,'de'), 'broken pin: same response for old and new language');
  delete live.fr;
  ok((await sub(a,'tr')).st===503 && (await sub(a,'de')).st===503, 'outage: same response for old and new language');
  source('fr',free);
  await sub(a);
  await sub(a,'de'); // new language sees free as its first reading
  await Promise.all([run(NOW),run(NOW)]);
  const first = events();
  ok(first.length === 2 && first.every(x => x.data.b === a && x.data.kind === 'available' &&
    x.android.ttl === '600s' && x.apns.headers['apns-collapse-id'] === a && x.notification.body.startsWith('Gare · ')) &&
    first.some(x => x.topic === a+'_tr' && /boşaldı/.test(x.notification.title)) &&
    first.some(x => x.topic === a+'_fr' && /libéré/.test(x.notification.title)), 'only previously full languages, one send each on concurrent cron', first);
  ok(!liveReads.includes('nl'), 'unfollowed country not fetched');
  source('fr',full,NOW-step);
  await run(NOW);
  source('fr',free);
  await run(NOW);
  await run(NOW);
  ok(events().length === 2, 'ignore repeated files and out-of-order snapshots');
  source('nl',free);
  ok((await sub(b,'nl')).st === 204, 'Dutch subscription accepted while free');
  async function tick(frState, nlState=free, delta=step) {
    NOW += delta;
    source('fr',frState); source('nl',nlState);
    await run(NOW);
  }
  await tick(free);
  for (const invalid of [null,broken,partial,[0,0,0,1,0,0]]) {
    await tick(full); await tick(invalid); await tick(free);
  }
  await tick(full); await tick(free,free,3*step);
  ok(events().length === 2, 'first free, free to free, missing, fault, unknown and long gap are silent');
  await tick(full,full);
  source('fr',free,NOW+step);
  await run(NOW);
  ok(events().length === 2, 'future reading ignored');
  NOW += step;
  delete live.fr;
  source('nl',free);
  await run(NOW);
  ok(events().length === 3 && events()[2].topic === b+'_nl' && /vrijgekomen/.test(events()[2].notification.title) &&
    !events()[2].notification.body.includes('{s}'), 'NL can release during a French outage, even without a station label');
  source('fr',free);
  failTopic = a+'_tr';
  await run(NOW);
  failTopic = '';
  await run(NOW); await run(NOW);
  ok(events().length === 7 && events().at(-1).topic === a+'_tr', 'new full cycle sends again and retries only failed FCM language', events().map(x=>x.topic));
  await tick(full);
  const all = await call('POST', H+'/sub', {s:M.LANGS.map(l=>[a,l])});
  const before = events().length;
  await tick(free);
  const burst = events().slice(before);
  ok(all.st === 204 && burst.length === M.LANGS.length && M.LANGS.every(l=>burst.some(x=>
    x.topic === a+'_'+l && x.notification.title === M.TX.available[l][0] && !x.notification.body.includes('{s}'))),
    'all fourteen languages can receive the same release');
  // Both server flags on, one hourly poll. The pin identifies two stations.
  env.FIYAT='1';
  NOW=Date.UTC(2027,0,17,10,45);
  const shared=[51.31199,3.84846], av='av_nl_9946_'+await sha16('nl|51.31199,3.84846');
  stations.nl={s:[[...shared,22,4,0,'Novectra HQ'],[...shared,11,1,1,'Rowan Matthijssen']]};
  live.nl={d:new Date(NOW).toISOString(),p:[[...shared,...full]]};
  rates.countries.tr.nets.push(['Mix',5,8]);
  const mixed='pr_tr_'+await sha16('tr|Mix');
  ok((await call('POST',H+'/sub',{s:[[av,'nl'],[mixed,'tr']]})).st===204, 'price and availability enabled together');
  priceFeed.changes=[{...change,network:'Mix',effective:'2027-01-17',published:'2027-01-17T10:55:00Z'}];
  live.nl={d:new Date(NOW+step).toISOString(),p:[[...shared,...free]]};
  const start=sent.length;
  await run(NOW+step);
  const combined=sent.slice(start);
  ok(combined.length===2 && combined.some(m=>m.topic===mixed+'_tr' && m.data.type==='dc') &&
    combined.some(m=>m.topic===av+'_nl' && m.notification.body===M.TX.available.nl[1].replace('{s}','')),
    'same poll delivers price and unlabeled release at shared pin',combined);
  delete env.FIYAT;
  const reads = liveReads.length;
  delete env.BOSALINCA;
  await run(NOW);
  ok(liveReads.length === reads && (await sub(a)).st === 400, 'worker off stops checks and renewals');
  env.BOSALINCA = '1';
  await run(Date.UTC(2027,3,1,3,0));
  ok(!db.prepare("SELECT 1 FROM subs WHERE b GLOB 'av_*'").get() && !db.prepare("SELECT 1 FROM sent WHERE k GLOB 'av_*'").get() &&
    liveReads.length === reads, 'expired topics and observations removed without polling');
  ok(!db.prepare("SELECT 1 FROM subs WHERE b GLOB 'pr_*'").get() && !db.prepare("SELECT 1 FROM sent WHERE k GLOB 'pr_*'").get(),
    'both price cutoffs expire with the topic');
  delete env.BOSALINCA;
}
// Every text is there in every language, with its placeholders
for (const k of Object.keys(M.TX)) for (const l of M.LANGS) { const t = M.TX[k][l]; ok(Array.isArray(t) && t.length === 2 && t.every(x => x && x.length < 200) && (k !== 'cold' || (/\{t\}/.test(t[0]) && /\{p\}/.test(t[1]))) && (k !== 'turn' || (/\{s\}/.test(t[0]) && /\{u\}/.test(t[1]))), 'text ' + k + ' ' + l); }
ok(Math.abs(M.factor(-6) - 0.74) < 1e-9 && M.factor(20) === 1, 'range factor as in the app');

Date.now = realNow;
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

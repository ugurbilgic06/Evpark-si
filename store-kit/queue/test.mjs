// Local test of the Evpark shared chargers Worker (node --no-warnings store-kit/queue/test.mjs, Node 22+, no packages):
// D1 on node:sqlite, a fake rate limit and a fake push Worker; the clock is set by the test.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const W = (await import(new URL('./worker.js', import.meta.url))).default;
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
let clash = 0;   // the next N updates find the page changed by someone else
class Stmt { constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a); }
  async all() { return { results: db.prepare(this.sql).all(...this.args), success: true, meta: {} }; }
  async first(col) { const r = db.prepare(this.sql).get(...this.args); return r === undefined ? null : col ? r[col] : r; }
  async run() {
    if (clash > 0 && /^UPDATE sites SET doc/.test(this.sql)) { clash--; db.prepare('UPDATE sites SET v = v + 1 WHERE id = ?1').run(this.args[2]); }
    const r = db.prepare(this.sql).run(...this.args); return { results: [], success: true, meta: { changes: Number(r.changes) } }; } }
const DB = { prepare: sql => new Stmt(sql) };
let NOW = Date.UTC(2026, 11, 21, 20, 0, 0), rlOk = true;
Date.now = () => NOW;
const min = () => Math.floor(NOW / 60000);
const pushed = [];
const env = { DB, RL: { limit: async () => ({ success: rlOk }) }, PUSH: { fetch: async (u, o) => { pushed.push({ u, b: JSON.parse(o.body) }); return new Response('{"n":1}'); } } };
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const H = 'https://evpark-queue.vardan.systems';
async function call(method, path, body) {
  const r = await W.fetch(new Request(H + path, { method, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), headers: { 'CF-Connecting-IP': '203.0.113.9' } }), env, ctx);
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
  return { s: r.status, j, h: r.headers };
}
const post = (p, b) => call('POST', p, b), get = id => call('GET', '/q/s?id=' + id);
let pass = 0, fail = 0;
function ok(c, name) { if (c) pass++; else { fail++; console.log('FAIL', name); } }

// A new page
const bad = [
  [{ n: 'B', u: [11], nick: 'Ali' }, 'name too short'], [{ n: 'Bahar Sitesi', u: [], nick: 'Ali' }, 'no points'],
  [{ n: 'Bahar Sitesi', u: Array(13).fill(11), nick: 'Ali' }, '13 points'], [{ n: 'Bahar Sitesi', u: [1], nick: 'Ali' }, '1 kW'],
  [{ n: 'Bahar Sitesi', u: [11], nick: '' }, 'no nickname'], [{ n: 'Bahar Sitesi', u: [11], nick: 'orospu çocuğu' }, 'swearing'],
  [{ n: 'www.spam.com sitesi', u: [11], nick: 'Ali' }, 'a link'], [{ n: 'Bahar Sitesi', u: [11], nick: '0532 555 12 34' }, 'a phone number'],
  [{ n: 'Bahar Sitesi', u: [11], nick: 'Ali', p: 8.5 }, 'a price without currency'], [{ n: 'Bahar Sitesi', u: [11], nick: 'Ali', b: 'Blok A daire 12345' }, 'block too long'],
  [{ n: 'Bahar Sitesi', u: [11], nick: 'Ali', p: 8.5, c: 'try' }, 'a lower-case currency'] ];
for (const [b, name] of bad) ok((await post('/q/new', b)).s === 400, 'new refuses ' + name);
ok((await post('/q/new', '{oops')).s === 400, 'new refuses broken JSON');
ok((await post('/q/new', 'x'.repeat(2001))).s === 413, 'a body over 2000 characters');
const A = await post('/q/new', { n: '  Bahar   Sitesi ', u: [11, 7.4, 22.04], p: 8.5, c: 'TRY', nick: 'Ayşe', b: 'B3' });
ok(A.s === 200 && /^[2-9A-HJKMNP-Z]{7}$/.test(A.j.id), 'new gives a 7-character code');
ok(A.h.get('Access-Control-Allow-Origin') === '*' && A.h.get('Cache-Control') === 'no-store', 'open to the app and the site, never cached');
ok(/^[A-Za-z0-9_-]{43}$/.test(A.j.ak) && /^[A-Za-z0-9_-]{43}$/.test(A.j.k) && /^[a-km-np-z2-9]{4}$/.test(A.j.m), 'admin key, resident key and resident id');
ok(A.j.n === 'Bahar Sitesi' && A.j.p === 8.5 && A.j.c === 'TRY' && A.j.v === 1, 'name tidied, price and currency kept');
ok(JSON.stringify(A.j.u) === JSON.stringify([[11, 0, null, null, null], [7.4, 0, null, null, null], [22, 0, null, null, null]]), 'three free points, kW to one decimal');
ok(A.j.r.length === 1 && A.j.r[0][0] === A.j.m && A.j.r[0][1] === 'Ayşe' && A.j.r[0][2] === 'B3', 'the opener is the first resident');
const ID = A.j.id, am = A.j.m, ak = A.j.k, adm = A.j.ak;
const row = db.prepare('SELECT doc, ak FROM sites WHERE id = ?').get(ID);
ok(!row.doc.includes(ak) && !row.doc.includes(adm) && !row.ak.includes(adm) && row.ak.length === 64, 'keys are kept only as SHA-256');
const P0 = await post('/q/new', { n: 'Çam Evleri', u: [7.4], nick: 'Mehmet' });
ok(P0.s === 200 && P0.j.p === null && P0.j.c === null, 'a page without a price');

// Reading
ok((await get(ID)).j.id === ID, 'read the page');
ok((await get('ABCDEFG')).s === 404, 'an unknown code is 404');
ok((await get('abc')).s === 400, 'a malformed code is 400');
ok((await call('GET', '/q/x?id=' + ID)).s === 404 && (await call('GET', '/other')).s === 404, 'unknown paths are 404');
ok((await call('PUT', '/q/s', '{}')).s === 405, 'other methods are 405');

// Joining
const Bj = await post('/q/join', { id: ID, nick: 'Mert', b: '' });
ok(Bj.s === 200 && Bj.j.m !== am && Bj.j.r.length === 2, 'a second resident joins');
const bm = Bj.j.m, bk = Bj.j.k;
const Cj = await post('/q/join', { id: ID, nick: 'Zeynep', b: 'A1' }); const cm = Cj.j.m, ck = Cj.j.k;
ok((await post('/q/join', { id: ID, nick: 'kahpe' })).s === 400, 'join refuses swearing');
ok((await post('/q/join', { id: 'ABCDEFG', nick: 'Ali' })).s === 404, 'join an unknown page is 404');
ok((await post('/q/join', { id: 'bad', nick: 'Ali' })).s === 400, 'join with a malformed code is 400');

// Plugging in
const act = (m, k, a, x = {}) => post('/q/act', { id: ID, m, k, a, ...x });
let r = await act(am, ak, 'plug', { i: 0, e: 120 });
ok(r.s === 200 && r.j.u[0][1] === 1 && r.j.u[0][2] === am && r.j.u[0][3] === min() && r.j.u[0][4] === min() + 120, 'plug in: who, from and about until when');
ok((await act(am, ak, 'plug', { i: 1, e: 60 })).j.e === 'mine', 'one point at a time');
ok((await act(bm, bk, 'plug', { i: 0, e: 60 })).j.e === 'taken', 'a point in use is taken');
ok((await act(bm, ak, 'plug', { i: 1, e: 60 })).s === 403, 'a wrong key is 403');
ok((await act(bm, bk, 'plug', { i: 1, e: 5 })).s === 400 && (await act(bm, bk, 'plug', { i: 1, e: 1441 })).s === 400, 'from 10 minutes to 24 hours');
ok((await act(bm, bk, 'plug', { i: 3, e: 60 })).s === 400 && (await act(bm, bk, 'plug', { i: '1', e: 60 })).s === 400, 'a point that is not there');
r = await act(am, ak, 'until', { i: 0, e: 200 });
ok(r.s === 200 && r.j.u[0][1] === 1 && r.j.u[0][2] === am && r.j.u[0][3] === min() && r.j.u[0][4] === min() + 200 && !r.j.next, 'a new end for your own plug-in; it stays yours');
ok((await act(bm, bk, 'until', { i: 0, e: 60 })).j.e === 'notyours' && (await act(am, ak, 'until', { i: 1, e: 60 })).j.e === 'notyours', 'not for someone else, nor for a free point');
ok((await act(am, ak, 'until', { i: 0, e: 9 })).s === 400 && (await act(am, ak, 'until', { i: 9, e: 60 })).s === 400, 'the same limits as plugging in');
ok((await act(bm, bk, 'dance')).s === 400, 'an unknown action is 400');
ok((await post('/q/act', { id: ID, m: 'XXXX', k: bk, a: 'queue' })).s === 400, 'a malformed resident id is 400');

// Someone who is not on this page is plugged in
r = await act(bm, bk, 'used', { i: 1 });
ok(JSON.stringify(r.j.u[1]) === JSON.stringify([7.4, 1, null, min(), min()]), 'in use by someone who is not on this page: no name, no end');
ok((await act(cm, ck, 'used', { i: 1 })).j.e === 'taken' && (await act(cm, ck, 'plug', { i: 1, e: 60 })).j.e === 'taken' && (await act(cm, ck, 'used', { i: 7 })).s === 400, 'only a free point');
ok((await act(cm, ck, 'free', { i: 1 })).j.u[1][1] === 0, 'any resident says it is free again');
ok((await act(cm, ck, 'free', { i: 1 })).s === 200 && (await act(cm, ck, 'free', { i: 7 })).s === 400, 'a point that is free already, or not there');
await act(bm, bk, 'used', { i: 1 }); await act(bm, bk, 'used', { i: 2 });

// The queue (every point is in use)
r = await act(bm, bk, 'queue');
ok(r.j.q.length === 1 && r.j.q[0][0] === bm && r.j.q[0][1] === min(), 'join the queue');
ok((await act(bm, bk, 'queue')).j.q.length === 1, 'not twice');
ok((await act(am, ak, 'queue')).j.e === 'mine', 'not while plugged in');
NOW += 60000; r = await act(cm, ck, 'queue');
ok(r.j.q.map(x => x[0]).join() === [bm, cm].join(), 'the queue keeps its order');

// Unplugging tells the first in the queue
ok((await act(bm, bk, 'unplug', { i: 0 })).j.e === 'notyours', 'only who is plugged in unplugs');
pushed.length = 0;
r = await act(am, ak, 'unplug', { i: 0 });
ok(r.j.u[0][1] === 0 && r.j.u[0][2] === null, 'unplugged: the point is free');
ok(JSON.stringify(r.j.next) === JSON.stringify([bm, 'Mert', 0]), 'the app learns who is next and at which point');
await Promise.all(waits);
ok(pushed.length === 1 && pushed[0].u === 'https://push.internal/sq' && pushed[0].b.b === 'sq_' + ID + '_' + bm && pushed[0].b.n === 'Bahar Sitesi' && pushed[0].b.u === 1, 'and the push Worker alerts them');
r = await act(bm, bk, 'plug', { i: 0, e: 240 });
ok(r.j.u[0][2] === bm && r.j.q.map(x => x[0]).join() === cm, 'plugging in takes you out of the queue');
r = await act(cm, ck, 'unqueue');
ok(r.j.q.length === 0, 'leave the queue');
await act(am, ak, 'free', { i: 1 }); await act(am, ak, 'free', { i: 2 });

// Out of order
r = await act(cm, ck, 'broken', { i: 1 });
ok(r.j.u[1][1] === 2 && r.j.u[1][2] === cm && r.j.u[1][3] === min(), 'out of order: who said so and when');
ok((await act(am, ak, 'plug', { i: 1, e: 60 })).j.e === 'taken', 'an out-of-order point cannot be taken');
pushed.length = 0;
r = await act(am, ak, 'fixed', { i: 1 });
ok(r.j.u[1][1] === 0 && !r.j.next, 'fixed: free again, nobody waiting');
await Promise.all(waits); ok(pushed.length === 0, 'no alert without a queue');
await act(am, ak, 'used', { i: 2 }); await act(am, ak, 'broken', { i: 1 }); await act(cm, ck, 'queue'); pushed.length = 0;
ok((await act(am, ak, 'free', { i: 1 })).j.e === 'notyours', 'an out-of-order point does not come free this way');
r = await act(bm, bk, 'fixed', { i: 1 });
ok(r.j.next && r.j.next[0] === cm && r.j.next[2] === 1, 'a fixed point tells the first in the queue');
await Promise.all(waits); ok(pushed.length === 1 && pushed[0].b.u === 2, 'with the point number');
await act(cm, ck, 'unqueue'); await act(am, ak, 'free', { i: 2 });

// A nickname change and leaving
r = await act(am, ak, 'me', { nick: 'Ayşe K.', b: 'B3 daire 5' });
ok(r.j.r.find(x => x[0] === am)[1] === 'Ayşe K.' && r.j.r.find(x => x[0] === am)[2] === 'B3 daire 5', 'change nickname and block');
ok((await act(am, ak, 'me', { nick: 'x'.repeat(21) })).s === 400, 'a nickname up to 20 characters');
r = await act(bm, bk, 'leave');
ok(!r.j.r.some(x => x[0] === bm) && r.j.u[0][1] === 0, 'leaving frees your point and removes you');
ok((await act(bm, bk, 'queue')).s === 403, 'a resident who left has no place any more');

// Someone else changes the page at the same moment: the change is made on the new version
clash = 1; r = await act(cm, ck, 'queue');
ok(r.s === 200 && r.j.q.some(x => x[0] === cm), 'written again after a clash');
clash = 9; r = await act(cm, ck, 'unqueue');
ok(r.s === 409 && r.j.e === 'busy', 'gives up after four clashes'); clash = 0;
await act(cm, ck, 'unqueue');

// What ends by itself
await act(cm, ck, 'plug', { i: 2, e: 10 }); await act(am, ak, 'queue');
const v0 = (await get(ID)).j.v;
NOW += (10 + 720) * 60000;
r = await get(ID);
ok(r.j.u[2][1] === 1, 'a plug-in stays until 12 hours past its end');
NOW += 60000;
r = await get(ID);
ok(r.j.u[2][1] === 0 && r.j.q.length === 0 && r.j.v > v0, 'then it ends, and so does a 12-hour-old queue place');
const seen0 = db.prepare('SELECT seen FROM sites WHERE id = ?').get(ID).seen;
NOW += 30 * 60000; await get(ID);
ok(db.prepare('SELECT seen FROM sites WHERE id = ?').get(ID).seen === seen0, 'reading does not write each time');
NOW += 1441 * 60000; await get(ID);
ok(db.prepare('SELECT seen FROM sites WHERE id = ?').get(ID).seen === min(), 'but a day later it counts as use');
// A resident not seen for 90 days goes; the others stay
await act(am, ak, 'queue');
NOW += 60 * 1440 * 60000; await act(am, ak, 'unqueue');
NOW += 31 * 1440 * 60000;
r = await get(ID);
ok(r.j.r.some(x => x[0] === am) && !r.j.r.some(x => x[0] === cm), 'residents unseen for 90 days go');

// The admin key
const adminCall = (a, x = {}) => post('/q/admin', { id: ID, ak: adm, a, ...x });
ok((await post('/q/admin', { id: ID, ak, a: 'check' })).s === 403, 'a resident key is not the admin key');
ok((await adminCall('check')).j.id === ID, 'check the admin key');
await act(am, ak, 'plug', { i: 0, e: 300 });
r = await adminCall('edit', { n: 'Bahar Sitesi B Blok', u: [11, 22], p: 9.25, c: 'TRY' });
ok(r.j.n === 'Bahar Sitesi B Blok' && r.j.u.length === 2 && r.j.u[0][1] === 1 && r.j.u[1][0] === 22 && r.j.p === 9.25, 'edit: name, points (a plug-in stays) and price');
ok((await adminCall('edit', { n: 'Bahar', u: [], p: null })).s === 400, 'edit needs at least one point');
r = await adminCall('edit', { n: 'Bahar Sitesi', u: [11, 22, 7.4], p: '' });
ok(r.j.u.length === 3 && r.j.u[2][1] === 0 && r.j.p === null && r.j.c === null, 'a new point starts free; the price can be removed');
const Dj = await post('/q/join', { id: ID, nick: 'Can' }); const dm = Dj.j.m;
await act(am, ak, 'used', { i: 1 }); await act(am, ak, 'used', { i: 2 });
await post('/q/act', { id: ID, m: dm, k: Dj.j.k, a: 'queue' }); pushed.length = 0;
r = await adminCall('free', { i: 0 });
ok(r.j.u[0][1] === 0 && r.j.next && r.j.next[0] === dm && r.j.next[2] === 0, 'the admin frees a point someone forgot');
r = await adminCall('kick', { m: dm });
ok(!r.j.r.some(x => x[0] === dm) && r.j.q.length === 0, 'the admin removes a resident');
ok((await adminCall('kick', { m: dm })).s === 404, 'a resident who is not there');
ok((await adminCall('shout')).s === 400, 'an unknown admin action is 400');

// Whose turn it is: with n points free, the first n in the queue; each is told once, when their turn comes
{
  const S = await post('/q/new', { n: 'Çınar Apartmanı', u: [11, 22], nick: 'Ece' }), sid = S.j.id, P = { e: [S.j.m, S.j.k] };
  for (const [x, nick] of [['f', 'Fatih'], ['g', 'Gül'], ['h', 'Hasan'], ['i', 'Işıl']]) { const j = (await post('/q/join', { id: sid, nick })).j; P[x] = [j.m, j.k]; }
  const go = async (x, a, y = {}) => { pushed.length = 0; const o = (await post('/q/act', { id: sid, m: P[x][0], k: P[x][1], a, ...y })).j; await Promise.all(waits); return { ...o, to: pushed.map(z => Object.keys(P).find(k => z.b.b === 'sq_' + sid + '_' + P[k][0]) + z.b.u).join() }; };
  let o = await go('f', 'queue'); ok(o.to === '' && !o.next, 'joining the queue while a point is free alerts nobody: it is on the screen');
  o = await go('g', 'queue'); ok(o.to === '', 'two free, two waiting');
  o = await go('h', 'queue'); ok(o.to === '', 'a third waits for the next one');
  o = await go('f', 'unqueue'); ok(o.to === 'h1' && o.next[1] === 'Hasan' && o.next[2] === 0, 'when someone whose turn it is leaves the queue, the one after them is told');
  o = await go('g', 'plug', { i: 0, e: 60 }); ok(o.to === '' && o.q.length === 1, 'plugging in takes both the place and the point');
  o = await go('i', 'plug', { i: 1, e: 30 }); ok(o.to === '' && o.q.length === 1, 'someone who does not wait can plug in as well');
  o = await go('i', 'unplug', { i: 1 }); ok(o.to === 'h2' && o.next[2] === 1, 'then the one who waited is told again, with the point that came free');
  o = await go('g', 'unplug', { i: 0 }); ok(o.to === '' && !o.next, 'and not a third time for another free point');
  o = await go('h', 'plug', { i: 1, e: 60 }); o = await go('g', 'plug', { i: 0, e: 60 }); o = await go('f', 'queue'); o = await go('i', 'queue');
  o = await go('g', 'leave'); ok(o.to === 'f1' && o.u[0][1] === 0, 'a resident who leaves the page frees their point and the next is told');
  o = await go('f', 'plug', { i: 0, e: 15 }); ok((await go('i', 'free', { i: 0 })).e === 'notyours', 'before its expected end only who is plugged in frees a point');
  NOW += 15 * 60000; o = await go('e', 'free', { i: 0 }); ok(o.u[0][1] === 0 && o.to === 'i1' && o.next[1] === 'Işıl', 'after it any resident can, and the next is told');
  o = await go('i', 'plug', { i: 0, e: 600 }); o = await go('i', 'free', { i: 0 }); ok(o.u[0][1] === 0, 'your own at any time');
  // both points end by themselves 12 hours after their end: whoever opens the page then sees it, and those who wait are told
  await go('h', 'unplug', { i: 1 }); await go('h', 'plug', { i: 1, e: 10 }); await go('i', 'plug', { i: 0, e: 10 }); NOW += 700 * 60000; await go('e', 'queue'); await go('f', 'queue'); NOW += 31 * 60000; pushed.length = 0;
  const g = (await get(sid)).j; await Promise.all(waits); ok(g.u.every(u => u[1] === 0) && pushed.map(z => z.b.u).join() === '1,2' && pushed[0].b.b.endsWith(P.e[0]) && pushed[1].b.b.endsWith(P.f[0]), 'two points at once: the first two are told, each about their own point');
  pushed.length = 0; await get(sid); await Promise.all(waits); ok(pushed.length === 0, 'once');
  await go('e', 'unqueue'); await go('f', 'unqueue'); await go('i', 'plug', { i: 0, e: 60 }); await go('h', 'plug', { i: 1, e: 60 }); await go('e', 'queue'); pushed.length = 0;
  o = (await post('/q/admin', { id: sid, ak: S.j.ak, a: 'kick', m: P.i[0] })).j; await Promise.all(waits); ok(o.next[1] === 'Ece' && pushed.length === 1, 'removing a resident who is plugged in tells the next as well');
  await go('f', 'plug', { i: 0, e: 60 }); pushed.length = 0;
  o = (await post('/q/admin', { id: sid, ak: S.j.ak, a: 'edit', n: 'Çınar Apartmanı', u: [11, 22, 22] })).j; await Promise.all(waits); ok(o.next[2] === 2 && pushed.length === 1 && pushed[0].b.u === 3, 'and so does a new point');
}

// A report to Evpark
ok((await post('/q/report', { id: ID, why: 'abuse' })).s === 204, 'report a page');
ok((await post('/q/report', { id: ID, why: 'boring' })).s === 400, 'only the listed reasons');
ok(db.prepare('SELECT COUNT(*) AS n FROM flags WHERE id = ?').get(ID).n === 1, 'the report is kept');

// Deleting
ok((await adminCall('del')).s === 204 && (await get(ID)).s === 404, 'the admin deletes the page');
ok((await act(am, ak, 'queue')).s === 404, 'and its residents find nothing');

// Limits
rlOk = false; ok((await get(P0.j.id)).s === 429 && (await post('/q/join', { id: P0.j.id, nick: 'Ali' })).s === 429, 'the rate limit per address'); rlOk = true;
const ins = db.prepare('INSERT INTO sites (id, doc, ak, made, seen, v) VALUES (?, ?, ?, ?, ?, 1)');
for (let i = 0; i < 200; i++) ins.run('T' + String(i).padStart(6, '0'), '{}', 'x', min(), min());
ok((await post('/q/new', { n: 'Yeni Site', u: [11], nick: 'Ali' })).s === 429, 'at most 200 new pages an hour from everyone');
NOW += 61 * 60000;
ok((await post('/q/new', { n: 'Yeni Site', u: [11], nick: 'Ali' })).s === 200, 'then new pages again');

// The daily clean-up
db.prepare('INSERT INTO flags (id, why, t) VALUES (?, ?, ?)').run('OLDFLAG', 'spam', min() - 401 * 1440);
NOW += 91 * 1440 * 60000;
const keep = await post('/q/new', { n: 'Taze Site', u: [7.4], nick: 'Ali' });
await W.scheduled({}, env);
ok(db.prepare('SELECT COUNT(*) AS n FROM sites').get().n === 1 && (await get(keep.j.id)).s === 200, 'pages unused for 90 days are deleted, a new one stays');
ok(db.prepare("SELECT COUNT(*) AS n FROM flags WHERE id = 'OLDFLAG'").get().n === 0, 'reports older than 400 days are deleted');

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);

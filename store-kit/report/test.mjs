// Local test of the Evpark station report Worker (node --no-warnings store-kit/report/test.mjs, Node 22+, no packages):
// D1 on node:sqlite, a fake rate limit and a fake PUSH service binding.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const W = (await import(new URL('./worker.js', import.meta.url))).default;
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
class Stmt { constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...a) { return new Stmt(this.sql, a); }
  async all() { return { results: db.prepare(this.sql).all(...this.args), success: true, meta: {} }; }
  async run() { const r = db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes) } }; } }
const DB = { prepare: sql => new Stmt(sql) };
let rlOk = true, pushFail = false;
const pushCalls = [], pending = [];
const PUSH = { fetch: async (u, o) => { pushCalls.push({ u: String(u), m: o.method, b: JSON.parse(o.body) }); if (pushFail) throw new Error('down'); return new Response(null, { status: 204 }); } };
const env = { DB, RL: { limit: async () => ({ success: rlOk }) }, PUSH };
const ctx = { waitUntil: p => { pending.push(p); } };
let clock = Date.parse('2026-12-21T12:00:00Z');
const realNow = Date.now; Date.now = () => clock;
async function call(method, path, body, e = env) {
  const r = await W.fetch(new Request('https://evpark-report.vardan.systems' + path, { method, headers: { 'CF-Connecting-IP': '1.2.3.4' }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), e, ctx);
  while (pending.length) await pending.shift();
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (x) {}
  return { st: r.status, j, h: Object.fromEntries(r.headers) };
}
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 300)); } };
const K = '41.0123,28.9876', K2 = '52.3700,4.8900';

// Routing and checks
ok((await call('GET', '/nope')).st === 404, '404');
ok((await call('PUT', '/r', '{}')).st === 405, 'method');
ok((await call('GET', '/r?c=TR')).st === 400, 'bad country');
ok((await call('POST', '/r', { c: 'tr', k: '41.01,28.98', s: 'ok' })).st === 400, 'place needs 4 decimals');
ok((await call('POST', '/r', { c: 'tr', k: K, s: 'fire' })).st === 400, 'bad kind');
ok((await call('POST', '/r', 'x'.repeat(201))).st === 413, 'too long');
ok((await call('POST', '/r', '{bad')).st === 400, 'bad json');
rlOk = false; ok((await call('POST', '/r', { c: 'tr', k: K, s: 'ok' })).st === 429, 'rate limit'); rlOk = true;
ok(pushCalls.length === 0, 'nothing sent for refused reports');

// Reports and the summary
let r = await call('POST', '/r', { c: 'tr', k: K, s: 'ok' });
ok(r.st === 204 && r.h['access-control-allow-origin'] === '*', 'report saved');
ok((await call('POST', '/r', { c: 'tr', k: K, s: 'ok' })).st === 204 && db.prepare('SELECT COUNT(*) AS n FROM reports').get().n === 1, 'same minute counts once');
ok(pushCalls.length === 0, '"working" sends no alert');
r = await call('POST', '/r', { c: 'tr', k: K, s: 'broken' });
ok(r.st === 204 && pushCalls.length === 1 && pushCalls[0].u === 'https://push.internal/st' && pushCalls[0].m === 'POST' && JSON.stringify(pushCalls[0].b) === JSON.stringify({ c: 'tr', k: K, s: 'broken' }), '"out of order" goes to the push Worker', pushCalls);
await call('POST', '/r', { c: 'tr', k: K, s: 'queue' });
ok(pushCalls.length === 2 && pushCalls[1].b.s === 'queue', '"queue" goes to the push Worker');
await call('POST', '/r', { c: 'tr', k: K, s: 'price' }); await call('POST', '/r', { c: 'tr', k: K2, s: 'cam' });
ok(pushCalls.length === 2, 'price and camera reports send no alert');
pushFail = true;
ok((await call('POST', '/r', { c: 'nl', k: K2, s: 'broken' })).st === 204 && pushCalls.length === 3, 'push Worker down: report still saved');
pushFail = false;
ok((await call('POST', '/r', { c: 'nl', k: K2, s: 'queue' }, { DB })).st === 204 && pushCalls.length === 3, 'without the binding nothing is sent');
r = await call('GET', '/r?c=tr');
ok(r.st === 200 && r.j.s.length === 4 && r.j.s.every(x => x[0] === K) && r.j.cam.length === 0 && /max-age=60/.test(r.h['cache-control']), 'summary', r.j);
clock += 60000; await call('POST', '/r', { c: 'tr', k: K2, s: 'cam' });
r = await call('GET', '/r?c=tr'); ok(r.j.cam.length === 1 && r.j.cam[0][0] === 52.37 && r.j.cam[0][2] === 2, 'camera shows after two reports', r.j.cam);
clock += 1441 * 60000; r = await call('GET', '/r?c=tr'); ok(r.j.s.length === 0 && r.j.cam.length === 1, 'station reports last 24 hours, cameras longer');
// Daily clean-up
clock += 30 * 1440 * 60000; await W.scheduled({}, env);
ok(db.prepare('SELECT COUNT(*) AS n FROM reports').get().n === 0, 'rows older than 30 days deleted');
ok(db.prepare('PRAGMA table_info(reports)').all().map(c => c.name).join() === 'c,k,s,t', 'no ID, device or address column');

Date.now = realNow;
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

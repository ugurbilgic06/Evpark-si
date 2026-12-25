// Yalnız yerelde: sunucu incelemesinde bulunan kusurların denemesi. node --no-warnings store-kit/guvenlik-test.mjs [başka store-kit klasörü]
// Eski kodda kalır, yamalı kodda geçer. Canlı sunucuya istek gitmez: D1 node:sqlite üstünde, dış adresler sahte.
import { DatabaseSync } from 'node:sqlite'; import { readFileSync } from 'node:fs'; import { resolve } from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const DIR = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('.', import.meta.url)), load = async n => (await import(pathToFileURL(resolve(DIR, n, 'worker.js')))).default;
let ok = 0, bad = 0; const is = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'geçti  ' : 'KALDI  ') + n + (x === '' ? '' : '  (' + x + ')')); };
let q = 0, plans = [];
const d1 = name => { const db = new DatabaseSync(':memory:'); db.exec(readFileSync(resolve(DIR, name, 'schema.sql'), 'utf8'));
  class S { constructor(sql, a = []) { this.sql = sql; this.a = a; } bind(...a) { return new S(this.sql, a); }
    async all() { q++; plans.push(db.prepare('EXPLAIN QUERY PLAN ' + this.sql).all(...this.a).map(x => x.detail).join('; ')); return { results: db.prepare(this.sql).all(...this.a) }; }
    async first(c) { q++; const r = db.prepare(this.sql).get(...this.a); return r === undefined ? null : c ? r[c] : r; } async run() { q++; return { meta: { changes: Number(db.prepare(this.sql).run(...this.a).changes) } }; } }
  return { db, DB: { prepare: s => new S(s), batch: async l => { const o = []; for (const s of l) o.push(await s.run()); return o; } } }; };
const wait = [], ctx = { waitUntil: p => wait.push(p) }, done = async () => { while (wait.length) await wait.shift(); };
// Cloudflare'in adres başına sınırı gibi: anahtar başına dakikada n istek
const limit = n => { const m = new Map(); return { limit: async ({ key }) => { const c = (m.get(key) || 0) + 1; m.set(key, c); return { success: c <= n }; } }; };
const post = (W, env, url, body, ip = '1.2.3.4', head = {}) => W.fetch(new Request(url, { method: 'POST', headers: { 'CF-Connecting-IP': ip, ...head }, body: JSON.stringify(body) }), env, ctx);
let NOW = Date.UTC(2026, 11, 25, 15, 0, 0); Date.now = () => NOW;
const store = new Map(); globalThis.caches = { default: { match: async r => { const c = store.get(r.url); return c && c.until > NOW ? c.res.clone() : undefined; }, put: async (r, res) => { store.set(r.url, { res, until: NOW + 60000 }); } } };

// ---------- push: soğuk gece uyarısı ----------
{ const W = await load('push'), { db, DB } = d1('push'), asked = []; let alive = () => true;
  const WX = { fetch: async u => { const p = new URL(u).searchParams, la = +p.get('la'), lo = +p.get('lo'); asked.push(la + ',' + lo); if (Math.abs(la) > 90 || Math.abs(lo) > 180 || !alive(la, lo)) return new Response(null, { status: 502 });
    const t0 = Math.floor(NOW / 3600000) * 3600; return Response.json({ z: Math.round(lo / 15), h: Array.from({ length: 60 }, (_, i) => [t0 + i * 3600, 5, 0, 0, 0, 0]) }); } }, env = { DB, WX };
  const bogus = Array.from({ length: 24 }, (_, i) => ['cold_' + (91 + i / 10).toFixed(1) + '_' + (30).toFixed(1), 'tr']); let st = [];
  for (let i = 0; i < 24; i += 12) st.push((await post(W, env, 'https://evpark-push.vardan.systems/sub', { s: bogus.slice(i, i + 12) })).status);
  is('push: dünyada olmayan yer kabul edilmiyor', st.every(x => x === 400), st.join());
  const day = Math.floor(NOW / 864e5), add = db.prepare('INSERT OR IGNORE INTO subs VALUES (?, ?, ?)'); db.exec('DELETE FROM subs');
  // 12 yerin tahmini hiç gelmiyor (adı alfabede önde), Ankara'nınki geliyor
  for (let i = 0; i < 12; i++) add.run('cold_10.' + (i % 10) + '_3' + (i > 9 ? '1' : '0') + '.0', 'tr', day); add.run('cold_39.9_32.9', 'tr', day); alive = la => la > 11;
  const run = async () => { await W.scheduled({ scheduledTime: NOW }, env, ctx); await done(); };
  await run(); NOW += 600000; await run(); is('push: tahmini gelmeyen 12 yer gerçek yeri engellemiyor', asked.includes('39.9,32.9'), asked.length + ' soru');
  db.exec('DELETE FROM subs; DELETE FROM sent'); db.exec('BEGIN'); for (let i = 0; i < 40000; i++) add.run('cold_' + (-80 + i % 1600 / 10).toFixed(1) + '_' + (-170 + Math.floor(i / 1600) * 13 + .1).toFixed(1), 'tr', day); for (let i = 0; i < 5000; i++) add.run('st_' + i.toString(16).padStart(16, '0'), 'tr', day); db.exec('COMMIT');
  let most = 0; const env2 = { WX, DB: { batch: DB.batch, prepare: s => { const p = DB.prepare(s); return { bind: (...a) => { const b = p.bind(...a), all = b.all.bind(b); b.all = async () => { const r = await all(); most = Math.max(most, r.results.length); return r; }; return b; } }; } } };
  plans = []; await W.scheduled({ scheduledTime: NOW }, env2, ctx); await done(); is('push: 40.000 yerin hepsi belleğe alınmıyor', most > 0 && most <= 12, most + ' satır'); is('push: istasyon satırları taranmıyor', /SEARCH s/.test(plans[0] || ''), plans[0]);
  const env3 = { DB, RL: limit(5) }; let no = 0; for (let i = 0; i < 40; i++) if ((await post(W, env3, 'https://evpark-push.vardan.systems/sub', { s: [['cm_' + (i + 1), 'tr']] }, '2001:db8:1:2:' + i.toString(16) + '::1')).status === 429) no++;
  is('push: aynı IPv6 bloğundan gelen tek sınırda sayılıyor', no === 35, no + ' / 40 reddedildi'); }
// ---------- report ----------
{ const W = await load('report'), { db, DB } = d1('report'), env = { DB }, U = 'https://evpark-report.vardan.systems/r', get = c => W.fetch(new Request(U + '?c=' + c), env, ctx), min = Math.floor(NOW / 60000);
  const add = db.prepare('INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)'); db.exec('BEGIN'); for (let i = 0; i < 30000; i++) add.run('tr', (36 + i / 10000).toFixed(4) + ',30.0000', 'broken', min - i % 1000); db.exec('COMMIT');
  q = 0; for (let i = 0; i < 20; i++) { await get('tr'); await done(); } is('report: 20 okuma veritabanını 20 kez okutmuyor', q <= 2, q + ' sorgu'); NOW += 61000;
  const body = await (await get('tr')).text(); await done(); is('report: yanıtın bir üst sınırı var', JSON.parse(body).s.length <= 5000, JSON.parse(body).s.length + ' satır, ' + Math.round(body.length / 1024) + ' KB');
  is('report: dünyada olmayan yer ve ülke', (await post(W, env, U, { c: 'tr', k: '99.0000,999.0000', s: 'ok' })).status === 400 && (await post(W, env, U, { c: 'zz', k: '41.0000,29.0000', s: 'ok' })).status === 400);
  plans = []; NOW += 61000; await get('tr'); is('report: kameralar ayrı dizinden', /reports_cst/.test(plans[1] || ''), plans[1]); }
{ const W = await load('report'), { db, DB } = d1('report'), env = { DB }, min = Math.floor(NOW / 60000), add = db.prepare('INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)'); store.clear(); db.exec('BEGIN'); for (const t of [60, 50]) add.run('tr', '41.0000,29.0000', 'broken', min - t); for (let i = 0; i < 6000; i++) add.run('tr', (36 + i / 10000).toFixed(4) + ',30.0000', 'broken', min); db.exec('COMMIT');
  const s = JSON.parse(await (await W.fetch(new Request('https://evpark-report.vardan.systems/r?c=tr'), env, ctx)).text()).s; await done(); is('report: 6.000 tekil uydurma kayıt, iki kişinin bildirdiği arızayı gizlemiyor', s.length <= 5000 && s.some(r => r[0] === '41.0000,29.0000'), s.length + ' satır'); }
// ---------- counter ----------
{ const W = await load('counter'), { db, DB } = d1('counter'), env = { DB, RL: limit(30) }; for (let i = 0; i < 500; i++) await post(W, env, 'https://evpark-count.vardan.systems/c', { e: 'open', p: 'ios', r: 'TR' });
  const n = db.prepare('SELECT SUM(n) AS n FROM counts').get().n; is('counter: tek adres sayacı şişiremiyor', n <= 30, n + ' sayıldı'); }
// ---------- weather ----------
{ const W = await load('weather'); store.clear(); let up = 0; const real = globalThis.fetch; globalThis.fetch = async () => { up++; const t = Math.floor(NOW / 3600000) * 3600000; return Response.json({ properties: { meta: {}, timeseries: Array.from({ length: 70 }, (_, i) => ({ time: new Date(t + i * 3600000).toISOString(), data: { instant: { details: { air_temperature: 5 } }, next_1_hours: { summary: { symbol_code: 'cloudy' }, details: {} } } })) } }); };
  const env = { RL: limit(1000), RLALL: limit(150) }; for (let i = 0; i < 400; i++) { await W.fetch(new Request('https://evpark-wx.vardan.systems/w?la=' + (40 + i / 100) + '&lo=29', { headers: { 'CF-Connecting-IP': '10.0.' + (i >> 8) + '.' + (i & 255) } }), env, ctx); await done(); } globalThis.fetch = real;
  is('weather: hava kurumuna giden istek toplamda sınırlı', up <= 150, up + ' istek'); }
// ---------- queue ----------
{ const W = await load('queue'), { db, DB } = d1('queue'), env = { DB, RL: limit(120), RLNEW: limit(2) }, U = 'https://evpark-queue.vardan.systems', mk = ip => post(W, env, U + '/q/new', { n: 'Site', u: [11], nick: 'A' }, ip);
  for (let i = 0; i < 200; i++) { if (i % 100 === 0) env.RL = limit(120), env.RLNEW = limit(2), NOW += 60000; await mk('6.6.6.6'); } const r = await mk('7.7.7.7'); is('queue: tek adres herkesin saatlik sayfa hakkını bitiremiyor', r.status === 200, 'başka adres: ' + r.status);
  const id = r.status === 200 ? (await r.json()).id : db.prepare('SELECT id FROM sites LIMIT 1').get().id; env.RL = limit(1000); for (let i = 0; i < 200; i++) await post(W, env, U + '/q/report', { id, why: 'spam' }, '8.8.8.8'); const n = db.prepare('SELECT COUNT(*) AS n FROM flags').get().n; is('queue: bir sayfaya günde en çok 20 şikâyet yazılıyor', n <= 20, n); }
console.log(ok + ' geçti, ' + bad + ' kaldı'); process.exit(bad ? 1 : 0);

// Local test of the Evpark counter Worker (node --no-warnings store-kit/counter/test.mjs, Node 22+, no packages):
// the counter, station report and Community databases on node:sqlite, the clock set by hand.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const W = (await import(new URL('./worker.js', import.meta.url))).default;
function d1(schema) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL(schema, import.meta.url), 'utf8'));
  class Stmt { constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...a) { return new Stmt(this.sql, a); }
    async all() { if (D.broken) throw new Error('D1 down'); return { results: db.prepare(this.sql).all(...this.args), success: true, meta: {} }; }
    async run() { const r = db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes) } }; } }
  const D = { prepare: sql => new Stmt(sql), raw: db, broken: false };
  return D;
}
const DB = d1('./schema.sql'), RDB = d1('../report/schema.sql'), CDB = d1('../community/schema.sql');
const realNow = Date.now;
const at = iso => { const ms = Date.parse(iso); Date.now = () => ms; return ms; };
const PANEL = '178.105.28.169';
async function call(method, path, body, ip = '1.2.3.4', env = { DB, RDB }) {
  const headers = {}; if (ip) headers['CF-Connecting-IP'] = ip;
  const r = await W.fetch(new Request('https://evpark-count.vardan.systems' + path, { method, headers, body }), env);
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
  return { st: r.status, j, t, h: Object.fromEntries(r.headers) };
}
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); } };
const post = (e, p, r = 'TR') => call('POST', '/c', JSON.stringify({ e, p, r }));
const min = iso => Math.floor(Date.parse(iso) / 60000);

// Counting: unchanged rules, Turkish days
at('2026-12-21T20:59:00Z');
ok((await post('onb', 'ios')).st === 204, 'count');
ok((await post('nope', 'ios')).st === 400 && (await post('onb', 'web')).st === 400, 'bad action or platform');
ok((await call('POST', '/c', 'x'.repeat(201))).st === 413, 'too long');
ok((await call('GET', '/c')).st === 404, 'GET /c');
ok(DB.raw.prepare("SELECT n FROM counts WHERE day = '2026-12-21' AND event = 'onb'").get().n === 1, '23:59 in Turkey is still the 21st');
at('2026-12-21T21:00:00Z'); await post('onb', 'ios');
ok(DB.raw.prepare("SELECT n FROM counts WHERE day = '2026-12-22' AND event = 'onb'").get().n === 1, '00:00 in Turkey is the 22nd');

// Who gets the summary
ok((await call('GET', '/api/panel-ozet')).st === 404, 'other address gets 404');
ok((await call('GET', '/api/panel-ozet', undefined, null)).st === 404, 'no address gets 404');
ok((await call('GET', '/api/panel-ozet', undefined, '178.105.28.16')).st === 404, 'near address gets 404');
ok((await call('POST', '/api/panel-ozet', '{}', PANEL)).st === 404, 'POST from the panel gets 404');
ok((await call('GET', '/api/panel-ozet/', undefined, PANEL)).st === 404, 'other path from the panel gets 404');
const nf = await call('GET', '/api/panel-ozet'), nf2 = await call('GET', '/nope');
ok(nf.t === nf2.t && nf.st === nf2.st, 'same 404 as an unknown path');

// Data: tests before the start, a day with activity, a quiet day, Turkish day edges
DB.raw.exec("INSERT INTO counts VALUES ('2026-12-20', 'onb', 'ios', 'TR', 125), ('2026-12-20', 'route', 'ios', 'TR', 34)");
DB.raw.exec("INSERT INTO counts VALUES ('2026-12-23', 'route', 'ios', 'TR', 3), ('2026-12-23', 'route', 'android', 'DE', 2), ('2026-12-23', 'route', 'android', 'TR', 1), ('2026-12-23', 'nav', 'android', 'NL', 4), ('2026-12-23', 'plus', 'ios', 'TR', 2), ('2026-12-23', 'loc', 'ios', 'XX', 5), ('2026-12-23', 'onb', 'android', 'TR', 7)");
const rep = (iso, s, c = 'tr', k = '41.0000,29.0000') => RDB.raw.prepare('INSERT INTO reports (c, k, s, t) VALUES (?, ?, ?, ?)').run(c, k, s, min(iso));
rep('2026-12-23T08:00:00Z', 'broken'); rep('2026-12-23T08:01:00Z', 'ok'); rep('2026-12-23T09:00:00Z', 'cam'); rep('2026-12-23T20:59:00Z', 'queue');
rep('2026-12-23T21:00:00Z', 'cam'); rep('2026-12-20T10:00:00Z', 'price');
at('2026-12-24T12:00:00Z');
let r = await call('GET', '/api/panel-ozet', undefined, PANEL);
ok(r.st === 200 && /application\/json/.test(r.h['content-type']) && r.h['cache-control'] === 'no-store', 'panel gets JSON, not cached', r);
let j = r.j;
ok(j.v === 2 && j.olcum_bas === '2026-12-21' && j.ekip_dahil === true && j.olcum_ts === Math.floor(Date.now() / 1000), 'head', j && { v: j.v, b: j.olcum_bas, e: j.ekip_dahil, ts: j.olcum_ts });
ok(j.gunler.map(g => g.gun).join() === '2026-12-21,2026-12-22,2026-12-23,2026-12-24', 'days from the start to today, oldest first', j.gunler.map(g => g.gun));
const g = Object.fromEntries(j.gunler.map(x => [x.gun, x]));
ok(g['2026-12-21'].yeni.ios === 1 && g['2026-12-22'].yeni.ios === 1 && g['2026-12-23'].yeni.android === 7 && g['2026-12-23'].yeni.ios === 0, 'new users per platform', g['2026-12-23'].yeni);
ok(j.gunler.every(x => x.aktif === null && !('web' in x.yeni) && !('kayit' in x)), 'no opening counted yet: active unmeasured, no web, no sign-ups');
const k = g['2026-12-23'].kullanim;
ok(k.rota.adet === 6 && k.navigasyon.adet === 4 && k.plus_ekrani.adet === 2 && k.konum_izni.adet === 5, 'app actions summed over platforms and regions', k);
ok(k.istasyon_bildirimi.adet === 3 && k.kamera_bildirimi.adet === 1, 'reports by Turkish day, cameras apart', k);
ok(g['2026-12-24'].kullanim.kamera_bildirimi.adet === 1 && g['2026-12-24'].kullanim.istasyon_bildirimi.adet === 0, 'report at 00:00 Turkey goes to the next day');
ok(g['2026-12-22'].kullanim.rota.adet === 0 && g['2026-12-22'].kullanim.istasyon_bildirimi.adet === 0, 'quiet day is a measured zero');
ok(!('rota' in g['2026-12-21'].kullanim) || g['2026-12-21'].kullanim.rota.adet === 0, 'tests before the start stay out');
ok(Object.values(k).every(v => v && !('kisi' in v) && !('dakika' in v)), 'unmeasured people and minutes are left out');
ok(!('yorum' in k) && !('yorum' in j.adlar), 'no Community without its binding');
ok(JSON.stringify(Object.keys(j.adlar)) === JSON.stringify(['rota', 'navigasyon', 'plus_ekrani', 'konum_izni', 'istasyon_bildirimi', 'kamera_bildirimi']), 'names for each section', j.adlar);
const keysOk = o => Object.keys(o.adlar).length <= 12 && Object.entries(o.adlar).every(([a, b]) => /^[a-z0-9_]{2,30}$/.test(a) && typeof b === 'string' && b.length <= 30)
  && o.gunler.every(x => Object.keys(x.kullanim).every(a => a in o.adlar));
ok(keysOk(j), 'section keys and names within limits');
const leaves = (o, out = []) => { if (o && typeof o === 'object') for (const v of Object.values(o)) leaves(v, out); else out.push(o); return out; };
const strs = o => leaves(o).filter(v => typeof v === 'string');
ok(strs({ ...j, adlar: null }).every(s => /^\d{4}-\d{2}-\d{2}$/.test(s)), 'only dates and numbers outside the names', strs({ ...j, adlar: null }).filter(s => !/^\d{4}-\d{2}-\d{2}$/.test(s)));

// Daily openings: unmeasured before a platform's first one, then a number every day, zero included
at('2026-12-22T09:00:00Z'); ok((await post('open', 'ios')).st === 204 && (await post('open', 'ios', 'DE')).st === 204, 'an opening counts');
at('2026-12-23T21:30:00Z'); await post('open', 'android');
DB.raw.exec("INSERT INTO counts VALUES ('2026-12-20', 'open', 'android', 'TR', 9)");
at('2026-12-24T12:00:00Z');
r = await call('GET', '/api/panel-ozet', undefined, PANEL);
const ac = Object.fromEntries(r.j.gunler.map(x => [x.gun, x.aktif]));
ok(JSON.stringify(ac) === JSON.stringify({ '2026-12-21': null, '2026-12-22': { ios: 2 }, '2026-12-23': { ios: 0 }, '2026-12-24': { ios: 0, android: 1 } }), 'active phones per day and platform, tests before the start left out', ac);
ok(!('open' in r.j.gunler[1].kullanim) && !('open' in r.j.adlar) && r.j.gunler[1].yeni.ios === 1, 'openings are not an action, new users unchanged', r.j.gunler[1]);
DB.raw.exec("DELETE FROM counts WHERE event = 'open' AND day < '2026-12-21'");

// Community, once bound
const CU = (id, iso) => CDB.raw.prepare('INSERT INTO users (id, pid, t) VALUES (?, ?, ?)').run(id, 'p' + id, min(iso));
const CC = (u, iso, s = 'ok') => CDB.raw.prepare('INSERT INTO comments (i, l, u, x, s, t) VALUES (?, ?, ?, ?, ?, ?)').run('a1b2c3d4e5f60718', 'tr', u, 'Yorum', s, min(iso));
const CR = (d, iso) => CDB.raw.prepare('INSERT INTO reactions (i, d, r, t) VALUES (?, ?, ?, ?)').run('a1b2c3d4e5f60718', d, 1, min(iso));
CU('a:1', '2026-12-23T07:00:00Z'); CU('g:2', '2026-12-23T22:00:00Z');
CC('a:1', '2026-12-23T07:05:00Z'); CC('a:1', '2026-12-23T07:06:00Z', 'held'); CC('g:2', '2026-12-23T10:00:00Z'); CC('', '2026-12-23T11:00:00Z', 'del');
CR('d1', '2026-12-23T12:00:00Z'); CR('d2', '2026-12-23T20:59:00Z'); CR('d3', '2026-12-23T21:00:00Z');
r = await call('GET', '/api/panel-ozet', undefined, PANEL, { DB, RDB, CDB }); j = r.j;
const g2 = Object.fromEntries(j.gunler.map(x => [x.gun, x.kullanim]));
ok(g2['2026-12-23'].yorum.adet === 4 && g2['2026-12-23'].yorum.kisi === 2, 'comments and commenters per day', g2['2026-12-23'].yorum);
ok(g2['2026-12-23'].tepki.adet === 2 && g2['2026-12-24'].tepki.adet === 1, 'reactions by Turkish day', [g2['2026-12-23'].tepki, g2['2026-12-24'].tepki, CDB.raw.prepare('SELECT * FROM reactions').all()]);
ok(g2['2026-12-23'].topluluk_hesap.adet === 1 && g2['2026-12-24'].topluluk_hesap.adet === 1 && g2['2026-12-22'].topluluk_hesap.adet === 0, 'new accounts by Turkish day');
ok(j.adlar.yorum === 'Topluluk yorumu' && keysOk(j) && Object.keys(j.adlar).length === 9, 'Community names', j.adlar);
ok(strs({ ...j, adlar: null }).every(s => /^\d{4}-\d{2}-\d{2}$/.test(s)), 'still no text from the Community');
ok(!r.t.includes('a:1') && !r.t.includes('Yorum') && !r.t.includes('41.0000'), 'no IDs, text or places');

// 35-day window and the 30-day report limit
at('2027-01-30T12:00:00Z');
r = await call('GET', '/api/panel-ozet', undefined, PANEL); j = r.j;
ok(j.gunler.every(x => x.aktif && x.aktif.ios === 0 && x.aktif.android === 0), 'the first opening is older than the window: still measured', j.gunler[0].aktif);
ok(j.gunler.length === 35 && j.gunler[0].gun === '2026-12-27' && j.gunler[34].gun === '2027-01-30', 'last 35 days', [j.gunler.length, j.gunler[0].gun, j.gunler.at(-1).gun]);
const g3 = Object.fromEntries(j.gunler.map(x => [x.gun, x.kullanim]));
ok(g3['2026-12-31'].istasyon_bildirimi === null && g3['2027-01-01'].istasyon_bildirimi.adet === 0 && g3['2027-01-01'].kamera_bildirimi.adet === 0, 'days past the report limit are unmeasured', [g3['2026-12-31'], g3['2027-01-01']]);
ok(g3['2026-12-31'].rota.adet === 0, 'app counts keep their days');
at('2027-01-30T22:30:00Z');
r = await call('GET', '/api/panel-ozet', undefined, PANEL);
ok(r.j.gunler.at(-1).gun === '2027-01-31' && r.j.gunler[0].gun === '2026-12-28', 'today is the Turkish day');

// A source that fails
RDB.broken = true;
r = await call('GET', '/api/panel-ozet', undefined, PANEL);
ok(r.st === 503 && r.h['cache-control'] === 'no-store', 'report database down: 503, panel keeps its numbers');
RDB.broken = false; DB.broken = true;
ok((await call('GET', '/api/panel-ozet', undefined, PANEL)).st === 503, 'counter database down: 503');
DB.broken = false;
ok((await call('GET', '/api/panel-ozet', undefined, PANEL, { DB })).st === 200, 'counter alone works');

// Who counted (outside, team, robot) for every action, and the steps behind ADIM_SAY
const DB2 = d1('./schema.sql'), ON = { DB: DB2, ADIM_SAY: '1' }, OFF = { DB: DB2 };
DB2.raw.exec("INSERT INTO panel_ekip VALUES ('10.1.0.0/16', 'ofis'), ('2a02:abcd:12:3400::/56', 'ev')");
const WHO = { dis: ['9.9.9.9', 1], ekip: ['10.1.2.3', 1], ekip6: ['2a02:abcd:12:34ff::7', 1], robot: ['8.8.8.8', 15169] };
const send = async (env, who, e, p, r = 'TR') => { const req = new Request('https://evpark-count.vardan.systems/c', { method: 'POST', body: JSON.stringify({ e, p, r }), headers: { 'CF-Connecting-IP': WHO[who][0] } });
  Object.defineProperty(req, 'cf', { value: { asn: WHO[who][1] } }); return (await W.fetch(req, env)).status; };
const rows = t => DB2.raw.prepare('SELECT * FROM ' + t).all().map(x => ({ ...x }));
const sum = async (env = ON) => (await call('GET', '/api/panel-ozet', undefined, PANEL, env)).j.gunler.at(-1);
const STEPS = ['karsilama', 'secim', 'konum_ret', 'teklif_kutu', 'teklif_rota', 'teklif_uyari', 'teklif_favori', 'teklif_arabam', 'satin_al', 'vazgec', 'alim_hata', 'onay_bekliyor', 'urun_yok'];
at('2027-02-01T10:00:00Z');
ok((await sum()).adimlar === null, 'nothing counted yet: steps unmeasured');
for (const env of [OFF, { DB: DB2, ADIM_SAY: '0' }, { DB: DB2, ADIM_SAY: '' }]) for (const e of STEPS) ok(await send(env, 'dis', e, 'ios') === 400, 'steps off by default: ' + e);
ok(!rows('counts').length && !rows('panel_adim_ayrim').length, 'nothing written while the steps are off');
const TODAY = ['open', 'onb', 'loc', 'route', 'nav', 'plus'], actions = async env => { for (const e of TODAY) { await send(env, 'dis', e, 'ios'); await send(env, 'ekip', e, 'ios'); await send(env, 'ekip6', e, 'android'); await send(env, 'robot', e, 'android'); }
  await send(env, 'dis', 'route', 'ios'); };
// Off: the six actions count as before, and only openings and new users are split
for (const env of [OFF, { DB: DB2, ADIM_SAY: '0' }, { DB: DB2, ADIM_SAY: 'true' }]) {
  DB2.raw.exec('DELETE FROM counts; DELETE FROM panel_ayrim'); await actions(env);
  const x = await sum(env);
  ok(!rows('panel_adim_ayrim').length && x.adimlar === null, 'no split of the actions while the steps are off', rows('panel_adim_ayrim'));
  ok(x.kullanim.rota.adet === 5 && x.kullanim.plus_ekrani.adet === 4 && x.aktif.ios === 2 && x.yeni.android === 2, 'the actions still count while the steps are off', x);
  ok(JSON.stringify(x.ayrim) === JSON.stringify({ dis: { aktif: { ios: 1, android: 0 }, yeni: { ios: 1, android: 0 } }, biz: { aktif: { ios: 1, android: 1 }, yeni: { ios: 1, android: 1 } }, robot: { aktif: { ios: 0, android: 1 }, yeni: { ios: 0, android: 1 } } }), 'openings and new users are split while the steps are off', x.ayrim);
}
{ const seen = [], D = { prepare: s => { seen.push(s); return DB2.prepare(s); } }; await send({ DB: D }, 'dis', 'route', 'ios');
  ok(seen.length === 1 && /^INSERT INTO counts/.test(seen[0]), 'an action writes one row and looks up no network while the steps are off', seen); }
// On: the same actions with their split
DB2.raw.exec('DELETE FROM counts; DELETE FROM panel_ayrim'); await actions(ON);
let q = await sum();
ok(JSON.stringify(Object.keys(q.adimlar)) === JSON.stringify(['acilis', 'karsilama_bitti', 'rota', 'navigasyon', 'plus_ekrani', 'konum_izni']), 'the six actions counted today, no new step', q.adimlar);
ok(JSON.stringify(q.adimlar.plus_ekrani) === JSON.stringify({ dis: { ios: 1, android: 0 }, biz: { ios: 1, android: 1 }, robot: { ios: 0, android: 1 } }) && q.adimlar.rota.dis.ios === 2, 'outside, team and robot per action and platform', q.adimlar);
ok(q.kullanim.rota.adet === 5 && q.kullanim.plus_ekrani.adet === 4 && q.aktif.ios === 2 && q.ayrim.dis.aktif.ios === 1 && q.ayrim.biz.yeni.android === 1, 'the totals and the split of openings stay as they were', q);
at('2027-02-02T10:00:00Z');
for (const e of STEPS) ok(await send(ON, 'dis', e, 'android', 'DE') === 204, 'step counted when on: ' + e);
await send(ON, 'robot', 'satin_al', 'ios');
ok(await send(ON, 'dis', 'nope', 'ios') === 400 && await send(ON, 'dis', 'satin_al', 'web') === 400, 'unknown steps and platforms still turned away');
q = await sum();
ok(STEPS.every(e => q.adimlar[e].dis.android === 1) && q.adimlar.satin_al.robot.ios === 1 && q.adimlar.rota.dis.ios === 0, 'steps in the summary', q.adimlar);
ok(!('satin_al' in q.kullanim) && Object.keys(q.kullanim).length === 4, 'steps stay out of the usage sections', q.kullanim);
ok((await call('GET', '/api/panel-ozet', undefined, PANEL, ON)).j.gunler.at(-2).adimlar.satin_al === undefined, 'the day before the steps were on has no zero for them');
at('2027-02-03T10:00:00Z'); await actions(OFF); q = await sum(OFF);
ok(q.adimlar === null && q.kullanim.rota.adet === 5 && q.ayrim.dis.aktif.ios === 1, 'turned off again: that day is unmeasured, not zero', q);
ok((await call('GET', '/api/panel-ozet', undefined, PANEL, OFF)).j.gunler.at(-2).adimlar.satin_al.dis.android === 1, 'and the days before it keep their numbers');
at('2027-02-02T10:00:00Z');
ok(rows('counts').filter(x => STEPS.includes(x.event)).every(x => x.region === 'XX'), 'a step keeps no region');
ok(!/9\.9\.9|10\.1\.2|8\.8\.8|34ff/.test(JSON.stringify([rows('counts'), rows('panel_adim_ayrim'), rows('panel_ayrim')])), 'no address is stored');
DB2.raw.exec('DROP TABLE panel_adim_ayrim');
ok(await send(ON, 'dis', 'route', 'ios') === 204 && await send(ON, 'dis', 'vazgec', 'ios') === 204 && (await sum()).kullanim.rota.adet === 1, 'counts go on without the new table');
ok((await sum()).adimlar === null, 'and the summary leaves the steps unmeasured');

Date.now = realNow;
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

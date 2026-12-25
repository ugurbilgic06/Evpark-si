// Branch only: what fetch-stations.mjs leaves out or puts right: places in another country, stations reported twice, powers no plug has.
// node store-kit/probe/clean.mjs [other fetch-stations.mjs]
import { readFileSync, existsSync } from 'node:fs';
const src = readFileSync(process.argv[2] || '.github/scripts/fetch-stations.mjs', 'utf8').replace(/^import .*$/gm, '').replace(/\nmain\(\);\s*$/, '\n');
const load = (answer = () => '') => new Function('writeFileSync', 'readFileSync', 'mkdirSync', 'existsSync', 'https', 'process', 'fetch', 'console', src + '\nreturn { atHome, oneSite, twice, sameEvse, plugsUs, pack, osmRow, fr, nrel };')(() => {}, readFileSync, () => {}, existsSync, {}, { env: {}, argv: [] },
  async u => { const b = Buffer.from(answer(String(u))); return { ok: true, status: 200, text: async () => b.toString('utf8'), json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; }, { ...console, log() {} });
const M = load(); let ok = 0, bad = 0; const is = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('FAIL', n, JSON.stringify(a), 'expected', JSON.stringify(b)); } };

// ---------- The country ----------
const home = (lang, ...places) => { const pad = Array.from({ length: 200 }, (_, i) => [...{ pl: [52, 19], ar: [24.4, 54.6], fr: [47, 2.5], it: [43, 12], nl: [52.1, 5.5], us: [39, -98], de: [51, 10], en: [52.5, -1.5], at: [47.5, 14.5] }[lang], 22, 1, 0, 'middle']);
  return M.atHome(lang, { ops: [''], s: [...places.map(([n, la, lo]) => [la, lo, 22, 1, 0, n]), ...pad] }).s.map(r => r[5]).filter(n => n !== 'middle'); };
is('Zittau is Germany\'s', home('pl', ['Zittau', 50.89311, 14.80668], ['Zgorzelec', 51.1522, 15.0085], ['Warszawa', 52.23, 21.01]), ['Zgorzelec', 'Warszawa']);
is('Czechia has no file: its places by the border stay', home('pl', ['Karviná', 49.85387, 18.53022], ['Praha', 50.08, 14.43]), ['Karviná']);
is('Doha is not in the Emirates', home('ar', ['Doha', 25.11677, 51.51394], ['Abu Dhabi', 24.45, 54.38], ['Dubai Palm', 25.13, 55.12]), ['Abu Dhabi', 'Dubai Palm']);
is('France and its overseas parts', home('fr', ['Jesi', 43.52671, 13.25772], ['Eupen', 50.63913, 6.01777], ['Nouméa', -22.2461, 166.462], ['Saint-Joseph', -21.37986, 55.62846], ['Ajaccio', 41.92, 8.73], ['Ouessant', 48.46, -5.09]), ['Nouméa', 'Saint-Joseph', 'Ajaccio', 'Ouessant']);
is('San Marino stays with Italy, the Brenner goes to Austria', home('it', ['San Marino', 43.93823, 12.44435], ['Gries', 47.01436, 11.50595], ['Lampedusa', 35.5, 12.6]), ['San Marino', 'Lampedusa']);
is('up to 300 m over the line stays', home('de', ['Aachen, Forum', 50.8303, 6.019], ['Köln written into the Netherlands', 50.98463, 5.85372], ['Helgoland', 54.18, 7.89]), ['Aachen, Forum', 'Helgoland']);
is('Oregon in Canada', home('us', ['Hot Lake Springs', 55.24333, -117.95874], ['San Juan', 18.4, -66.06], ['Honolulu', 21.3, -157.86], ['Anchorage', 61.2, -149.9]), ['San Juan', 'Honolulu', 'Anchorage']);
is('a list that would lose a tenth stays whole', M.atHome('pl', { ops: [''], s: [[52, 19, 22, 1, 0, 'a'], [50.893, 14.807, 22, 1, 0, 'b']] }).s.length, 2);

// ---------- One station, two rows ----------
const st = (n, op, x = {}) => ({ la: 47, lo: 1, kw: 22, p: 2, op, n, dp: 0, ak: 22, pay: 0, ap: '', dq: '', at: '', ...x }), left = l => l.map(v => [v.op, v.n, v.kw, v.p]);
is('one name spelt in two ways', left(M.oneSite([st('Talstraße 97, Bad Hindelang', 'EWA'), st('Talstr. 97, Bad Hindelang', 'EWA', { la: 47.0001 }), st('Talstrasse 97, Bad Hindelang', 'EWA', { la: 47.0002 })], false, 'de')), [['EWA', 'Talstraße 97, Bad Hindelang', 22, 6]]);
is('Turkish devices with numbers', left(M.oneSite([st('Shell Yeniköy-2', 'Trugo', { kw: 180 }), st('Shell Yeniköy', 'Trugo', { la: 47.0002, kw: 120 }), st('Tusan Beach AC', 'Trugo', { la: 47.1 }), st('Tusan Beach DC', 'Trugo', { la: 47.1, kw: 120 })], false, 'tr')).map(x => [x[1], x[3]]), [['Shell Yeniköy', 4], ['Tusan Beach DC', 4]]);
is('a number that is the name', M.oneSite([st('İstasyon 34', 'Trugo'), st('E5 34', 'Trugo', { la: 47.0002 })], false, 'tr').length, 2);
is('two houses of one street stay two', M.oneSite([st('Talstr. 97, Bad Hindelang', 'EWA'), st('Talstr. 99, Bad Hindelang', 'EWA', { la: 47.0002 })], false, 'de').length, 2);
is('the owner and the operator', left(M.twice([st('Lusignan Centre', 'SOREGIES MOBILITES', { kw: 18 }), st('Soregies Lusignan Centre', 'Soregies', { kw: 0 })])), [['SOREGIES MOBILITES', 'Lusignan Centre', 18, 2]]);
is('an old name and a new one', left(M.twice([st('Cc Thader Murcia', 'Iberdrola', { kw: 360, p: 8 }), st('Cc Thader Murcia', 'Iberdrola | bp pulse', { kw: 360, p: 8 })])).length, 1);
is('fast and slow at one spot are two', M.twice([st('Rungis Centre', 'Allego', { kw: 150 }), st('Rungis Centre', 'Izivia')]).length, 2);
is('another number of points: two', M.twice([st('Rungis Centre', 'Allego'), st('Rungis Centre', 'Izivia', { p: 3 })]).length, 2);
is('nothing in common: two', M.twice([st('Hôtel du Parc', 'Allego'), st('Mairie', 'Izivia')]).length, 2);
is('ten metres apart: two', M.twice([st('Rungis Centre', 'Allego'), st('Rungis Centre', 'Izivia', { la: 47.0001 })]).length, 2);
is('two houses of one street', M.twice([st('Industriestr. 4, Mülheim', 'Kaufland', { at: 'industriestr. 4, mülheim' }), st('Industriestr. 30, Mülheim', 'Lidl', { at: 'industriestr. 30, mülheim' })]).length, 2);
is('two people of one first name', M.twice([st('', 'Thomas Beer', { at: 'an der warte, rehburg' }), st('', 'Thomas Gosewehr', { at: 'am bahnhof, rehburg' })]).length, 2);
is('two fast chargers of another power', M.twice([st('Aalbek West, Neumünster', 'IONITY', { kw: 350, p: 4 }), st('Aalbek West, Neumünster', 'E.ON Drive', { kw: 50, p: 4 })]).length, 2);
const day = 864e5, said = (a, b) => left(M.twice([st('Oksholm 52, Hoofddorp', 'Vattenfall', { up: a }), st('Oksholm 52, Hoofddorp', 'Velian', { kw: 3.68, up: b })])).map(x => x[0]);
is('the silent report goes, whatever its power', said(100 * day, 200 * day), ['Velian']); is('never heard of', said(0, 200 * day), ['Velian']); is('two live reports are two stations', said(199 * day, 200 * day), ['Vattenfall', 'Velian']);
const ev = (op, ids, shown, la = 51) => ({ op, ev: ids, shown, la, lo: 7 });
is('the same EVSE ids of two companies', [...M.sameEvse([ev('Vonovia', 'DEGLSE1,DEGLSE2', false), ev('GLS Mobility', 'DEGLSE1,DEGLSE2', true), ev('GLS Mobility', 'DEGLSE1,DEGLSE2', true, 51.1), ev('X', '', false), ev('Y', '', false)])].map(r => r.op), ['Vonovia']);

// ---------- The power ----------
const kwOf = (ak, x = {}) => { const r = M.pack([{ la: 47, lo: 1, kw: ak, p: 1, op: 'A', n: 'B', dp: 0, ak, ...x }], 'fr').s[0]; return [r[2], r[7]]; };
is('AC: 22, 23 and 43 are plugs, 24 to 40 and 44 are not', [22.08, 23, 24, 36, 40, 41, 43.47, 44, 88].map(w => kwOf(w)[1]), [22, 23, 22, 22, 22, 41, 43, 22, 22]);
is('Wenea\'s lamp post', (r => [r.kw, r.dp, r.ak])(M.osmRow({ type: 'node', id: 1, lat: 52.4, lon: -2, tags: { operator: 'Wenea', capacity: '2', 'socket:type2_combo': '2', 'socket:type2_combo:output': '7 kW' } }, 'en')), [7, 0, 7]);
is('a CCS socket with 50 kW stays', (r => [r.kw, r.dp, r.ak])(M.osmRow({ type: 'node', id: 1, lat: 52.4, lon: -2, tags: { 'socket:type2_combo': '2', 'socket:type2_combo:output': '50 kW' } }, 'en')), [50, 2, 0]);
const unit = (level, c, network = '') => ({ network, charging_level: level, connectors: Object.fromEntries(Object.entries(c).map(([k, w]) => [k, { power_kw: w, port_count: 1 }])) }), us = (...u) => (w => [w.dc, w.ac, w.n])(M.plugsUs(u));
is('America: AC beside a fast charger without a power', us(unit('2', { J1772: 13.3 }), unit('dc_fast', { CHADEMO: 0 })), [0, 13.3, 0]); is('J1772 gives 19 at most', us(unit('2', { J1772: 40 })), [0, 19, 0]); is('CCS under level 2', us(unit('2', { J1772COMBO: 180 }), unit('2', { J1772COMBO: 180 })), [180, 0, 2]);
is('160 under level 2', us(unit('2', { J1772: 159.9, TESLA: 160 }, 'PETROCAN')), [160, 0, 1]); is('250 at a hotel', us(unit('2', { J1772: 250, TESLA: 250 }, 'TESLA_DESTINATION')), [0, 19, 0]);
const N = load(u => /country=US/.test(u) ? JSON.stringify({ fuel_stations: [{ id: 1, latitude: 26.5, longitude: -81.8, station_name: 'MINI', ev_network: 'Blink', ev_dc_fast_num: 2, ev_level2_evse_num: 1, ev_charging_units: [unit('2', { J1772: 17 })] }, { id: 2, latitude: 39, longitude: -86, station_name: 'Circle K', ev_level2_evse_num: 4, ev_charging_units: [1, 2, 3, 4].map(() => unit('2', { J1772COMBO: 180 })) },
  ...Array.from({ length: 1001 }, (_, i) => ({ id: 9 + i, latitude: 40, longitude: -100 + i / 100, station_name: 'S' + i, ev_level2_evse_num: 1 }))] }) : '');
is('America, whole rows', (d => ['MINI', 'Circle K'].map(n => d.s.find(r => r[5] === n)).map(r => [r[2], r[3], r[6]]))(await N.nrel('us')), [[50, 3, 2], [180, 4, 4]]);
// France: 24 kW from CCS is DC, whatever else the row says; 3.77 for 43.77 lies off Africa; rows of a test
const H = ['nom_operateur', 'nom_enseigne', 'id_station_itinerance', 'nom_station', 'adresse_station', 'code_insee_commune', 'coordonneesXY', 'puissance_nominale', 'prise_type_2', 'prise_type_combo_ccs', 'prise_type_chademo'], q = l => l.map(x => '"' + x + '"').join(',');
const rows = [['Driveco', 'Driveco', 'A1', 'Nissan Ségny', '', '', '[6.07, 46.29]', '24', 'false', 'true', 'true'], ['Izivia', 'Izivia', 'A2', 'Mairie de Ségny', '', '', '[6.08, 46.30]', '36', 'true', 'false', 'false'], ['Izivia', 'Izivia', 'A3', 'Grenade', '', '', '[1.29456, 3.7682]', '18', 'true', 'false', 'false'],
  ['Driveco', 'Driveco', 'A4', '[TEST] - Apricom - Bron', '', '', '[4.9, 45.73]', '24', 'false', 'true', 'false'], ['Izivia', 'Izivia', 'A5', 'La Teste-de-Buch', '', '', '[-1.14, 44.63]', '22', 'true', 'false', 'false'], ...Array.from({ length: 5001 }, (_, i) => ['X', 'X', 'x' + i, 'Rue ' + i, '', '', '[' + (0 + i / 1000).toFixed(3) + ', 47.5]', '22', 'true', 'false', 'false'])];
const F = load(u => /geo\.api/.test(u) ? '[]' : /api\/1\/datasets/.test(u) ? JSON.stringify({ resources: [{ format: 'csv', url: 'https://x/irve.csv', title: 't', schema: { name: 'etalab/schema-irve-statique' } }] }) : [H, ...rows].map(q).join('\n')), f = await F.fr(), fr = n => { const r = f.s.find(x => x[5].includes(n)); return r ? [r[2], r[6], r[7]] : null; };
is('France', ['Nissan', 'Mairie', 'Grenade', 'Apricom', 'Teste'].map(fr), [[24, 1, 0], [22, 0, 22], null, null, [22, 0, 22]]);
console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);

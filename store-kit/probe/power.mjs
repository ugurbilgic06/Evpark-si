// Branch only: how fetch-stations.mjs reads the power of a plug and which chargers it takes as one station. node store-kit/probe/power.mjs
import { readFileSync } from 'node:fs';
let src = readFileSync('.github/scripts/fetch-stations.mjs', 'utf8').replace(/^import .*$/gm, '').replace(/\nmain\(\);\s*$/, '\n');
const M = new Function('writeFileSync', 'readFileSync', 'mkdirSync', 'existsSync', 'https', 'process', 'fetch', src + '\nreturn { oneSite, pack, osmRow, plugOf, forCars, ocpiKw, ocpiPrice, astray };')(() => {}, () => '', () => {}, () => false, {}, process, () => {});
let ok = 0, bad = 0; const is = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('FAIL', n, JSON.stringify(a), 'expected', JSON.stringify(b)); } };
const row = (tags, lang = 'pt') => { const r = M.osmRow({ type: 'node', id: 1, lat: 1, lon: 1, tags }, lang); return r && [r.kw, r.p, r.dp, Math.round(r.ak)]; };
for (const [w, x] of [[93, 50], [72, 50], [82, 60], [142, 120], [122, 100], [222, 200], [202, 180], [50, 50], [22, 22], [150, 150], [88, 80], [110, 100], [300, 300], [400, 400], [66, 60]]) is('plugOf ' + w, M.plugOf(w), x);
is('triple charger', row({ capacity: '2', 'charging_station:output': '93 kW', 'socket:chademo': '1', 'socket:chademo:output': '50 kW', 'socket:type2_cable': '1', 'socket:type2_cable:output': '43 kW', 'socket:type2_combo': '1', 'socket:type2_combo:output': '50 kW' }), [50, 2, 2, 43]);
is('edp 142', row({ capacity: '2', 'charging_station:output': '142 kW', 'socket:type2': '1', 'socket:type2:output': '22 kW', 'socket:type2_combo': '2', 'socket:type2_combo:output': '120 kW' }), [120, 2, 2, 22]);
is('six devices 2400', row({ capacity: '12', 'charging_station:output': '2400 kW', ref: 'a;b;c;d;e;f' }), [400, 12, 12, 0]);
is('two devices 244', row({ capacity: '4', 'charging_station:output': '244 kW', ref: 'a;b' }), [100, 4, 4, 0]);
is('one device 22', row({ capacity: '6', 'charging_station:output': '22 kW', ref: 'a' }), [22, 6, 0, 22]);
is('26 points 460', row({ capacity: '26', 'charging_station:output': '460 kW', ref: 'a;b;c;d;e;f;g;h;i;j;k;l;m' }), [22, 26, 0, 22]);
is('watts list', row({ capacity: '18', 'charging_station:output': '550 kW', 'socket:chademo': '4', 'socket:type2': '10', 'socket:type2_combo': '4', 'socket:type2_combo:output': '60000;150000' }), [150, 18, 8, 0]);
is('capacity is kW', row({ capacity: '150', operator: 'Osprey' }, 'en'), [0, 1, 0, 0]);
is('supercharger', row({ capacity: '8', operator: 'Tesla', brand: 'Tesla Supercharger' }, 'en'), [150, 8, 8, 0]);
is('type2 with 150 kW is DC', row({ capacity: '2', 'socket:type2': '2', 'socket:type2:output': '150 kW' }, 'en'), [150, 2, 2, 0]);
is('plain post', row({ 'socket:type2': '2', 'socket:type2:output': '7.4 kW' }, 'en'), [7.4, 2, 0, 7]);
is('dc without power', row({ 'socket:type2_combo': '2' }, 'en'), [50, 2, 2, 0]); is('60 kW as capacity', row({ capacity: '60 kW', 'socket:type2_combo': '10', 'socket:type2_combo:output': '60 kW / 70 A' }, 'it'), [60, 10, 10, 0]); is('350 as capacity', row({ capacity: '350', 'socket:type2_combo': '3;3', 'socket:type2_combo:output': '350;250' }, 'it'), [350, 3, 3, 0]);
is('with a truck plug', row({ capacity: '3', 'socket:mcs': '1', 'socket:mcs:output': '1000 kW', 'socket:type2_combo': '3', 'socket:type2_combo:output': '600 kW' }, 'it'), [600, 3, 3, 0]); is('truck plug only', row({ 'socket:mcs': '1' }, 'it'), null); is('2 x 22', row({ capacity: '2', 'socket:type2': '2', 'socket:type2:output': '2x22kW' }, 'it'), [22, 2, 0, 22]);
is('nothing known', row({}, 'en'), [0, 1, 0, 0]);
is('the name says fast', row({ name: 'Salzburg AG Schnelllader Strobl', capacity: '2' }, 'at'), [50, 2, 2, 0]); is('the name says the power', row({ name: 'Shell Recharge CCS (150kW)' }, 'en'), [150, 1, 1, 0]);
is('hypercharger', row({ name: 'Hypercharger', operator: 'Neogy' }, 'at'), [50, 1, 1, 0]); is('a slow plug stays slow', row({ name: 'Schnelllader', 'socket:type2': '2', 'socket:type2:output': '22 kW' }, 'at'), [22, 2, 0, 22]);
is('DC inside a word', row({ name: 'ADCO Parkplatz' }, 'at'), [0, 1, 0, 0]); is('fast food', row({ name: 'Fast Food Drive' }, 'en'), [0, 1, 0, 0]);
is('site of 800 kW, 8 points', row({ capacity: '8', 'charging_station:output': '800 kW' }, 'en'), [200, 8, 8, 0]);
const site = l => M.oneSite(l.map(x => ({ la: x[0], lo: x[1], kw: x[2], p: x[3], op: x[4], n: x[5], dp: x[6] || 0, ak: x[7] || 0, pay: 0, at: x[8] || '' }))).map(v => [v.kw, v.p, v.dp, v.ak, v.op, v.n]);
is('same name 100 m', site([[50, 7, 22, 2, 'A', 'Markt 1, X', 0, 22], [50.0009, 7, 150, 2, 'A', 'A, Markt 1, X', 2, 0]].map((x, i) => [...x, 'markt 1, x'])), [[150, 4, 2, 22, 'A', 'A, Markt 1, X']]);
is('same name 300 m', site([[50, 7, 22, 2, 'A', 'Markt', 0, 22], [50.0027, 7, 22, 2, 'A', 'Markt', 0, 22]]).length, 2); is('other operator', site([[50, 7, 22, 2, 'A', 'Markt', 0, 22], [50, 7, 22, 2, 'B', 'Markt', 0, 22]]).length, 2);
is('no name 30 m', site([[50, 7, 22, 2, 'A', '', 0, 22], [50.00027, 7, 22, 2, 'A', 'A', 0, 22]]).length, 1); is('no name 60 m', site([[50, 7, 22, 2, 'A', '', 0, 22], [50.00054, 7, 22, 2, 'A', '', 0, 22]]).length, 2);
is('two names 30 m', site([[50, 7, 22, 2, 'A', 'Markt 1', 0, 22], [50.00027, 7, 22, 2, 'A', 'Markt 3', 0, 22]]).length, 2);
// The Dutch source: sockets without a power figure, and what a price is made of
const kw = (type, V, A, format = 'CABLE', max) => +M.ocpiKw({ power_type: type, max_voltage: V, max_amperage: A, format, max_electric_power: max }).toFixed(1);
for (const [a, x] of [[['AC_3_PHASE', 230, 16, 'SOCKET'], 11], [['AC_3_PHASE', 230, 32, 'SOCKET'], 22], [['AC_3_PHASE', 260, 32], 22.1], [['AC_3_PHASE', 400, 16], 11], [['AC_3_PHASE', 230, 63], 43], [['AC_1_PHASE', 230, 32], 7.4], [['AC_3_PHASE', 230, 40, 'SOCKET'], 22], [['AC_3_PHASE', 230, 0], 0],
  [['DC', 1000, 300], 300], [['DC', 1000, 175], 175], [['DC', 400, 125], 50], [['DC', 500, 125], 50], [['DC', 920, 190], 175], [['DC', 920, 109], 100], [['DC', 1000, 480], 400], [['DC', 230, 1600], 360], [['DC', 400, 75], 30], [['DC', 800, 300], 240], [['DC', 0, 0], 0], [['DC', 400, 125, 'CABLE', 150000], 150], [['AC_3_PHASE', 230, 16, 'SOCKET', 11000000], 11]]) is('socket ' + a.join(' '), kw(...a), x);
const cost = (...elements) => M.ocpiPrice({ currency: 'EUR', elements }, '2026-12-22'), part = (type, price, vat, restrictions) => ({ price_components: [{ type, price, vat }], restrictions });
is('price before VAT', cost(part('ENERGY', .655, 21)), [.793]); is('price with VAT in it', cost(part('ENERGY', .77, null)), [.77]);
is('two prices a day', cost(part('ENERGY', .64, null, { start_time: '16:00', end_time: '22:00' }), part('ENERGY', .59)), [.64, .59]);
is('start fee', cost({ price_components: [{ type: 'ENERGY', price: .5 }, { type: 'FLAT', price: 1.09, vat: 21 }] }), [.5, 0, 1.32]);
is('time fee after five hours', cost(part('ENERGY', .511, 21), { price_components: [{ type: 'TIME', price: 2.48, vat: 21 }, { type: 'PARKING_TIME', price: 2.48, vat: 21 }], restrictions: { min_duration: 18000, start_time: '07:00' } }), [.618, 0, 0, .05, 300, 1]);
is('fee only for staying on', cost(part('ENERGY', .6), part('PARKING_TIME', 15, null, { min_duration: 2700 })), [.6, 0, 0, .25, 45]);
is('no energy price', cost(part('FLAT', 5)), null); is('nothing but zero', cost(part('ENERGY', 0)), null); is('slip', cost(part('ENERGY', .012)), null);
is('over', cost(part('ENERGY', .7, null, { start_date: '2026-09-03', end_date: '2026-09-04' })), null); is('valid from a date on', cost(part('ENERGY', .3, 21, { start_date: '2026-11-05' })), [.363]); is('one day only', cost(part('ENERGY', .3, 21, { start_date: '2026-12-22', end_date: '2026-12-22' })), [.363]);
const packed = M.pack([{ la: 52, lo: 5, kw: 11, p: 2, op: 'A', n: 'X', dp: 0, ak: 11, ap: '[0.4]' }, { la: 52, lo: 5.1, kw: 150, p: 2, op: 'A', n: 'Y', dp: 2, ak: 0, dq: '[0.7,0,0,0.25,45]' }, { la: 52, lo: 5.1, kw: 22, p: 2, op: 'A', n: 'Y', dp: 0, ak: 22, ap: '[0.5]' }, { la: 52, lo: 5.2, kw: 11, p: 1, op: 'A', n: 'Z', dp: 0, ak: 11, pay: 1 }, { la: 52, lo: 5.3, kw: 11, p: 1, op: 'A', n: 'V', dp: 0, ak: 11, ap: '[0.4]' }]);
is('prices in the rows', packed.s.map(x => x.slice(5)), [['X', 0, 11, 0, 1], ['Y', 2, 22, 0, 2, 3], ['Z', 0, 11, 1], ['V', 0, 11, 0, 1]]); is('list of prices', packed.pr, [[.4], [.5], [.7, 0, 0, .25, 45]]);
is('no prices, no list', 'pr' in M.pack([{ la: 52, lo: 5, kw: 11, op: 'A', n: 'X' }]), false);
{ // Germany: who stands far from the postcode in its own address
  const z = (z, la, lo, at) => ({ z, la, lo, at }), hesse = Array.from({ length: 9 }, (_, i) => z('35096', 50.76 + i * .01, 8.70 + i * .01, 'Weimar ' + i)), berlin = Array.from({ length: 9 }, (_, i) => z('10178', 52.52 + i * .002, 13.40, 'Berlin ' + i));
  const far = rows => M.astray(rows).map(r => r.at);
  is('a place in Berlin with a postcode in Hesse', far([...hesse, ...berlin, z('35096', 52.5211, 13.40171, 'Herborner Str. 52')]), ['Herborner Str. 52']);
  is('nobody else', far([...hesse, ...berlin]), []);
  is('no postcode, a postcode nobody else has', far([...hesse, z('', 52.5, 13.4, 'none'), z('99999', 52.5, 13.4, 'alone')]), []);
  is('a small area counts with the larger one', far([...hesse, z('35999', 54.3, 7.4, 'sea')]), ['sea']);
  is('at the edge of a wide area', far([...hesse, z('35099', 51.2, 9.2, 'edge')]), []);
}
console.log(ok + ' passed, ' + bad + ' failed');

// Branch only: how a station without a name on OpenStreetMap gets its street, site and town. node store-kit/probe/around.mjs
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const src = fs.readFileSync('.github/scripts/fetch-stations.mjs', 'utf8').replace(/^import .*$/gm, '').replace(/\nmain\(\);\s*$/, '\n').replace(/await import\('node:zlib'\)/, 'ZLIB');
const dir = fs.mkdtempSync(join(tmpdir(), 'around-')), env = { OSM_FILE: join(dir, 'st'), OSM_NEAR: join(dir, 'near'), OSM_PLACES: join(dir, 'places') };
const M = new Function('writeFileSync', 'readFileSync', 'mkdirSync', 'existsSync', 'https', 'process', 'console', src + '\nreturn { fromFile, placed, pack, mere, spots };')(fs.writeFileSync, fs.readFileSync, fs.mkdirSync, fs.existsSync, null, { env, argv: [] }, { log() {} });
let ok = 0, bad = 0; const is = (n, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { bad++; console.log('FAIL', n, JSON.stringify(a), 'expected', JSON.stringify(b)); } };
// A small land at 52 N: Main Street runs east through Bigtown (300,000 people, with the suburb Riverside), Mill Lane through the village Smallham 30 km east
const put = (f, l) => fs.writeFileSync(f, l.map(([id, type, coordinates, properties]) => '\x1e' + JSON.stringify({ type: 'Feature', id, geometry: { type, coordinates }, properties })).join('\n') + '\n');
const box = (lo, la, r = .001) => [[[lo - r, la - r], [lo + r, la - r], [lo + r, la + r], [lo - r, la + r], [lo - r, la - r]]];
put(env.OSM_NEAR, [
  ['w1', 'LineString', [[-.02, 52], [.02, 52]], { highway: 'primary', name: 'Main Street' }], ['w2', 'LineString', [[-.0002, 51.99], [-.0002, 52.01]], { highway: 'service', name: 'Car-wash Route' }], ['w3', 'LineString', [[.45, 52.1], [.47, 52.1]], { highway: 'residential', name: 'Mill Lane' }],
  ['w4', 'LineString', [[.2, 52.05], [.3, 52.05]], { highway: 'motorway', ref: 'M9' }], ['a9', 'Polygon', box(.25, 52.0512, .002), { highway: 'services', name: 'Greenfield Services' }], ['a15', 'Polygon', box(.02, 52.012), { highway: 'services', name: 'Welcome Break Greater Bigtown Services (Northbound side)' }], ['a11', 'Polygon', box(.01, 52.002), { shop: 'mall', name: 'Bigtown Arcade' }], ['a13', 'Polygon', box(.012, 52.002), { amenity: 'parking', name: 'Car Park' }],
  ['w5', 'LineString', [[-.02, 51.98], [.02, 51.98]], { highway: 'tertiary', name: 'Kalterer Straße an der Weinstraße - Strada del Vino di Caldaro' }], ['w7', 'LineString', [[.02, 52.03], [.03, 52.03]], { highway: 'residential', name: 'Rue Haute - Hoogstraat' }], ['w6', 'LineString', [[.6, 52.1], [.61, 52.1]], { highway: 'cycleway', name: 'Canal Path' }]]);
put(env.OSM_PLACES, [['n1', 'Point', [0, 52.02], { place: 'city', name: 'Bigtown', population: '300 000' }], ['n2', 'Point', [.001, 52.003], { place: 'suburb', name: 'Riverside' }], ['n3', 'Point', [.46, 52.105], { place: 'village', name: 'Smallham' }], ['n4', 'Point', [.451, 52.1], { place: 'hamlet', name: 'Two Barns' }], ['n5', 'Point', [.25, 52.07], { place: 'town', name: 'Midway', population: '40.000' }]]);
const names = list => { put(env.OSM_FILE, list.map(([lo, la, t], i) => ['n' + (i + 1), 'Point', [lo, la], { amenity: 'charging_station', ...t }])); return M.placed(M.fromFile(env.OSM_FILE, 'en'), 'en').map(r => r.n); };
const FAST = { 'socket:type2_combo': '2', 'socket:type2_combo:output': '150 kW' };
is('street and town', names([[.001, 52.0003, {}]]), ['Main Street, Bigtown']);
is('a fast one has its operator in front', names([[.001, 52.0003, { operator: 'GreenWay', ...FAST }]]), ['GreenWay, Main Street, Bigtown']);
is('small letters of a brand stay', names([[.001, 52.0003, { operator: 'evpass', ...FAST }]]), ['evpass, Main Street, Bigtown']);
is('the suburb where a city has two such streets', names([[.0005, 52.0003, {}], [.019, 52.0003, {}], [.0195, 52.0003, {}]]), ['Main Street, Riverside, Bigtown', 'Main Street, Riverside, Bigtown', 'Main Street, Riverside, Bigtown']);
is('the suburb where there is no street', names([[.01, 52.008, {}]]), ['Riverside, Bigtown']);
is('two languages where there is room', names([[.012, 51.9802, {}], [.025, 52.03, {}]])[1], 'Rue Haute - Hoogstraat, Bigtown');
is('a village, not the hamlet and not the city', names([[.455, 52.1002, {}]]), ['Mill Lane, Smallham']);
is('a service area', names([[.25, 52.0512, { operator: 'Gridserve', ...FAST }]]), ['Gridserve, Greenfield Services, Midway']);
is('a motorway by its number', names([[.21, 52.0503, {}]]), ['M9, Midway']);
is('a site says more than the street', names([[.0095, 52.0015, {}]]), ['Bigtown Arcade']);
is('a long service area without the town', names([[.02, 52.012, {}]]), ['Welcome Break Greater Bigtown Services (Northbound side)']);
is('"Car Park" is no site', names([[.0125, 52.0012, {}]]), ['Main Street, Bigtown']);
is("the mapper's address first", names([[.001, 52.0003, { 'addr:street': 'High Street', 'addr:housenumber': '7', 'addr:city': 'Oldport' }]]), ['High Street 7, Oldport']);
is('no cycle path, no town within reach', names([[.605, 52.1, {}]]), ['']); is('a town in reach where the heavier city is not', names([[.27, 52.0551, {}]]), ['Midway']);
is('a long name in two languages is halved', names([[.012, 51.9802, { operator: 'Neogy', ...FAST }]]), ['Neogy, Kalterer Straße an der Weinstraße, Bigtown']);
is('the more frequent spelling of an operator', names([[.001, 52.0003, { operator: 'mer', ...FAST }], [.455, 52.1002, { operator: 'Mer', ...FAST }], [.21, 52.0503, { operator: 'Mer', ...FAST }]])[0], 'Mer, Main Street, Bigtown');
is('SA and PA of Japan stay large', names([[.001, 52.0003, { name: '駿河湾沼津SA (下り)' }]]), ['駿河湾沼津SA (下り)']);
is('its own name stays', names([[.001, 52.0003, { name: 'Riverside Wharf', operator: 'Osprey' }]]), ['Riverside Wharf']);
is('only the operator and words for a charger', names([[.001, 52.0003, { name: 'Pod Point EV Charging Station', operator: 'Pod Point' }], [.455, 52.1002, { name: 'Tesla Supercharger V4', ...FAST }], [.455, 52.1002, { name: 'ecar Charge Point', operator: 'ecarNI' }], [.001, 52.0003, { name: 'Green Way', operator: 'GreenWay' }], [.001, 52.0003, { name: 'P1' }]]),
  ['Main Street, Bigtown', 'Tesla, Mill Lane, Smallham', 'Mill Lane, Smallham', 'Main Street, Bigtown', 'Main Street, Bigtown']);
is('a name of several places gets the address', names([[.001, 52.0003, { name: 'Tesco Extra' }], [.455, 52.1002, { name: 'Tesco Extra' }], [.21, 52.0503, { name: 'Tesco Extra' }], [.21, 52.0503, { name: 'Tesco Wharf' }]]), ['Tesco Extra, Main Street, Bigtown', 'Tesco Extra, Mill Lane, Smallham', 'Tesco Extra, M9, Midway', 'Tesco Wharf']);
for (const n of ['LSB-1221…1223', 'VFX-000143/144/145', 'E071PL0019', 'Car Park', 'Parcheggio F', 'Parking', 'P+R', '공영주차장', '駐車場', '전기차충전소', '전기차 충전소', 'EV充電スタンド', '給電スタンド', 'GMR-00009', 'Stacja ładowania pojazdów elektrycznych', 'Colonnina di ricarica', 'Зарядная станция для электромобилей', 'Kfz-Ladestation']) is('says nothing: ' + n, M.mere(n, ''), true);
for (const n of ['Marygate Car Park', 'Parking Oudenaarde P1', 'Retail Park', '의왕무민공원 공영주차장', '산들휴게소 전기차충전소', '道の駅 おおやま', 'Merry Hill Supercharger', 'Galeria Mokotów', 'Auchan Swadzim', 'Манеж']) is('says a place: ' + n, M.mere(n, ''), false);
// Not for cars
const kept = t => { put(env.OSM_FILE, [['n1', 'Point', [0, 52], { amenity: 'charging_station', ...t }]]); return M.fromFile(env.OSM_FILE, 'en').length; };
is('scooter batteries', kept({ name: 'Gogoro 電池交換站' }), 0); is('bicycles', kept({ operator: 'bike-energy' }), 0); is('e-bikes', kept({ name: 'Ricarica ebike Pradella' }), 0); is('telephones', kept({ name: 'USB charging' }), 0); is('hydrogen', kept({ name: '코하이젠 수소충전소' }), 0);
is('cars and bicycles', kept({ name: 'E-Bike und Auto', 'socket:type2': '2' }), 1); is('Bikeley Road', kept({ name: 'Bikeley Road' }), 1); is('an operator with a form', (put(env.OSM_FILE, [['n1', 'Point', [0, 52], { amenity: 'charging_station', operator: 'Tesla, Inc.' }]]), M.fromFile(env.OSM_FILE, 'en')[0].op), 'Tesla');
for (const [a, b] of [['Lidl Österreich GmbH', 'Lidl Österreich'], ['Salzburg AG', 'Salzburg AG'], ['Électricité de France', 'Électricité de France'], ['Powerdot;Biedronka', 'Powerdot'], ['???', ''], ['Mer Austria GmbH & Co. KG', 'Mer Austria'], ['ПАО "Ленэнерго"', 'Ленэнерго'], ['ООО «Пункт Е»', 'Пункт Е']]) is('operator ' + a, (put(env.OSM_FILE, [['n1', 'Point', [0, 52], { amenity: 'charging_station', operator: a }]]), M.fromFile(env.OSM_FILE, 'en')[0].op), b);
// The ground that osm-cut.sh cuts out: rectangles that do not overlap, at least 100 m around each station
put(env.OSM_FILE, [['n1', 'Point', [21.01, 52.2301], { amenity: 'charging_station' }], ['n2', 'Point', [21.0135, 52.2302], { amenity: 'charging_station' }]]); M.spots(env.OSM_FILE, join(dir, 'spots'));
const sp = JSON.parse(fs.readFileSync(join(dir, 'spots'))).geometry.coordinates.map(r => [r[0][0][0], r[0][0][1], r[0][2][0], r[0][2][1]]); is('one row, one rectangle', sp.length, 3);
is('no overlap', sp.some((a, i) => sp.some((b, j) => i < j && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1e-9 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1e-9)), false);
fs.rmSync(dir, { recursive: true }); console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);

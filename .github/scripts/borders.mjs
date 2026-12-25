// The outline of every country with a station file, for fetch-stations.mjs: node .github/scripts/borders.mjs [folder with ready <lang>.json outlines]
// Writes .github/scripts/borders.json: {lang: [ring, ring, ...]}, a ring as [lon, lat, lon, lat, ...] in thousandths of a degree (about 100 m).
// Source: OpenStreetMap's boundary relations (ODbL) as polygons.openstreetmap.fr gives them, with the territorial sea, so islands and piers are inside.
// Borders hardly move: run it by hand when a country is added, not in a workflow.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const REL = { tr: 174737, de: 51477, fr: 1403916, es: 1311341, it: 365331, pt: 295480, nl: 47796, pl: 49715, ru: 60189, ar: 307763, au: 80500, sg: 536780, ko: 307756, zh: 449220, ja: 382313,
  be: 52411, lu: 2171347, at: 16239, ch: 51701, dk: 50046, en: 62149, us: 148838, ca: 1428125 }; // fr: without the overseas parts, which fetch-stations.mjs knows as boxes
const dir = process.argv[2], out = {};
// Douglas-Peucker without recursion; the widest gap between the line kept and the real one is eps degrees
function thin(p, eps) { const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (todo.length) { const [a, b] = todo.pop(); let far = 0, at = -1; const [x, y] = p[a], dx = p[b][0] - x, dy = p[b][1] - y, l = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) { const t = l ? Math.max(0, Math.min(1, ((p[i][0] - x) * dx + (p[i][1] - y) * dy) / l)) : 0, d = Math.hypot(p[i][0] - x - t * dx, p[i][1] - y - t * dy); if (d > far) { far = d; at = i; } }
    if (far > eps) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return p.filter((q, i) => keep[i]); }
for (const [lang, id] of Object.entries(REL)) {
  const file = dir && join(dir, lang + '.json'); let g;
  if (file && existsSync(file)) g = JSON.parse(readFileSync(file, 'utf8'));
  else { const r = await fetch('https://polygons.openstreetmap.fr/get_geojson.py?id=' + id + '&params=0'); if (!r.ok) throw new Error(lang + ' HTTP ' + r.status); g = await r.json(); await new Promise(f => setTimeout(f, 2000)); }
  if (g.type === 'GeometryCollection') g = g.geometries.find(x => /Polygon/.test(x.type));
  // Holes are left out: San Marino and the Vatican have no file of their own and stay with Italy
  const rings = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]), eps = { ru: .01, us: .003, ca: .003, au: .01 }[lang] || .0015;
  out[lang] = rings.map(r => { const l = []; for (const [x, y] of thin(r, eps)) l.push(Math.round(x * 1000), Math.round(y * 1000)); return l; }).filter(l => l.length > 6);
  console.log(lang, rings.length, 'rings,', out[lang].reduce((n, l) => n + l.length / 2, 0), 'points');
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'borders.json'), '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');

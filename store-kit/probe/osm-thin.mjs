// Branch only: the pieces of osm-cut.sh without the tags and lines that names never use. node osm-thin.mjs near.geojsonseq places.geojsonseq DIR
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGzip } from 'node:zlib';
const [near, places, dir] = process.argv.slice(2), KEEP = /^(name|name:en|ref|highway|place|population|amenity|shop|landuse|tourism|aeroway|brand|operator|service)$/;
const five = c => typeof c[0] === 'number' ? c.map(v => +v.toFixed(5)) : c.map(five);
for (const [from, to] of [[near, 'near'], [places, 'places']]) { if (!existsSync(from)) continue; const z = createGzip({ level: 9 }), out = createWriteStream(dir + '/' + to + '.gz'); z.pipe(out); let all = 0, kept = 0;
  for await (const line of createInterface({ input: createReadStream(from) })) { const t = line.replace(/^\x1e/, '').trim(); if (!t) continue; all++;
    const g = JSON.parse(t), p = Object.fromEntries(Object.entries(g.properties || {}).filter(([k]) => KEEP.test(k))); if (!p.name && !p.ref && !p['name:en']) continue; kept++;
    if (!z.write(JSON.stringify({ type: 'Feature', id: g.id, geometry: { type: g.geometry.type, coordinates: five(g.geometry.coordinates) }, properties: p }) + '\n')) await new Promise(r => z.once('drain', r)); }
  z.end(); await new Promise(r => out.on('finish', r)); console.log(to, kept, 'of', all); }

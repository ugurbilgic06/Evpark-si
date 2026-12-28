// Offline editorial check. No git log, network or inferred price events.
// With --ekle, read one explicitly reviewed record from stdin. Never edit tariffs.json.
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {networks} from '../../fiyat/core.js';

export function checkFeed(tariffs,feed,now=Date.now()) {
  if (!Array.isArray(feed?.changes) || !feed.networks) throw Error('Fiyat dosyası eksik');
  const visible = new Set();
  for (const country of new Set([...Object.keys(feed.networks),...feed.changes.map(e => e?.country)])) {
    const nets = networks(tariffs,feed,country,now);
    for (const [name,meta] of Object.entries(feed.networks[country] || {})) {
      const net = nets.find(n => n.name === name);
      if (!net) throw Error('Ağ bulunamadı · '+country+' '+name);
      for (const type of ['ac','dc']) {
        if (meta[type] && !isDeepStrictEqual(meta[type],net[type]?.prices)) throw Error('Tarifeyle uyuşmayan aralık · '+name+' '+type);
      }
    }
    for (const n of nets) for (const t of ['ac','dc']) {
      for (const e of n[t]?.rows || []) visible.add(e);
    }
  }
  for (const [i,e] of feed.changes.entries()) {
    if (!visible.has(e)) throw Error('Geçersiz, mükerrer veya tarifeyle uyuşmayan değişiklik · '+(i+1));
  }
  return visible.size;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('../../data/fiyat.json',import.meta.url);
  const tariffs = JSON.parse(readFileSync(new URL('../../tariffs.json',import.meta.url),'utf8'));
  const raw = readFileSync(file,'utf8'), feed = JSON.parse(raw);
  const append = process.argv[2] === '--ekle';
  if (append) {
    const event = JSON.parse(readFileSync(0,'utf8'));
    const fields = ['country','network','type','kind','confirmed','effective','verified','published','source','from','to'];
    if (Object.keys(event).some(k => !fields.includes(k))) throw Error('Beklenmeyen alan');
    feed.changes.push(event);
  }
  const count = checkFeed(tariffs,feed);
  if (append) {
    const updated = raw.replace(/"changes":\s*\[[\s\S]*\]\s*}\s*$/,() =>
      '"changes": [\n    '+feed.changes.map(e => JSON.stringify(e)).join(',\n    ')+'\n  ]\n}\n');
    if (JSON.stringify(JSON.parse(updated)) !== JSON.stringify(feed)) throw Error('Dosya biçimi değişmiş');
    writeFileSync(file,updated);
  }
  console.log(count+' doğrulanmış fiyat değişikliği');
}

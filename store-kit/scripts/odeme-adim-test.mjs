// Run the actual Plus handlers without Chrome, network or a store.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
function part(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}
const source = [
  part('function cnt(e,', '/* The day is noted'),
  part('var ADIMON =', 'if (ADIMON){'),
  part('function plusErr(', 'function plusDlg('),
  part('function plusOpen(', 'function plusClose('),
  part('function plusBuy(', 'function plusRestore('),
].join('\n');

async function steps(code, flag = 1, unsure = false) {
  const seen = [], requests = [];
  const dialog = { showModal() { this.open = true; }, querySelector: () => ({}) };
  const PLUS = { cfg: true, sel: 0, unsure };
  const store = { async purchasePackage() { seen.push('purchasePackage'); throw { code }; } };
  const memory = new Map();
  const ctx = {
    NATIVE: true, NAVF: { adim: flag }, PLUS, window: { fetch: true }, navigator: { language: 'tr-TR' },
    cmGet: (k, d) => memory.get(k) || d, cmPut: (k, v) => memory.set(k, v),
    fetch: async (_, options) => {
      const b = JSON.parse(options.body);
      if (b.e !== 'plus') { requests.push(b); seen.push(b.e); }
      return { ok: false, status: 400 }; // old worker
    },
    plusP: () => store, plusPkgs: () => [{}], plusIos: () => false, plusSeek: async () => {},
    plusWait: () => '', plusBody() {}, plusRefresh() {}, plusDlg: () => dialog, $: () => ({}), Tf: s => s,
  };
  runInNewContext(source, ctx);
  ctx.plusOpen();
  ctx.plusOpen();
  ctx.plusBuy();
  ctx.plusBuy();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(PLUS.busy, false);
  for (const b of requests) assert.deepEqual(b, { e: b.e, p: 'android', r: '' });
  return seen;
}
const start = ['teklif_arabam', 'odeme_ekrani', 'satin_al'];
const order = [...start, 'purchasePackage', 'magaza'];
assert.deepEqual(await steps('1', 0), ['purchasePackage']);
assert.deepEqual(await steps('1', 1, true), start);
assert.deepEqual(await steps('1'), [...order, 'vazgec']);
assert.deepEqual(await steps('5'), [...order, 'vazgec', 'alim_hata']);
assert.deepEqual(await steps('20'), [...order, 'onay_bekliyor']);
assert.deepEqual(await steps('2'), [...order, 'alim_hata']);
console.log('Plus ödeme adımları geçti');

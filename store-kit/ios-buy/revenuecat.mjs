// RevenueCat's server for the purchase trial: the offering of the real project (two packages, entitlement "plus"); what the phone's receipt
// names is written to the customer. No key and no record in the real project. node revenuecat.mjs LOG [port]
import { appendFileSync } from 'node:fs'; import { createServer } from 'node:http';
const [, , LOG, PORT = '8095'] = process.argv, PACKS = { $rc_annual: 'evpark_plus_yearly', $rc_monthly: 'evpark_plus_monthly' }, IDS = Object.values(PACKS), bought = new Map();
const day = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().replace(/\.\d+Z$/, 'Z'), obj = (l, f) => Object.fromEntries(l.map(f)), say = s => appendFileSync(LOG, s + '\n');
const customer = id => { const l = [...(bought.get(id) || [])], end = u => day(u === IDS[0] ? 7 : 30);
  return { request_date: day(), request_date_ms: Date.now(), subscriber: { original_app_user_id: id, original_application_version: '1.0', original_purchase_date: day(), first_seen: day(), last_seen: day(), management_url: 'https://apps.apple.com/account/subscriptions', other_purchases: {}, non_subscriptions: {},
    subscriptions: obj(l, u => [u, { purchase_date: day(), original_purchase_date: day(), expires_date: end(u), is_sandbox: true, store: 'app_store', store_transaction_id: '1', period_type: u === IDS[0] ? 'trial' : 'normal', ownership_type: 'PURCHASED', grace_period_expires_date: null, billing_issues_detected_at: null, unsubscribe_detected_at: null, refunded_at: null }]),
    entitlements: obj(l.slice(-1), u => ['plus', { product_identifier: u, purchase_date: day(), expires_date: end(u), grace_period_expires_date: null }]) } }; };
const inReceipt = (jws = '') => { try { return JSON.parse(Buffer.from(jws.split('.')[1], 'base64url')).productId; } catch { return null; } };
createServer((q, r) => { let body = ''; q.on('data', d => { body += d; }); q.on('end', () => {
  const path = new URL(q.url, 'http://x').pathname.replace(/\/{2,}/g, '/'), g = (() => { try { return JSON.parse(body); } catch { return {}; } })(), m = path.match(/^\/v1\/subscribers\/([^/]+)(\/offerings)?$/); let a = null, more = '';
  if (path === '/v1/receipts') { const u = g.product_id || inReceipt(g.fetch_token); if (u) bought.set(g.app_user_id, (bought.get(g.app_user_id) || new Set()).add(u)); more = ` ${u}, ${g.price ?? '-'} ${g.currency ?? ''}, offer: ${g.introductory_price ?? '-'} ${g.trial_duration ?? ''}`; a = customer(g.app_user_id); }
  else if (m && m[2]) a = { current_offering_id: 'default', offerings: [{ identifier: 'default', description: 'Evpark Plus', packages: Object.entries(PACKS).map(([k, u]) => ({ identifier: k, platform_product_identifier: u })) }] };
  else if (m) a = customer(decodeURIComponent(m[1]));
  else if (path === '/v1/product_entitlement_mapping') a = { product_entitlement_mapping: obj(IDS, u => [u, { product_identifier: u, entitlements: ['plus'] }]) };
  else if (q.method === 'POST') a = {};
  say(`${q.method} ${path} ${a ? 200 : 404}${more}`); r.writeHead(a ? 200 : 404, { 'content-type': 'application/json' }); r.end(JSON.stringify(a || { code: 7259, message: 'Not found.' })); }); }).listen(+PORT, '127.0.0.1', () => say('ready'));

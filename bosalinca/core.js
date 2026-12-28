// Shared by the app and the push worker. Both official feeds group points at
// the same five-decimal pin. The station sheet also lists neighbours within
// 150 m. A neighbour must never qualify this pin or trigger its alert.
export const FULL = 1, FREE = 2, MAX_AGE = 30 * 60000;
export const supported = c => c === 'fr' || c === 'nl';
export const pin = p => p[0].toFixed(5) + ',' + p[1].toFixed(5);

// A small lookup hint keeps the worker from hashing a whole country every
// ten minutes. Only the last two digits of each coordinate, never a match
// by itself. All matching and dispatch use the full country-specific topic.
export function bucket(p) {
  const a = Math.abs(Math.round(p[0] * 1e5)) % 100, b = Math.abs(Math.round(p[1] * 1e5)) % 100;
  return String(a * 100 + b).padStart(4, '0');
}
export async function topic(country, p, hex16) {
  return 'av_' + country + '_' + bucket(p) + '_' + await hex16(country + '|' + pin(p));
}

// live.yml can republish a previous file when one country fails. Trust the
// snapshot timestamp, never the request time. Allow at most two intervals.
export function snapshot(feed, now) {
  const t = Date.parse(feed?.d);
  return Array.isArray(feed?.p) && t <= now && now - t < MAX_AGE ? t : 0;
}

// fetch-live.mjs: [lat, lon, free, busy, out of order, unknown, dcFree, dc].
// Partial or broken-only readings cannot establish a full station.
export function state(p) {
  if (!Array.isArray(p) || p.length < 6) return 0;
  for (let i = 2; i <= 5; i++) if (!Number.isSafeInteger(p[i]) || p[i] < 0) return 0;
  if (p[2] > 0) return FREE;
  return p[3] > 0 && !p[4] && !p[5] ? FULL : 0;
}

export function eligible(country, station, feed, now) {
  if (!supported(country) || !snapshot(feed, now)) return false;
  const grid = Math.floor(station[0] * 100) + ':' + Math.floor(station[1] * 100);
  const ids = feed.g?.[grid] || [];
  const matches = ids.filter(i => feed.p[i][0] === station[0] && feed.p[i][1] === station[1]);
  return matches.length === 1 && !!state(feed.p[matches[0]]);
}

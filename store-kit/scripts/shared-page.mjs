// Builds s/index.html, the small page at evpark.si/s/#CODE that opens the residents' shared chargers in a browser.
// The page is the app's own screen: its code, styles and words are taken from index.html and i18n.js and put into
// store-kit/queue/page.html. Run it after a change in any of the three:
//   node store-kit/scripts/shared-page.mjs            writes s/index.html
//   node store-kit/scripts/shared-page.mjs --check    fails when s/index.html is not what the sources give now
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url), read = p => readFileSync(new URL(p, ROOT), 'utf8');
const app = read('index.html'), shell = read('store-kit/queue/page.html');
const die = m => { console.error('shared-page: ' + m); process.exit(1); };
const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0 || s.indexOf(a, i + 1) > -1) die('not found once: ' + a); return s.slice(i, j); };

// The screen's code, and the page-wide helpers it calls: whole statements that start a line in index.html and end where a line ends
const block = between(app, '/* ---------- Shared chargers (flag bq)', '/* ---------- Shared chargers: end of what evpark.si/s/ is built from');
const lines = app.split('\n');
function statement(start) {
  const at = lines.flatMap((l, i) => l.startsWith(start) ? [i] : []); if (at.length !== 1) die(at.length + ' lines start with: ' + start);
  for (let n = 1, s = ''; n < 12; n++) { s = lines.slice(at[0], at[0] + n).join('\n'); try { new vm.Script(s); if (/[;}]\s*$/.test(s)) return s; } catch { /* goes on in the next line */ } }
  die('no end of: ' + start); }
const helpers = ['var $ = ', 'var LANGS = ', 'var CTRYS = ', 'function mLang(', 'var FX = ', 'function dSym(', 'function sym(', 'function Tf(', 'function hesc(', 'function fx(', 'function nf(', 'function fmtMin(', 'function clockAt(', 'function pct(', 'function cln(',
  'function cmGet(', 'function cmPut(', 'function cmFocus('].map(statement).join('\n');
const language = between(app, "var saved = null, ui = null;", '\n/* ---------- App: a welcome').replace(/\/\*[\s\S]*?\*\//g, '').trim();
const strip = s => s.replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*\n/gm, '');   // comments that stand on their own lines

// Words: every key of i18n.js that stands as a text in this code
const box = {}; vm.runInNewContext(read('i18n.js') + '\nthis.I = I18N;', box);
const code = shell + helpers + block, words = {};
for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { const k = (m[1] ?? m[2]).replace(/\\(.)/g, '$1'); if (box.I[k]) words[k] = box.I[k]; }
for (const m of block.matchAll(/(?:Tf\(|bqB\('[a-z]+', )'((?:[^'\\]|\\.)*)'/g)) { const k = m[1].replace(/\\(.)/g, '$1'); if (!words[k]) die('no translation: ' + k); }

// Styles: the rules of index.html whose classes and ids this screen uses, and the colours they need (the last definition wins, as on the page)
const used = new Set(block.match(/\b(?:cm|bq|si)-[a-z0-9-]+|\brt-x\b|\bvh\b/g)), css = [...app.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
for (const s of ['bq-s0', 'bq-s1', 'bq-s2']) used.add(s);
const vars = { light: {}, dark: {} };
function rules(s) { const out = []; let i = 0; while (i < s.length) { const o = s.indexOf('{', i); if (o < 0) break; let d = 1, j = o + 1; for (; d && j < s.length; j++) d += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0; out.push([s.slice(i, o).trim(), s.slice(o + 1, j - 1).trim()]); i = j; } return out; }
const fits = sel => { if (/\.native|header|nav\b/.test(sel)) return false; const names = [...sel.replace(/\[[^\]]*\]/g, '').matchAll(/[.#]([\w-]+)/g)].map(m => m[1]); return names.length > 0 && names.every(n => used.has(n)); };
const split = sel => { const out = []; let d = 0, t = ''; for (const c of sel) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(t.trim()); t = ''; } else t += c; } return [...out, t.trim()]; };
const pick = list => list.map(([sel, body]) => [split(sel).filter(fits).join(','), body]).filter(r => r[0]).map(([sel, body]) => sel + '{' + body + '}');
const root = (sel, body, to) => { if (/^:root\b/.test(sel)) for (const m of body.matchAll(/(--[\w-]+):([^;]+)/g)) to[m[1]] = m[2].trim(); };
const sheet = [];
for (const [sel, body] of rules(css)) {
  if (sel.startsWith('@media')) { const inner = rules(body), got = pick(inner); if (/prefers-color-scheme:\s*dark/.test(sel)) for (const [s, b] of inner) root(s, b, vars.dark); if (got.length) sheet.push(sel + '{' + got.join('') + '}'); }
  else if (sel === ':root') root(sel, body, vars.light); else if (!sel.startsWith('@') && !sel.startsWith(':root')) sheet.push(...pick([[sel, body]])); }
const need = new Set([...(sheet.join('') + shell).matchAll(/var\((--[\w-]+)/g)].map(m => m[1])), font = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const decl = o => Object.keys(o).filter(k => need.has(k)).map(k => k + ':' + (/^--(display|body)$/.test(k) ? font : o[k])).join(';');
const colours = ':root{color-scheme:light;' + decl(vars.light) + '}\n@media (prefers-color-scheme:dark){:root{color-scheme:dark;' + decl(vars.dark) + '}}';

const put = (s, k, v) => { if (s.split('/*' + k + '*/').length !== 2) die('no place for ' + k); return s.replace('/*' + k + '*/', () => v); };
let page = shell; for (const [k, v] of [['VARS', colours], ['CSS', sheet.join('\n')], ['I18N', 'var I18N = ' + JSON.stringify(words) + ';'], ['HELPERS', strip(helpers)], ['BLOCK', strip(block).trim()], ['LANG', language]]) page = put(page, k, v);
const script = between(page, '<script>', '</script>').slice(8), style = between(page, '<style>', '</style>').slice(7);
try { new vm.Script(script); } catch (e) { die('the script does not parse: ' + e.message); }
// Only this script and this style run, and only the queue server is asked
const sha = s => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'";
const csp = "default-src 'none'; script-src " + sha(script) + '; style-src ' + sha(style) + "; img-src 'self' data:; connect-src https://evpark-queue.vardan.systems; base-uri 'none'; form-action 'none'";
page = page.replace('<meta charset="utf-8">\n', m => m + '<!-- Built by store-kit/scripts/shared-page.mjs from store-kit/queue/page.html, index.html and i18n.js: change those, then run it. -->\n<meta http-equiv="Content-Security-Policy" content="' + csp + '">\n');

const out = new URL('s/index.html', ROOT);
if (process.argv.includes('--check')) { if (read('s/index.html') !== page) die('s/index.html is not up to date: run node store-kit/scripts/shared-page.mjs'); console.log('s/index.html is up to date'); }
else { writeFileSync(out, page); console.log('s/index.html: ' + Buffer.byteLength(page) + ' bytes, ' + Object.keys(words).length + ' texts, ' + sheet.length + ' style rules'); }

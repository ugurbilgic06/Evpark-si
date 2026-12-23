import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

// The device bundle and the browser checks use exactly the same injection points.
export function appHtml(flags, html = read('../index.html')) {
  const anchor = '<script src="i18n.js"></script>';
  const slot = '/* APP_DESIGN */';
  for (const marker of [anchor, slot]) {
    if (html.split(marker).length !== 2) throw new Error('Missing or ambiguous ' + marker);
  }
  if (html.lastIndexOf('</style>') > html.indexOf(anchor)) throw new Error('Unexpected late style');
  const css = flags.design ? '<style id="app-design">\n' + read('app-design.css') + '</style>\n' : '';
  if (flags.design) html = html.replace(anchor, () => read('app-icons.svg') + '\n' + anchor);
  return html.replace(anchor, () => css + '<script>window.EVP_FLAGS = ' + JSON.stringify(flags) + ';</script>\n' + anchor)
    .replace(slot, () => flags.design ? read('app-design.js') : '');
}

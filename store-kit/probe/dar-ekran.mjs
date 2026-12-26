// node store-kit/probe/dar-ekran.mjs — harita karoları ve rota yanıtları yerel.
import { open, report, run } from '../scripts/check-browser.mjs';
import { scene } from '../scripts/check-screens.mjs';

export function favoriler() {
  const sil = document.querySelector('#fav-list .fav-x');
  const fark = sil.scrollWidth - sil.clientWidth;
  if (sil.textContent !== 'Verwijderen' || sil.offsetHeight < 44 || fark > 0)
    throw Error(sil.textContent + ' taşma ' + fark + ' px');
}

export function sarjPlani() {
  const bul = s => document.querySelector(s);
  const panel = bul('#rt'), basla = bul('#rt-go');
  const r = basla.getBoundingClientRect(), sekme = bul('nav.tabs').getBoundingClientRect();
  if (panel.scrollTop || basla.disabled || r.height < 44 || r.top < 0 ||
      r.bottom > Math.min(sekme.top, panel.getBoundingClientRect().bottom))
    throw Error('Başlat alt kenarı ' + r.bottom + ', sekmeler ' + sekme.top);
  if (bul('#rt .ev-plan-scroll').clientHeight < 44 || bul('#rt .ev-add').offsetHeight < 44)
    throw Error('Durak listesi veya durak ekleme düğmesi 44 px altında');
}

if (import.meta.main) await run(async browser => {
  const { page, context, errors } = await open(browser, { size:[320,568], tiles:false });
  try {
    for (const [ad, diller, dene] of [
      ['favoriler', ['nl'], favoriler],
      ['sarj-plani', ['de','es','fr','pt','nl','pl','ru'], sarjPlani]
    ]) for (const dil of diller) {
      const etiket = ad + '/' + dil;
      try {
        await scene(page, ad, dil);
        await page.evaluate(dene);
        report(etiket, true, 1);
      } catch (e) { report(etiket, false, 1, e.message); }
    }
    report('konsol hatası', !errors.length, errors.length, errors.join(' '));
  } finally { await context.close(); }
});

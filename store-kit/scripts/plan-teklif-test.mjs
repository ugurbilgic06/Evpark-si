// Long route: the free offer says how many stops; with Plus the whole plan opens in a map app. SHOTS=dir saves screenshots.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {open,report} from './check-browser.mjs';
import {scene} from './check-screens.mjs';

const browser=await chromium.launch();
for (const [lang,locked] of [['tr',true],['de',true],['tr',false],['en',false]]){
  const s=await open(browser,{}), page=s.page;
  try{
    await scene(page,'sarj-plani',lang);
    // The same long trip without a stop of the driver's own
    await page.evaluate(locked=>{ if (locked) fixture.lockPlus(); const t=fixture.plan; fixture.rtClear(); fixture.routeTo({la:t.la,lo:t.lo,n:t.n,me:t.me}); },locked);
    const el=page.locator(locked?'#rt-al .rt-plus':'#rt-al .rt-exp').first();
    await el.waitFor();
    if (locked){
      assert.match(await el.locator('small').innerText(),/\d/);
      assert.equal(await page.locator('#rt-al .rt-exp').count(),0);
    } else {
      const href=await el.locator('a').last().getAttribute('href');
      assert.match(href,/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&.*destination=[\d.,]+.*waypoints=[\d.%A-C]+/);
    }
    await el.scrollIntoViewIfNeeded();
    if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/${locked?'teklif':'plan'}-${lang}.png`});
    report(`${locked?'teklif':'harita'}/${lang}`,true,await el.innerText());
  }catch(e){report(`${locked?'teklif':'harita'}/${lang}`,false,1,e.stack);process.exitCode=1;}
  await s.context.close();
}
await browser.close();

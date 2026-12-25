// Long route: the free offer says how many stops (without the charge, no number); with Plus the whole plan opens in a map app. SHOTS=dir saves screenshots.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {open,origin,report} from './check-browser.mjs';
import {scene} from './check-screens.mjs';

// What the plan brings is the first line of the offer and shows without scrolling
async function firstLine(page){
  await page.waitForTimeout(400);
  return page.evaluate(()=>{
    const line=document.querySelector('#rt-al .rt-plus').firstElementChild;
    const box=document.querySelector('.ev-plan-scroll');
    return {text:line.innerText,seen:box.scrollTop===0 && line.getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom};
  });
}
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
      const line=await firstLine(page);
      assert.match(line.text,/\d/);
      if (lang==='tr') assert.ok(line.seen); // the card's foot takes one line more in German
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
// The charge not entered yet: the offer without a number, the sheet, the purchase, the question for the charge, then the plan
for (const [name,to,offer,say] of [['Sivas',[37.01,39.75],true,true],['Kırıkkale',[33.51,39.84],true,false],['Bolu',[31.6,40.73],false]]){
  const s=await open(browser,{store:'ok'}), page=s.page;
  try{
    await page.addInitScript(()=>localStorage.removeItem('evpark-level'));
    await page.reload();
    await page.waitForFunction(()=>window.fixture?.ready() && fixture.plusState.ready);
    await page.evaluate(({to,from,name})=>fixture.routeTo({...fixture.target(to,name),me:from}),{to,from:origin.slice().reverse(),name});
    await page.locator('#rt-al .ev-fast a').first().waitFor({state:'attached'});
    assert.match(await page.locator('#ev-route-level').innerText(),/Şarj durumunu girin/);
    const el=page.locator('#rt-al .rt-plus');
    assert.equal(await el.count(),offer?1:0);
    if (offer){
      assert.doesNotMatch(await el.innerText(),/\d/);
      assert.deepEqual(await firstLine(page),{text:'Nerede durup ne kadar şarj edeceğiniz',seen:true});
      await el.click();
      // The sheet names the stop only when a full battery would not reach either
      assert.equal(await page.locator('#plus-ctx').isVisible(),say);
      await page.click('#plus-go');
      await page.locator('#ev-level').waitFor({state:'visible'});
      assert.equal(await page.locator('dialog[open]').count(),1);
      assert.equal(await el.count(),0);
      await page.fill('#ev-level','60');
      await page.click('.ev-modal[open] .ev-yellow');
      await page.locator('.ev-suggestion').first().waitFor();
      assert.ok(await page.locator('#rt-al .rt-plan').count());
    }
    assert.deepEqual(s.errors.filter(e=>!/404/.test(e)),[]);
    report('şarj girilmemiş/'+name,true,1);
  }catch(e){report('şarj girilmemiş/'+name,false,1,e.stack);process.exitCode=1;}
  await s.context.close();
}
await browser.close();

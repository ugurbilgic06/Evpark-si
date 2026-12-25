// The Plus row under My car and the Plus sheet with a mock store: the free trial only as the store gives it. No real purchase.
import assert from 'node:assert/strict';
import {open,report,run} from './check-browser.mjs';

const text=(page,selector)=>page.locator(selector).evaluate(e=>e.textContent);
const language=(page,l)=>page.evaluate(l=>fixture.language(l),l);

await run(async browser=>{
  for (const [name,{platform,status,days,store='ok'},row] of [
    ['iPhone, hak var',{platform:'ios',status:2,days:7},'7 gün ücretsiz dene'],
    ['iPhone, hak bitmiş',{platform:'ios',status:1,days:7},''],
    ['Android, mağaza veriyor',{platform:'android',days:14},'14 gün ücretsiz dene'],
    ['Android, mağaza vermiyor',{platform:'android'},''],
    ['ürün yok',{platform:'ios',status:2,days:7,store:'fail'},null]
  ]){
    const s=await open(browser,{store,voicePlatform:platform}), page=s.page;
    try{
      await page.addInitScript(({status,days})=>{
        const P=Capacitor.Plugins.Purchases, offers=P.getOfferings;
        P.getOfferings=async()=>{
          const o=await offers();
          for (const p of o.current.availablePackages){
            p.product.price=p.packageType==='ANNUAL'?100:10;
            if (days && p.packageType==='ANNUAL') p.product.introPrice={price:0,periodUnit:'DAY',periodNumberOfUnits:days};
          }
          return o;
        };
        P.checkTrialOrIntroductoryPriceEligibility=async()=>({ANNUAL:{status}});
      },{status,days});
      await page.reload();
      await page.waitForFunction(()=>window.fixture?.ready() && (fixture.plusState.ready || fixture.plusState.error));
      await page.evaluate(()=>fixture.view('home'));
      assert.equal(await page.locator('#mc-plus').isVisible(),row!==null);
      if (row!==null){
        assert.equal(await text(page,'#mc-plus-s'),row);
        await page.click('#mc-plus');
        assert.equal(await page.locator('#plus-go').innerText()===row,row!=='');
        // After another plan was picked the row still opens the plan it speaks about
        await page.click('.plus-p[data-i="1"]');
        assert.notEqual(await page.locator('#plus-go').innerText(),row);
        await page.click('#plus-x');
        assert.equal(await text(page,'#mc-plus-s'),row);
        await page.click('#mc-plus');
        assert.equal(await page.locator('.plus-p[data-i="0"]').getAttribute('aria-checked'),'true');
        assert.equal(await page.locator('#plus-go').innerText()===row,row!=='');
        // The sheet also says what stays free
        assert.equal(await text(page,'.plus-s > .plus-d'),'Şarj bulma, fiyatlar, rotalar ve şehir rehberleri ücretsizdir ve hesap gerektirmez.');
        await language(page,'de');
        assert.equal(await text(page,'.plus-s > .plus-d'),'Ladestationen, Preise, Routen und Stadtführer sind kostenlos und ohne Konto.');
        assert.equal(await text(page,'#mc-plus-s'),row && row.split(' ')[0]+' Tage kostenlos testen');
        await language(page,'tr');
        await page.click('#plus-go');
        await page.waitForFunction(()=>fixture.plusState.on);
        assert.equal(await text(page,'#mc-plus-s'),'Etkin');
      }
      report('Arabam satırı/'+name,true,1);
    }catch(e){report('Arabam satırı/'+name,false,1,e.stack);}
    await s.context.close();
  }
});

// Run outside the sandbox. check-browser intercepts all traffic, tiles stay mocked.
import assert from 'node:assert/strict';
import {open,run,report,save,sizes} from '../scripts/check-browser.mjs';
import {appHtml} from '../scripts/app-html.mjs';
import {bundle} from './uret.js';
import {lists} from './say.js';

const base='https://packs.invalid/v1';
function build(flags,html) {
  return appHtml({...flags,voicePacks:base},html).replace('var refreshVoice = navVoiceSettings();',`
    window.setTestPlus = on=>plusSet({entitlements:{active:on?{plus:{}}:{}}});
    const mockCache=new Set();
    navSpeechPlugin().voicePack=async ({id,raw})=>{
      if(raw){
        const pack=JSON.parse(raw);
        if(pack.id!==id || !pack.clips.length) throw Error();
        mockCache.add(id);
      }
      return {ready:mockCache.has(id)};
    };
    var refreshVoice = navVoiceSettings();
  `);
}
await run(async browser=>{
  for (const voicePlatform of ['ios','android']) for (const size of sizes) {
    const title='Plus '+voicePlatform+' '+size.join('x');
    let app;
    try {
      app=await open(browser,{build,size,voicePlatform,theme:voicePlatform==='ios'?'gun':'gece'});
      const {page,errors}=app;
      const urls=[];
      await page.route(base+'/**',async route=>{
        const url=route.request().url(),id=url.split('/').pop().split('.')[0];
        urls.push(url);
        if (id==='tr-4') await new Promise(r=>setTimeout(r,350));
        const body=id==='tr-5' ? '{}' : bundle(id,lists.tr,()=>Buffer.from('0000ftyp-test-only'));
        await route.fulfill({body,contentType:'application/json',headers:{'access-control-allow-origin':'*'}}).catch(()=>{});
      });
      const panel=page.locator('#ev-voice'),packs=panel.locator('select').nth(2),listen=panel.locator('button');
      await page.evaluate(()=>fixture.view('home'));
      await panel.locator('summary').click();
      assert.equal(await packs.isVisible(),false);
      await page.evaluate(()=>setTestPlus(true));
      await packs.waitFor();
      assert.equal(await packs.locator('option').count(),7);
      assert.equal(await packs.locator('option').nth(3).textContent(),'Enerjik kadın');
      await packs.selectOption('3');
      await page.waitForFunction(()=>carStates.at(-1)?.pack==='tr-3');
      await listen.click();
      const p=await page.evaluate(()=>prompts.at(-1));
      assert.equal(p.pack,'tr-3');
      assert.deepEqual(p.parts,['300 metre sonra ','Sağa dönün']);
      await packs.selectOption('5');
      await panel.locator('[role=status]').filter({hasText:'indirilemedi'}).waitFor();
      assert.equal(await packs.inputValue(),'3');
      await packs.selectOption('4');
      await page.evaluate(()=>fixture.language('de'));
      await page.waitForTimeout(450);
      assert.equal(await packs.inputValue(),'');
      for (const l of ['de','ar','ja','tr']) {
        await page.evaluate(l=>fixture.language(l),l);
        assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await save('ses/'+voicePlatform+'-'+size.join('x')+'-'+l+'.png',await panel.screenshot());
      }
      assert.equal(await packs.inputValue(),'3');
      await packs.selectOption('');
      await packs.selectOption('3');
      await listen.click();
      assert.equal(urls.filter(u=>u===base+'/tr-3.json').length,1);
      await page.evaluate(()=>Object.defineProperty(navigator,'onLine',{value:false,configurable:true}));
      await listen.click();
      assert.equal(await page.evaluate(()=>prompts.at(-1).pack),'tr-3'); // downloaded packs play offline
      await page.evaluate(()=>{delete navigator.onLine;setTestPlus(false);});
      assert.equal(await packs.isVisible(),false);
      assert.equal(await page.evaluate(()=>carStates.at(-1).pack),'');
      assert.deepEqual(errors,[]);
      report(title,true,1);
    } catch(e) {report(title,false,1,e.stack);}
    finally {await app?.context.close();}
  }
});

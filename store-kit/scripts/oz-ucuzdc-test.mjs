// node store-kit/scripts/oz-ucuzdc-test.mjs
// Chromium checks the bundle and the unchanged phone/site surfaces. The grids
// themselves require CarPlay and Android Auto. All requests are intercepted.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {appHtml} from './app-html.mjs';
import {open,deadline,report,origin,end} from './check-browser.mjs';
import {carDC} from './ucuzdc.mjs';
import {together} from './oz-ucuzdc-core-test.mjs';

async function scenario(browser,options,check) {
  const {page,context,errors}=await open(browser,{size:[360,640],...options,tiles:false});
  try {
    assert.equal(new URL(page.url()).hostname,'127.0.0.1');
    await deadline(check(page),20000);
    assert.deepEqual(errors,[]);
  } finally { await deadline(context.close(),5000); }
}
async function checks(browser) {
  await scenario(browser,{kind:'site'},async page=>{
    assert.equal(await page.evaluate(()=>window.EVP_FLAGS?.ucuzdc),undefined);
    assert.equal(await page.locator('[id*="ucuzdc"]').count(),0);
    report('site değişmedi',true,1);
  });
  for (const [platform,theme,car] of [['ios','gun',1],['android','gece',0]]) {
    let controls;
    for (const ucuzdc of [0,1]) {
      const build=(flags,source)=>appHtml({...flags,...together,car,ucuzdc},source);
      await scenario(browser,{build,theme,voicePlatform:platform,store:'ok'},async page=>{
        const [flags,tariffs,feed]=await page.evaluate(async()=>[
          window.EVP_FLAGS,await (await fetch('/tariffs.json')).json(),await (await fetch('/data/fiyat.json')).json()
        ]);
        assert.equal(flags.ucuzdc,ucuzdc);
        const bundle=carDC(flags,tariffs,feed);
        if (ucuzdc) {
          assert.deepEqual(bundle.ranges.tr.Trugo,[12,14.98]);
          assert.deepEqual(bundle.rules.fr.TotalEnergies,{through:50,prices:[.52,.55]});
          assert.equal(bundle.rules.au['Ampol AmpCharge'].alias,'AmpCharge');
          const host=new RegExp(bundle.rules.en['Pod Point (Tesco)'].site,'i');
          assert.ok(host.test('Pod Point, Tesco Extra Car Park') && !host.test('Lidl-Newbury'));
        }
        else assert.equal(bundle,null);
        await page.waitForFunction(()=>fixture.plusState.locked);
        await page.evaluate(({origin,end})=>{
          fixture.carState();
          fixture.routeTo({...fixture.target(end,'Son'),me:origin.slice().reverse()});
        },{origin,end});
        await page.waitForFunction(()=>document.querySelector('#rt-m')?.textContent.includes('km'));
        await page.waitForSelector('#rt-go');
        const result=await page.evaluate(async()=>{
          await document.fonts.ready;
          return {
            controls:Array.from(document.querySelectorAll('#rt button[id],#rt select[id]'),b=>b.id),
            overflow:[document.documentElement,document.querySelector('#rt')].some(e=>e.scrollWidth>e.clientWidth+1),
            bridge:carStates.some(o=>o.lang==='tr'), handoffs:handoffs.length,
            extra:!!document.querySelector('[id*="ucuzdc"],#plus[open]') || document.body.innerText.includes('Ucuz DC')
          };
        });
        if (!ucuzdc) controls=result.controls;
        assert.deepEqual(result,{controls,overflow:false,bridge:!!car,handoffs:0,extra:false});
        report(platform+' / '+theme+' / ücretsiz, rota paneli ve paket bayrağı '+ucuzdc,true,1);
      });
    }
  }
}
let browser;
const watchdog=setTimeout(()=>{console.error('Zaman aşımı');process.exit(1);},150000);
try {
  browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM||undefined,timeout:20000,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic',
      '--disable-features=MediaRouter','--enable-unsafe-swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  await deadline(checks(browser),115000);
} catch(e) { report('ucuzdc',false,1,e.stack); process.exitCode=1; }
finally {
  if (browser) await deadline(browser.close(),8000).catch(e=>report('kapatma',false,1,e.message));
  clearTimeout(watchdog);
}

// Run in this Node process. Reuse the existing network isolation and reporting.
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
const carBase=new URL('../../../taban-arac/',import.meta.url);
// check-browser defaults to the workspace's taban/ when there is no dedicated car baseline.
if(existsSync(new URL('index.html',carBase))) process.env.TABAN ??= fileURLToPath(carBase);
process.env.EVP_ARAC_CHECK='1';
process.env.PLAYWRIGHT_BROWSERS_PATH ??= fileURLToPath(new URL('../../../pw-browsers/',import.meta.url));
const {report}=await import('./check-browser.mjs');
for(const suite of ['nav-search-test','koseler-check','site-check','tasarim-check']){
  try { await import('./'+suite+'.mjs'); }
  catch(e){ report(suite+'/tr yükleme',false,1,e.stack); }
}

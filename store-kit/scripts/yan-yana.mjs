import sharp from 'sharp';
import {run,themes,report,save} from './check-browser.mjs';
import {matrix,reference} from './check-screens.mjs';

await run(browser=>matrix(browser,{sizes:[[390,844]],themes,languages:['tr'],compare:true},async({app,ref,name,label,theme})=>{
  const left=await reference(ref.page,name);
  const right=await app.page.screenshot({animations:'disabled'});
  const {data,info}=await sharp({create:{width:780,height:844,channels:3,background:'#fff'}})
    .composite([{input:left,top:0,left:0},{input:right,top:0,left:390}])
    .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer({resolveWithObject:true});
  await save('yan-yana/'+name+'-'+theme+'.jpg',data);
  report(label+' JPG',info.width===780 && info.height===844,info.size,'bayt');
}));

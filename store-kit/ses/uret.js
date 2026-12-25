// Node 22+, macOS. Only an explicit --produce run can contact OpenRouter.
const fs = require('node:fs'), path = require('node:path'), {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {parseArgs} = require('node:util');
const {lists,estimate} = require('./say.js');

const model = 'google/gemini-3.8-flash-tts';
const voices = [
  ['Sulafat','calm, warm woman, unhurried'],
  ['Iapetus','calm, relaxed man, clear and even'],
  ['Laomedeia','energetic, cheerful young woman, lively but clear'],
  ['Puck','energetic, upbeat man, lively but clear'],
  ['Kore','crisp, professional woman'],
  ['Algieba','deep, confident man, composed']
];
const locales = {tr:'tr-TR',en:'en-GB',de:'de-DE',es:'es-ES',fr:'fr-FR',it:'it-IT',pt:'pt-PT',
  nl:'nl-NL',pl:'pl-PL',ru:'ru-RU',ar:'ar-SA',ko:'ko-KR',zh:'zh-TW',ja:'ja-JP'};
const digest = bytes => createHash('sha256').update(bytes).digest('base64url');
function request(lang, voice, row) {
  const [name,style] = voices[voice-1];
  const cadence = row.kind==='prefix' ? 'Mid-sentence distance lead-in, continuing intonation, no final pause.' :
    'Clear concise driving instruction. No introductory words.';
  // The pilot showed three readings to pin down: "In 1.0 miles", a bare
  // "Start the route" read as "Starting", and Turkish "mph" spelled as letters.
  let input = row.text.trim();
  if (lang==='en' && row.text==='In 1.0 miles, ') input = 'In one mile,';
  if (lang==='en' && input==='Start the route') input = 'Start the route.';
  if (lang==='tr') input = input.replace(/(\d+) mph$/, 'saatte $1 mil');
  return {model,voice:name,input,response_format:'pcm',
    instructions:`Speak only the input in ${locales[lang]}. Navigation voice: ${style}. ${cadence} Read units and numbers naturally.`};
}
function wav(pcm, prefix) {
  // OpenRouter PCM is signed s16le, 24 kHz mono. Leave a small margin at
  // each end. In particular a distance must join its instruction smoothly.
  if (pcm.length%2 || pcm.length<4800 || pcm.length>48000*16) throw Error('PCM uzunluğu geçersiz');
  let first=0, last=pcm.length;
  while (first<last && Math.abs(pcm.readInt16LE(first))<120) first+=2;
  while (last>first && Math.abs(pcm.readInt16LE(last-2))<120) last-=2;
  if (last-first<2400) throw Error('Sessiz veya çok kısa kayıt');
  pcm=pcm.subarray(Math.max(0,first-48*45),Math.min(pcm.length,last+48*(prefix?50:110)));
  const h=Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36+pcm.length,4); h.write('WAVEfmt ',8);
  h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22);
  h.writeUInt32LE(24000,24); h.writeUInt32LE(48000,28); h.writeUInt16LE(2,32);
  h.writeUInt16LE(16,34); h.write('data',36); h.writeUInt32LE(pcm.length,40);
  return Buffer.concat([h,pcm]);
}
function convert(pcm, prefix, dest) {
  const input=dest+'.wav', tmp=dest+'.tmp.m4a';
  fs.writeFileSync(input,wav(pcm,prefix));
  try {
    fs.rmSync(tmp,{force:true});
    const result=spawnSync('/usr/bin/afconvert',['-f','m4af','-d','aac@24000','-b','32000',input,tmp],
      {env:{PATH:'/usr/bin:/bin'},stdio:'ignore'});
    if (result.status!==0) throw Error('afconvert başarısız');
    checkAudio(fs.readFileSync(tmp));
    fs.renameSync(tmp,dest);
  } finally { fs.rmSync(input,{force:true}); fs.rmSync(tmp,{force:true}); }
}
function checkAudio(bytes) {
  if (bytes.length<16 || bytes.length>128000 || bytes.toString('ascii',4,8)!=='ftyp') throw Error('M4A geçersiz');
}
function bundle(id, rows, audio) {
  const seen=new Set();
  const clips=rows.map((row,i)=>{
    for (const k of row.keys) {
      if (!k || seen.has(k)) throw Error('Geçersiz veya yinelenen metin');
      seen.add(k);
    }
    const bytes=audio(i);
    checkAudio(bytes);
    return {keys:row.keys,sha256:digest(bytes),audio:bytes.toString('base64')};
  });
  const raw=JSON.stringify({version:1,id,clips});
  if (Buffer.byteLength(raw)>8000000) throw Error('Paket çok büyük');
  return raw;
}
function save(file,data) {
  fs.writeFileSync(file+'.tmp',data);
  fs.renameSync(file+'.tmp',file);
}
function reserve(spent, amount, cap) {
  if (!(cap>0 && cap<=30 && spent>=0 && amount>0 && spent+amount<=cap)) throw Error('Harcama tavanı');
  return spent+amount;
}
async function api(endpoint, body) {
  const key=process.env.OPENROUTER_API_KEY;
  if (!key) throw Error('OPENROUTER_API_KEY ortamda bulunamadı');
  let res;
  try {
    res=await fetch('https://openrouter.ai/api/v1/'+endpoint,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(90000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
  } catch { throw Error('OpenRouter bağlantı hatası'); }
  if (!res.ok) throw Error('OpenRouter HTTP '+res.status);
  return res;
}
async function budget(cap) {
  const {data}=await (await api('key')).json();
  // A client estimate alone cannot enforce a provider-side dollar ceiling.
  if (!(data?.limit>0 && data.limit<=cap && !data.limit_reset &&
        Number.isFinite(data.usage) && data.usage>=0)) throw Error('Bu işe ayrılmış, sıfırlanmayan ve tavanla sınırlı anahtar gerekli');
  return data;
}
function plan(lists,dir) {
  const jobs=[];
  for (const [lang,rows] of Object.entries(lists)) for (let voice=1;voice<=6;voice++) {
    const id=lang+'-'+voice;
    const items=rows.map(row=>{
      const body=request(lang,voice,row);
      const base=path.join(dir,'cache',digest(JSON.stringify(body)));
      return {row,body,base};
    });
    jobs.push({id,rows,items,pilot:['tr','en'].includes(lang)});
  }
  return jobs;
}
function review(jobs, dir, required) {
  const samples=[];
  for (const job of jobs.filter(j=>j.pilot)) {
    const rows=job.items;
    for (const item of [rows[0],rows.find(x=>x.row.text.includes('300 ')),rows.find(x=>x.row.kind==='instruction'),
      rows.find(x=>x.row.kind==='then' && x.row.text.includes('2')),rows.find(x=>x.row.kind==='alert'),
      rows.find(x=>x.row.text.includes('50 mph'))]) {
      const file=item.base+'.m4a';
      samples.push({id:job.id,file:path.relative(dir,file),sha256:digest(fs.readFileSync(file)),expected:item.row.text});
    }
  }
  save(path.join(dir,'samples.json'),JSON.stringify(samples,null,2));
  if (!required) return;
  const checked=JSON.parse(fs.readFileSync(path.join(dir,'stt.json'),'utf8'));
  for (const s of samples) {
    if (!checked.some(r=>r.sha256===s.sha256 && r.id===s.id && r.expected===s.expected &&
        typeof r.transcript==='string' && r.transcript.trim() && r.approved===true))
      throw Error('TR/EN örneklerinin STT incelemesi eksik');
  }
}
async function run(args) {
  const dir=path.resolve(args.out || 'evpark-voice-work');
  const jobs=plan(lists,dir);
  const price=Number(args.minute??0.0135), input=Number(args.input??1), cap=Number(args.cap??30);
  const items=jobs.flatMap(j=>j.items);
  const remaining=items.filter(x=>!fs.existsSync(x.base+'.m4a') && !fs.existsSync(x.base+'.pcm'));
  const {seconds,usd}=estimate(remaining.map(x=>x.row),price,input);
  console.log(items.length,'kayıt, kalan',remaining.length,'tahmini',Math.ceil(seconds/60),'dk,',usd.toFixed(2),'USD');
  if (!args.produce) return;
  if (!args.out || !args.cap || !args.minute || !args.input || !(price>0 && input>=0 && Number.isFinite(usd)))
    throw Error('Çıktı dizini, tavan ve doğrulanmış birim fiyatlar gerekli');
  fs.accessSync('/usr/bin/afconvert',fs.constants.X_OK);
  fs.mkdirSync(path.join(dir,'cache'),{recursive:true});
  fs.mkdirSync(path.join(dir,'packs'),{recursive:true});
  const lock=path.join(dir,'.lock'), ledger=path.join(dir,'budget.json');
  fs.writeFileSync(lock,'',{flag:'wx'});
  try {
    const previous=fs.existsSync(ledger)?JSON.parse(fs.readFileSync(ledger,'utf8')):{spent:0};
    let spent=previous.spent, limit=cap;
    reserve(spent,usd || 1e-9,cap);
    if (remaining.length) {
      const key=await budget(cap);
      spent=Math.max(spent,key.usage);
      limit=Math.min(cap,key.limit);
      reserve(spent,usd,limit);
    }
    let reviewed=false, inflight=0, failed=0;
    const width=Math.min(16,Math.max(1,Number(args.width??10)));
    const one=async({base,body,row})=>{
      const file=base+'.m4a', raw=base+'.pcm';
      if (fs.existsSync(file)) { checkAudio(fs.readFileSync(file)); return; }
      for (let attempt=0;attempt<4;attempt++) {
        if (!fs.existsSync(raw)) {
          if (Date.now()>=Date.parse('2026-12-31T00:00:00+03:00')) throw Error('Kayıt dönemi kapandı');
          // Every request in flight keeps its worst case reserved. Ambiguous failures stay spent.
          const worst=16/60*price+512/1e6*input;
          reserve(spent+inflight,worst,limit);
          inflight+=worst;
          save(ledger,JSON.stringify({spent:spent+inflight}));
          let bytes;
          try {
            const response=await api('audio/speech',body);
            if (!/^(audio\/|application\/octet-stream)/i.test(response.headers.get('content-type')||'')) throw Error('PCM yanıtı yok');
            bytes=Buffer.from(await response.arrayBuffer());
            spent+=bytes.length/48000/60*price+(65+Buffer.byteLength(body.input))/1e6*input;
          } catch (error) {
            if (error.message!=='OpenRouter HTTP 429') spent+=worst;
            inflight-=worst;
            await new Promise(r=>setTimeout(r,3000*(attempt+1)));
            continue;
          }
          inflight-=worst;
          save(ledger,JSON.stringify({spent:spent+inflight}));
          save(raw,bytes);
        }
        try { convert(fs.readFileSync(raw),row.kind==='prefix',file); fs.unlinkSync(raw); return; }
        catch { fs.rmSync(raw,{force:true}); }
      }
      failed++;
    };
    for (const job of jobs) {
      if (!job.pilot && !args.rest) break;
      if (!job.pilot && !reviewed) {
        review(jobs,dir,true);
        reviewed=true;
      }
      let next=0;
      const results=await Promise.allSettled(Array.from({length:width},async()=>{
        while (next<job.items.length) await one(job.items[next++]);
      }));
      const stop=results.find(r=>r.status==='rejected');
      if (stop) throw stop.reason;
      if (job.items.every(x=>fs.existsSync(x.base+'.m4a'))) {
        save(path.join(dir,'packs',job.id+'.json'),bundle(job.id,job.rows,i=>fs.readFileSync(job.items[i].base+'.m4a')));
        console.log(job.id,'hazır, sayaç',spent.toFixed(2),'USD');
      } else console.log(job.id,'eksik, başarısız toplam',failed);
      if (remaining.length) {
        spent=Math.max(spent,(await budget(cap)).usage);
        save(ledger,JSON.stringify({spent}));
      }
      if (failed>200) throw Error('Çok sayıda başarısız istek');
    }
    if (!args.rest) review(jobs,dir,false);
  } finally { fs.unlinkSync(lock); }
}
module.exports={request,bundle,wav,reserve,plan,review,run};
if (require.main===module) {
  const options={produce:{type:'boolean'},rest:{type:'boolean'}};
  for (const k of ['cap','minute','input','out','width']) options[k]={type:'string'};
  run(parseArgs({options}).values).catch(error=>{
    // Never log requests, response bodies, provider errors or environment values.
    console.error(error.constructor===Error && !error.code ? error.message : 'Dosya veya yanıt okunamadı.');
    process.exitCode=1;
  });
}

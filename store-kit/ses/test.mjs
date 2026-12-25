import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {lists} from './say.js';
import {bundle,request,reserve,review,plan,wav} from './uret.js';

const read = file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const html=read('../../index.html');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const base='https://packs.invalid/v1';
const fake=Buffer.from('0000ftyp-test-only');
function app(){
  const saved={},calls=[],navigator={onLine:true},installed=new Map(),fetches=[];
  const plugin={
    async voicePack({id,raw}){
      if (raw) {
        const pack=JSON.parse(raw);
        assert.equal(pack.id,id);
        const keys=new Set();
        for(const c of pack.clips){
          assert.equal(createHash('sha256').update(Buffer.from(c.audio,'base64')).digest('base64url'),c.sha256);
          c.keys.forEach(k=>keys.add(k));
        }
        installed.set(id,keys);
      }
      return {ready:installed.has(id)};
    },
    async prompt(o){
      const clips=o.parts?.every(k=>installed.get(o.pack)?.has(k));
      calls.push({...o,played:clips?'pack':'phone'});
    }
  };
  const Capacitor={Plugins:{EvparkCar:plugin}};
  const ctx=vm.createContext({saved,calls,navigator,installed,fetches,Capacitor,plugin,window:{Capacitor,navigator},
    async fetch(url,options){
      fetches.push(url);
      assert.equal(options.credentials,'omit');
      assert.equal(options.redirect,'error');
      const id=url.split('/').pop().split('.')[0];
      return new Response(bundle(id,lists[id.split('-')[0]],()=>fake));
    },
    cmGet:k=>saved[k]||{}, NV:{voice:true},NATIVE:true,CARG:false,NAVON:true,NAVF:{design:1,voicePacks:base},
    PLUS:{on:true,ent:'plus',info:{entitlements:{active:{plus:{}}}}},lang:'tr',ctry:'tr',mi:()=>ctx.miles,
    LANGS:'en tr de es fr it pt nl pl ru ar ko zh ja'.split(' ')});
  vm.runInContext([read('../../i18n.js'),section('function Tf(','\n'),section('function fx(','\n'),
    section('var NAVTTS =','function nvLc('),section('function nvLc(','\n'),section('function navTxt(','/* Which way'),
    section('function navVd(','function navVoiceSettings('),section('function navSayStep(','/* The screen stays'),
    section('function navCamCheck(','\nfunction ')].join('\n'),ctx);
  ctx.saved[ctx.navVoiceKey()]={voice:'female',speed:'slow',pack:'3'};
  return ctx;
}
test('14 dil, 6 ses, tüm eşikler, araç yazımları ve kamera hızları',()=>{
  const c=app(), json=JSON.parse(read('./cumleler.json'));
  assert.equal(Object.keys(lists).length,14);
  for (const [lang,rows] of Object.entries(lists)) {
    c.lang=lang;
    assert.deepEqual(json[lang],rows.map(x=>x.text));
    const keys=new Set(rows.flatMap(x=>x.keys));
    for(const miles of [true,false]){
      c.miles=miles;
      for(let n=0;n<=20000;n++){
        const d=c.navVd(n/10), key=c.Tf('In %s, %s',d,'');
        assert(keys.has(key),key);
        assert(keys.has(key.replace(/1[.,]0(?!\d)/,'1')));
      }
    }
    for (const x of ['15','72','82','140','160','43 mph','70 mph']) assert(keys.has(c.Tf('Speed limit %s',x)));
    if(lang==='ar') assert(keys.has(c.Tf('In %s, %s',c.Tf('%s miles','٠٫٣'),'')));
    for(const [i,name] of ['Sulafat','Iapetus','Laomedeia','Puck','Kore','Algieba'].entries()){
      const q=request(lang,i+1,rows[0]);
      assert.equal(q.voice,name);
      assert.equal(q.response_format,'pcm');
      assert.equal(q.model,'google/gemini-3.8-flash-tts');
      assert(q.instructions.includes('continuing intonation'));
      bundle(lang+'-'+(i+1),rows,()=>fake);
    }
  }
});
test('sahte paket, dil, kamera kuyruğu, eksik parça, çevrimdışı, süre ve kapalı bayrak',async()=>{
  const c=app(),signal=new AbortController().signal;
  c.NV.r={st:[{type:'turn',mod:'right',at:12,name:'Sokak adı'},{type:'roundabout',mod:'',exit:2,at:80}]};
  const turn=()=>{ c.navSayStep(0,300);return c.calls.at(-1); };
  assert.equal(turn().played,'phone');
  await c.navInstall(c.plugin,'tr-3',signal);
  await c.navInstall(c.plugin,'tr-3',signal);
  assert.deepEqual(c.fetches,[base+'/tr-3.json']);
  const prompt=turn();
  assert.equal(prompt.played,'pack');
  assert.equal(prompt.parts.length,3);
  assert.equal(prompt.parts[0],'300 metre sonra ');
  assert.equal(prompt.parts[1],'Sağa dönün');
  assert(!prompt.text.includes('Sokak'));
  c.NV.r.st[1].exit=9;
  assert.equal(turn().played,'phone');
  c.NV.r.st[1].exit=2;
  Object.assign(c,{camOk:()=>true,LAY:{cam:true},$:()=>({}),cockpit:null,hesc:s=>s,dist:String,liveDist:String});
  Object.assign(c.NV,{cams:[{at:200,ms:'55 mph'}],along:0,v:4,camSaid:{}});
  c.navCamCheck();
  assert(c.calls.at(-1).after && c.calls.at(-1).played==='pack');
  c.lang='de';assert.equal(turn().pack,undefined);
  c.lang='tr';c.navigator.onLine=false;
  assert.equal(turn().played,'pack'); // a downloaded pack needs no network
  await c.navInstall(c.plugin,'tr-3',signal);
  const info=c.PLUS.info;
  c.saved['evpark-plus-last']={until:0};c.PLUS.info=null;c.PLUS.on=false;
  assert.equal(turn().played,'pack'); // store not reachable yet: last known state
  c.saved['evpark-plus-last']={until:null};
  assert.equal(turn().pack,undefined);
  c.PLUS.info=info;c.PLUS.on=true;c.navigator.onLine=true;
  c.PLUS.info.entitlements.active.plus.expirationDate='2000-01-01';
  assert.equal(turn().pack,undefined);
  c.PLUS.info.entitlements.active.plus={};
  c.PLUS.on=false;assert.equal(turn().pack,undefined);
  c.PLUS.on=true;c.NAVF.voicePacks='';
  assert.equal(turn().pack,undefined);
  assert.equal(turn().speed,'slow');
  c.NV.voice=false;const n=c.calls.length;turn();assert.equal(c.calls.length,n);
});
test('bozuk ve yarım indirme',async()=>{
  const c=app();
  c.fetch=async()=>new Response('{');
  await assert.rejects(c.navInstall(c.plugin,'tr-3',new AbortController().signal));
  assert.equal(c.installed.size,0);
  await assert.rejects(c.navInstall(c.plugin,'tr-3',AbortSignal.abort()));
  assert.equal(c.installed.size,0);
});
test('harcama, sessiz girdi, önbellek ve STT kapısı',()=>{
  assert.throws(()=>reserve(29.999,0.002,30));
  assert.throws(()=>reserve(0,1,31));
  assert.throws(()=>reserve(1,1,1.5));
  assert.equal(reserve(1,1,2),2);
  assert.throws(()=>wav(Buffer.alloc(48000),true));
  const dir=fs.mkdtempSync(new URL('./.test-',import.meta.url));
  try {
    fs.mkdirSync(dir+'/cache');
    const jobs=plan({tr:lists.tr,en:lists.en},dir);
    for(const job of jobs) for(const x of job.items) fs.writeFileSync(x.base+'.m4a',fake);
    review(jobs,dir,false);
    const records=JSON.parse(fs.readFileSync(dir+'/samples.json'));
    assert.equal(records.length,72);
    fs.writeFileSync(dir+'/stt.json','[]');
    assert.throws(()=>review(jobs,dir,true));
    fs.writeFileSync(dir+'/stt.json',JSON.stringify(records.map(r=>({...r,approved:true,transcript:'mock'}))));
    review(jobs,dir,true);
  } finally { fs.rmSync(dir,{force:true,recursive:true}); }
});

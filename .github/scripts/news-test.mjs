// Offline parser, EV relevance and category checks. No publisher requests.
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {parse,category,refreshLanguage,refreshNews,sources} from './fetch-news.mjs';
import {pickStories} from './stories.mjs';
const date='2026-12-25T01:02:03.000Z', feed='https://example.org/ev/feed/';
const xml=`<rss><channel><item foo="bar"><title><![CDATA[EV & battery &#38; <em>range</em>]]></title>
  <description><![CDATA[<item><title>hidden</title></item>]]></description>
  <content:encoded><link>https://ignore.example/</link></content:encoded>
  <link>https://example.org/a?x=1&amp;y=2</link><pubDate>${date}</pubDate></item>
  <item><title>EV</title><link>javascript:bad()</link><dc:date>${date}</dc:date></item>
  <item><title>EV</title><link>https://example.org/b</link></item></channel></rss>`;
assert.deepEqual(parse(xml,'Paper',feed),[{t:'EV & battery & range',s:'Paper',u:'https://example.org/a?x=1&y=2',d:date}]);
const atom=`<feed><entry><title type="html">EV &amp; charging</title>
  <link rel="self" href="/self"/><link href='/article' rel='alternate'/>
  <published>${date}</published><updated>2026-12-26</updated><summary>Not included</summary></entry></feed>`;
assert.deepEqual(parse(atom,'Paper',feed),[{t:'EV & charging',s:'Paper',u:'https://example.org/article',d:date}]);
assert.deepEqual(parse(xml,'Journal du Geek',feed),[]);
assert.equal(parse(xml.replace('<pubDate>','<dc:creator>Jean</dc:creator><pubDate>'),'Journal du Geek',feed)[0].s,'Journal du Geek · Jean');
for (const [t,c] of [
  ['EV charging stations',0],['Elektrikli araçlarda batarya',1],['Elektroauto und Stromnetz',2],
  ['El futuro del coche eléctrico',3],['Une nouvelle voiture électrique',4],['Auto elettriche e ricarica',0],
  ['Carros elétricos e baterias',1],['Elektrische auto laden',0],['Samochody elektryczne',4],
  ['Электромобиль и зарядка',0],['سيارة كهربائية',4],['전기차 배터리',1],['電動車充電',0],['電気自動車の未来',3],
  ['Phone battery',-1],['Şarjı uzun giden telefon',-1],['USB charger',-1],['Electric bikes',-1]
]) assert.equal(category(t),c,t);
const a={t:'EV charging stations',u:'https://example.org/a',d:date}, b={...a,u:'https://example.org/b'};
assert.deepEqual(pickStories([[a,b]],new Set([b.u]),'en',[],6),[[b]]);
assert.deepEqual(parse(xml,'삼성전자 뉴스룸',feed),[]);
assert.deepEqual(parse(xml.replace('<pubDate>','<dc:creator>Guest</dc:creator><pubDate>'),'삼성전자 뉴스룸',feed),[]);
assert.equal(parse(xml.replace('<pubDate>','<dc:creator>Samsung Newsroom Korea</dc:creator><pubDate>'),'삼성전자 뉴스룸',feed).length,1);
assert.equal(category('Ev fiyatları yükseliyor','tr'),-1);
assert.equal(category('EV şarj istasyonu','tr'),0);

// #14–15, including headlines from the previous language files.
const headlines=[
  ['tr','Şarj İstasyonu',0],['tr','ELEKTRİKLİ ARAÇ',4],['tr','Yeni elektrikli otobüs hizmete girdi',4],
  ['tr','EV FİYATLARI UÇTU',-1],['tr','Evde elektrik kesildi, araçlar yolda kaldı',-1],
  ['tr','Telefonlar için kablosuz şarj istasyonu',-1],
  ['ja','トヨタが新型ＥＶを発売',4],['ja','電池廃棄量、２０年で倍増 ＥＶ拡大、国連がリサイクル訴え',1],
  ['ko','기아 PV5, 글로벌 누적 판매 7만 대 돌파',4],
  ['ko','고속도로 전기상용차 전용 충전소 문 열었다',0],
  ['ko','"충전비에 통행료까지 공짜"…BMW, 신형 iX3 일주일 무료 시승 확대',0],
  ['zh','【2026香港電動7人車推介】28.6萬起歐美國產12款MPV比較 平治SUV/Maxus/kia…',4],
  ['zh','國產電動私家車「撞穿牆飛落樓」事故 李耀培：不排除人為或機件故障籲廠方公開數據',4],
  ['zh','新能源汽车充电桩建设提速',0],['zh','手機快充新品發表',-1],
  ['ar','كيا PV7 2027 : شاحنة كهربائية 9 مقاعد ومساحة تحميل 8 أمتار مكعبة',4],
  ['ar','مواصفات مازدا CX-6e الكهربائية بمدى 484 كيلومتراً',4],
  ['ar','وزارة الكهرباء: ضبط شبكة تتلاعب بالمحوّلات الكهربائية القديمة',-1],
  ['fr','BMW M3 électrique : 650 km d’autonomie et 350 km récupérés en dix minutes, les objectifs de la future sportive',3],
  ['fr','Jusqu’à 5 000 km de recharge économisés par an : Renault ouvre la recharge bidirectionnelle aux copropriétés',0],
  ['fr',"Le Bayern devient le premier club de Bundesliga à utiliser un bus d'équipe 100 % électrique",4],
  ['fr','Réseau électrique : RTE conserve sa certification face au dossier',-1],
  ['de','BMW überarbeitet günstigstes Elektro-SUV mit mehr Reichweite',4],
  ['it','Hub di ricarica a Roma Corso Francia',0],['es','Los autobuses eléctricos llegan a Madrid',4],
  ['pt','Índia tem 43.029 pontos de carregamento',0],['nl','De auto opladen op de oprit van een ander',0],
  ['tr','Ev modelleri ve kiralar',-1],
  ['tr','EV batarya maliyetleri düştü',1],
  ['ru','Электрический кроссовер с запасом хода 500 км',4],
  ['ru','Первые электробусы получили новые батареи',1]
];
for(const [lang,title,want] of headlines) assert.equal(category(title,lang),want,title);

// #13 Only replace a language with five different stories, even on a partial success.
const dir=mkdtempSync(new URL('./news-test-',import.meta.url));
try {
  const old={updated:date,items:[{u:'https://news.google.com/old'}]}, now=Date.parse(date);
  const rows=['Tesla Berlin','Polestar Oslo','EV Brussels','Rivian California','Togg Istanbul'].map((t,i)=>({...a,t,u:feed+i}));
  const refresh=(lang,items)=>refreshLanguage(join(dir,lang+'.json'),lang,lang.toUpperCase(),items,old,now);
  const file=join(dir,'fr.json'), original=JSON.stringify(old,null,2);
  writeFileSync(file,original);
  assert.deepEqual(refresh('en',rows),{days:7,kept:false,count:5});
  const four=rows.slice(0,4), older=days=>({...rows[4],d:new Date(now-days*86400e3).toISOString()});
  assert.deepEqual(refresh('fr',[...four,rows[0],older(15)]),{days:14,kept:true,count:4});
  assert.equal(readFileSync(file,'utf8'),original);
  assert.deepEqual(refresh('fr',[...four,older(12)]),{days:14,kept:false,count:5});
  assert.equal(JSON.parse(readFileSync(file)).items.length,5);
  // #13 A successful language must not silence the warning for the rest.
  const saved={fetch:globalThis.fetch,log:console.log,warn:console.warn}, logs=[],warnings=[];
  try {
    globalThis.fetch=async url=>{
      if(url!==sources.en[0][1]) return new Response('',{status:503});
      const published=new Date().toUTCString();
      return new Response('<rss><channel>'+rows.map(r=>
        '<item><title>'+r.t+'</title><link>'+r.u+'</link><pubDate>'+published+'</pubDate></item>'
      ).join('')+'</channel></rss>');
    };
    console.log=(...args)=>logs.push(args.join(' '));
    console.warn=line=>warnings.push(line);
    writeFileSync(file,original);
    await refreshNews(dir);
    assert.equal(logs.filter(l=>l.includes(' HTTP ')).length,Object.values(sources).flat().length);
    assert.equal(logs.filter(l=>l.includes(' toplam ')).length,14);
    assert.equal(warnings.length,13);
    assert.ok(warnings.some(l=>l.includes('fr yetersiz') && l.includes('İngilizce')));
    const en=JSON.parse(readFileSync(join(dir,'en.json'))), fr=JSON.parse(readFileSync(file));
    assert.equal(fr.from,'en');
    assert.equal(fr.country,'FR');
    assert.deepEqual(fr.items,en.items);
    assert.equal(readdirSync(dir).length,14);
    // Without enough English stories nothing is replaced.
    globalThis.fetch=async()=>new Response('',{status:503});
    writeFileSync(file,original);
    warnings.length=0;
    await refreshNews(dir);
    assert.equal(readFileSync(file,'utf8'),original);
    assert.ok(warnings.some(l=>l.includes('fr yetersiz') && l.includes('Google News')));
  } finally {
    globalThis.fetch=saved.fetch; console.log=saved.log; console.warn=saved.warn;
  }
} finally { rmSync(dir,{recursive:true,force:true}); }
const feeds=Object.values(sources).flat(), doc=readFileSync(new URL('../../KAYNAKLAR.md',import.meta.url),'utf8').split('## Kullanılmayan')[0];
assert.equal(new Set(feeds.map(([,u])=>u)).size,feeds.length);
assert.ok(feeds.every(([s,u])=>doc.includes('['+s+']('+u+')') && new URL(u).protocol==='https:' && !u.includes('aitnews.com')));
console.log((28+headlines.length+13)+' news checks passed');

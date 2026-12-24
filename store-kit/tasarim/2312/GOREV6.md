# GÖREV 6: Ev/İş, seçenek rotalar, şarj göstergesi, giriş slaytı

Taban: `claude/project-thread-3jvt7p` (bu dosyanın olduğu commit). Uygulama kodu `store-kit/app-design.js`, `app-design.css`, `app-icons.svg`, `scripts/app-html.mjs` (kancalar) ve `i18n.js`. Site davranışı değişmesin. Test bayrakları: `scripts/check-browser.mjs` içindeki `flags`. Önce `ISLEVLER.md` oku; hiçbir işlev kaybolmasın.

İstek (Mirac, 24 Ara): "favorilerim kısmı daha gelişmiş olmalı, kişi isterse ev adresini iş adresini kaydedip direkt oradan hızlıca başlatabilmeli; rota oluşturduğunda seçenek olarak gelen diğer rotalara daha kolay dokunulması lazım, sanırım hassasiyeti iyi değil; kullanıcı aracının mevcut şarj durumunu girmesine rağmen rota oluşturduktan sonra, önce ve sırasında ne kadar şarjı kaldığını ve vardığında ne kadar kalacağını söylemiyor, bu da olmalı; uygulamanın girişinde havalı bir şekilde en ucuz, en yakın, en kaliteli gibi slayt şeklinde şarj istasyonları, gücümüzü göstermek için."

## A. Ev ve İş
- Cihazda `evpark-places` = `{home:{la,lo,n,c}, work:{...}}` (`cmGet`/`cmPut`). Ücretsiz; 3 favori sınırına sayılmaz. Sunucuya gitmez.
- Harita ekranında arama çubuğunun altında iki hap: "Ev" ve "İş" (ev ve çanta simgesi). Kayıtlıysa tek dokunuş konumdan rota önizlemesini açar (`routeFavourite` gibi; ülke farklıysa istasyonlar yüklenir). Kayıtlı değilse "Ev ekle" / "İş ekle": küçük pencere, adres alanı (`photonSuggestions`) ve "Bulunduğum yeri kaydet" (konum yoksa açık bir ileti).
- Rota sekmesindeki "My favourites" bölümü: en üstte Ev ve İş satırları, "Değiştir" ve "Sil"; istasyon favorisi olmasa da görünür.
- Arama penceresinde (openSearch) Ev ve İş en üstte.
- Araç ekranı: `carState` favori listesinin başına Ev ve İş (ad çevrilmiş), yalnız JS kancasıyla. Geri gelen kayıtta çift oluşmasın.
- Varış sorusu "favorilere ekle" hedef Ev ya da İş ise çıkmasın.
- Haritayı kapatmasın: rota, sürüş, açık sayfa sırasında haplar gizli; 360x640'ta fiyat etiketleri ve konum düğmesiyle çakışmasın.

## B. Seçenek rotalara dokunma
Teşhis (ölçüldü): haritada tıklama yalnız 7 px'lik `rt-alt-ln` çizgisinin tam üstünde çalışıyor. Listedeki seçenekler 42 px ve `.ev-plan-scroll` içinde durak çizgisinin altında; 390x844'te üçüncüsü kesik (düğme üstü 562, alan sonu 591).
- Harita: tıklanan noktanın her rotanın ekrandaki çizgisine uzaklığını hesapla (`MAP.project`, parça uzaklığı). En yakın seçenek 24 px içinde ve seçili rotadan en az 4 px daha yakınsa onu seç. İstasyon noktası, fiyat etiketi ve işaretçi tıklamaları bozulmasın. Sürüşteki `pickWay` de aynı toleransı kullansın. Eski `rt-alt-ln` tıklaması yerine geçsin.
- Liste: kartın en üstünde, kaydırılmadan görünen, yan yana eşit 2 ya da 3 büyük seçenek (en az 60 px): süre (büyük), mesafe, "≈%NN" varış şarjı (araç ve şarj varsa), "En hızlı" ya da "+1 dk". 360x640'ta "Sürüşe başla" görünür kalsın.

## C. Şarj: önce, rota ekranında, sürüşte
Teşhis: rota kartı varış yüzdesini yalnız `#rt-m` içinde 14 px bir cümle olarak, yalnız araç seçili VE şarj girilmişse yazıyor; biri eksikse hiçbir şey söylemiyor. Sürüş ekranında şarj hiç yok, oysa `NV.level` `consume()` ile izleniyor.
- Rota kartı: başlığın hemen altında kaydırılmayan şarj şeridi: "Şimdi %80" (dokununca düzeyi değiştir) → "Varışta ≈%77", küçük "tahmini" sözü. Plus planında şarj durağı varsa plandaki `left` ve durak sayısı. Yetmiyorsa uyarı rengiyle "Şarj gerekiyor". Renk: 20 ve üstü olağan, 10-19 kehribar, 10 altı kırmızı. Araç yoksa tek düğme "Aracınızı seçin, varışta kalacak şarjı görün"; şarj girilmemişse "Şarj durumunu girin". `#rt-m`'deki yinelenen cümle kalksın (mesafe ve süre kalsın), uyarılar kalsın.
- Her seçenek rota kendi mesafe ve süresiyle aynı modelden hesaplansın (menzil, `rtSf`, hava katsayısı).
- Rota formu (rota çizmeden önce): "Şarj %80 · tahmini menzil 447 km" satırı, dokununca değişir (formda zaten varsa görünür ve büyük olsun).
- Sürüş: alt çubuğun yanında/üstünde "Şimdi ≈%79 · Varışta ≈%77" göstergesi; her konum ölçümünde güncellenir; dokununca düzey penceresi (en az 56 px). Planlı şarj durağı varsa "Durakta ≈%X". Araç ya da şarj yoksa "Şarjı girin". Hız göstergesi, kamera uyarısı, "sonra" satırı ve arama paneliyle çakışmasın; 360x640'ta da.
- Hepsi ücretsiz (Plus kilidi koyma; Plus'ta yalnız durak planı ve fiyatlar kalır).

## D. Giriş slaytı
Veri: `ST[stShown].s` satırı `[enlem, boylam, en yüksek kW, soket, ağ sırası, ad, DC soket, ...]`; fiyat `prAt` ile aynı mantık (istasyonun kendi fiyatı, yoksa `tariffs.json` ağ fiyatı), sayı olarak. Uydurma veri yok; "en kaliteli" YOK (kalite verimiz yok). Verisi olmayan slayt gizlenir.
- Konum varsa: "En yakın hızlı şarj" (50 kW ve üstü), "En ucuz hızlı şarj" (15 km içinde, fiyatı bilinenler; altında ölçüt: "15 km içinde, liste fiyatına göre"), "En güçlü" (25 km içinde en yüksek kW). Her kartta büyük sayı (mesafe / fiyat / kW), istasyon adı, ağ; dokununca istasyon kartı, "Yol tarifi" düğmesi.
- Konum yoksa (ülke geneli): istasyon ve hızlı şarj sayısı, en güçlü istasyon, en ucuz DC ağ fiyatı.
- Görünüm gösterişli ama tasarımın dilinde (koyu kadran, sarı vurgu, `app-icons`). Harita ekranında alt sayfada özet ile liste arasında tek kart yüksekliğinde (yaklaşık 92 px) kaydırmalı şerit, noktalar, 4,5 sn'de bir kendi geçer; dokununca 10 sn durur; azaltılmış hareket açıksa kendi geçmez. 360x640'ta listeden en az bir satır görünsün.
- İlk açılış (karşılama): "Find nearby chargers..." paragrafının yerinde ülke geneli slaytı; veri gelene kadar paragraf kalır, yerleşim zıplamaz; "Başla" kaydırmadan görünür.
- Girişi yavaşlatma: istasyon dosyası yüklendikten sonra boş zamanda hesapla; ilk boyamayı bekletme.

## E. Karşılamada üst ve altta gri şerit (iPhone)
Neden: `html.native #onb` arka planı yalnız degrade, hesaplanan `background-color` saydam; `topTint()` bu yüzden gövdenin düz gri `--bg` rengini kullanıyor ve şeritler degradeyle uyuşmuyor. Düzeltme: `#onb` degradesinin en üstü ve en altı düz `var(--bg)`'ye insin ve `background-color:var(--bg)` olsun. Gündüz ve gecede doğrula.

## Kurallar ve teslim
- Yeni metinler `i18n.js`'te 13 dilde. Hitap: tr "siz", de "Sie", nl "je", fr "vous"; para `cur`/`sym`/`cfmt` ile; Fransızcada ":" için `cln()`.
- Gündüz ve gece; 360x640, 390x844, 820x1180; Arapça sağdan sola.
- Bayrak varsayılanı, sürüm, fiyat, yasal metin, sunucu, yerel (Swift/Java) kod değişmesin. İş akışı dosyalarına dokunma. Commit iletilerinde `[skip ci]`.
- `npm run test:nav` ve `node scripts/arac-check.mjs` geçsin; yeni davranışlar için denetim ekle (Ev/İş tek dokunuş, çizgiye 20 px yandan dokunma, şarj şeridi ve sürüş göstergesi, slayt ölçütleri, konum yokken).
- Ekran görüntüleri: harita (Ev/İş + slayt), rota kartı 3 seçenek + şarj şeridi, sürüş göstergesi, Ev ekle penceresi, karşılama; 390x844 gündüz ve 360x640 gece.
- Teslim: `git format-patch` yaması, ekran görüntüleri ve kısa not (yapılan, denetlenemeyen).

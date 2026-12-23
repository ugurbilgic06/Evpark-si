# Görev 4: onaylı tasarımı uygulamaya kodla

Yazan Codex (`--effort high`). Taban: bu dosyayı taşıyan dal (`claude/project-thread-skjyzn`, 1.0.2 kodu). Teslim bir git yamasıdır; GitHub'a gönderme, mağazaya ya da sunucuya hiçbir şey yükleme.

## Doğruluk kaynağı
Onaylanan tıklanabilir deneme: https://claude.ai/artifact/L2gQYDeGJ5MnuuAbHeoY2t (Mac 1'de `~/codex_is/evpark-tasarim/` içindeki Görev 3 teslimi; aynı olduğu doğrulanır). Renk, ölçü, yazı tipi (Geist), ikon ve ekran düzeni onun index.html'inden alınır. Seçimler GOREV3.md'de.

## Kapsam
- Yalnız uygulama (`html.native`, `design` bayrağı). evpark.si sitesi (bayraksız, native olmayan) görünüşte ve davranışta DEĞİŞMEZ.
- `app-design.css` yeni tasarımla değiştirilir (eski "B" yönü kalkar). Geist woff2 `fonts/` altına konur; Geist'te olmayan yazılar (Kiril, Arap, Kore, Çin, Japon) sistem yazısına düzgün düşer.
- Ekranlar: tek karşılama (dil ilk ekranda, araç, konum), ana harita (üstte arama, altta menzil ve liste, işaretlerde fiyat/kWh ülkenin parasıyla), arama, istasyon kartı ("Yol tarifi", "Durak ekle"), rota ve şarj planı (sıralı çizgi), sürüş, Topluluk (sık liste, tek "Tepki ver"), Araçlar (üç kadran), Arabam. Beş sekme. Gündüz açık alüminyum; gece paneller koyu, harita siyah.
- Gece/gündüz: sürerken güneşe göre (konum ve saatten gün doğumu/batımı, ağ isteği yok); öbür ekranlarda telefon ayarı ve uygulamadaki tema seçimi.
- Sürüş: manevra, hız, kamera uyarısı gelince arama düğmeye küçülür; aramaya basınca büyük düğmeler Şarj, Yemek, Kahve, Market, Tuvalet, Yazarak ara; yol üstündeki sonuçlarda "Durak ekle".
- Birden çok durak: ekle, sil, sırasını değiştir; yol çizgisi, süre, varış ve şarj planı gerçekten yeniden hesaplanır (route.vardan.systems Valhalla ve OSRM birden çok noktayı destekler). Varılan durak listeden düşer, sıradakine devam edilir. Yeniden rota (yoldan çıkma) kalan duraklarla yapılır.
- Kategori araması gerçek veriyle: Şarj uygulamanın kendi istasyon verisi; ötekiler uygulamanın zaten kullandığı OpenStreetMap kaynaklarıyla (Overpass ya da Photon, CSP'de izinli adresler), yalnız kalan yol boyunca, kullanıcı dokununca, tek istek. Yeni sağlayıcı ya da anahtar ekleme; yetmiyorsa o kısmı raporda "yetmiyor" diye yaz.
- Denemedeki örnek sayı, yer, doluluk ve haber uygulamaya taşınmaz. Gerçek veri yoksa öğe gizlenir.

## Hiçbir işlev kaybolmaz
Önce `store-kit/tasarim/2312/ISLEVLER.md` yaz: bugünkü uygulamada (bayraklar `{"rep":1,"nav":1,"design":1,"comm":1,"car":1,"rwx":1,"bq":1,"push":1}`) erişilen her işlev (Plus ve satın alma, favoriler, istasyon/kamera bildirimleri, hava, canlı kart, site şarj sırası, kamera rehberi, park yeri notu, fatura denetimi, topluluk yorumları, hesap girişi/silme, ayarlar, gizlilik ve yasal bağlantılar, ne varsa) ve yeni tasarımda nerede açıldığı. Denemede yeri olmayan işlev silinmez; en doğal sekmeye aynı tasarım diliyle konur.

CarPlay ve Android Auto ekranları bu görevde değişmez (Swift/Java'ya dokunma). Telefondaki çoklu durak araç köprüsünü (`carGo`, `carRoute`, `P.state`) bozmamalı: araca her zaman sıradaki durağı ve geçerli bir rota gider; aracın gösteremediğini raporda yaz.

## Diller
14 dil: en anahtar + i18n.js sırası `[tr,de,es,fr,it,pt,nl,pl,ru,ar,ko,zh,ja]`. Her yeni metnin hepsi dolu. Hitap: tr "siz", de "Sie", nl "je", fr "vous" (kısa düğme sözleri kalabilir). Fransızcada ? ! : önünde bölünmez boşluk (`cln()`). Sayılar `#`, çevrilmeyecek öğe `data-raw`. Para `sym`/`cur` ile. Arapça sağdan sola düzgün.

## Bitti ölçütü (hepsi ölçülür)
1. `npm run test:nav` geçer; çoklu durak (ekle/sil/sırala/istek noktaları/varılan durak), kategori araması ve kamera uyarısında aramanın küçülmesi için test eklenir (ağ taklit).
2. Yeni `store-kit/scripts/tasarim-check.mjs`: 360x640, 390x844, 820x1180; gündüz ve gece; her ekran. Denetler: yatay taşma yok, asıl düğme kaydırmadan görünür, sürüşte dokunma hedefi en az 56 px, yazı kontrastı en az 4,5:1, konsol hatası yok, 13 dilde ekranda çevrilmemiş İngilizce metin yok. Ekran görüntüsü alır.
3. Site değişmedi: bayraksız sayfa tabanla aynı ekran görüntüsünü verir (telefon ve masaüstü, ağ ve saat sabitlenerek).
4. Deneme ile yan yana karşılaştırma: her ana ekran için tek JPG (solda deneme, sağda uygulama), 390x844, gündüz ve gece.
5. Bağımsız eleştiri: işi görmemiş yeni bir Codex oturumu görüntüleri ve farkı titiz bir tasarımcı ve gözden geçiren olarak eleştirir; haklı olanlar düzeltilir, en fazla iki tur. Kalan zayıf yerler rapora.

## Kurallar
Fiyat, yasal metin, sürüm numarası, mağaza metni, bayrak dosyası ve sunucu kodu değişmez. Commit iletilerine `[skip ci]`. Codex'e anahtar ya da kullanıcı verisi verilmez.

## Teslim (özel artifact "Evpark tasarım kodu", paylaşma yok)
`evpark-tasarim.patch.txt` (`git format-patch --stdout <bu dosyanın commit'i>..HEAD`, 4 MB altı), `yan-yana/*.jpg`, `rapor.txt` (en çok 25 satır: ölçüt sonuçları sayıyla, zayıf yerler, denenemeyenler, yasal metne eklenmesi gerekebilecek cümle), `index.html` (kısa liste).

# Görev 8: haritayı eski renklerine döndür, ana ekranın alt sayfasını yeniden düzenle (önce önizleme)

Taban: `claude/project-thread-njfgk8` (bu dosyayı taşıyan commit; TestFlight 18 / Test 27 kaynağı + bu görev).

## Mirac, 25 Ara (aynen)
"harita çok kötü olmuş haritayı eski haline getirelim renkleri çok kötü yani acaip göz alıyor anlaşılmıyor ve harita bu en ucuz kartının altını kaydırarak geçiyorsun ya hiçbir şey anlaşılmıyor oraya başka bir çözüm bulmak lazım yakınımdaki istasyonlar butonundan sonra kaydırınca böyle bir sürü şey geliyor ama hem gelenler tasarımsal olarak bütünsel değil hem de o kaydırma sırasında hiçbiri gözükmüyor"

## A. Harita: sinema öncesine dön
`app-design.js` `palette()` renkleri (gece/gündüz) ve harita üstü fiyat/güç işaretleri 216d16a0 öncesindeki Kokpit hâline (`97b7e3c`) dönsün; bunlara ait CSS de. Gece kehribar yollar kalmasın. Rota çizgisi de eskisi gibi. Panel, kart ve düğmelerin sinema görünümü kalır.

## B. Alt sayfa (harita ekranı)
Önce 390x844 ve 360x640'ta bugünkü hâli kaydırarak gör (konum açık; konum yokken "Yakınımdaki istasyonlar" düğmesinden sonra). Sorun: küçük bir pencerede kaydırılıyor, hiçbir şey okunmuyor; alttaki içerikler birbirine benzemiyor.
Çözüm:
- Alt sayfa üç boyda: kapalı (menzil + tek özet kart), yarım, tam. Yukarı kaydırma/çekme ÖNCE sayfayı tam ekrana büyütür, içerik ondan sonra kayar; harita arkada kalır, tutamak ve aşağı çekmeyle döner.
- Tam ekranda tek düzen: üstte sabit başlık (arama + En yakın / En ucuz / En güçlü seçici), altında aynı biçimli istasyon satırları (ad, ağ, mesafe, güç, fiyat, yol tarifi, yıldız).
- Listenin dışındaki her şey (ülke/şehir verileri, süzgeçler, hızlı şarj, kartla ödeme, yakındaki yerler, yemek, gezi, otel, yürüme, en ucuz şarj, şehir rehberi, kaynaklar ve açıklama anahtarı) tek "Keşfet" bölümünde AYNI boyda ve biçimde döşemeler/satırlar; her biri kendi sayfasını açar (geri düğmesiyle). Hiçbiri kaybolmaz (`../2312/ISLEVLER.md`, "Harita → liste altı").
- Özet kart kendi kendine dönen slayt olarak kaydırmayı zorlaştırmasın: seçici düğmeyle değişsin, yatay otomatik kayma yok (karşılamadaki slayt kalır).

## Kurallar
Yalnız görünüm ve yerleşim; iş mantığı, veri, sunucu, bayrak, sürüm, Swift/Java değişmez. Topluluk ekranına DOKUNMA (başka konu yapıyor). Gece/gündüz, 13 dil, sağdan sola, sürüş ekranı etkilenmesin. Commit `[skip ci]`; GitHub'a ve mağazalara hiçbir şey gönderme.

## Teslim (aynı özel artifact "Evpark sinema kodu")
`evpark-harita.patch.txt` (`git format-patch --stdout <görev commit'i>..HEAD`); `ekranlar/harita-onizleme.jpg`: 390x844 gece ve gündüz, gerçek harita karolarıyla: kapalı, yarım, tam, tam ekranda kaydırılmış iki konum, bir Keşfet sayfası, konum yokken "Yakınımdaki istasyonlar" sonrası; 360x640 gece kapalı ve tam; yanında "eski harita / yeni (geri dönen) harita". `rapor3.txt` en çok 12 satır. test:nav ve tasarım denetimleri geçsin.

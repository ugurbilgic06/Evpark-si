# Evpark tasarım yenilemesi: birinci soru grubunun çizimleri (23 Ara 2026)

Mirac tasarımı soru cevapla seçecek. Her soru için resimli seçenekler çiziyorsun. Kod yazılmayacak, uygulamaya dokunulmayacak; yalnız bu klasöre çizim.

## Uygulama
Evpark: elektrikli araç şarj istasyonu haritası, rota, şarj planı, uygulama içi navigasyon (hız kamerası uyarısı, sesli tarif). Türkiye ve Avrupa. Capacitor, iPhone ve Android. Bugünkü ekranlar: `store-kit/store/screenshots/ios/iphone-6.3/tr/*.jpg`. Bugünkü yön "Harita öncelikli" (`store-kit/app-design.css`); marka sarısı #F5B800, şimşek simgesi, ad EVPARK.

## Kullanıcı şikâyeti ve istekleri
1. Gece modunda okunurluk düşük. Kodda harita gece de açık renk kalıyor (`index.html`, MAPSTYLE = OpenFreeMap liberty), arayüz ise koyu.
2. Google Haritalar gibi bir arama yeri yok.
3. Navigasyon sürerken başka yere gitmek için arama düğmesi ve yolculuğa ek durak ekleme olmalı.

## Kurallar
- Önce sürüşte okunurluk: navigasyon yazısı en az 18 px, dönüş mesafesi 40 px üstü, dokunma alanı en az 56 px, ana yazılarda karşıtlık 7:1, kalabalık yok.
- Metinler Türkçe, doğru ve kısa. Veriler ekran görüntülerindeki gerçek örneklerden.
- Olmayan özellik çizme: istasyonun anlık boş/dolu bilgisi YOK. Arama ve ek durak dışında yeni özellik yok.
- "Üst seviye": profesyonel mobil ürün kalitesi, özenli tipografi, boşluk, simge (emoji yok, satır içi SVG).
- Seçenekler birbirinden bir bakışta ayrılsın; yalnız renk değiştirmek yetmez (yerleşim, yazı, yüzey dili de farklı olsun).

## Çizilecek ekranlar (390x844 CSS px, 2x PNG; dosya adı aynen)
Harita zemini için gerçek OpenFreeMap görüntüsü kullan (İstanbul, Şişli/Levent; gündüz `styles/liberty`, gece `styles/dark` ya da kendi renklendirdiğin hâli). Zeminleri bir kez üretip `zemin/` içine koy.

S1 Görünüş: birbirinden çok farklı DÖRT yeni yön, her biri iki ekran: ana harita (gündüz, arama yeri dahil) ve navigasyon (gece).
- `g-yolisigi-harita.png`, `g-yolisigi-gece.png` (gece öncelikli, derin lacivert ve kehribar, yol tabelası netliği)
- `g-sade-harita.png`, `g-sade-gece.png` (sakin, yüzen beyaz yüzeyler, tek vurgu rengi)
- `g-enerji-harita.png`, `g-enerji-gece.png` (canlı, şarj gücüne göre renk dili)
- `g-kokpit-harita.png`, `g-kokpit-gece.png` (araç gösterge paneli, büyük rakamlar, dokunsal)
S2 Gece haritası (aynı navigasyon ekranı, yalnız harita ve yüzey rengi değişir): `n-lacivert.png`, `n-siyah.png` (en yüksek karşıtlık), `n-gri.png` (yumuşak koyu gri).
S4 Haritada arama yeri (gündüz): `a-ustte.png` (üstte arama çubuğu ve kategori çipleri), `a-cekmece.png` (alttan açılan çekmecede arama), `a-dugme.png` (yuvarlak arama düğmesi).
S5 Sürerken arama (gece): `s-buyutec.png` (sağda büyüteç, alttan büyük kategori düğmeleri: Şarj, Yemek, Kahve, Market, Tuvalet, Ara), `s-cubuk.png` (dönüş kartının altında arama çubuğu), `s-altdugme.png` (alt çubukta "Durak ekle"), ve ortak sonuç ekranı `s-sonuc.png` (bir yer seçilmiş: "Durak ekle · +6 dk" ve "Buraya git").
S6 Rota kartında duraklar: `r-cizgi.png` (başlangıç, duraklar, varış dikey çizgide; sürükle tutamağı, sil), `r-ozet.png` (tek satır özet "1 durak · +6 dk", dokununca açılır).
S7 Sürüş ekranında öne çıkan (gece): `k-donus-sarj.png` (dönüş + varışta kalan şarj), `k-sade.png` (yalnız dönüş ve varış saati), `k-hiz.png` (dönüş + büyük hız ve sınır yerine kamera uyarısı; hız sınırı verisi yoktur, çizme).
S8 İstasyon işaretleri (yakın harita): `p-guc.png` (kW ve güce göre renk), `p-fiyat.png` (DC ₺/kWh), `p-ag.png` (ağ adının kısaltması ve rengi; gerçek logo çizme).
S9 Ana ekranın altı: `m-kart.png` (en yakın uygun istasyon tek büyük kart), `m-tam.png` (harita tam ekran, küçük çekme tutamağı), `m-menzil.png` (aracın menzili + yakın istasyonlar).
Ek: `bugun-gece-harita.png` ve `bugun-gece-nav.png`: uygulamanın BUGÜNKÜ hâli, telefon koyu modda, gerçek koddan (`store-kit/scripts/store-shots.mjs` yöntemi, colorScheme 'dark'). Kısa denemede olmazsa atla ve söyle.

## Teslim
`cizim/` içine HTML/CSS kaynakları, `png/` içine yukarıdaki adlarla PNG'ler. Sonra işi görmemiş ikinci bir Codex koşusu PNG'leri titiz bir mobil tasarımcı ve sürücü gözüyle eleştirsin (okunurluk, taşan/kesik yazı, Türkçe, seçeneklerin farkı); haklı noktaları bir tur düzelt, en fazla iki tur. `OKU.md`: her S1 yönü için iki cümlelik Türkçe anlatım, senin önerin, ve yapılamayan/zayıf kalanlar.

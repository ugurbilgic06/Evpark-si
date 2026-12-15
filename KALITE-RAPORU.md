# evpark.si · Kalite ve güvenlik kapıları raporu

Tarih: 13 Aralık 2026 · Kapsam: web sitesi (evpark.si), veri hatları (GitHub Actions), iOS/Android kiti (`store-kit/`)

## Sonuç

8 kalite kapısının 8'i geçti. 6 güvenlik kapısının 6'sı geçti. Kontroller sırasında bulunan 9 sorun düzeltildi. Açık kalan 5 madde aşağıda; hiçbiri yayını durdurmuyor.

## Kalite kapıları

| # | Kapı | Nasıl ölçüldü | Sonuç |
|---|---|---|---|
| K1 | Taşma, kesik yazı, üst üste binme | Playwright: 11 ekran genişliği (320–2560 px) × 7 sayfa; 320, 390, 673 (Fold) ve 1280 px'te 11 dil, diğerlerinde 3 dil | 0 taşma, 0 kesik, 0 sayfa hatası, 0 eksik dosya ✅ |
| K2 | Çeviri | 10 dilde, 7 sayfada görünen tüm metinler İngilizce kelime taramasından geçti | Gerçek çevrilmemiş metin yok ✅ (kalan uyarılar özel ad: DEWA Green Charger, "Centraal Station", Almanca "Station") |
| K3 | Erişilebilirlik | axe-core, EN/TR/AR, 7 sayfa, kritik ve ciddi kurallar | 0 ihlal ✅ (düzeltme: yeşil "Boş" etiketinin kontrastı 4,41 → 5,5) |
| K4 | Bağlantılar | Sayfa içi çapalar, `javascript:` / `http:` bağlantılar, `target=_blank` | 0 hata ✅ |
| K5 | Örnek veri yok (ülke anahtarları) | Kullanıcı sayfalarında "örnek/sample" taraması, 10 dil | Hava durumu servisi yanıt vermezse örnek şehir verisi gösteriliyordu → düzeltildi: "yükleniyor / servis yanıt vermedi, 1 dk sonra tekrar" ✅ |
| K6 | Veri güncelliği | stations, news, places, guide, tariffs, live | İstasyonlar 2–6 saat, haberler 4 saat, tarifeler bugün (günlük görev çalıştı) ✅. Canlı durum, GitHub zamanlayıcısının atladığı saatlerde 3 saati aşıyordu → her çalıştırmada 3 tur ve saatte 4 başlangıç ✅ |
| K7 | PWA | manifest, 3 simge, service worker | Geçti ✅ (service worker yalnız https'te ve web'de kaydoluyor) |
| K8 | Performans | Dosya boyutları | HTML 614 KB (gzip 227 KB); Three.js ve MapLibre yerel dosyadan, service worker önbelleğinde ✅ |

## Güvenlik kapıları

| # | Kapı | Sonuç |
|---|---|---|
| G1 | Gizli anahtar taraması (dosyalar + tüm git geçmişi: API anahtarı, token, özel anahtar kalıpları) | Bulgu yok ✅ |
| G2 | Veri akışlarından enjeksiyon (XSS) | Tüm veri metinleri `hesc()` ile kaçırılıyor. Yeni: haber, Wikipedia, fotoğraf bağlantıları ve resimler yalnız `https://` kabul ediyor (`safeU`) ✅ |
| G3 | Content Security Policy | Eklendi: yalnız kendi alan adı + Open-Meteo, OSRM, OpenFreeMap, GitHub raw, evpark.si; `object-src 'none'`, `base-uri 'self'`. 3 dilde, 7 sayfada 0 ihlal ✅ · `Referrer-Policy: strict-origin-when-cross-origin` ✅ |
| G4 | Üçüncü taraf kod | Tüm kütüphaneler `vendor/` içinden, CDN yok; dış bağlantılar `rel=noopener` ✅ |
| G5 | GitHub Actions | Her iş akışında `permissions` tanımlı (veri işleri `contents: write`, uygulama derlemeleri `contents: read`); `pull_request_target` yok; imza anahtarları yalnız GitHub Secrets'tan, depoda yok (`.gitignore`: .jks, .p8, .p12) ✅ |
| G6 | Gizlilik | Hesap, reklam, analitik yok; konum cihazda kalıyor; gizlilik politikası yayında (evpark.si/privacy.html, TR+EN) ✅ |

## Bu kontrolde düzeltilenler

1. Hava durumu servisi yanıt vermediğinde gösterilen örnek veriler kaldırıldı.
2. Harita parmak ipucu ("Use two fingers…") 10 dile çevrildi.
3. Yeşil "Boş" etiketi kontrastı WCAG AA seviyesine çıkarıldı.
4. Veri akışlarından gelen bağlantı ve resimlere https zorunluluğu getirildi.
5. Content Security Policy ve referrer politikası eklendi.
6. Polonya istasyon indirmesi (2,1 GB) zaman aşımına uğruyordu: indirmeler artık kaldığı yerden devam ediyor.
7. Canlı boş/dolu durumu GitHub zamanlayıcısı atlayınca bayatlıyordu: çalıştırma başına 3 tur, saatte 4 başlangıç.
8. Fiyat sayfası "her hafta kontrol edilir" diyordu: "her gün" olarak düzeltildi (görev artık günlük).
9. Gizlilik politikası sayfası eklendi ve site altbilgisine bağlandı.
10. Uygulama kitindeki bir iOS kısayol bağlantısı GitHub Pages yayınını bozdu; depodan çıkarıldı, yayın yeniden başarılı.

## Uygulama kiti doğrulaması
- Android: GitHub Actions'ta imzasız test derlemesi başarılı (Capacitor 9, hedef API 37).
- Canlı sitede: CSP açıkken harita karoları ve yazı tipleri yükleniyor, hava durumu Open-Meteo'dan canlı, gizlilik sayfası 200, Türkiye'de 12 ağın 10'unda resmî fiyat bağlantısı var.
- iOS: derleme Mac gerektirdiği için ilk çalıştırma Miraç'ın secret'larıyla yapılacak.

## Açık kalanlar

| Madde | Etki | Öneri |
|---|---|---|
| Türkiye'de canlı boş/dolu verisi yok (EPDK açık verisinde alan yok) | Özellik TR'de kapalı | EPDK yayımlarsa otomatik açılır |
| BAE (Arapça) istasyon sayısı düşük: 79 (OpenStreetMap) | AR haritası seyrek | DEWA / resmî kaynak araştırılabilir |
| Polonya istasyonları yeniden indiriliyor | PL haritası bir sonraki çalıştırmaya kadar boş | İş akışı düzeltildi; izlenecek |
| Araç listesinde Togg yok (açık veri setinde yok) | TR kullanıcısı için eksik | Resmî Togg verileriyle elle eklenebilir |
| TÜRKPATENT'te "evpark" marka sorgusu yapılamadı | Mağaza adı riski | Yayından önce TÜRKPATENT araştırması |

## Araçlar
Playwright (Chromium), axe-core 4, özel tarayıcı betikleri, git geçmiş taraması.
Skill'ler: kurumsal-kimlik-site (kalite ve güvenlik kapıları), karpathy-guidelines.

## Araç ekranı (13.12.2026)
- CarPlay (EV Charging, CPPointOfInterestTemplate) ve Android Auto (charging kategorisi, PlaceListMapTemplate + PaneTemplate) eklendi.
- **App · build check (no signing):** iOS simülatör derlemesi başarılı; Android debug derlemesi + `lintVitalRelease` başarılı.
- Kurallar: canlı boş/dolu yalnız Fransa ve Hollanda'da ve 3 saatten yeni ise; fiyat yalnız listede olan operatörlerde, "liste fiyatı, teyit edin" notuyla; araç ekranında reklam ve animasyon yok.
- Yapılamadı: gerçek CarPlay/Android Auto ekranında deneme (Apple izni ve test cihazı gerekiyor; adımlar OKU-BENI-MIRAC.md 3. bölümde).

## 15.12.2026 kontrolü (sabah eklenen araçlar + bu turdaki değişiklikler)

| Kapı | Nasıl ölçüldü | Sonuç |
|---|---|---|
| Düzen | Playwright: 11 genişlik (320–2560 px) × 7 sayfa; 320, 390, 673, 1280 px'te 17 dil/ülke seçeneği, diğerlerinde 3 dil; 623 ekran durumu | İlk taramada 3 taşma bulundu (320 px: mağaza bağlantıları ABD ve Almanya, Market tablosu Rusça) → düzeltildi; son tarama 0 taşma, 0 kesik, 0 sayfa hatası, 0 eksik dosya ✅ |
| Çeviri | Yeni 12 metin 13 dilde; her dilde SSS ve şehir rehberi kartı tarandı | Çevrilmemiş metin yok ✅ |
| Erişilebilirlik | axe-core, EN/TR/AR, 7 sayfa, kritik ve ciddi kurallar | İlk taramada 2 bulgu (üstteki sıcaklık düğmesinin adı, çatı krokisi etiketi) → düzeltildi; 0 ihlal ✅ |
| Yinelenen id, bağlantılar | Sayfa taraması | 0 yinelenen id; `target=_blank` bağlantıların hepsi `rel=noopener`; `http:` bağlantı yok ✅ |
| CSP | Tarayıcı konsolu, 3 dil × 7 sayfa | 0 ihlal ✅ |
| Gizli anahtar | Dosyalar + 250 commit geçmişi, 7 anahtar kalıbı | Bulgu yok ✅ |
| GitHub Actions | 10 iş akışı | Hepsinde `permissions` tanımlı; `pull_request_target` yok ✅ |
| Veri güncelliği | Dosya tarihleri | Haber, yerler, tarifeler bugün ✅. Almanya, Rusya ve BAE istasyon dosyaları 13.12 tarihli (14.12 akşamı bir çalıştırma hata verdi, biri iptal oldu) → istasyon yenilemesi yeniden başlatıldı, izlenecek ⚠️ |

Ölçülemeyenler: Lighthouse puanı ve canlı dış servisler (hava, harita karoları, Wikipedia görselleri) bu test ortamından erişilemediği için ölçülmedi; hava durumu sahte yanıtla denendi. CarPlay ve Android Auto gerçek araç ekranında denenmedi.

Bu turda değişenler: Togg (T10X, T10F; Standart ve Uzun Menzil) araç listesine eklendi; araç ekranı resimli araç düğmeleriyle açılıyor (En yakın şarj, Hızlı şarj, canlı veri olan ülkelerde Şu an boş); üstteki sıcaklık simge + birim + yer adıyla ve °C/°F seçimiyle; "canlı veri" altındaki veri yaşı satırı kaldırıldı; şehir rehberinde görsele dokununca harita açılıyor ve kamera rehberi kartı eklendi; SSS'ye 5 yeni soru.
Skill'ler: kurumsal-kimlik-site (kalite ve güvenlik kapıları), karpathy-guidelines.

### 15.12.2026, ikinci tur (GES hesabı)

- GES tahmini artık çatının eğimi ve yönü için geçen yılın saatlik ışınımını kullanıyor (Open-Meteo `global_tilted_irradiance`, güneşin konumundan saat saat). Veri gelmezse eski yatay değer + katsayı yöntemine düşüyor ve not buna göre değişiyor.
- Aynı evde en fazla 4 araç: ek araçların tüketimi ve AC gücü araç verisinden geliyor.
- Yeni satırlar: çatının alabileceği panel/kWp/yıllık üretim ve en zayıf ayda karşılanan sürüş.
- Bulunan eski hata: ev bağlantısı ve çatı yönü seçenekleri çevrilmiyordu → düzeltildi.
- Kontroller: 623 ekran durumu 0 taşma/0 hata; axe 0 ihlal; yeni metinler 13 dilde. Hesap sahte veriyle denendi; gerçek Open-Meteo yanıtı test ortamından erişilemediği için canlıda doğrulanmalı.

### 15.12.2026, üçüncü tur (sayfa düzeni)

- Fiyat sayfası açılır başlıklara çevrildi: Bugün şarj ne kadar (açık gelir), Bugün en ucuz ağ, Şarj bitince takılı kalırsanız, Size fazla para çekildi mi? (yalnız TR), Bu ziyaret ne tutar?
- Ev şarj + GES hesabı, ev şarj cihazı ve GES parçaları Market sayfasına taşındı, açılır başlık olarak.
- GES hesabına kaba gölge seçeneği eklendi (yok / biraz ×0,90 / çok ×0,75).
- Market tablosuna SI Live ile gelecek üç özellik eklendi: havadan gör (ücretsiz deneme), bina tanıma (ücretsiz deneme), yakındaki restoranlar.
- Şehir rehberinin üstündeki boş bant kaldırıldı.
- Kontroller: tüm başlıklar açıkken 623 ekran durumu tarandı; Market tablosunda 4 taşma bulundu (Rusça, Almanca, Felemenkçe) → düzeltildi, dar ekranlar 17 dilde yeniden tarandı: 0. axe 0 ihlal. Yeni metinler 13 dilde.

### 15.12.2026, A'dan Z'ye denetim

| Alan | Ne yapıldı | Sonuç |
|---|---|---|
| İstasyon verisi | 18 ülke dosyası: tarih, sayı, koordinat kutusu, yinelenen, güç değeri, yazı kodlaması | 386.000+ istasyon. Bulunanlar: Hollanda'da 4 kayıtta güç watt olarak gelmiş (7.360 ve 120.000 "kW") → çekme betiği düzeltildi; Kanada'da 2 bozuk ad → onarım eklendi; Fransa dosyasında aynı yerin her şarj noktası ayrı satır (11.208) → "en yakın" listesi artık yer başına tek satır. Almanya ve BAE dosyalarının tarihi eski görünüyor çünkü kaynak değişmemiş (BNetzA dosyası 08.12 tarihli) |
| Tarife, araç, ev enerji verisi | 16 ülke tarifesi, 361 araç, 58 şarj cihazı | Tarifeler bugün kontrol edilmiş, aykırı değer yok. Araçlarda 1 hatalı kayıt (40 kWh ile 1.645 km) çıkarıldı. Not: açık veri seti bazı modellerde yalnız küçük bataryayı veriyor (ör. Renault 5: 38 kWh) |
| Haber, yerler, rehber | 14 + 18 + 18 dosya | Haber 1–3 saatlik, yerler bugün, rehber haftalık; boş dosya yok |
| Dil paketi | 919 anahtar × 13 dil: uzunluk, boş, yer tutucu; 8 sayfa × 13 dilde İngilizce kalan metin taraması | Yer tutucu hatası yok. 2 eksik bulundu ve düzeltildi (ses düğmesi etiketi, "DC 6 mA" filtresi) |
| Konum ve mesafe | 11 konum simülasyonu (Ankara, İstanbul, Berlin, Londra, New York, Tokyo, Sidney, Paris, Amsterdam, Seul, Türkçe sitede Berlin) | En yakın 5 istasyonun mesafesi bağımsız büyük daire hesabıyla 11/11 uyuştu; ülke verisi ve şehir adı doğru değişti |
| Hesaplar | Menzil, yol, hız, şarj maliyeti, bekleme ücreti, ev şarjı | Elle hesapla birebir (ör. Togg T10X UM, 7,6 °C, %80: 373 km; 36 kWh × ₺11,99 = ₺432) |
| Kamera rehberi | Sahte kamera + Ankara konumu + 4 yön pusula simülasyonu | Eski hâli yalnız 3 km içindeki 32 rehber yerini ve 400 m içindeki istasyonu gösteriyordu; çoğu yerde boş kalıyordu. Artık çevredeki adı olan yerler canlı geliyor |
| Düzen, erişilebilirlik | 8 sayfa, 712 ekran durumu + telefon genişliklerinde 816; axe 3 dil | 0 taşma, 0 hata, 0 ihlal (6 sekmeli alt menüde bulunan taşma düzeltildi) |

Açık bulgular: ABD ve Birleşik Krallık için mil birimi yok (her yer km); ondalık ayırıcı dile göre değil ("36.0 kWh"); şarj süresi hesabı sabit 150 kW DC / 11 kW AC varsayıyor; Lighthouse performans 67 (düzen kayması).

### 15.12.2026 · Son canlı kontrol (hız kameraları, rehber, Yatırım)
- Canlı sitede doğrulandı: ana sayfada "En yakın şarja yol tarifi", Fiyat sayfasında tüm başlıklar kapalı, Yatırım sekmesi (3 başlık), Şehir rehberinde "Kamera rehberi" ve "Havadan gör" (Yer bul'da yok), Almanca'da hız kamerası düğmesi gizli.
- **Bulgu ve düzeltme:** hız kameraları tarayıcıdan canlı Overpass sunucusuna soruluyordu; sunucu kontrol sırasında dolu yanıt verdi (502), yedek sunucular da hata verdi. Katman artık haftalık GitHub Actions işinin yazdığı `cams/<ülke>.json` dosyasından okunuyor (konum hiçbir yere gönderilmez). İlk çalışma: Türkiye 794, BAE 1.198, Birleşik Krallık 3.519 kamera.
- **Açık kalan:** kamera rehberindeki "çevredeki adı olan yerler" hâlâ canlı Overpass'a bağlı; sunucu doluyken rehber yalnız şehir rehberi yerlerini, istasyonları ve otoparkları gösterir.
- Uygulama derleme kontrolü (iOS + Android, imzasız): başarılı.

### 15.12.2026 · Birimler, ondalık ayırıcı, şarj süresi, rehber yedeği
- **Mil:** ABD ve Birleşik Krallık'ta mesafeler mil (yakın mesafe ABD'de ft, İngiltere'de yd), hız mph, tüketim kWh/100 mi, "100 mi maliyeti". Yol uzunluğu, günlük mesafe ve hız kaydırıcısı da mil ile girilir. Diğer ülkeler km.
- **Ondalık ayırıcı:** TR, DE, ES, FR, IT, PT, NL, PL, RU'da virgül (73,2 kWh, ₺11,99); diğerlerinde nokta.
- **Şarj süresi:** sabit 150 kW / 11 kW yerine aracın kendi sınırı kullanılır; DC'de %80'e kadar tepe gücün ~%70'i, üstünde ~%30'u, AC'de %10 kayıp. Örnek: 122 kWh, %20→%80, 150 kW DC: 42 dk (eskiden 29 dk); %20→%100: 1,2 saat.
- **Kamera rehberi yedeği:** OpenStreetMap sunucusu 9 sn içinde yanıt vermezse çevredeki yerler Wikipedia'nın yakındaki yerler aramasından gelir (kartta kaynak "Wikipedia" yazar). Gizlilik metni güncellendi.
- Simülasyon: ABD, İngiltere, Almanya, Türkiye sürümleri; 125 ekran durumu, sayfa taşması 0, hata 0.
- **Yapılamayan:** binayı görüntüden tanıma. Google ARCore Geospatial anahtarı ve yerel uygulama kodu gerekir; anahtar hesap sahibinden bekleniyor.

### 15.12.2026 · Hız turu
- Ana sayfada logonun yeri ilk çizimde ayrıldı: yerleşim kayması (CLS) 0,451 → 0,004 (PageSpeed, mobil).
- Çeviriler `index.html` içinden `i18n.js` dosyasına taşındı (sayfa 1,0 MB → 0,34 MB; sıkıştırılmış 396 KB → 100 KB). Çevrimdışı çalışan ve uygulama kopyalama betiği güncellendi. **Yeni metin eklerken çeviri artık `i18n.js` içine yazılır.**
- Kapak görseli ve ana yazı tipi önden yükleniyor.

### 15.12.2026 · Yol tarifi akışı ve kategorili şehir rehberi
- **Tek akış:** Ana sayfadaki "En yakın şarja yol tarifi", Yer bul listesi, istasyon kartları, istasyon paneli ve şehir rehberindeki her yer artık önce **bizim haritamızda rota önizlemesi** açıyor (OSRM: yol mesafesi, süre, seçili araçla varıştaki batarya %). "Navigasyonu başlat" seçilen uygulamayı açar: Google Maps, Waze ya da Apple Haritalar (seçim telefonda hatırlanır; iPhone'da varsayılan Apple Haritalar).
- Yer bul sayfası: "Yakınımdaki istasyonlar" → rota kartı → harita sırası; "Arabam nerede" ve favoriler haritanın altına alındı.
- **Şehir rehberi kategorileri:** Görülecek yerler, Yemek, Kafe, Müzeler, Tarih, Parklar, Alışveriş, Şarj noktaları. Yerler haftalık `guide/cats-<ülke>.json` dosyasından (OpenStreetMap; puan yok, bilgi zenginliğine göre sıralı), şarj noktaları istasyon verisinden. Her satırda "Yol tarifi".
- Simülasyon (390 ve 1280 px, Türkçe, Ankara konumu): rota önizlemesi, Waze bağlantısı, kategori listeleri ve rehberden rotaya geçiş çalıştı; taşma 0, hata 0.

### 15.12.2026 · Boşluklar ve rehber verisi
- Telefonda bölüm boşlukları 84 px → 40 px; sayfanın ilk bölümünün üstü ve son bölümünün altı daraltıldı (önceki kural kapanmamış bir medya sorgusunun içinde kaldığı için hiç uygulanmıyordu).
- Rehber kategorileri: müze, tarih, park ve AVM Wikidata'dan (kaç Vikipedi'de yazıldığına göre sıralı), restoran ve kafe OpenStreetMap'ten. Türkiye verisi geldi: İstanbul ve Ankara'da 6 kategori dolu; İzmir ve Antalya'da yemek/kafe OSM kesintisi yüzünden boş, o sekmeler o şehirde gizli.
- **Yemek ve kafe yedeği:** OpenStreetMap yanıt vermediğinde restoran ve kafe listeleri Overture Maps açık verisinden (CDLA-Permissive-2.0) dolduruluyor; aynı isimli zincir şubeleri tek satır. Sonuç: veri gelen 8 ülkenin tüm şehirlerinde yemek ve kafe dolu (en az 6 yer). Günlük çalışır.

### 15.12.2026 · Şarj bul açılış sayfası
- Site ve uygulama artık doğrudan **Şarj bul** sayfasında açılıyor; alt menüde ilk sekme o, eski giriş sayfası "Keşfet" oldu.
- Sayfa sırası: Yakınımdaki istasyonlar (konum izni varsa kendiliğinden açılır) → rota kartı → harita → şehir ve olanak filtreleri → "şarj ederken yapılacaklar" kartları → Arabam nerede.
- Android uygulamasına ARCore Geospatial kamera rehberi eklendi (anahtar `ARCORE_API_KEY` sırrından; yoksa web rehberi). Derleme kontrolü iOS + Android geçti.

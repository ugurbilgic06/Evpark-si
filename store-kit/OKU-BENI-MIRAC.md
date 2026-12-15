# evpark.si uygulaması · App Store ve Google Play kiti

Miraç, uygulama hazır. Senin işin: hesap ve bağlantıları kurmak, derlemeyi tek tuşla çalıştırmak ve mağazaya göndermek.

## Hazır olanlar

| Ne | Nerede |
|---|---|
| iOS ve Android projesi (Capacitor 9, Swift Package Manager; CocoaPods gerekmez) | `store-kit/ios`, `store-kit/android` |
| Uygulama kimliği | Bundle ID / paket adı: **si.evpark.app** · Görünen ad: **evpark.si** · Sürüm 1.0.0 |
| Simge, açılış ekranı, Android bildirim simgesi | `store-kit/assets` (kaynak), projelere işlenmiş hâlde |
| Doğal özellikler | Telefon bildirimleri: şarj bitti ve "işgaliye 5 dk sonra" (uygulama kapalıyken de gelir); konum (yakındaki istasyonlar) |
| Veri | Uygulama açılınca güncel veriyi evpark.si'den çeker; internet yoksa uygulamanın içindeki kopyayı kullanır |
| Uygulama akışı | İlk açılışta **Arabam** (araç seçimi), ardından **Şarj yeri bul** düğmesiyle **Yer bul**. Araç seçildiyse uygulama doğrudan Yer bul ile açılır. Alt menü (15.12.2026): Arabam, Yer bul, Araçlar (fiyat listesi, fatura kontrolü), Şehir rehberi (kamera rehberi ve havadan gör burada), **Yatırım** (ev şarjı, GES hesabı, cihaz ve parça fiyatları), **Site** (evpark.si tarayıcıda açılır). Yer bul haritasında aç-kapa **Hız kameraları** katmanı var (Almanya ve Fransa'da yok). |
| Satılık bandı | Kaldırıldı (14.12.2026): site ve uygulama artık satılık değil. Eski not: dokununca satış sayfası evpark.si üzerinde tarayıcıda açılır (satış sayfası uygulamanın içinde değil). Ana sayfa tanıtımı, haberler, yardım ve PWA kurulum kartı uygulamada yok, sitede. |
| Mağaza metinleri TR + EN | `store-kit/store/ios/*`, `store-kit/store/android/*` (fastlane klasör düzeni) |
| Ekran görüntüleri (taslak) | `store-kit/store/screenshots/` · iPhone 6.9", iPad 13", Android telefon, Play öne çıkan görsel 1024×500 |
| Gizlilik politikası | https://evpark.si/privacy.html (TR + EN) |
| Form cevapları | `store-kit/MAGAZA-FORMLARI.md` (App Privacy, Data safety, yaş derecesi, ihracat uyumu) |
| Araç ekranı | CarPlay (`ios/App/App/CarPlay.swift`) ve Android Auto (`android/app/src/main/java/si/evpark/app/car/`): yakındaki şarj noktaları araç haritasında, Fransa ve Hollanda'da canlı boş/dolu, liste fiyatı, yol tarifi. Ayrıntı: aşağıda 3. adım |
| Kazanç modeli ve rakip analizi | `store-kit/KAZANC-MODELI-VE-RAKIP-ANALIZI.md` (canlı belge: https://claude.ai/artifact/Qzbf42w5kLWVQEq4Y972Uk) |
| Otomatik derleme | GitHub Actions: **App · Android build**, **App · iOS build and upload**, **App · build check (no signing)** (secret gerektirmez; iki uygulamayı derleyip Android test APK'sı verir) |

## Senin yapacakların

### 0. Hangi hesap?
Uğur'a sor: uygulama hangi geliştirici hesabından çıkacak (öneri: Pixelsius Studios). evpark.si satılınca uygulama alıcının hesabına aktarılabilir (App Store "App Transfer", Google Play "Transfer app").

### 1. Google Play
1. Play Console → **Uygulama oluştur**: ad "evpark.si: Şarj ve Menzil", varsayılan dil Türkçe, uygulama, ücretsiz.
2. Bir imzalama anahtarı oluştur (bir kez; dosyayı ve şifreleri güvenli sakla, kaybolursa güncelleme yapılamaz):
   ```
   keytool -genkeypair -v -keystore evpark-release.jks -alias evpark -keyalg RSA -keysize 4096 -validity 10000
   base64 -i evpark-release.jks | pbcopy      # Mac'te panoya kopyalar
   ```
3. GitHub → depo → Settings → Secrets and variables → Actions → şu secret'ları ekle:
   `ANDROID_KEYSTORE_BASE64` (yukarıdaki base64 metni), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (evpark), `ANDROID_KEY_PASSWORD`.
4. Actions → **App · Android build** → Run workflow. Bittiğinde "evpark-android-aab" dosyasını indir.
5. Play Console → Test → Dahili test → yeni sürüm → `app-release.aab` dosyasını yükle (ilk yükleme elle yapılmak zorunda). Play App Signing'i kabul et.
6. Mağaza girişi: metinleri `store/android/tr-TR` ve `en-US` klasörlerinden kopyala; görselleri `store/screenshots/android` klasöründen yükle; simge: `store-kit/assets/icon-only.png` (512×512'ye küçült).
7. Uygulama içeriği formlarını `MAGAZA-FORMLARI.md`'ye göre doldur. Kategori: Haritalar ve Navigasyon.
8. Kişisel geliştirici hesabıysa: üretime çıkmadan önce **12 test kullanıcısıyla 14 gün kapalı test** zorunlu. Dahili/kapalı teste ekip ve arkadaşları ekle.
9. İstersen sonraki sürümler için Google Cloud'da bir hizmet hesabı açıp JSON'unu `PLAY_SERVICE_ACCOUNT_JSON` secret'ı olarak ekle; o zaman workflow AAB'yi Play'e kendisi yükler.

### 2. App Store
1. developer.apple.com → Identifiers → **si.evpark.app** App ID oluştur (Push Notifications gerekmez; yerel bildirim kullanıyoruz).
2. App Store Connect → Uygulamalar → **+ Yeni uygulama**: platform iOS, ad "evpark.si: EV Charging & Range" (TR yerelleştirmede "evpark.si: Şarj ve Menzil"), birincil dil İngilizce ya da Türkçe, Bundle ID si.evpark.app, SKU: evpark-si.
3. App Store Connect → Kullanıcılar ve Erişim → Entegrasyonlar → **App Store Connect API** → anahtar oluştur (rol: App Manager). `.p8` dosyasını indir.
4. GitHub secret'ları: `APPLE_TEAM_ID` (Membership sayfasındaki Team ID), `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (.p8 dosyasının tüm metni).
5. Actions → **App · iOS build and upload** → Run workflow. Derleme imzalanıp doğrudan App Store Connect'e (TestFlight) yüklenir. Mac'e gerek yok.
   (Mac'in varsa alternatif: `cd store-kit && npm ci && npm run ios` → Xcode → Product → Archive → Distribute.)
6. TestFlight'ta kendi iPhone'unda dene.
7. Mağaza sayfası: metinler `store/ios/tr` ve `store/ios/en-US`; ekran görüntüleri `store/screenshots/ios`; gizlilik URL'si https://evpark.si/privacy.html; destek URL'si https://evpark.si/#help. Kategori: Navigasyon (ikinci: Seyahat). Fiyat: ücretsiz.
8. App Privacy ve yaş derecesi: `MAGAZA-FORMLARI.md`. İnceleme notuna şunu yaz: "Hesap gerekmez. Şarj hatırlatıcısını denemek için: Noktalar sekmesi → bir istasyon → Dolunca hatırlat."
9. İncelemeye gönder.

### 3. Araç ekranı (CarPlay ve Android Auto)
Kod hazır; iki onay senden. Araç ekranı büyük resimli düğmelerle açılır: **En yakın şarj**, **Hızlı şarj** (DC 50 kW ve üstü) ve yalnız canlı veri olan ülkelerde **Şu an boş**. Düğmeye basınca haritada: yakındaki 12 şarj noktası (Android Auto'da arabanın izin verdiği kadar, genelde 6), mesafe, en yüksek güç, operatör, Fransa ve Hollanda'da "şu an boş x / y", operatörün liste fiyatı ve **Yol tarifi** düğmesi. Fatura kontrolü ve satış bölümü araç ekranında yok. "Şarj bitti" hatırlatıcısı zaten bildirim olarak araç ekranına düşer.

**CarPlay (iPhone)**
1. **Hemen başvur**, onay haftalar sürebilir: `store-kit/carplay/APPLE-IZIN-BASVURUSU.md` içindeki metinle https://developer.apple.com/contact/carplay → EV Charging. Başvuruyu hesap sahibi yapar.
2. Onay gelene kadar uygulamayı CarPlay'siz yayınla: **App · iOS build and upload** workflow'unda **carplay** kutusu işaretsiz kalsın.
3. Onay gelince: aynı workflow'u **carplay** işaretli çalıştır, yeni sürümü incelemeye gönder. Ayrıntı ve Mac'te simülatörle deneme: aynı dosyada.

**Android Auto**
1. Önceden izin yok, ama Play Console'da ayrıca açılır: **Test ve yayınla → Kurulum → Gelişmiş ayarlar → Form faktörleri → Ekle → Android Auto**, Android Auto şartlarını kabul et.
2. Araç ekranı görüntüsü gerekiyor: en az bir tane, değiştirilmemiş, uygulamanın araçtaki gerçek hâli. Aşağıdaki test kurulumuyla al.
3. Sürümü yükle; Google araç kalitesi kurallarıyla ayrıca inceler (ilk incelemede birkaç gün sürebilir). Reddedilirse e-postadaki kural kodunu Uğur'a ilet.

**Android Auto'yu arabasız deneme (bilgisayar + Android telefon)**
1. Actions → **App · build check (no signing)** → Run workflow → bitince "evpark-android-debug-apk" dosyasını indir, telefona kur.
2. Telefonda Android Auto ayarları → en alttaki **Sürüm**'e 10 kez dokun (geliştirici modu) → sağ üst menü → **Ana birim sunucusunu başlat**; geliştirici ayarlarında **Bilinmeyen kaynaklar**'ı aç (mağazadan gelmeyen test sürümü için).
3. Bilgisayarda Android Studio → SDK Manager → SDK Tools → **Android Auto Desktop Head Unit Emulator** kur. Telefonu USB ile bağla:
   ```
   adb forward tcp:5277 tcp:5277
   $ANDROID_HOME/extras/google/auto/desktop-head-unit
   ```
4. Açılan pencere araç ekranıdır: evpark.si simgesine bas. Ekran görüntüsünü buradan al.

**Gerçek arabada:** arabada ayar yok. Mağaza sürümü yüklüyse, telefon CarPlay ya da Android Auto ile bağlanınca simge araç ekranında çıkar. Android Auto'da görünmezse: telefonda Android Auto ayarları → Başlatıcıyı özelleştir → evpark.si'yi işaretle.

## Ekran görüntülerini yenile (önerilir)
Taslaklar, harita ve hava durumu servislerine erişimi olmayan bir ortamda çekildi; harita ve hava kutusu boş görünür. Kendi bilgisayarında gerçek harita ve hava ile yeniden çek:
```
cd store-kit
npm ci
npm run web
npx playwright install chromium
npm run screenshots
```

## Sonraki sürümler
1. Web sitesinde yapılan her değişiklik bir sonraki derlemede uygulamaya da girer (`npm run web` siteyi kopyalar).
2. Veriler (istasyon, fiyat, haber) zaten her gün evpark.si'den güncellendiği için yeni sürüm gerekmez.
3. Yeni sürüm: workflow'ları tekrar çalıştır. Sürüm numarası otomatik artar; görünen sürümü değiştirmek için `android/app/build.gradle` içinde `versionName`, iOS workflow'unda `MARKETING_VERSION`.

## Bilinmesi gerekenler
- **Ad kontrolü:** App Store'da "EVParking" adlı, Moldova'da otopark bulmaya yönelik bir uygulama var; bizim adımız "evpark.si". ABD marka kayıtlarında "EVPARK" bulunmadı (EVARK, EPARK gibi benzerleri var). **TÜRKPATENT'te sorgu yapılamadı**; yayından önce TÜRKPATENT marka araştırmasında "evpark" sorgulanmalı.
- **Apple 4.2 (asgari işlev) kuralı:** Web sitesini saran uygulamalar reddedilebiliyor. Riski azaltmak için uygulamaya telefon bildirimleri, konum ve çevrimdışı veri eklendi. Reddedilirse inceleme notunda bu üç özelliği vurgula.
- **Togg eklendi (15.12.2026):** T10X ve T10F, Standart ve Uzun Menzil. Açık veri setinde olmadığı için değerler `build-cars.py` içinde elle tutuluyor.
- **Konum ve mağaza formları (15.12.2026):** Hava durumu, GES tahmini ve kamera rehberi konumu dış servislere (Open-Meteo, OpenStreetMap Overpass) gönderiyor. `MAGAZA-FORMLARI.md` içindeki App Privacy ve Data safety cevapları buna göre değişti; formu doldurmadan önce o bölümü oku.
- **Yeni özellikler uygulamada da var:** kamera rehberi (çevredeki adı olan yerler, canlı), Yer bul'da Havadan gör, Market'te ev şarjı ve GES hesabı. `npm run web` artık `data` ve `video` klasörlerini de kopyalıyor; eski bir `www` klasörüyle derleme yapma.
- Şifreleri, anahtar dosyalarını ve .p8'i hiçbir zaman depoya koyma; yalnız GitHub Secrets.

- **Çeviriler (15.12.2026):** 13 dilin metinleri artık depo kökündeki `i18n.js` dosyasında; `scripts/sync-web.sh` bunu da `www/` içine kopyalar. `index.html` tek başına çalışmaz, ikisi birlikte gider.

- **Kamera rehberi, ARCore (15.12.2026):** Android uygulamasında `ar/ArGuideActivity.java` var: ARCore Geospatial, Google'ın sokak görüntüleriyle telefonun konumunu ve yönünü birkaç metre/derece hassasiyetle bulur, sayfanın gönderdiği yer adlarını kameradaki binaların üstüne koyar. Çalışması için Google Cloud'da **ARCore API** açılıp bir API anahtarı alınmalı ve GitHub Secrets'a `ARCORE_API_KEY` adıyla eklenmeli (anahtar depoya yazılmaz; sürüm derlemesi onu ortamdan okur). Anahtar yoksa ya da telefon desteklemiyorsa uygulama web kamera rehberine döner. iOS sürümü henüz yok (ARCore iOS SDK'sı CocoaPods ile eklenecek).

## ARCore anahtarı (kamera rehberi) — Vardan Studios hesabından alınacak

Kamera rehberinin binaları tanıması için Google'ın ARCore anahtarı gerekiyor. Uygulama Vardan Studios adıyla yayımlanacağı için anahtar **Vardan Studios'un Google hesabında** açılmalı (fatura, devir ve erişim o hesapta kalsın; kişisel hesap kullanılmasın).

1. Vardan Studios Google hesabıyla https://console.cloud.google.com adresine girin, yeni proje açın (ör. `evpark`).
2. APIs & Services → Library → **ARCore API** → Enable.
3. APIs & Services → Credentials → Create credentials → API key. "API restrictions" kısmında yalnız **ARCore API** seçili olsun.
4. İsteğe bağlı, önerilir: "Application restrictions" → Android apps → paket adı `si.evpark.app` ve sürüm imzasının SHA-1 parmak izi (Play Console → Setup → App signing'de yazar).
5. GitHub → Evpark-si → Settings → Secrets and variables → Actions → New repository secret: ad `ARCORE_API_KEY`, değer anahtar. Anahtarı depoya ya da mesajlara yazmayın.
6. Android sürüm derlemesini (`app-android.yml`) yeniden çalıştırın. Anahtar yoksa uygulama web kamera rehberine döner, yani anahtarsız da çalışır.

## SI Live özelliği: navigasyon sırasında hız kamerası sesli uyarısı (yapılacak)

Amaç: Kullanıcı Google Maps (ya da Waze) ile giderken evpark.si uygulaması arka planda konumu izler ve bizim kamera verisindeki (`cams/<ülke>.json`, haftalık güncellenir) bir kameraya yaklaşınca sesli uyarı verir: "400 metre sonra hız kamerası, sınır 80". Ücretli SI Live özelliğidir; Market'te ve SSS'te yazıyor.

- **Android:** ön planda çalışan konum servisi (foreground service, `FOREGROUND_SERVICE_LOCATION`), TextToSpeech ile uyarı; isteğe bağlı küçük kamera balonu (`SYSTEM_ALERT_WINDOW`, Google Maps'in üstünde).
- **iOS:** arka plan konum (`UIBackgroundModes: location`), AVSpeechSynthesizer ile sesli uyarı ve yerel bildirim. Başka uygulamanın üstüne çizim yok.
- **Araç ekranı:** CarPlay / Android Auto'da ekrana çizilmez; ses araç hoparlöründen gelir.
- **Mantık:** yalnız gidiş yönündeki kameralar (yön ±45°), 400 m ve 150 m'de iki uyarı, aynı kamera için tek sefer; hız sınırını aşıyorsa uyarı tonu.
- **Yasal:** Almanya ve Fransa'da kapalı (`camOk()` mantığı); diğer ülkeler kullanıcıya bilgi notuyla.
- **Mağaza:** Play Console'da arka plan konum beyanı ve video; App Store'da konum izni açıklaması güncellenmeli.
- **Bugünkü durum (site):** Google Maps'in kamera göstermediği BAE'de "Navigasyonu başlat" varsayılan olarak Waze'i açar (kullanıcı başka uygulama seçmediyse).

## Google Map Tiles anahtarı (Havadan gör: fotogerçekçi 3D) — Vardan Studios hesabından

"Havadan gör" (drone gibi 3D tur) şu an gizli: ücretsiz haritamız binaları gri blok gösterdiği için kroki gibi duruyordu. Fotogerçekçi sürüm Google **Photorealistic 3D Tiles** ile gelecek (SI Live özelliği, kullanım başına ücretli).

1. ARCore anahtarını açtığınız aynı Google Cloud projesinde (Vardan Studios hesabı) APIs & Services → Library → **Map Tiles API** → Enable. Bu API için projede fatura hesabı (billing) açık olmalı.
2. Credentials → Create credentials → API key. API restrictions: yalnız **Map Tiles API**. Application restrictions: Websites → `https://evpark.si/*` (uygulama için ayrı anahtar: Android apps / iOS apps).
3. Google Cloud'da Map Tiles API için günlük kota sınırı koyun (ör. günde 1.000 istek), fatura sürprizi olmasın.
4. Anahtarı GitHub Secrets'a `GOOGLE_TILES_KEY` adıyla ekleyin ve bize haber verin; site ve uygulama tarafını biz bağlarız, "Havadan gör" düğmesi o zaman açılır.

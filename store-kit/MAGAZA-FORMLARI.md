# Mağaza formlarının cevapları

Uygulama hesap açtırmaz, reklam ve analitik içermez, sunucumuza kişisel veri göndermez.
Konum, istasyonları sıralamak için telefonda kullanılır ve sunucumuza gönderilmez. **15.12.2026 değişikliği:** üç araç konumu dış servise gönderir: hava durumu ve GES tahmini (Open-Meteo, yaklaşık 1 km'ye yuvarlanmış), kamera rehberi (OpenStreetMap Overpass, yalnız rehber açıkken). Bu servisleri biz işletmiyoruz. Ayarlar (dil, araç) telefonda saklanır.
Yol planlayıcıya yazılan yer adları rota ve hava için Open-Meteo ve OSRM'ye gider; bunlar bizim saklamadığımız, isteği o anda cevaplayan servislerdir.
**21.12.2026 değişikliği (1.0.2 sonrası yapı ve site, Mirac'ın gizlilik metni onayıyla birlikte):** Open-Meteo'nun ücretsiz servisi ticari kullanıma kapalı olduğu için hava durumu ve güneş tahmini artık kendi hava sunucumuzdan (evpark-wx.vardan.systems, Cloudflare; MET Norway ve NASA POWER'a yalnız yuvarlanmış yeri sorar, kayıt tutmaz, yanıtı yuvarlanmış yerle en çok 1 saat / güneşlenme 30 gün önbellekte tutar). Uygulamada `rwx` bayrağı açıkken 30 km'den uzun rotada yol üstündeki ~10 km'ye yuvarlanmış noktalar da bu sunucuya gider. Yol planlayıcıdaki yer adları artık Photon'a gider. App Privacy cevabı değişmez (Location → Precise, App Functionality, kullanıcıya bağlı değil, izleme yok).

## App Store Connect

**App Privacy (Uygulama gizliliği)**
- "Do you or your third-party partners collect data from this app?" → **Temkinli cevap (önerilen): Yes** → Location → Precise Location → amaç: App Functionality → kullanıcıya bağlı değil (Not linked to you) → izleme için kullanılmıyor (Not used for tracking).
  Gerekçe: Apple'ın tanımına göre "toplama", verinin cihazdan, isteği anında karşılamaktan daha uzun süre erişilebilecek şekilde gönderilmesidir. Konum artık dış servislere (Open-Meteo, Overpass) gidiyor ve onların kayıt süresini biz garanti edemeyiz. "No" cevabı savunulabilir ama riskli; karar Uğur'da, hukuki görüş değildir.
- Privacy Policy URL: https://evpark.si/privacy.html

**Age Rating (Yaş derecesi)** → tüm sorulara "None / No"; kullanıcı üretimli içerik yok, sınırsız web erişimi yok (dış bağlantılar Safari'de açılır). Sonuç: **4+**.

**Export Compliance (İhracat uyumu)** → Info.plist'te `ITSAppUsesNonExemptEncryption = false` var; soru sorulmaz. Sorulursa: "Yalnızca HTTPS kullanıyor, standart şifreleme muafiyeti."

**Category** → Primary: Navigation · Secondary: Travel
**Price** → Free · **Availability** → tüm ülkeler
**Sign-in required** → Hayır (inceleme için hesap bilgisi gerekmez)
**Content Rights** → Üçüncü taraf içerik: OpenStreetMap (ODbL), resmî açık veriler (EPDK, Bundesnetzagentur, data.gouv.fr IRVE, NDW), Wikipedia/Commons; kaynaklar uygulamada gösteriliyor.

## Google Play Console

**Data safety (Veri güvenliği)**
- Uygulamanız gerekli kullanıcı verisi türlerini topluyor veya paylaşıyor mu? → **Temkinli cevap (önerilen): Evet** → Konum (yaklaşık ve kesin) → **Paylaşılıyor** (toplanmıyor) → amaç: Uygulama işlevi → isteğe bağlı (kullanıcı aracı açınca).
- (Konum sunucumuza gelmiyor; ama hava, GES tahmini ve kamera rehberi için üçüncü taraf servislere gidiyor. Google'ın tanımında üçüncü tarafa aktarım "paylaşım" sayılabilir. Karar Uğur'da, hukuki görüş değildir.)
- Aktarılan tüm veriler şifreleniyor mu? → Evet (HTTPS)
- Kullanıcılar verilerinin silinmesini isteyebilir mi? → Toplanan veri yok.

**Content rating (IARC anketi)** → Kategori: "Utility, Productivity, Communication, or Other". Şiddet, cinsellik, kumar, kullanıcı etkileşimi, konum paylaşımı (başkalarıyla) → hepsi **Hayır**. Beklenen: PEGI 3 / Everyone.

**Target audience** → 18 yaş ve üzeri (sürücüler). Çocuklara yönelik değil.
**Ads** → Reklam içermiyor.
**App access** → Tüm işlevler hesapsız kullanılabilir.
**News app** → Hayır (haber başlıkları yalnızca kaynağına bağlantı veriyor).
**Government app** → Hayır.
**Financial features** → Yok.
**Health** → Yok.
**Location permission** → Ön planda konum; amaç: "Yakınımdaki şarj istasyonlarını uzaklığa göre sıralamak." Arka planda konum yok.
**Notifications** → Kullanıcının kurduğu şarj hatırlatıcıları (yerel bildirim).
**Category** → Maps & Navigation · **Tags** → Electric vehicles, Navigation, Travel
**Contact** → info@vardan.systems · Website: https://evpark.si · Privacy: https://evpark.si/privacy.html

## Araç ekranı
- **App Store:** CarPlay için ayrı form yok; izin Apple'ın CarPlay başvurusuyla gelir (`carplay/APPLE-IZIN-BASVURUSU.md`). İnceleme notuna ekle: "CarPlay: EV Charging entitlement. Grid template with two or three tools (nearest, fast, free now), each opening a point-of-interest template with nearby charging stations; Directions opens the navigation app."
- **Google Play:** Form faktörleri → Android Auto ekli olmalı. Kategori: şarj (Charging, uygulama içinde `androidx.car.app.category.CHARGING`). Araç ekranı görüntüsü: en az 1, Desktop Head Unit'ten. Araç ekranında reklam ve animasyon yok; bu Google'ın araç kalitesi kuralıdır, eklenmemeli.
- Araç ekranı veri güvenliği cevabını değiştirmez: konum araç ekranında yalnız telefonda kullanılıyor, hiçbir yere gönderilmiyor.

## Satış bandı
Site ve uygulama artık satılık değil (14.12.2026): üstteki satış bandı ve satış sayfası kaldırıldı. App Store inceleme notuna satışla ilgili bir açıklama eklemeye gerek yok.

## Hız kameraları katmanı (15.12.2026)
- Yer bul haritasında, kullanıcı açarsa OpenStreetMap'teki sabit hız kameraları kırmızı nokta olarak görünür. Varsayılan kapalı. Sürüş sırasında sesli ya da görsel uyarı vermez; yalnızca harita katmanıdır.
- Almanya ve Fransa'da düğme hiç görünmez (bu ülkelerde sürücüye kamera konumu göstermek yasak). Bir kaynak Türkiye'yi de yasaklı ülkeler arasında sayıyor; yayından önce Türkiye için hukuki teyit alınmalı, gerekirse `camOk()` içine `tr` eklenir.
- Apple ve Google incelemesinde sorulursa: "Optional map layer of fixed speed camera locations from OpenStreetMap, off by default, not offered where prohibited (DE, FR). No alerts while driving."
- Araç ekranında (CarPlay, Android Auto) hız kamerası yok: Apple'ın şarj kategorisi yalnız şarj noktalarına izin veriyor.

## Kamera ve hareket sensörü (15.12.2026)
- Kamera rehberi telefonun kamerasını ve pusulasını kullanır. Görüntü kaydedilmez, hiçbir yere gönderilmez; yalnızca ekranda gösterilir.
- Rehber açıkken çevredeki adı olan yerleri bulmak için **konum** OpenStreetMap Overpass'a, bir yerin tanıtımı için **yer adı** Wikipedia'ya gönderilir.
- App Privacy / Data safety: kamera ve sensör verisi toplanmıyor (cihazda işlenip atılıyor). Konum için yukarıdaki güncel cevaplara bak.
- iOS: NSCameraUsageDescription ve NSMotionUsageDescription metinleri Info.plist'te. Android: CAMERA izni (kamera zorunlu değil).

## Navigasyon ve istasyon bildirimleri (build 5, 20.12.2026)
Bu iki özellik bayrakla gelir (`store-kit/app-flags.json`: `nav`, `rep`). Bayraklar açık bir sürüm mağazaya gönderilmeden önce aşağıdakiler yapılır (her biri gönderimde ayrıca sorulur).
- **Ne değişti:** Uygulama içi navigasyonda konum, varış noktası ve yeniden rota çizilirken gidiş yönü rota sunucumuza (route.vardan.systems) gider; sunucu rotayla yanıt verir ve saklamaz. Navigasyon sürerken konum ekran kilitliyken de alınır (iOS: UIBackgroundModes `location` + sesli komut için `audio`, "Kullanırken" izniyle mavi gösterge; Android: konum türünde ön plan hizmeti ve bildirim; ACCESS_BACKGROUND_LOCATION yok). İstasyon bildirimleri evpark-report.vardan.systems'e gider ve 30 gün saklanır: ülke, ~11 m'ye yuvarlanmış yer, bildirim türü, dakika; IP saklanmaz.
- **Gizlilik sayfası:** dalda güncellendi (Your location, Services, Station and speed camera reports; EN ve TR). Sitedeki (main) sayfa Mirac'ın onayıyla birleştirilir; mağazadaki gizlilik bağlantısı oraya gider.
- **App Privacy:** Precise Location (App Functionality, Not linked to you, Not used for tracking) zaten beyanlı ve yeterli: bildirimler konumu 30 gün tutuyor. Ek olarak User Content → Other User Content (bildirim türü) → App Functionality, Not linked, Not tracking.
- **1.0.1 gönderiminde App Privacy'nin tamamı (sayaçlar ve Plus build 4'ten beri uygulamada):** Location → Precise Location; User Content → Other User Content; Usage Data → Product Interaction (Analytics; beş kimliksiz sayaç, 1.0.2'den itibaren uygulamanın günde bir kez sayılan açılışı da: cevap değişmez); Purchases → Purchase History (App Functionality; Evpark Plus, RevenueCat). Hepsi Not used for tracking. RevenueCat'in rastgele kimliği ve satın alma kaydı için "Linked to you" ve Identifiers → User ID cevabı gönderimden önce RevenueCat'in App Privacy rehberiyle teyit edilir. `PrivacyInfo.xcprivacy` build 5'ten itibaren ilk üçünü beyan eder (Not linked, Not tracking); RevenueCat kendi SDK beyanını taşır. Uygulamadaki Gizlilik ve Yasal sayfalarında WhatsApp ve rapor siparişi cümleleri build 5'te `web-only` (sitede aynen kalır).
- **App Review notu:** "Background location and audio are used only during turn-by-turn navigation that the user starts in the app. iOS shows the blue location indicator; voice guidance continues with the screen locked. Location goes to our route server only to calculate the route and is not stored."
- **Data safety:** Konum (kesin ve yaklaşık) → Toplanıyor (bildirimler saklandığı için "geçici işleniyor" = Hayır) ve Paylaşılıyor (hava, GES, kamera rehberi servisleri, eskisi gibi) → isteğe bağlı → Uygulama işlevi. Uygulama etkinliği → Kullanıcı tarafından oluşturulan diğer içerik (bildirim türü) → Toplanıyor, paylaşılmıyor, isteğe bağlı, Uygulama işlevi. Veri aktarımda şifreli: Evet. Silme isteği: hesap yok; bildirimler 30 günde kendiliğinden silinir.
- **Ön plan hizmeti beyanı (Play, Android'de ilk yükleme ile şart):** App content → Foreground service permissions → FOREGROUND_SERVICE_LOCATION → kullanım: Navigation (kullanıcının başlattığı sesli, dönüş dönüş navigasyon); kısa video bağlantısı: navigasyonun başlatılması, bildirim, kilitli ekranda ses.
- **Konum izni beyanı (kaydedildi, gönderilmedi):** gerekçeye uygulama içi navigasyon eklenir; arka plan konum izni istenmez, navigasyon sırasında ön plan hizmeti kullanılır.
- **Android:** eklentinin zorunlu yaptığı GPS özelliği manifestte isteğe bağlıya çevrildi (cihaz kapsamı değişmez); `android.useLegacyBridge` açık (arka planda 5 dakika sonra konumun durmaması için, eklentinin önerisi).

## Anlık bildirimler (bayrak `push`, 21.12.2026)
Bayrak açık ilk sürüm mağazaya gönderilirken yapılır (gönderim ayrıca sorulur).
- **Ne değişti:** Kullanıcı bir bildirimi açarsa (favori istasyonda arıza ya da sıra, don gecesi, yorumuna yanıt) uygulama Firebase Cloud Messaging'e kaydolur ve o konuya abone olur. Sunucumuza (evpark-push.vardan.systems) yalnız konu adı ve dil gider; cihaz listesi yok, 60 gün yenilenmeyen konu silinir. Son bildirim kapanınca uygulama Firebase kaydını da siler. Gizlilik sayfası: #push ve #push-tr (yayında).
- **App Privacy:** Identifiers → Device ID (Firebase kurulum kimliği, APNs jetonu) ve Location → Coarse Location (don bildirimi için 0,1°'ye, yaklaşık 10 km'ye yuvarlanmış yer; sunucuda kimliksiz) → ikisi de App Functionality, Not linked to you, Not used for tracking.
- **Data safety:** Cihaz veya diğer kimlikler → Toplanıyor, paylaşılmıyor (Google hizmet sağlayıcı olarak işler), isteğe bağlı, Uygulama işlevi. Konum → Yaklaşık konum zaten beyanlı; amaca bildirimler eklenir.
- **Yapılandırma dosyaları depoda değildir.** Android: `google-services.json` GitHub Actions sırrı `EVPARK_GOOGLE_SERVICES_JSON`'dan gelir (store-kit-apk.yml, yalnız `push` açıkken). iPhone: `GoogleService-Info.plist` derleme Mac'lerinde `~/evpark-gizli/` içinde durur; `scripts/ios-firebase.sh` onu yalnız `push` açık yapıya koyar, dosya yoksa derleme durur.
- **iPhone imzası:** `aps-environment` = production (App.entitlements, CarPlay.entitlements, CarPlayNav.entitlements); App ID'de Push Notifications açık olmalı (21.12.2026'da açıldı).

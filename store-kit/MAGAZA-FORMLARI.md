# Mağaza formlarının cevapları

**En güncel cevaplar en alttaki "1.0.2 App Store gönderimi" bölümündedir (22.12.2026).** Aşağıdaki ilk bölümler 1.0.0 ve 1.0.1 içindir.
1.0.1'e kadar: uygulama hesap açtırmaz, reklam ve analitik içermez, sunucumuza kişisel veri göndermez.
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
- **App Store:** CarPlay için ayrı form yok; şarj izni (EV Charging) 21.12.2026'da geldi ve App ID'de açıldı (`carplay/APPLE-IZIN-BASVURUSU.md`). İnceleme notundaki CarPlay paragrafı: `store/ios/review/notes-1.0.2.txt`.
- **Google Play:** Form faktörleri → Android Auto ekli olmalı. Kategori: şarj (Charging, uygulama içinde `androidx.car.app.category.CHARGING`). Araç ekranı görüntüsü: en az 1, Desktop Head Unit'ten. Araç ekranında reklam ve animasyon yok; bu Google'ın araç kalitesi kuralıdır, eklenmemeli.
- Araçta navigasyon yoksa araç ekranı veri güvenliği cevabını değiştirmez. Navigasyonlu pakette (25 Aralık kararı) araçta seçilen hedef ve konum da rota sunucusuna, aranan metin arama servisine gider; veri türleri telefondaki rota aramasıyla aynıdır (kesin konum, arama). Araç kategorisi Navigation olur.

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

## 1.0.2 App Store gönderimi (22.12.2026)
Gönderildi: 22.12.2026 19.36 UTC, 1.0.2 (13), kaynak 809679a, yedi dil (en-US, tr, de-DE, fr-FR, nl-NL, es-ES, pt-PT). Onaydan sonra kendiliğinden, herkese birden yayınlanır. Gizlilik etiketi aynı gün 19.35'te aşağıdaki tabloyla yayımlandı.

Bayraklar: rep, nav, design, comm, car, rwx, push = 1 (yapı 9'dan itibaren; metinler buna göre). bq açılırsa aşağıdaki "bq açıksa" satırı da geçerlidir.

**Metinler (yedi dil):** `store/ios/<dil>/description.txt`, `release_notes.txt`, `promotional_text.txt`; inceleme notu `store/ios/review/notes-1.0.2.txt`. bq açılırsa sürüm notuna ve inceleme notuna birer cümle eklenir. push kapalı gönderilirse bildirim cümleleri (sürüm notu, açıklama, inceleme notu 5. madde) çıkarılır.

**App Privacy (yayımlandığı an ürün sayfasına çıkar; gönderim anında değiştirilir, önceden değil: Apple cevapların mağazadaki sürümü yansıtmasını istiyor).** İzleme yok. Akış: Data Types > Edit > Next > User ID ve Device ID işaretlenir > Continue; sonra her türün kendi Set Up ya da Edit penceresi: amaçlar > kişiye bağlı mı > izleme > Publish. Her Publish o türü hemen yayımlar; ara kayıt yok. Kaynak: developer.apple.com/app-store/app-privacy-details

| Tür | Ne | Amaç | Kişiye bağlı |
|---|---|---|---|
| Location → Precise Location | hız kamerası bildiriminin yeri (~11 m), 30 gün | App Functionality | Hayır |
| User Content → Other User Content | yorum ve yanıtlar (hesaba bağlı), tepkiler, istasyon bildirimleri | App Functionality | **Evet** (1.0.1'de Hayır) |
| Identifiers → User ID (**yeni**) | hesabın tek yönlü kodu, rastgele genel kimlik, takma ad | App Functionality | Evet |
| Identifiers → Device ID (**yeni**) | her yorumun IP adresi ve dakikası, 400 gün (5651). Apple saklanan IP'nin kullanıldığı türde beyanını istiyor | Other Purposes | Evet |
| Usage Data → Product Interaction | altı kimliksiz sayaç | Analytics | Hayır |
| Purchases → Purchase History | Evpark Plus (RevenueCat) | App Functionality, Analytics | Hayır |
| Location → Coarse Location (**yeni**, push) | don bildiriminin yeri, ~10 km'ye yuvarlanmış; RevenueCat'in IP adresinden çıkardığı ülke (revenuecat.com/docs, "Apple App Privacy"); ayrıca Device ID'nin amacına App Functionality eklenir (Firebase kurulum kimliği, APNs jetonu) | App Functionality, Analytics | Hayır |
| bq açıksa | ortak şarj sayfasındaki takma ad, blok ve girdiler: Other User Content ile User ID'nin içinde | App Functionality | Evet |

`PrivacyInfo.xcprivacy` aynı cevapları taşır (yapı 9'dan itibaren).

**Age Rating.** Kaynak: App Store Connect yardımı, "Age ratings values and definitions".
- User-Generated Content → **Yes**. Messaging and Chat → **Yes** (Apple'ın tanımı "public posting"i de sayıyor). İkisi de dünyada 4+ olarak kalır (Brezilya A12).
- Social Media → **No**: akış haber başlıklarıdır; yorumlar yalnız haberin altında durur, beğenilmez, paylaşılmaz, öne çıkarılmaz. Apple farklı düşünürse Yes seçilir ve sonuç 13+ olur (Kore 15+, Vietnam 16+, Brezilya A16).
- Unrestricted Web Access, Advertising, Shared Location, Parental Controls, Age Assurance → **No**.

**1.2 kullanıcı içeriği şartları, uygulamadaki karşılığı:** yayından önce otomatik kontrol (kelime listesi ve Cloudflare'deki yapay zekâ modeli; 5.1.2(i) gereği kabul edilen kurallarda adıyla yazıyor), her yorumda Bildir ve Engelle, bildirimlere 24 saatte bakış (her gün 10.59 Amsterdam denetimi), Topluluk sekmesinde info@vardan.systems, uygulamada hesap silme.

**Apple giriş anahtarı:** `evpark-community` sunucusunda SIWA_KEY, SIWA_KID ve APPLE_TEAM duruyor (SIWA_KEY'i Mirac 22.12.2026'da girdi). Çalıştığının kanıtı ilk gerçek Apple girişidir: `users.rt` dolar. Hesap silinince `log` satırı Apple'ın cevabını yazar: "revoked" ya da "not revoked 400"; girişte anahtar reddedilirse "apple-token" satırında "invalid_client" çıkar (bu ayrıntı sunucunun sonraki yüklemesiyle gelir, o güne kadar "revoked" yalnız isteğin gittiğini söyler).

**Ortak şarj üniteleri (bayrak `bq`):** hesap yok; takma ad, isteğe bağlı blok adı, rastgele üye kimliği, taktım/çıkardım/sıra ve tahmini bitiş. Sayfayı bağlantısı olan herkes görür. 90 gün kullanılmayan sayfa silinir. Gizlilik sayfası: #queue ve #queue-tr (yayında). İnceleme notu cümlesi: "My car > Shared chargers: neighbours who share charge points open a page, pass its link on and see who is plugged in and who is next. No account; a nickname. Nothing is sold or billed there. A page can be reported and a member removed by the page's owner."

## 1.0.2 Google Play gönderimi (hazırlık, 22.12.2026; gönderim ayrıca sorulur)
Play 1.0.0 onaylanmadan hiçbir şey gönderilmez. Bayraklar App Store'daki gibi (rep, nav, design, comm, car, rwx, push = 1, bq = 0). Mağaza paketi `carNav` 0 ile derlenir: Android Auto 1.0.0'daki gibi POI kategorisinde kalır, araçta navigasyon ayrı bir güncellemeyle gelir.

**Metin ve görseller (EN, TR, DE, FR, NL):** `store/android/<dil>/` (ad, kısa ve tam açıklama, `changelogs/1.0.2.txt`), telefon görselleri `store/screenshots/framed/android-phone/<dil>/N-ad.jpg`, tanıtım görseli aynı klasörde `feature.jpg`. Evpark Plus gönderim günü Android'de satışta değilse tam açıklamadaki Plus paragrafı, "Evpark Plus" haber satırı ve plan görseli çıkarılır.

**Data safety.** Aktarımda şifreli: Evet. Hesap açma yolu: OAuth (Google). Hesap silme adresi: https://evpark.si/delete-account.html (sayfa dalda hazır; yayını ve gizlilik metnine eklenecek cümle Mirac'ın kartını ister).

| Tür | Ne | Toplanıyor | Paylaşılıyor | Amaç | İsteğe bağlı |
|---|---|---|---|---|---|
| Location → Precise location | istasyon ve kamera bildiriminin yeri (~11 m, 30 gün); rota ve kamera rehberi için dış servisler | Evet | Evet | App functionality | Evet |
| Location → Approximate location | hava (~1 km ve ~10 km'ye yuvarlanmış), don bildiriminin yeri (~10 km); RevenueCat'in IP adresinden çıkardığı ülke | Evet | Evet | App functionality, Analytics | Hayır |
| Personal info → User IDs | hesabın tek yönlü kodu, rastgele genel kimlik, takma ad | Evet | Hayır | App functionality, Account management | Evet |
| Personal info → Name, Email address | Google girişinin jetonunda gelir, okunmaz ve saklanmaz: "processed ephemerally" = Evet | Evet | Hayır | Account management | Evet |
| Financial info → Purchase history | Evpark Plus (RevenueCat hizmet sağlayıcı; RevenueCat "kullanıcı kapatamaz" denmesini istiyor) | Evet | Hayır | App functionality, Analytics | Hayır |
| App activity → App interactions | altı kimliksiz sayaç | Evet | Hayır | Analytics | Hayır |
| App activity → Other user-generated content | yorum, yanıt, tepki, istasyon bildirimi | Evet | Hayır | App functionality | Evet |
| Device or other IDs | Firebase kurulum kimliği ve bildirim jetonu; her yorumun IP adresi (400 gün, 5651) | Evet | Hayır | App functionality, Fraud prevention, security, and compliance | Evet |

Reklam kimliği (AD_ID): Hayır, izin pakette yok.

**İçerik derecelendirmesi (IARC), yeniden doldurulur:** kullanıcılar birbiriyle etkileşir ya da içerik paylaşır → **Evet** (yorumlar); engelleme ve bildirme var, içerik denetleniyor → Evet; konumunu başka kullanıcılarla paylaşır → Hayır; dijital satın alma → Evet (Plus); reklam → Hayır.

**App access:** "Some functionality is restricted". Metin: "The app works without an account. Commenting in the Community tab uses Sign in with Google; any Google account works, no credentials are needed. Evpark Plus is an optional subscription with a 7-day free trial on the yearly plan."

**Kullanıcı içeriği politikası:** kurallar yorumdan önce kabul edilir, yayından önce otomatik denetim, her yorumda Bildir ve Engelle, bildirimlere 24 saatte bakış, uygulamada ve web'de hesap silme.

**Ön plan hizmeti beyanı (ilk kez):** App content → Foreground service permissions → FOREGROUND_SERVICE_LOCATION → Background Location Updates: Navigation.
- Açıklama: "The driver starts spoken turn-by-turn navigation with the button Go with Evpark. A location foreground service then keeps the position, the instructions and the voice going while the screen is locked or another app is open, and shows a notification the whole time. It ends when the driver taps End or arrives."
- Ertelenirse ya da kesilirse: "The driver would miss turns and get no voice guidance while driving."
- Video (bağlantı ister; film hazır, 48,5 sn, Android 16: /mnt/project-files/evpark/play-1.0.2/evpark-navigasyon-android16.mp4): rota formu → varış yeri → "Go with Evpark" → yönlendirme → bildirim görünür → uygulama arkaya geçer, hizmet sürer.

**Evpark Plus'ın Android satışı (sırayla):** RevenueCat'te Play uygulaması (22 Ara'da açıldı, app7eccf06820) → açık anahtar `index.html` içindeki `PLUS.keys.android` alanında → Play'de Evpark izni verildi → hizmet hesabının JSON dosyasını RevenueCat'e Mirac yükler → paket Play'e yüklenince abonelikler açılır: `evpark_plus_yearly` (7 gün deneme) ve `evpark_plus_monthly` → RevenueCat'te `plus` yetkisine ve `default` teklifine bağlanır → lisanslı deneme hesabıyla bir alım.

**Gizlilik metnine eklenecek cümle (EN / TR, "You can delete your account in the app…" cümlesinden sonra):** "With a Google account you can also do this without the app, at evpark.si/delete-account.html." / "Google hesabıyla açtığınız hesabı uygulama olmadan evpark.si/delete-account.html adresinden de silebilirsiniz." Google Cloud'da web istemcisinin Authorized JavaScript origins listesine `https://evpark.si` eklenmeden sayfadaki Google düğmesi çalışmaz.

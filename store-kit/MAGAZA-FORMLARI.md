# Mağaza formlarının cevapları

Uygulama hesap açtırmaz, reklam ve analitik içermez, sunucumuza kişisel veri göndermez.
Konum, istasyonları sıralamak için telefonda kullanılır ve sunucumuza gönderilmez. **15.12.2026 değişikliği:** üç araç konumu dış servise gönderir: hava durumu ve GES tahmini (Open-Meteo, yaklaşık 1 km'ye yuvarlanmış), kamera rehberi (OpenStreetMap Overpass, yalnız rehber açıkken). Bu servisleri biz işletmiyoruz. Ayarlar (dil, araç) telefonda saklanır.
Yol planlayıcıya yazılan yer adları rota ve hava için Open-Meteo ve OSRM'ye gider; bunlar bizim saklamadığımız, isteği o anda cevaplayan servislerdir.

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

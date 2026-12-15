# Mağaza formlarının cevapları

Uygulama hesap açtırmaz, reklam ve analitik içermez, sunucumuza kişisel veri göndermez.
Konum yalnız telefonda istasyonları sıralamak için kullanılır. Ayarlar (dil, araç) telefonda saklanır.
Yol planlayıcıya yazılan yer adları rota ve hava için Open-Meteo ve OSRM'ye gider; bunlar bizim saklamadığımız, isteği o anda cevaplayan servislerdir.

## App Store Connect

**App Privacy (Uygulama gizliliği)**
- "Do you or your third-party partners collect data from this app?" → **No, we do not collect data from this app** (Veri toplanmıyor).
  Gerekçe: Apple'ın tanımına göre "toplama", verinin cihazdan, isteği anında karşılamaktan daha uzun süre erişilebilecek şekilde gönderilmesidir. Konum cihazda kalır; diğer istekler anlık karşılanır.
- Privacy Policy URL: https://evpark.si/privacy.html

**Age Rating (Yaş derecesi)** → tüm sorulara "None / No"; kullanıcı üretimli içerik yok, sınırsız web erişimi yok (dış bağlantılar Safari'de açılır). Sonuç: **4+**.

**Export Compliance (İhracat uyumu)** → Info.plist'te `ITSAppUsesNonExemptEncryption = false` var; soru sorulmaz. Sorulursa: "Yalnızca HTTPS kullanıyor, standart şifreleme muafiyeti."

**Category** → Primary: Navigation · Secondary: Travel
**Price** → Free · **Availability** → tüm ülkeler
**Sign-in required** → Hayır (inceleme için hesap bilgisi gerekmez)
**Content Rights** → Üçüncü taraf içerik: OpenStreetMap (ODbL), resmî açık veriler (EPDK, Bundesnetzagentur, data.gouv.fr IRVE, NDW), Wikipedia/Commons; kaynaklar uygulamada gösteriliyor.

## Google Play Console

**Data safety (Veri güvenliği)**
- Uygulamanız gerekli kullanıcı verisi türlerini topluyor veya paylaşıyor mu? → **Hayır**
- (Konum izni var ama konum cihazdan çıkmıyor: Google'ın tanımında cihazda işlenen veri "toplama" sayılmaz.)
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
- Veri güvenliği formu değişmez: konum araç ekranında da yalnız telefonda kullanılıyor, sunucuya gönderilmiyor.

## Satış bandı
Site ve uygulama artık satılık değil (14.12.2026): üstteki satış bandı ve satış sayfası kaldırıldı. App Store inceleme notuna satışla ilgili bir açıklama eklemeye gerek yok.

## Kamera ve hareket sensörü (15.12.2026)
- Kamera rehberi telefonun kamerasını ve pusulasını kullanır. Görüntü kaydedilmez, hiçbir yere gönderilmez; yalnızca ekranda gösterilir.
- App Privacy / Data safety: kamera ve sensör verisi toplanmıyor (cihazda işlenip atılıyor), formdaki cevaplar değişmez.
- iOS: NSCameraUsageDescription ve NSMotionUsageDescription metinleri Info.plist'te. Android: CAMERA izni (kamera zorunlu değil).

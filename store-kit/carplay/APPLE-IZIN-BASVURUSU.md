# Apple CarPlay izin başvurusu (EV Charging)

**Durum:** Apple izni 21 Aralık 2026'da verdi (başvuru aynı gün, Request ID Q58WFV9SH9) ve izin si.evpark.app App ID'sinde açıldı. Araç ekranı, `App/CarPlay.entitlements` ile imzalanan yapılarda görünür. Evpark'ın araçtaki kendi navigasyonu ayrı bir izin ister (CarPlay Navigation, 21 Aralık 2026'da başvuruldu, cevap bekliyor; `App/CarPlayNav.entitlements`).

CarPlay ekranı ancak Apple, geliştirici hesabına **CarPlay EV Charging App** iznini (`com.apple.developer.carplay-charging`) ekledikten sonra çalışır. Başvuruyu hesabın sahibi (Account Holder) yapar.

**Nereye:** https://developer.apple.com/contact/carplay (Apple hesabıyla gir, "EV Charging" seç, CarPlay Entitlement Addendum'u kabul et).

Formdaki metin alanlarına aşağıdakini İngilizce olarak yapıştır. Köşeli parantezli yerleri doldur.

---

**App name:** Evpark

**Bundle ID:** si.evpark.app

**Developer / Team:** Vardan · Team ID 2X67VWA52X

**Entitlement requested:** CarPlay EV Charging App

**App Store link:** [varsa; yoksa "Not yet released, in TestFlight"]

**What the app does:**
Evpark helps electric-vehicle drivers find and choose a charging station. It lists public charging stations from official national open-data registers (Turkey EPDK, Germany Bundesnetzagentur, France IRVE, Netherlands DOT-NL and OpenStreetMap elsewhere), shows each station's operators, connector power and number of charge points, the operator's published price per kWh, and, where the national feed publishes it (France, Netherlands), live free/busy status. On the phone it also estimates charging time and cost for the driver's car, reminds the driver when charging should be finished before idle fees start, and checks a charging receipt against the published price.

**What the CarPlay app shows:**
A CPGridTemplate with two or three large buttons (nearest charger, fast charger, and free now where the country publishes live status). Each opens a CPPointOfInterestTemplate with up to 12 charging locations near the car or around the map area the driver moves to. Each location shows the station name, distance, maximum power (AC/DC), the operator, and where available the number of free charge points and the operator's list price. The primary button opens directions in the navigation app. No text entry, no video, no advertising on the CarPlay screen.

**Why it fits the EV Charging category:**
The app's main purpose is helping drivers find a charging station that is free and fits their car while they are on the road. All CarPlay content is charging-station information.

**Templates used:** CPPointOfInterestTemplate, CPAlertTemplate (only for "location is off" and "no stations here").

**Contact:** info@vardan.systems

---

## Onay gelince
1. developer.apple.com → Identifiers → **si.evpark.app** → Capabilities: "CarPlay EV Charging App" görünür; işaretli olduğundan emin ol.
2. GitHub → Actions → **App · iOS build and upload** → Run workflow → **carplay** kutusunu işaretle. (İşaretsiz derlemeler CarPlay'siz çıkar; onaydan önce işaretlersen imzalama hata verir.)
3. TestFlight sürümünü CarPlay'li bir arabada ya da CarPlay Simulator'da dene.

## Onay beklerken deneme (Mac gerekir)
iOS Simülatöründe izin kontrolü yapılmaz:
```
cd store-kit && npm ci && npm run ios
```
Xcode → App hedefi → Build Settings → **Code Signing Entitlements** = `App/CarPlay.entitlements` (yalnız simülatör denemesi için; geri almayı unutma) → simülatörde çalıştır → Simülatör menüsü **I/O → External Displays → CarPlay**. Simülatörde konumu Features → Location'dan seç (ör. Paris, Amsterdam: canlı boş/dolu da görünür).

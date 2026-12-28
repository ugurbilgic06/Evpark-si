## Fiyat takibi · Türkçe

Takip ettiğiniz şarj ağları cihazınızda saklanır. Yalnızca cihazda takip ediyorsanız uygulama en son okuduğunuz fiyat değişikliğinin zamanını AC ve DC için ayrı ayrı kaydeder. Fiyat bildirimlerini açarsanız cihazınız Google Firebase Cloud Messaging üzerinden ülke, şarj ağı ve dil için bir bildirim konusuna abone olur. Evpark sunucusu her konu ve dil için son yenileme zamanını kaydeder. Aynı bildirimi tekrar göndermemek için işlediği son fiyat değişikliğinin yayın zamanını AC ve DC için ayrı ayrı saklar. Aynı konuyu aynı dilde takip edenler bu kayıtları paylaşır. Sunucumuz cihaz listesi veya bildirim belirteci tutmaz. Yenilenmeyen kayıtlar 60 gün sonra silinir. Takibi fiyat ekranından durdurabilirsiniz.

Maliyet hesabı cihazınızda yapılır. Paylaştığınız bağlantının # işaretinden sonraki bölümünde seçtiğiniz ülke, dil, şarj türü, ağ adları ve varsa enerji miktarı (kWh) bulunur. Bağlantıyı alanlar bu bilgileri görebilir. Araç modeli ve konum bağlantıya eklenmez.

## Price alerts · English

The charging networks you follow are stored on your device. For on-device tracking, the app saves the publication time of the last change you read separately for AC and DC. If you enable price alerts, your device subscribes to a Google Firebase Cloud Messaging topic for the country, charging network and language. For each topic and language, Evpark records the last renewal time and separate AC and DC publication times to avoid sending old alerts again. All followers of the same topic in the same language share these records. Our server keeps no device list or notification tokens. Records expire after 60 days without renewal. You can stop following a network on the prices screen.

Costs are calculated on your device. The part of a shared link after the # sign contains the selected country, language, charging type, network names and, if provided, energy amount (kWh). Anyone who receives the link can see these details. The link omits your vehicle model and location.

## İstasyon filtreleri · Türkçe

Seçtiğiniz şarj ağları, asgari güç ve DC soket sayısı ile eksik bilgili istasyonları gösterme tercihiniz yalnızca cihazınızda saklanır. Evpark bu tercihleri sunucuya göndermez. Harita veya rota ekranında Temizle’ye dokunarak tercihlerinizi silebilirsiniz.

## Station filters · English

Your selected charging networks, minimum power, minimum number of DC connectors and choice to include stations with missing information are stored only on your device. Evpark does not send these preferences to a server. Tap Clear on the map or route screen to delete them.

## Varış şarjı · Türkçe

Seçtiğiniz varış yüzdesi yalnızca o yolculuğun şarj planını cihazınızda hesaplamak için kullanılır. Evpark bu yüzdeyi kaydetmez ve sunucuya göndermez.

## Arrival charge · English

Your target battery percentage is used only on your device to plan charging for that trip. Evpark does not save the percentage or send it to a server.

## Şarj dökümü · Türkçe

Kaydettiğiniz şarjların tarihi, evde veya dışarıda yapıldığı, enerji miktarı, ödenen tutar ve para birimi yalnızca cihazınızda saklanır. Varsa ağ adı, şarj türü, sayaç tahminleri ve girdiğiniz mesafe de kayıtta yer alır. Evpark döküme konum koordinatlarını eklemez ve kayıtlarınızı sunucuya göndermez. Kayıtları Şarj dökümü’nden tek tek silebilirsiniz. Uygulama veya tarayıcı verilerini temizlemek de o cihazdaki kayıtları siler.

Uygulamada CSV aktarımını seçerseniz tüm kayıtların bir kopyasını belirlediğiniz yere kaydedebilirsiniz. Bu kopya dökümden ayrı kalır. Bir bulut hizmeti seçerseniz o hizmetin gizlilik kuralları geçerlidir.

## Charging history · English

The date, home or away category, energy, amount paid and currency of each charge you save stay on your device. Entries also include the network, charging type, timer estimates and any distance you enter when available. Evpark does not add location coordinates to your history or send entries to a server. You can delete individual entries in Charging history. Clearing app or browser data also removes the entries stored there.

If you export a CSV in the app, you can save a copy of all entries to a destination you choose. That copy is separate from your history. If you choose a cloud service, its privacy policy applies.

## İstasyon boşalınca bildirim · Türkçe

Fransa ve Hollanda’da canlı doluluk verisi bulunan bir istasyon için bildirim açarsanız uygulama istasyonun adını, şarj ağını ve haritadaki konumunu cihazınızda saklar. Cihazınız Google Firebase Cloud Messaging üzerinden o istasyona ve dile ait konuya abone olur. Konu kodunda ülke, istasyonun herkese açık koordinatlarının son ikişer basamağı ve ülke ile koordinatlardan üretilen kısa bir SHA-256 özeti bulunur. Bu kod herkese açık istasyon verileriyle eşleştirilebilir. Telefonunuzun konumunu bu işlem için kullanmayız.

Evpark bildirim sunucusu konu ve dil başına son yenileme gününü, son işlenen doluluk durumunu ve verinin zamanını saklar. Aynı konuyu aynı dilde takip eden herkes bu kaydı paylaşır. Sunucumuz cihaz listesi veya bildirim belirteci tutmaz. Dolu bir istasyonda şarj noktası boşalınca bildirim göndeririz. Bildirimde istasyonun adı görünebilir. İstasyon kartından veya Arabam bölümündeki Bildirimler’den takibi kapatabilirsiniz. Kimsenin 60 gün boyunca yenilemediği kayıtlar silinir.

## Charger availability alerts · English

If you enable alerts for a station with live availability data in France or the Netherlands, the app stores the station’s name, charging network and map coordinates on your device. Your device subscribes to a Google Firebase Cloud Messaging topic for that station and language. The topic code includes the country, the last two digits of each public station coordinate and a short SHA-256 hash of the country and coordinates. This code can be matched to the public station data. We do not use your phone’s location for this feature.

For each topic and language, Evpark’s alert server stores the last renewal day, the most recent availability status processed and its timestamp. Everyone following the same topic in the same language shares this record. Our server keeps no device list or notification tokens. We send an alert when a charge point becomes available at a previously full station. The alert may include the station name. You can turn alerts off on the station card or under Alerts in My car. Records are deleted after 60 days without renewal by anyone.

## Bekleyen bildirim iptalleri · Türkçe

Fiyat veya boşalma bildirimlerinde iptal tamamlanamazsa uygulama yeniden denemek için konu kodunu ve dili cihazınızda saklar. İptal onaylanınca bu kaydı siler.

## Pending alert cancellations · English

If a price or availability alert cancellation fails, the app keeps the topic code and language on your device so it can retry. It deletes this record once cancellation is confirmed.

## Benim tarifelerim · Türkçe

Kaydettiğiniz şarj kartının adı, aylık aidatı, kWh fiyatı ve para birimi yalnızca cihazınızda saklanır. Evpark kart numarası istemez. Hesaplar cihazınızda yapılır. İstasyon, girdiğiniz aylık tüketim ve karşılaştırmak için seçtiğiniz kartlar tarife kaydına eklenmez. Evpark bu bilgileri sunucuya göndermez. Kartlarım bölümünde her kartı ayrı ayrı silebilirsiniz.

## My tariffs · English

The name, monthly fee, price per kWh and currency of each charging card you save stay on your device. Evpark does not ask for a card number. Calculations run on your device. The station, monthly usage you enter and cards you select for a comparison are not saved with the tariff. Evpark does not send these details to a server. You can delete individual cards under My cards.

## Şarj planlarını karşılaştırma · Türkçe

Evpark şarj süresini, maliyeti ve olası tasarrufu cihazınızda hesaplar. Plan seçiminiz ve varsa bu yolculuk için seçtiğiniz kart ile ağ eşleşmesi sunucuya gönderilmez ve kaydedilmez. Önerilen bir durağı rotanıza eklerseniz konumu rota hesaplanırken kullanılır.

## Comparing charging plans · English

Evpark calculates charging time, cost and potential savings on your device. Your plan preference and any card and network pairing you choose for this trip are neither saved nor sent to a server. If you add a suggested stop to your route, its location is used to calculate the route.

## Tatil Kuyruğu Radarı · Türkçe

Evpark sıra riskini, varış ve çıkış saatlerini ve alternatif istasyona sapma mesafesini cihazınızda tahmin eder. Sürücü bildirimleri açıksa uygulama son 24 saatin istasyon bildirimlerini rapor sunucusundan ülke koduyla alır. Aynı istasyon için birden fazla sıra veya arıza bildirimi varsa bildirimlerin süresini çevrimdışıyken de takip etmek için bildirim sunucusundan ülke koduyla bu bildirimlerin dakikalarını alır. Bu isteklerde konumunuz, rotanız, seçtiğiniz istasyon ve yolculuk saatiniz gönderilmez. Radar tahminleri kaydedilmez.

## Holiday queue radar · English

Evpark estimates queue risk, arrival and departure times and the detour to an alternative charger on your device. When driver reports are enabled, the app requests the last 24 hours of station reports by country code from the reporting server. For repeated queue or fault reports at a station, the app uses the country code to request report times to the nearest minute from the notification server. This lets the app expire each report while offline. Neither request includes your location, route, selected station or travel time. Evpark does not save radar estimates.

## Site Şarj Raporu · Türkçe

Evpark, daire ve araç sayılarını, elektrik kapasitesini, gece yükünü, şarj gücünü, tüketimi ve girdiğiniz kWh fiyatını yalnızca cihazınızda hesaplama yapmak için kullanır. Girdiler, sonuçlar ve izin listesindeki işaretler sunucuya gönderilmez. Evpark raporu kapattığınızda bu bilgileri saklamaz. Raporu yazdırır veya PDF olarak kaydederseniz seçtiğiniz yazıcıya veya kayıt konumuna bir kopya aktarılır. Bulut hizmeti seçerseniz o hizmetin gizlilik kuralları geçerlidir.

## Residential charging report · English

Evpark uses the flat and vehicle counts, electrical capacity, night load, charging power, energy consumption and price per kWh you enter only to calculate the report on your device. Evpark does not send your inputs, results or checklist selections to a server or keep them after you close the report. Printing or saving a PDF sends a copy to the printer or location you choose. If you select a cloud service, its privacy policy applies.

# Tatil Kuyruğu Radarı

`radar` sayısal 1 olduğunda en az 150 km’lik uygun rotalarda ücretsiz hızlı şarj listesindeki istasyonlarda ve görünür şarj planında açılır. Varsayılan değer 0. `tatil` mevcut Türkiye tatil anahtarını ve şarj rezervini yönetmeye devam eder. `rep` açık uygulamada ülke özeti de kullanılır. Sitede ve rapor yokken hesap cihazdaki takvim ve istasyon verisiyle çalışır.

## Çevrimdışı bildirimler

Rapor sunucusundaki ülke özeti her istasyon ve tür için en son dakikayı verir. Birden çok sıra veya arıza bildirimi varsa radar, aynı özeti kullanırken bir kez `GET /radar?c=tr` veya `GET /radar?c=au` ile mevcut push worker’ından bildirim dakikalarını ister. Worker’ın `RADAR=1`, `RL` hız sınırı ve mevcut istasyon raporları veritabanına `RDB` bağlantısı gerekir. Sorgu yalnız okur. Abonelik gerekmez.

Uygulama yalnızca sayısı ve son dakikası özetle uyuşan bildirimleri kullanır. Her biri 24 saati doldurduğunda hesaptan çıkar. Ayrıntılar alınamazsa ilk dakikadan sonra yalnızca zamanı bilinen son bildirim sayılır. Bu durumda risk olduğundan düşük görünebilir.

## Takvimler

- NSW için [eyaletin resmî tatilleri](https://www.nsw.gov.au/about-nsw/public-holidays) kullanıldı. Yalnız bankalara özgü günler hariç. Hume için NSW Eğitim Bakanlığının Eastern Division okul tatilleri esas alındı. [2026](https://education.nsw.gov.au/schooling/calendars/2026.html) ve [2027](https://education.nsw.gov.au/schooling/calendars/2027.html) sayfalarındaki okul tatili aralıklarına öğretmen çalışma günleri eklenmedi.
- Victoria için Business Victoria’nın [2026](https://business.vic.gov.au/business-information/public-holidays/victorian-public-holidays-2026) ve [2027](https://business.vic.gov.au/business-information/public-holidays/victorian-public-holidays-2027) tabloları kullanıldı. **2027 AFL finalinden önceki cuma doğrulanacak.** Resmî tabloda günü açıklanmadığı için hesapta yok. Melbourne Cup için eyaletin genel günü kullanıldı. Melbourne dışındaki belediyelerin olası farklı günleri doğrulanacak.
- Victoria okul tatilleri [eyaletin kamu okulu dönemleri](https://www.vic.gov.au/school-term-dates-and-holidays-victoria) arasındaki boşluklardan hesaplandı. İlk ve son gün dahil. 2026–27 yazı için sayfada açıkça verilen 21 Aralık–27 Ocak aralığı kullanıldı. Sınıra yakın okulların münferit istisnaları doğrulanacak.
- Eyaletlerin 2028 ve sonraki resmî tatilleri ile 2027–28 yazından sonraki okul tatilleri aynı kaynaklardan doğrulanacak. Takvimde olmayan yıllara tarih kopyalanmaz.
- Türkiye için `index.html` içindeki `holidayWindow` ve 11 seyahat aralığı kullanılır. Bu aralıklar bayram çevresindeki yolculuk günlerini de kapsar. Kullanıcı yaklaşan tatili seçerse tahmin, aralığın ilk gününde aynı yerel saatte çıkış varsayımıyla gösterilir. Bugünkü bildirimler o tarihe taşınmaz. Kullanıcı tatil anahtarını kapatırsa o yolculuğun risk hesabından tatil etkisi çıkarılır.

## Tahminin sınırları

Sydney–Melbourne hattı iki yönde de yol çizgisinin Hume üzerindeki en az iki iç kesim yerleşimine 12 km yaklaşmasıyla tanınır. Bu yerler birbirinden 50 km’den uzak olmalıdır. Hattın yaklaşık çizgisine 18 km’den uzak istasyonlar dışarıda kalır. Albury–Wodonga geçişindeki eyalet ayrımı yaklaşıktır. Bu sınırlar resmî idari sınır verisi içermez.

Varış saati, seçili yolun manevra sürelerinden veya yol üzerindeki mesafenin toplam süreye oranından hesaplanır. Saatler Sydney veya İstanbul saat dilimindedir. Şarj planındaki tahmin önceki şarj sürelerini içerir. Ücretsiz istasyon listesi yalnızca sürüşü esas alır. Bekleme süresi üretilmez.

Sıra riski sürücüye seçenekleri karşılaştırmak için sunulan bir tahmindir. Ağırlıklar saha verisiyle kalibre edilmedi. 1 DC soket 2 puan, 2–3 soket veya bilinmeyen DC sayısı 1 puan, 4–7 soket 0 puan, 8 ve üzeri −1 puan getirir. Tatil ve 10.00–16.00 arasına denk gelen varış ayrı ayrı birer puan ekler. Okul ve resmî tatil çakışırsa bir kez sayılır. Son 24 saatte bir sıra veya arıza bildirimi 2, birden fazlası toplam 3 puan ekler. 1’in altı düşük, 1–2 orta, 3 ve üzeri yüksek risktir. İstasyonun canlı durumu veya sıra uzunluğu bilinmez.

Her istasyon için çıkıştan sonraki dört saatte yarım saatlik seçenekler karşılaştırılır. En düşük puanı veren ilk saat önerilir. Puan iyileşmiyorsa başlangıç saati korunur. Alternatif, mevcut `holidayBackup` ile yol üzerinde en fazla 30 km önce veya sonra aranır. Plandaki batarya kontrolü korunur. Yol boyunca iki durağın arası ve alternatifin yol çizgisine en kısa kuş uçuşu uzaklığının iki katı ayrı gösterilir. Kavşaklar, bölünmüş yol ve dönüş kısıtları gerçek sürüş mesafesini değiştirebilir.

# İstasyon boşalınca haber ver

Uygulamada `bosalinca` varsayılan olarak 0. Özellik için hem `bosalinca` hem de mevcut `push` bayrağının açık olması ve FirebaseMessaging eklentisi gerekir. Push worker’ındaki `BOSALINCA` da yalnızca `1` değerinde açıktır. Worker paketi `store-kit/push/availability.js` ve uygulamayla ortak `bosalinca/core.js` dosyalarını içerir. Mevcut D1 tabloları, hız sınırlı `/sub` ve zamanlayıcı kullanılır. Yeni şema veya zamanlayıcı gerekmez.

İstasyon kartındaki ücretsiz takip, kapatılana kadar her dolu → boş geçişi içindir. Favorilerden, sürücü bildirimlerinden ve şarj sayacından bağımsızdır. Kapatma işlemi istasyon kartından veya Bildirimler’den yapılır. Bildirime dokununca cihazdaki kayıtla aynı istasyon açılır ve doluluk yeniden istenir.

## Veri ve gecikme

- `.github/workflows/live.yml` saat başına dört başlangıç planlar. Her çalışma üç kez yayın yapar ve turlar arasında 780 saniye bekler. Veri hazırlama ve iş kuyruğu nedeniyle yaklaşık 15 dakikalık aralık uzayabilir. Mevcut push zamanlayıcısı 10 dakikada bir kontrol eder. Kısa süreli boşluklar iki okuma arasında kaybolabilir.
- Fransa için IRVE, Hollanda için NDW DOT-NL verisinin `live` dalındaki ülke dosyası kullanılır. Karttaki çevre özeti 150 metreyi kapsar. Takip yalnızca seçilen istasyonla beş ondalık basamakta aynı konuma sahip resmî kayıt içindir.
- İlk abonelikte worker kaynaktan başlangıç durumunu okur. Tüm noktaların kullanımda olduğu bir kaydı en az bir boş noktanın göründüğü daha yeni bir kayıt izlerse bildirim gönderir. Eksik, arızalı veya bilinmeyen durum dolu sayılmaz. İlk okuma, tekrarlanan dosya ve boş sayısındaki artış tek başına bildirim üretmez.
- Dosyanın kendi zamanı esas alınır. Gelecekteki veya 30 dakika ve üzeri yaştaki dosya kullanılmaz. İki okuma arası 30 dakikayı aşarsa yeni durum başlangıç sayılır. Mesajın teslim süresi en fazla 10 dakikadır ve verinin 30 dakikalık sınırını aşmaz.
- Her çalışmada ülke başına en eski 100 konu ve dil kaydı kontrol edilir. Ülke başına en fazla 14 gönderim denenir. Sınırı aşanlar sonraki kontrolde hâlâ geçerliyse gönderilebilir. Aynı konu ve dili takip edenler tek gönderimi paylaşır. Cihaz listesi tutulmaz.

## Yerel denemeler

- `node --no-warnings store-kit/push/test.mjs` bellek içi SQLite, örnek ülke dosyaları ve taklit FCM ile çalışır.
- `node --no-warnings store-kit/scripts/oz-bosalinca-core-test.mjs` veri eşlemesini ve uygulamanın bildirim kodunu tarayıcı olmadan sınar.
- `node store-kit/scripts/oz-bosalinca-test.mjs` uygulamayı Playwright ile sınar. Dış istekler taklit edilir veya kesilir.

Yayın öncesi gizlilik metni ve mağaza beyanları için `docs/SECURITY.md` ve `gizlilik-eki-TASLAK.md` geçerlidir. Gerçek veri gecikmesi, worker kaynak kullanımı ve kilit ekranında teslim süresi yerel taklitlerle ölçülemez.

# Operatör fiyatları

Uygulama ve `/fiyat/` sayfası için `fiyat` varsayılan olarak 0. Statik sayfa `store-kit/app-flags.json` dosyasını okur. Kapalıyken mevcut fiyat ekranına döner. Açıkken aynı kökteki `i18n.js`, `store-kit/app-design.css`, Onest yazı tipleri, `tariffs.json` ve `data/fiyat.json` dosyalarını kullanır. Bağlantıdaki kWh ve ağ seçimi korunur. Tutarlar sayfanın okuduğu son tarifeyle yeniden hesaplanır.

## Kaynak ve doğrulama

- `tariffs.json` mevcut fiyat tablosudur. Sıfır, o şarj türünün fiyatının bilinmediği anlamına gelir. `checked` listenin kontrol tarihidir.
- `data/fiyat.json` içindeki `networks` aralıkları, tarife dosyasının ülke bazlı `src` notlarından alınmıştır. `ac` ve `dc` ayrı alt ve üst değer çiftleridir. Listede iki uç arasında bir değer kullanılıyorsa `acRef` veya `dcRef` bunun hangi değer olduğunu belirtir. Tabloyla eşleşmeyen aralık gösterilmez.
- Ağın kendi doğrulama tarihi biliniyorsa `verified` kullanılır. Aksi durumda ekranda listenin kontrol tarihi belirtilir. ZES için depoda operatör sayfasından teyit kaydı 17 Aralık 2026'da var (`42ce5ebf`). Sonraki erişim sorunları ve bekleyen teyit nedeniyle `pending` açık. Bu durumda geçmiş ve bildirim üretilmez. 25 Aralık'taki ZES ve Eşarj gösterim düzeltmesi (`458097f6`) geçmişe alınmadı.
- Kaynakta istasyona, güce, saate veya ödeme yöntemine göre fiyatlar değişebilir. Hesap yalnızca enerji bedelini kapsar. İki ayrı ağda alınabilecek uç fiyatlar bağımsız olduğu için A eksi B aralığı, A alt eksi B üst ile A üst eksi B alt arasındadır.

## Doğrulanmış bir değişikliği ekleme

`changes` boş başlar. Tarife tablosundaki farklar otomatik olarak geçmişe aktarılmaz. Aynı ülke, operatör, şarj türü ve tarife koşullarında gerçekten değişen iki fiyatı kaynakta teyit edin. Düzeltme, son kontrol tarihi, kampanya, tablonun farklı bir ucu göstermesi veya yeni bir kaynağa geçiş için kayıt eklemeyin.

Onaylı güncel fiyat ve varsa aralık yerini aldıktan sonra tek kaydı JSON olarak `node store-kit/scripts/fiyat-kontrol.mjs --ekle` komutunun standart girdisine verin. Komut yalnızca yerel `data/fiyat.json` dosyasına ekler. Parametresiz çalıştırıldığında yalnızca denetler.

| Alan | Değeri |
| --- | --- |
| `country`, `network`, `type` | Tarife ülke kodu, tablodaki tam ağ adı ve `ac` veya `dc` |
| `kind`, `confirmed` | Yalnızca fiyat değişikliği için `"price"` ve gerçek doğrulamadan sonra `true` |
| `effective`, `verified` | Yürürlük ve doğrulama günleri, `YYYY-MM-DD` |
| `published` | Kaydın duyurulma zamanı, UTC, `YYYY-MM-DDTHH:mm:ssZ` |
| `source` | Değişikliği doğrulayan herkese açık HTTPS bağlantısı |
| `from`, `to` | Önceki ve sonraki kWh fiyatları, ülke parasıyla `[alt, üst]`. Tek fiyat varsa iki uç aynıdır. |

Aynı gün için çelişen kayıt, gelecekteki yayın, aynı fiyat, eksik kaynak veya güncel tarifeye kadar birbirini izlemeyen aralıklar denetimden geçmez. Denetim, kaynağın içeriğini okuyup teyit etmez.

## Takip ve deneme

Firebase olmadan takip cihazda kalır ve değişiklik Araçlar'da görünür. Sistem bildirimi için mevcut `push` bayrağı ve Firebase eklentisi gerekir. Push worker'ında `FIYAT` varsayılan olarak kapalıdır. Değeri `1` olduğunda mevcut zamanlayıcı saat başında takip edilen konuları denetler. Worker paketi ortak `fiyat/core.js` modülünü de içerir. Yeni uç nokta ve veritabanı göçü yoktur. Üç günden eski değişikliklere bildirim gönderilmez.

`node store-kit/scripts/oz-fiyat-core-test.mjs` ve `node --no-warnings store-kit/push/test.mjs` tarayıcısız çalışır. Playwright denemesi `node store-kit/scripts/oz-fiyat-test.mjs` ile çalışır. Tüm dış servisler taklittir.

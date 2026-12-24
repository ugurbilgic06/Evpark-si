# Telefon uygulaması işlev haritası

1eddd8d üzerindeki native akış için rep, nav, design, comm, car, rwx, bq ve push açık kabul edildi. Aşağıdaki yerler yeni düzene aittir. Ülke, üyelik, kayıtlı veri, izin, mağaza ve cihaz eklentisi koşulları geçerlidir.

| Açıldığı yer | İşlevler |
| --- | --- |
| Karşılama | Arayüz dili, marka ve model arama veya listeden seçme, model yılı, araç seçimini erteleme, konum açıklaması ve sistem izni, haritaya geçme. Arabam üzerinden tekrar açma. |
| Harita → üst arama | Yer ve adres önerileri, son hedefler, favoriler, yol tarifi, durak ekleme. |
| Harita → harita ve liste | Yakına dönme, konum ve yön takibi, yakın istasyonları mesafeye göre sıralama, yakınlaştırma, kümeler, nokta seçimi, fiyatlar, açıklama anahtarı ve kaynaklar. İstasyon, otopark, park edilen araç ve izin verilen ülkelerde hız kamerası katmanları. Kamera bildirme ve diğer sürücülerin bildirimleri. |
| Harita → liste altı | Ülke ve şehir verileri, filtreler, hızlı şarj, kartla ödeme, yakındaki yerler, yemek, gezi, otel ve yürüme bilgileri, ayrıntı ve dış bağlantılar, en ucuz şarj, şehir rehberi. |
| Harita → istasyon kartı | Adres, ağ ve kaynak, soketler, güç, ödeme, yayımlanan fiyat, işgaliye, varsa gerçek anlık durum, favori ve istasyon uyarısı. Durum bildirme ve son bildirimleri görme. Yol tarifi ve durak ekleme. |
| İstasyon kartı → şarj | Araç, pil ve güçle süre ve ücret hesabı, yavaş şarj bilgisi, ayrılma hatırlatıcısı (takvim aktarımı web sürümünde), ağ ve fiyat seçimi, şarj başlatma, izleme çubuğu, durdurma ve temizleme. |
| Harita → şehir rehberi | Yakındaki şehir, gezi, yemek, kafe, müze, tarih, yeşil alan, alışveriş ve şarj filtreleri, resim ve bilgi kaynakları, yol tarifi. Kamera rehberi, pusula, yakındaki yer etiketleri, yer öyküsü ve kapatma. |
| Rota → form | Konum kapalıysa önizlemeden yeniden deneme ve başlangıcı elle seçme. Konum veya yazılı başlangıç, hedef ve öneriler, yer değiştirme, araç değiştirme, başlangıç pili, rota çizme. |
| Rota → plan | Alternatif yol seçme, mesafe, süre, varış pili, yol havası, yol üzerindeki istasyonlar ve Plus şarj planı, favoriye alma, rotayı temizleme, dahili sürüş veya Google Maps, Waze, Apple Maps. Durak ekleme, silme ve sıralama. Google Maps’e ara noktalar da iletilir. Apple Maps ve Waze yalnız sıradaki durağı açar. |
| Sürüş | Manevra ve sonraki adım, hız, kamera ve yol havası uyarıları, ses, yakınlaştırma, 3B, yeniden ortalama, kalan yol, süre, varış, canlı kart (ayrıca live bayrağı ve iOS eklentisi gerekir), arka plan, yoldan sapınca yeni rota, varış ve bitirme. Araç ekranına rota, favoriler, son hedefler ve tercihler. |
| Sürüş → arama | Şarj, yemek, kahve, market, tuvalet, kalan yol boyunca yazılı arama, son hedef ve favoriler, onayla hedef değiştirme veya vazgeçme, durak ekleme ve düzenleme, sürüşe dönüş. |
| Topluluk | Güncel haber, kaynak, tepki menüsü, tepki değiştirme ve kaldırma, yorum sayısı, okuma, yanıtlama, yazma, silme, bildirme, engelleme, kurallar ve iletişim. |
| Arabam → topluluk hesabı | Apple veya Google ile giriş, takma ad ve kural onayı, engellenenleri yönetme, çıkış ve hesap silme. Yorum alanından da giriş. |
| Araçlar → kadranlar ve fiyatlar | Ağ bazında AC ve DC karşılaştırma, kaynak bağlantıları, ucuz şarj ve fiyat eşiği, işgaliye hesabı, Türkiye'de Türkçe fiş denetimi, kapasite, pil, üyelik, ağ ve güçle ziyaret maliyeti, enerji ve süre. |
| Araçlar → evde şarj ve güneş | Çatı alanı ve günlük yol ile güneş üretimi ve duvar tipi şarj cihazı benzetimleri. Taban sürümünde gizli olan ayrıntılı ev hesabı, cihaz ve kurulum listesi gizli kalır. |
| Arabam → araç | Marka, model, yıl, teknik bilgiler, başlangıç pili ve menzil, yol uzunluğu, otoyol hızı ve tüketim, geliş ve çıkış pili, şarj süresi, enerji, birim fiyat ve ağ maliyetleri. |
| Arabam → Menzil havası | Şehir seçimi, tahmin, rüzgâr ve hava koşullarının menzile etkisi. Sıcaklık birimi Arabam → ayarlardaki sıcaklık düğmesinden değiştirilir. |
| Arabam → park | Konum kaydetme, kat, sıra veya yer notu, fotoğraf, park süresi, geri sayım ve hatırlatma, yürüyerek dönüş, haritada gösterme ve silme. |
| Arabam → favoriler | Yerel kayıt, listeleme, rota açma ve kaldırma. İstasyon ve rota yıldızları aynı listeyi kullanır. |
| Arabam → Evpark Plus | Özellik ve teklif görünümü, deneme ve paket seçimi, yerel mağazada satın alma, geri yükleme, abonelik yönetimi ve yasal bağlantılar. Kilitli özellikten de açılır. |
| Arabam → ortak şarj | Site oluşturma, kod veya davet bağlantısıyla katılma, site seçimi, paylaşma, takma ad ve blok, nokta durumları, sıraya girme ve çıkma, şarj başlatma ve bitirme, pil veya saate göre süre, sıra uyarısı, hatırlatma, yönetici ayarları, ayrılma ve silme. |
| Arabam → bildirimler | İzin, favori istasyon arıza ve sıra durumu, don geceleri, yorum yanıtları ve site sırası, abonelik kaldırma. Bildirime dokununca ilgili kayıt açılır. |
| Arabam → ayarlar ve yardım | Ülke, dil, para ve mesafe birimleri, sistem, açık ve koyu tema, araç görünürlüğü, sık sorulan sorular, e-posta, gizlilik, yasal bildirim, evpark.si ve karşılamayı yeniden açma. |
| Genel | Android geri hareketi, açık pencereyi kapatma, çevrimdışı yerel veri, güncelleme ve dil tercihini saklama. |

Sürüş → Duraklar bölümünde şarj önerileri artı düğmesiyle eklenir. Yalnız eklenen şarj durakları süre ve pil hesabına girer. Planlı şarj durağı geçilince çıkış yüzdesi kullanılır. Sürücü aynı bölümde pil yüzdesini düzeltebilir. Başarısız düzenleme yeniden denenebilir veya kapatılabilir. Bitir haritaya döner.

Araç ekranında tek ara nokta ve ardından gelen hedef gösterilebilir. Telefon kalan durakları saklar ve her varışta aktarımı yeniler. Taban sürümündeki gizli sorun giderme bölümü erişime kapalıdır.

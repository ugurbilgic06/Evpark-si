# Evpark: ürün ilkeleri

Elektrikli araç sürücüsüne üç şeyi söyler: nerede şarj olurum, benim aracımla ne kadar sürer ve kaça mal olur, yolda ne yapmalıyım.

İki yüzey: **evpark.si** sitesi (depo kökü, `main`'den yayınlanır) ve **Evpark** iOS/Android uygulaması (`store-kit/`; aynı sayfaların kabuğu, CarPlay ve Android Auto ile).

## İlkeler

- **Uydurma veri yok.** Gerçek veri yoksa öğe gizlenir: fiyat, doluluk, haber, örnek sayı. Fiyatın yanında ağın kendi sayfasına bağlantı olur. Anlık boş/dolu bilgisi yalnız verisi olan ülkede.
- **Hesapsız çalışır.** Hesap yalnız yorum yazmak için. Reklam ağı ve takip yok; bunu değiştirmek Mirac'ın yeni kararını ister.
- **Ücretsiz ve Plus.** İstasyonlar, fiyatlar, telefonda navigasyon ve 3 favori ücretsiz. Plus: uzun yolda şarj planı, şarj başında uyarılar, sınırsız favori ve araç ekranında 3 yolculuktan sonra navigasyon. Telefonda Plus teklifi mağazadan yüklenemezse hiçbir şey kilitlenmez (araç ekranındaki 3 yolculuk sınırı buna bakmaz). Var olan favori silinmez; araç ekranında abonelik satılmaz.
- **Sürüşte dikkat dağıtma.** Büyük dokunma hedefi, hız ve kamera uyarısı her şeyin önünde.
- **Herkesin dili ve parası.** 14 dil, dil seçimi ilk ekranda; tutarlar seçili ülkenin parasıyla.
- **Hiçbir işlev kaybolmaz.** Yenileme ya da sadeleştirme, var olan bir işlevi sessizce kaldırmaz.
- **İstenmeyen özellik açılmaz.** Süren iş bitirilir; yeni özellik ya da sürüm Mirac isteyince açılır.

## Ayrı onay isteyenler

Mağazaya gönderim, TestFlight ve Play'e paket yükleme, satışı açma, fiyat, yasal metin, canlı sunucuya ya da veritabanına yazma ve `main`'e gönderim. Yeni özellik kapalı bayrakla gelir (`store-kit/app-flags.json`), onayla açılır.

Bu deneme dalında Türkiye için Overture Places önerileri webde ve telefonda varsayılan olarak açıktır. Yerel sonuçlarda kaynak ve lisans görünür. Veri yoksa OpenStreetMap/Photon araması sürer. Webde `?poi=0`, telefon paketinde `"poi": 0` ile kapatılabilir. Bu istisna yayın onayı vermez.

# Evpark: neyi koruyoruz

Bu depo herkese açıktır; buraya gizli değer, anahtar ya da bilinen bir açık yazılmaz. Toplanan verinin tam listesi: `privacy.html`.

## Önem sırasıyla

1. **Kişisel veri, en başta konum.** Rota ve hava sunucuları konumu saklamaz; bildirim, sayaç ve uyarılar kimliksizdir. Kimlik taşıyanlar: topluluk hesabı ve yorumları (yasa gereği IP ve saat ayrı tutulur), ortak şarj sayfalarındaki takma adlar, Plus için rastgele kimlik ve satın alma kaydı. Yeni bir veri toplanacak ya da dışarı gidecekse önce gizlilik metni (TR ve EN) ve mağaza beyanları değişir; bunlar Mirac'ın onayını ister.
2. **Canlı site ve veri.** `main`'e giren her şey evpark.si'de yayınlanır ve uygulama sürümleri veriyi oradan okur. Elle gönderim onay ister.
3. **Topluluk.** Yorum yayımlanmadan denetlenir; bildirme, engelleme ve hesap silme yolları kaybolmaz.
4. **Kötüye kullanım ve maliyet.** Hız sınırları korunur; yeni uç nokta sınırsız bırakılmaz; kullanıcı metni ekrana kaçışlanarak yazılır (`hesc`).
5. **Satın alma.** Kart bilgisi bize gelmez; Plus durumu mağazadan ve RevenueCat'ten okunur.

## Çalışırken

- Gizli değerler depoya girmez (Actions secret ya da sunucu değişkeni).
- Sunucu yayımlamadan önce canlıda olup bu dalda olmayan sayım yamasını al (`claude/project-thread-m12lhb`), yoksa silinir.
- Denemede gerçek kullanıcı verisi, gerçek satın alma ve canlı sunucuya istek yok; sunucu testleri yerel taklit veritabanı kullanır.

## Tehdit sayılmayanlar (gereksiz temkin yok)

- İstasyon, fiyat ve haber verisi zaten herkese açıktır.
- Uygulamadaki RevenueCat ve Google istemci anahtarları gizli sayılmaz.

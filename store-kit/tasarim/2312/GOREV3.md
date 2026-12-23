# Görev 3: dokunarak gezilen deneme

Amaç: seçilen tasarımı tek tıklanabilir sayfada göstermek. Onaylanırsa kodlanacak. Uygulama koduna (index.html) dokunma, ücretli üretim yok.
Kaynak: Mac 1 `~/codex_is/evpark-tasarim/` içindeki Kokpit çizimleri (`cizim`, `cizim2/`). Yazan ve eleştiren Codex (`--effort high`).

## Seçimler (Mirac, 23 Ara)
- Görünüş Kokpit; gündüz paneller açık alüminyum (y-acik); gece haritası siyah.
- Gece/gündüz: sürerken güneşe göre, öbür ekranlarda telefon ayarı.
- Üstte arama çubuğu, sürerken de. Kamera uyarısı gelince arama düğmeye küçülür (c-kucul). Sürerken aramaya basınca büyük düğmeler: Şarj, Yemek, Kahve, Market, Tuvalet, Yazarak ara (d-dugmeler).
- Sürüşte hız ve kamera uyarısı; işaretlerde ₺/kWh; ana ekran altında menzil ve liste; beş sekme: Harita, Rota, Topluluk, Araçlar, Arabam.
- İlk açılış tek karşılama ekranı (o-tek), dil seçimi ilk ekranda. Şarj planı ve duraklar sıralı çizgi (p-cizgi). Araçlar üç kadran (h-dugme). Topluluk sık liste, tek "Tepki ver" düğmesi (u-liste).

## Dokununca çalışacak akış
1. Karşılama: dil menüsü, araç seç (marka, model), konum izni, Başla.
2. Ana ekran: istasyona dokun, kartta "Yol tarifi" ve "Durak ekle".
3. Arama çubuğu: yazma ve örnek sonuçlar, her sonuçta "Yol tarifi" ve "Durak ekle".
4. Yol tarifi: rota ve şarj planı, "Sürüşe başla".
5. Sürüş: manevra ve hız; birkaç saniye sonra kamera uyarısı, arama küçülür. Aramaya bas, büyük düğmeler, Kahve, yol üstünde sonuçlar, **Durak ekle**: sıralı çizgide yeni durak görünür, varış saati değişir, sürüşe dönülür. Durak silinebilir ve sırası değişebilir. Sürüş bitirilebilir. Bu adım Mirac'ın asıl isteği.
6. Sekmeler çalışır; Araçlar kadranına dokununca ayrıntı açılır; Arabam basit.
7. Telefon çerçevesi dışında: Gündüz/Gece ve "Baştan başlat".

## Kurallar
- Tek kendine yeten sayfa ve yerel görseller, toplam 16 MB altı, dış istek yok.
- Canlı doluluk gösterme. Menzil girilen pil yüzdesinden. Sayfada "sayılar ve yerler örnektir" notu.
- Sürüşte okunurluk her şeyden önce: dokunma hedefi en az 56 px, büyük yazı, gece hâlinde yüksek karşıtlık.
- Telefonda tam ekran, masaüstünde ortada telefon çerçevesi; yatay taşma yok.
- Bir tur bağımsız Codex eleştirisi; haklı noktaları düzelt. Her adımı bir kez tıklayarak dene (390x844), konsol hatası olmasın.

## Teslim
Yeni özel artifact "Evpark tasarım denemesi" (paylaşma yok). Rapor en çok 10 satır: adres, zayıf kalanlar, denenemeyenler.

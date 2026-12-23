# İkinci soru grubunun çizimleri (23 Ara 2026)

`GOREV.md` içindeki kurallar aynen geçerli. Mirac birinci grubu yanıtladı.

## Seçilenler
- Görünüş **Kokpit** (`g-kokpit-*`). Marka sarısı kalır.
- Gece haritası **Siyah** (`n-siyah`). Sürerken güneşe göre, öbür ekranlarda telefon ayarına göre.
- Aramada **üstte çubuk**, sürerken de üstte arama çubuğu.
- Duraklar **sıralı çizgi** (`r-cizgi`). Sürüşte **hız ve kamera uyarısı** öne çıkar (`k-hiz`).
- İstasyon işaretinde **fiyat ₺/kWh**; fiyatı bilinmeyen istasyonda kW yazar.
- Ana ekranın altı **menzil ve liste** (`m-menzil`). Menzil kullanıcının girdiği pil yüzdesinden hesaplanır; girilmemişse "Pil yüzdeni gir" görünür.
- Alt menü beş sekme. Zayıf bulunan ekranlar: ilk açılış, rota ve şarj planı, Araçlar, Topluluk.

## Çizilecek ekranlar (390x844, 2x; dosya adı aynen)
Hepsi Kokpit dilinde. Kokpit'te `O-1` yazısı `0-1` gibi okunmasın.
1. Birleşik hâl: `t-harita` (gündüz), `t-harita-gece`, `t-nav` (gece: dönüş, kamera uyarısı, arama çubuğu, hız birlikte; harita en az ekranın yarısı görünsün), `t-rota` (duraklı rota).
2. Kokpit gündüz yüzeyi (ana ekran): `y-koyu` (koyu paneller), `y-acik` (açık alüminyum paneller, güneşte okunur).
3. Kamera uyarısı gelince arama çubuğu: `c-kucul` (çubuk yuvarlak düğmeye küçülür), `c-ikisi` (ikisi alt alta, ince), `c-alt` (çubuk alt panele iner).
4. Sürerken çubuğa basınca: `d-dugmeler` (büyük kategori düğmeleri: Şarj, Yemek, Kahve, Market, Tuvalet, Yazarak ara), `d-klavye` (klavye ve son yerler).
5. İlk açılış (dil seçimi ilk ekranda kalmak zorunda): `o-tek` (tek ekranda dil, araç, konum), `o-adim` (üç adım, büyük görsellerle), `o-harita` (doğrudan harita, araç sorusu alt kartta).
6. Rota ve şarj planı: `p-cizgi` (duraklar çizgide, her birinde varış ve çıkış pil yüzdesi), `p-grafik` (yol boyunca pil grafiği), `p-kart` (her durak büyük kart).
7. Araçlar (bugün: ağ fiyat tablosu, bir şarjın maliyeti, ücret/ceza saati): `h-hesap` (maliyet hesabı önde), `h-tablo` (fiyat tablosu önde), `h-dugme` (üç büyük kadran/düğme, dokununca açılır).
8. Topluluk (haberler, tepki, yorum): `u-akis` (görselli kartlar), `u-liste` (sık liste), `u-manset` (bir manşet, altında liste). Haber metinleri açıkça örnek olsun; gerçek şirket haberi uydurma.

Olmayan özellik ekleme. Bugünkü ekranlar için `store-kit/store/screenshots/` ve gerekirse `index.html`.

## Teslim
Önceki gibi: çizim kaynakları `cizim2/`, ayrıca her ekranın **WebP** hâli `g2/<ad>.webp` (780x1688, 150 KB altı) ve hepsini yan yana gösteren en çok üç denetim sayfası `kontak/1.webp`, `2.webp`, `3.webp` (dosya adı altında yazsın). Bir tur bağımsız Codex eleştirisi, haklı noktaları düzelt. `OKU2.md`: öneriler ve zayıf kalanlar.

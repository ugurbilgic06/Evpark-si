# Görev 7: "sinema" tasarımını uygulamaya giydir (önce önizleme)

Taban: bu dosyayı taşıyan dal (`claude/project-thread-njfgk8`; kodu `3jvt7p` 97b7e3c, yani TestFlight 1.0.2 (17) + tek düzeltme). Teslim git yaması; GitHub'a, mağazaya, sunucuya hiçbir şey gönderme.

## İstek (Mirac, 24 Ara)
"Evpark şablonu sevdim ama uygulamanın çoğu özelliği yok; onlar da eklenerek yeni tasarım uygulanmalı. Hiçbir özellik kaybolmamalı, hiçbir işlev bozulmamalı."

## Kaynaklar (bu klasör)
- `sablon-ekranlar.jpg`: onaylı yön (4 ekran). `sablon-kur.mjs`: renkler, cam panel, halka, kehribar düğme, sekme çubuğu CSS'i; buradan al.
- `gorsel/`: yağmurlu gece zeminleri ve araç/şarj ünitesi kesimleri. `font/`: Onest (OFL); Onest'te olmayan yazılar (Kiril dahil bu alt kümede yok, Arap, Kore, Çin, Japon) Geist ya da sistem yazısına düşsün.

## Kabul ölçüsü
`../2312/ISLEVLER.md` + `../2312/GOREV6.md` (Ev/İş, seçenek rotalar, şarj şeridi ve sürüş göstergesi, giriş slaytı) + `../2312/GOREV5-ARAC.md`. Buradaki her işlev yeni görünüşte erişilir ve çalışır kalır.

## Kurallar
- Yalnız görünüm: `app-design.css`, varlıklar, gerekirse `app-design.js` içinde yalnız işaretleme/sınıf. İş mantığı, olaylar, metin anahtarları, bayraklar, sunucu, Swift/Java, sürüm, fiyat, yasal metin DEĞİŞMEZ. `design` bayrağı kapalı/native olmayan site aynen kalır.
- Harita GERÇEK harita (şablondaki harita resmi kullanılmaz). Gece stili siyah/lacivert zemin, kehribar ana yollar ve rota; iğneler şablondaki gibi.
- Şablonda olup uygulamada OLMAYAN şeyler eklenmez: ödemeli "Şarjı başlat/bitir", "Geçmiş" harcama ekranı, örnek doluluk "2/4 boş" (yalnız gerçek anlık durum varsa), araçtan okunan pil (yalnız kullanıcının girdiği düzey). Aynı bileşen dili gerçek işlevlere giydirilir: halka = kullanıcının şarj düzeyi / şarj hesabı ve izleme çubuğu; cam liste satırları = favoriler, istasyonlar.
- 5 sekme ve adları aynı kalır.
- Gece tam sinema. Gündüz: aynı biçim dili (cam, kehribar, yuvarlaklık), sıcak açık zemin; tema ayarı (sistem/açık/koyu) ve sürüşte güneşe göre geçiş aynen.
- Sürüş ekranında okunurluk önce: arkada fotoğraf/yağmur yok, düz koyu paneller, dokunma hedefi en az 56 px.
- Kontrast en az 4,5:1; 360x640'ta asıl düğme kaydırmadan görünür; harita üstünde `backdrop-filter` az (Android'de akıcılık).
- Fotoğraf zeminleri yalnız yazının arkasını boğmadığı yerde (karşılama, Araçlar, Arabam başlığı, istasyon/şarj kartı).

## Bu tur teslim (önizleme)
1. 390x844 gece: ISLEVLER tablosundaki her ana ekran ve açılır pencere (karşılama, harita, arama, istasyon kartı, şarj hesabı ve izleme, şehir rehberi, rota formu ve planı, sürüş + kamera uyarısı + arama paneli, Topluluk ve yorumlar, Araçlar, Arabam ve alt sayfaları, park, Plus, ortak şarj, ayarlar, boş/hata/yükleniyor/konum kapalı hâlleri). Ayrıca 6 ana ekran gündüz. Harita karoları gerçek görünsün.
2. `yerler.md`: "işlev → eskiden nerede → şimdi nerede" (yeri değişmeyene "aynı yer"). Ekranda gösteremediğini açıkça yaz.
3. `npm run test:nav` ve `node scripts/arac-check.mjs` sonucu sayıyla; `node scripts/tasarim-check.mjs` koşabiliyorsa o da.
4. `evpark-sinema.patch.txt` (`git format-patch --stdout <bu görev commit'i>..HEAD`, 4 MB altı), commit iletilerinde `[skip ci]`.
Codex'e anahtar ya da kullanıcı verisi verilmez.

# Görev 9: Topluluk'a Haberler ve Forum (25 Ara 2026, Mirac onaylı)

Taban: bu dosyayı taşıyan dal (`claude/project-thread-4ub81e`, njfgk8 üstüne). Teslim git yaması; GitHub'a, mağazaya, canlı sunucuya hiçbir şey gönderme, anahtar kullanma.

## Onaylanan
`forum-onizleme.html` (tarayıcıda aç, bütün akışları dene). Mirac: "Onayla, yayıncı RSS'leri". Görünüm uygulamanın kendi Sinema bileşenleriyle (app-design.css) yapılır; önizlemenin CSS'i kopyalanmaz.

## Uygulama (yalnız native + `comm` bayrağı; bayrak kapalıyken hiçbir şey değişmez)
- Topluluk başında iki parçalı seçici: Haberler | Forum. Sağ üstte Topluluk hesabı düğmesi (Arabam'daki satır da kalır).
- Haberler: bugünkü kartlar, 4 tepki, yorum sayfası, yanıt, bildir, engelle, sil, kurallar aynen. HİÇBİR özellik kaybolmaz.
- Forum: yalnız yazı (fotoğraf yok), her dil kendi forumu. Bölümler: Tümü, Şarj, Menzil ve batarya, Yol ve rota, Araçlar, Bakım ve arıza; "aracım" süzgeci (Arabam'daki araç). Konu kartı, konu sayfası, tek düzey yanıt, "Faydalı" (cihaz başına bir, hesapsız), "Konu aç" (bölüm, başlık en çok 90, metin en çok 1500, aracımı göster isteğe bağlı). Sayfalı yükleme; boş, hata, yükleniyor hâlleri; taslak kapanınca kaybolmaz.
- Yazmak için mevcut yorum hesabı (Apple/Google, takma ad, kuralları kabul): ilk yazıdan önce, yorumda da konuda da.
- Bildirme: yazı VE kullanıcı ayrı ayrı; engelleme konu ve yanıtlarda; kendi yazısını silme; hesap silinince konular ve yanıtlar da silinir/boşalır. Bekletilen yazı yalnız yazarına "incelemede" diye görünür.
- Metinler i18n.js'de 14 dilde; hitap ve sayı kuralı `store-kit` mevcut düzeni (Türkçe "siz", de "Sie", fr "vous", nl "je"). Arapça sağdan sola. 360x640 ve 390x844, gece/gündüz, dokunma hedefi en az 44 px, kontrast 4,5:1.

## Sunucu (store-kit/community: worker.js, schema.sql, test.mjs)
- Konu ve yanıt uçları, Faydalı, kullanıcı bildirme; mevcut ön filtre + model denetimi (başlık ve metin), hız sınırı, 3 cihaz bildirimi bekletir, yasaklı hesap, 5651 için traffic 400 gün, log, moderasyon SQL'i dosya başında güncel.
- Şema değişikliği canlı D1'e sonradan güvenle uygulanacak ayrı bir geçiş dosyası olsun. Eski uygulama sürümlerinin kullandığı uçlar değişmez.
- test.mjs yeni uçları ve kötü girdileri kapsasın; mevcut denemeler geçsin.

## Haberler: yayıncı RSS'leri (.github/scripts/fetch-news.mjs, stories.mjs; main'deki güncel hâli al)
- Google News yerine 14 dil için yayıncıların kendi RSS/Atom akışları. Her akışı gerçekten çek (web açık), elektrikli araç konusu süzgeci, başlık + kaynak adı + tarih + bağlantı; metin ve görsel kopyalanmaz. JSON biçimi ve kategoriler aynı.
- `KAYNAKLAR.md`: dil, akış adresi, yayıncının kullanım koşulu sayfası ve koşulun başlık+bağlantıya ne dediği (izinli / yasak / yazmıyor). Açıkça yasaklayanı kullanma. Yeterli kaynağı olmayan dili uydurma, yaz (o dil için ne yapılacağı ayrıca sorulacak).

## Teslim
1. `evpark-forum.patch.txt` (`git format-patch --stdout <bu görev commit'i>..HEAD`, 4 MB altı), commit iletilerinde `[skip ci]`.
2. 390x844 ekran görüntüleri (Haberler, Forum, konu, konu aç, bildirme; gece ve gündüz).
3. Sayıyla: `node community/test.mjs`, `npm run test:nav`, `node scripts/arac-check.mjs`; koşamayanı yaz.
4. KAYNAKLAR.md ve yapılamayanlar.

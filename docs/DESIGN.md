# Evpark: tasarım ilkeleri

Aşağıdaki tasarım 23 Aralık 2026'da onaylandı ve kodlandı (`app-design.css`, `app-design.js`, `app-icons.svg`; 24 Aralık). Renk, ölçü ve yerleşimin kaynağı onaylanan tıklanabilir denemedir: https://claude.ai/artifact/L2gQYDeGJ5MnuuAbHeoY2t (yalnız Mirac'ın hesabında açılır). Kodlama görevi: `claude/project-thread-skjyzn` dalında `store-kit/tasarim/2312/GOREV4-KOD.md`. Denemedeki örnek sayı, yer ve haber uygulamaya taşınmaz.

Kapsam yalnız uygulamadır (`html.native`, `design` bayrağı). evpark.si sitesi istenmedikçe değişmez.

## Görünüm

- Yön "Kokpit": gündüz açık alüminyum paneller; gece koyu paneller ve siyah harita.
- Gece/gündüz: sürerken güneşe göre (konum ve saatten, ağ isteği olmadan), öbür ekranlarda telefon ayarı ve uygulamadaki tema seçimi.
- Yazı tipi Geist; Geist'te olmayan yazılar sistem yazısına düşer.
- Vurgu `#f5b800` (gece `#ffca27`), metin `#141c23` (gece `#fcfdff`).
- Beş sekme. Ana ekranda üstte arama, altta menzil ve liste; harita işaretlerinde kWh fiyatı.
- Rota ve şarj planı sıralı çizgi; Araçlar üç kadran; Topluluk sık liste.
- Sürüşte manevra, hız ya da kamera uyarısı gelince arama düğmeye küçülür; arama büyük düğmelerle açılır. Arama sonuçları ve durak listesi yarım sayfadır; manevra, kamera uyarısı ve hız üstte kalır.

## Ölçülen kurallar

- 360x640, 390x844 ve tablette yana taşma yok, asıl düğme kaydırmadan görünür.
- Sürüşte dokunma hedefi en az 56 px; yazı kontrastı en az 4,5:1; konsol hatası yok.
- CarPlay ve Android Auto ekranları Apple ve Google kalıplarına uyar, ayrıca ele alınır.

## Metin

- Her yeni metin 14 dilde (`i18n.js`); Arapça sağdan sola; çevrilmeyecek öğeye (istasyon, araç adı) `data-raw`.
- Hitap tek: Türkçe "siz", Almanca "Sie", Felemenkçe "je", Fransızca "vous" (kısa düğme sözleri kalabilir). Fransızcada `? ! :` önünde bölünmez boşluk: `:` için `cln()`, `?` ve `!` için çeviri metnine yazılır.
- Para `sym()` / `cur()` ile yazılır; elle "€" + sayı yazılmaz.

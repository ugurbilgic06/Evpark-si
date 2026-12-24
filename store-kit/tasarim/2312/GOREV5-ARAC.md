# Görev 5: araç denemesi revizeleri (24 Aralık, gerçek araçta Android Auto)

Yazan Codex (`--effort high`). Taban: bu dosyayı taşıyan dal (`claude/project-thread-skjyzn`, yeni tasarım işlenmiş hâli). Teslim git yaması; GitHub'a gönderme, mağazaya ya da sunucuya yükleme yapma. Deneyen araç BMW iX, telefon Galaxy Z Fold7; CarPlay de aynı araçta kullanılıyor, o yüzden araç maddeleri iki ekranda birden yapılır (Android `src/carnav`, iOS `CarNav.swift`).

## Bugünkü kod (bakıldı, doğrula)
- Android araç takibi: yakınlık hıza göre 14/15/16, eğim hep 45, dönüşte yakınlaşma yok, 2B/3B yok. Kaydırınca takip bırakılıyor ve yalnız küçük konum düğmesi çıkıyor; kendiliğinden dönmüyor. Arama düğmesi her durumda eylem şeridinde (ev sahibi uygulama şeridi bir süre sonra gizliyor, bunu değiştiremeyiz).
- CarPlay: mesafe 2600/1400/700 m, eğim 45, dönüşte yakınlaşma yok, 2B/3B yok, tek rota seçeneği.
- Telefon: dönüşte yakınlaşma (`navZoom`) ve 3D düğmesi var; "Recentre" düğmesi var, kendiliğinden dönüş yok; rota önizlemesinde alternatifler istekte var.

## İstenenler (öncelik sırası)
1. Araçta takip daha yakın: Android 15/16/17, CarPlay yaklaşık 1800/1000/500 m. Kullanıcının iki parmakla seçtiği yakınlık korunur.
2. Dönüşe yaklaşınca yakınlaş, dönüşten sonra eski yakınlığa dön (telefondaki `navZoom` kuralı) iki araç ekranında.
3. Ortala: harita elle kaydırılınca ya da yakınlığı değiştirilince belirgin "Ortala" düğmesi (Android eylem şeridi sınırları elveriyorsa yazılı; elvermiyorsa harita şeridinde kalır) ve sürerken 10 sn dokunulmazsa kendiliğinden takibe dönüş. Telefon sürüşünde de aynı kendiliğinden dönüş.
4. Araç ekranlarında 2B/3B geçişi, seçim hatırlanır. Kütüphanenin düğme sayısı sınırlarını kaynağından doğrula (Android ActionStrip/MapActionStrip, CarPlay 2+2 üst, 4 harita).
5. Alternatif rotalar: önizlemede haritada belirgin gri çizgiler ve süre farkı, dokununca seçilir (araçta CarPlay `CPRouteChoice`, Android'de izin verilen liste kalıbı; en çok 3). Telefonda sürerken (ara durak yokken) önizlemede alınan alternatifler ayrılma noktasına kadar gri kalır, dokununca geçilir; yeni istek yok.
6. Favoriler: telefonda Rota sekmesinde "Favorilerim" (tek dokunuşla yol tarifi); iki araç ekranında arama sayfasının başında favoriler.
7. Varışta (araç durunca) hedef favori değilse "Burayı favorilere ekleyeyim mi?": telefonda Ekle / Hayır, araçta varış kartında "Favorilere ekle". Ayarlar'da aç/kapat ("Varışta favorilere eklemeyi sor", açık gelir, araca da geçer). Ücretsiz 3 favori kuralı geçerli; araçta satış yok, sınır doluysa sorma.
8. Ses Google Haritalar'a benzemesin: cihazda varsa dil için varsayılandan farklı bir ses (iOS'ta erkek ses, Android'de varsayılan olmayan yerel ses) ve anonslardan önce kısa, özgün bir Evpark tınısı (kendi ürettiğin küçük ses dosyası). Telefon ve iki araç ekranı. Neyin gerçekten değiştiğini rapora dürüst yaz.
9. "Report a speed camera here" Türkçesi "Burada hız kamerası var" anlaşılmıyor: "Hız kamerası bildir" olsun; öteki dillerde de "bildir" fiili düşmüş mü bak.

Android Auto ya da CarPlay'in izin vermediği bir şey çıkarsa yapma, nedenini kaynağıyla rapora yaz.

## Bitti ölçütü
Var olan bütün denemeler geçer; yeni davranışlar (yakınlık, dönüş, kendiliğinden ortalama, favori sorusu ve sınırı, alternatif seçimi) için deneme eklenir. iOS benzetici için derlenir, olabiliyorsa CarPlay benzeticisinde görüntü alınır; Android derlenebiliyorsa derlenir, yoksa rapora yaz. 14 dil eksiksiz. evpark.si sitesi değişmez. Fiyat, yasal metin, sürüm numarası, sunucu kodu değişmez. Commit iletilerine `[skip ci]`.

## Teslim
Aynı özel artifact "Evpark tasarım kodu": `evpark-arac.patch.txt` (bu dosyanın commit'inden HEAD'e), `rapor-arac.txt` (en çok 25 satır: madde madde yapıldı/kaldı, denenemeyenler), varsa araç ekran görüntüleri.

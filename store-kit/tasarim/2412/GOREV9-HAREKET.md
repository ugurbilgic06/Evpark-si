# Görev 9: alt sayfa hareketi ve sürüş ekranının üst bandı (önce video)

Taban: `claude/project-thread-njfgk8` (TestFlight 19 / Evpark Test 28 kaynağı + bu görev).

## Mirac, 25 Ara (aynen)
"evpark haritadaki kaydırma işi yine hiç iyi olmamış donuk bir şekilde yukarı çıkıyor ve aşağı iniyor baya kötü mekanikler ve tasarımsal boşluksal vs hatalar da var ve harita kısmında üst kısımda işte sol üstte yön işareti var sağda tarif ediyor altta da sonra şunu yapın diye bir satır var o satır ve ark planı sebebiyle harita kesiliyor üst kısım yani gideceğin yer az gözüküyor orayı toparla üst kısım daha kısa olsun ve o satır kalksın gereksiz"

## A. Ana ekran alt sayfası
- Sayfa parmağı bire bir izler (kare kare, `transform` ile; sürüklerken `height`/`top` değiştirme, yerleşim hesaplatma). Bırakınca parmağın hızına göre yay benzeri yumuşak yerleşir; yarıda yeniden tutulabilir.
- Liste kaydırması ile sayfa sürüklemesi arasında takılma yok: liste en üstteyken aşağı çekmek aynı hareketle sayfayı indirir; tam ekran değilken yukarı çekmek önce büyütür, hareket kesilmeden listeye geçer.
- Donukluk harita yeniden çizimi, `backdrop-filter`, gölge ya da harita dolgusunun her karede güncellenmesinden geliyorsa onu çöz (sürüklerken haritaya `resize`/`easeTo` yok; bitince bir kez).
- Boşluk ve hizalama kusurları: kapalı, yarım, tam, Keşfet ve alt sayfalarında tek aralık ölçeği; yarım kesik satır, boş şerit, alt çubuk altında kalan içerik olmasın. 360x640 ve 390x844, gece/gündüz.

## B. Sürüş ekranı
"Sonra ..." satırı ve onun arka planı kalkar; yön simgesi + mesafe + yol adı tek kısa bantta toplanır, üst alan belirgin kısalır, önündeki yol daha çok görünür (harita dolgusu da buna göre). Kamera uyarısı, arama, ses ve diğer düğmeler yerinde ve dokunma hedefi en az 56 px. Araç ekranları değişmez.

## Kurallar
Yalnız görünüm ve hareket; iş mantığı, veri, bayrak, sürüm, sunucu, Swift/Java değişmez. Topluluk ekranına dokunma. 13 dil ve sağdan sola. Commit `[skip ci]`. GitHub'a, mağazaya, TestFlight'a, Play'e hiçbir şey gönderme.

## Denetim (durağan görüntü yetmez)
1. Uygulamayı öykünücüde ya da benzeticide aç, GERÇEK dokunma hareketiyle (yavaş sürükleme, hızlı savurma, yarıda tutma, liste kaydırma, yukarıdan aşağı çekme) ekran videosu al. Önce eski hâlin, sonra yenisinin.
2. Kare hızını ölç (uygulama içinde sürükleme sırasında rAF aralıkları ve/veya videonun kareleri): ortalama fps, en kötü kare süresi, düşen kare; önce/sonra.
3. İşi görmemiş yeni bir oturum videodan alınan kareleri ve ölçümleri Google Haritalar ve Apple Haritalar alt sayfasıyla karşılaştırarak eleştirsin; haklı olanları düzelt (en fazla iki tur).
4. test:nav ve tasarım denetimleri geçsin.

## Teslim (aynı özel artifact "Evpark sinema kodu")
`evpark-hareket.patch.txt` (`git format-patch --stdout <görev commit'i>..HEAD`), `video/evpark-hareket.mp4` (sayfa hareketleri + sürüş ekranı, 30-60 sn, 4 MB altı; sayfada oynatılabilsin), sürüş ekranı önce/sonra görüntüsü, `rapor4.txt` (en çok 12 satır: ölçümler, neyle denendi, zayıf yerler).

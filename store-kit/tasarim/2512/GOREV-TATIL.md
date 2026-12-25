# Görev: tatil ve bayram yoğunluğu (Uğur, 25 Ara)

Taban: bu dosyayı taşıyan dal (`claude/project-thread-thu2e2` = `njfgk8` d900f0ea + bu dosya).
Teslim git yaması (`git format-patch`). GitHub'a, mağazaya, sunucuya hiçbir şey gönderme.
Alt sayfa kaydırması, harita ve sürüş ekranına dokunma (başka iş orada). Değişikliği `index.html` içinde
tek, başlığı belli bir blokta ve küçük bağlantılarla tut; `i18n.js`'e yeni metinler sona eklenir.

## Gerçek veri (bunun dışında hiçbir şeyi biliyormuş gibi yazma)
- Canlı doluluk ve trafik Türkiye için YOK. Geçmiş yoğunluk verisi YOK.
- Var: istasyon listesi (konum, güç, nokta sayısı `x[6]`/`x[3]`), sürücü bildirimleri (`REPON`, `repGet`, 24 saat: queue/broken), OpenStreetMap Overpass.

## 1. Tatil uyarısı (yalnız `tr`, web sayfasında da uygulamada da aynı kod)
Sabit takvim (yerel tarih, iki uç dahil). Kaynaklar: Diyanet 2027 dini günler, MEB 2026-2027 takvimi, 2429 sayılı kanun.
| ad | pencere |
|---|---|
| Yılbaşı tatili | 2026-12-31 … 2027-01-03 |
| Yarıyıl tatili | 2027-01-22 … 2027-02-07 |
| Ramazan Bayramı | 2027-03-05 … 2027-03-14 |
| 23 Nisan | 2027-04-22 … 2027-04-25 |
| 1 Mayıs | 2027-04-30 … 2027-05-02 |
| Kurban Bayramı | 2027-05-14 … 2027-05-19 |
| Yaz tatili başlangıcı | 2027-06-25 … 2027-06-27 |
| 15 Temmuz | 2027-07-14 … 2027-07-18 |
| 30 Ağustos | 2027-08-27 … 2027-08-30 |
| 29 Ekim | 2027-10-28 … 2027-10-31 |
| Yılbaşı tatili | 2027-12-31 … 2028-01-02 |

Takvim bittiyse hiçbir şey gösterme. Rota en az 150 km ve bugün pencerede ya da pencere 14 gün içindeyse,
rota kartında şarj planının üstünde kısa bir kutu (`#rt-al` yeniden çizilince kaybolmasın, çoğalmasın):
- Başlık: tatil adı + tarih aralığı (kullanıcının dilinde) + "tahmin" olduğu.
- "Uzun yolda şarj istasyonlarında sıra olabilir. Bu uyarı tatil takvimine dayanır; Evpark doluluğu canlı görmez."
- Kısa öneriler: yola çıkmadan doldurun (başlangıç şarjı %80'in altındaysa şu anki yüzdeyi de söyle); tatilin
  başında ve sonunda erken saatte yola çıkmayı düşünün.
- Anahtar "Bu yolculuk tatilde": bugün penceredeyse açık, yaklaşıyorsa kapalı başlar; değişince plan yeniden hesaplanır (`rtAgain`).
Kutu ücretsiz kullanıcıya da görünür.

## 2. Anahtar açıkken plan önlemi (`rtPlan`)
- Her durağa (ve varışa) en az %20 ile var (normalde %10). Küçük istasyon cezası büyür: nokta 1 ise +15, 2-3 ise +8 dk.
- %20 ile plan çıkmıyorsa normal kurala dön ve kutuda bunu söyle.
- Anahtar kapalıyken `rtPlan` sonucu bugünküyle BİREBİR aynı kalmalı.
- Her durakta yedek: aynı `out` listesinden başka bir hızlı istasyon. Önce duraktan en çok 30 km ÖNCEKİ
  (en yakını, nokta sayısı çok olan yeğ), yoksa en çok 30 km sonraki, ama yalnız duraktaki varış şarjıyla en az %5
  kalarak ulaşılıyorsa. "Yedek: ad · güç · X km önce/sonra"; dokununca istasyon kartı (rotayı değiştirmesin).
  Yoksa: "Yakında başka hızlı şarj yok. Sıra olursa beklemeyi hesaba katın."
- Yedek, planın içindedir: Plus kapısı (`plusGate`) bugünkü gibi.

## 3. Sürücü bildirimi (her zaman, `REPON` ise)
Plan durağında son 24 saatte sıra ya da arıza bildirimi varsa küçük satır: "Son 24 saatte sürücü bildirimi: Sıra N · Arızalı M".
Bildirim yoksa hiçbir şey yazma ("boş" demek değildir). Mevcut anahtar hesabını (`siteOf`, `repKey`) kullan.

## 4. Beklerken yakında ne var (istasyon kartı, bütün ülkeler, ücretsiz)
- Kartta düğme "Beklerken yakında ne var?". Yalnız dokununca Overpass: istasyonun çevresi 500 m; yemek
  (restaurant, fast_food, food_court), kahve (cafe), tuvalet, market (supermarket, convenience), park/oyun alanı,
  ibadet yeri. Her grupta en yakın 3: ad (adsızsa tür adı) ve yaklaşık yürüme dakikası (kuş uçuşu×1,3 / 80 m).
- "© OpenStreetMap katkıcıları" yazısı; açık/kapalı bilgisi verme. Hata: "Şu an alınamadı" + yeniden dene. Boş sonuç dürüstçe söylenir.
  İstasyon başına bellekte sakla. Geç gelen yanıt başka istasyonun kartına yazılmasın. Metinler `textContent`/`hesc`.
- Plan durağında "Beklerken" küçük düğmesi: o istasyonun kartını açar ve listeyi getirir (durak bağlantısının `<a>` dışında).

## Metin
i18n biçimi ve hitap kuralları (TR "siz", DE "Sie", NL "je", FR "vous", boşluk kuralları) korunur; bütün 13 dil.

## Bitti ölçütü
- Yeni `store-kit/scripts/tatil-test.mjs` (tarih sahte, ağ taklit): pencere içi/yakın/dışı; 150 km altı görünmez; anahtar
  kapalıyken plan eskisiyle aynı; açıkken varışlar ≥%20; yedek kuralı; bildirim satırı; beklerken listesi, hata ve boş durum.
- `npm run test:nav` geçer.
- 390x844 ve 360x640 Türkçe ekran görüntüsü: rota kartı (anahtar açık) ve istasyon kartı (liste açık).

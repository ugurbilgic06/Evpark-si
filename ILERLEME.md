# Evpark denetimi: ilerleme

Dal: `claude/hesapa-evpark`. Taban: `claude/project-thread-njfgk8`. Birleştirme yapılmadı.

## 2.1 Araç düzeltmeleri (bitti)
- CarPlay: `upcomingManeuvers` atanmadan önce manevra oturuma ekleniyor (iOS 17.4 ve sonrası). **Derlenmedi, cihazda doğrulanmadı.**
- Android Auto: teslim alınan her `Surface` sanal ekrandan sonra bırakılıyor. Android'de derlendi (CAR_NAV=1 ve CAR_NAV'sız); araçta denenmedi.
- Android sesli anons: ses odağı reddedilirse anons okunmuyor, odak kaybında kuyruk boşaltılıyor. Yeni deneme `scripts/arac-ses-test.mjs` eski kodda kalıyor, yeni kodda geçiyor (9/9).
- `npm run test:nav`: son kodda 195/195.
- `node scripts/arac-check.mjs`: 18.837 denetimin 18.835'i geçti (tam çalıştırma, `rtPlan`'ın son küçük değişikliğinden önceki kodda). Son kodda araç, yol ve site parçaları yeniden çalıştırıldı, tasarım parçası süre sınırına takıldı; yeni bir hata görülmedi. Kalan iki satır tek başına yeniden çalıştırıldı:
  - "kapsam dışı durak / önizleme" zaman aşımıydı; tek başına geçti (34/34).
  - "harita farklı piksel": taban dal kendisiyle karşılaştırılınca da 1-25 piksel fark çıkıyor (son çalıştırmada 11 ve 70). Harita koduna dokunulmadı; ölçüm bu makinede oynuyor.

## 2.2 Rota ve şarj planı (bitti)
- Kusur: başlangıç şarjı düşükken (%11-20) menzilde şarj aleti olduğu hâlde "plan yok" deniyordu (20.000 yolculukta 14-18). `index.html` içindeki `rtPlan` düzeltildi.
- Yeni deneme: `node store-kit/probe/plan-rastgele.mjs` (sabit tohum 20261225, 2.000 yolculuk; başka tohum ve sayı verilebilir). Eski kodda kalıyor, yeni kodda geçiyor. Ayrıca üç tohumla 20.000'er yolculuk denendi: alt sınırın altına düşen plan, menzil yetmeyen bacak, yinelenen durak, hata, sonsuz döngü yok.
- `store-kit/probe/plan.mjs` ile eski ve yeni kod: 2.805 yolculuk aynı, kötüleşen yok.

## 2.3 Diller ve taşma (bitti)
- 1.488 metin 13 dilde eksiksiz. Düzeltilen: üç Çince metin basit yazıdan geleneksel yazıya, 23 İspanyolca metinde hitap, 4 Türkçe hava metninde hız birimi. Deneme: `node store-kit/probe/dil.mjs`.
- `tasarim-check.mjs` artık seçilen boyut, tema ve dille de çalışıyor: `BOYUT=320x568 TEMA=gun DIL=de,ar`. 320 px'te 34 ekran, 13 dil: 3.100 denetimin 3.076'sı geçti. Kalan 24'ü yalnız rapor edildi, düzeltilmedi:
  - 13 dilde sürüş, 3 dilde kamera ekranı: harita kaynağı yazısı bir düğmenin üstüne geliyor (harita kısmı).
  - 7 dilde şarj planı ekranı (de, es, fr, pt, nl, pl, ru): ana düğme alt sekmelerin arkasında kalıyor, kaydırınca görünüyor (harita kısmı).
    - Kapatıldı (26 Aralık 2026). Dar ekranda özet ve durak ekleme yan yana kaldığı için başlatma düğmesi kaydırmadan görünüyor. `store-kit/probe/dar-ekran.mjs` şarj denemesi yerel WebKit’te 320×568’de önce 0/7, sonra 7/7.
  - Hollandaca favorilerde "Verwijderen" düğmesi 2 piksel taşıyor.
    - Kapatıldı (26 Aralık 2026). Silme düğmesine daha fazla yer ayrıldı. `store-kit/probe/dar-ekran.mjs` favoriler denemesinde yerel WebKit’te 320×568’de taşma 2 pikselden 0’a indi.
- Bakılamadı: rehber, haber ve yasal metin çevirileri; ana dili konuşan birinin okuması.

## 2.4 İstasyon verisi (bitti)
`stations/*.json` elle değiştirilmedi; `.github/scripts/fetch-stations.mjs` düzeltildi. Almanya, Fransa, Hollanda, ABD ve Kanada'nın 25 Aralık 2026'da indirilen kaynak dosyalarıyla eski ve yeni betik yan yana çalıştırıldı.
- Yanlış ülke: Polonya dosyasındaki 79 istasyon Almanya'da, BAE dosyasındaki 2'si Katar'da. Ülke sınırları `.github/scripts/borders.json` içinde (`borders.mjs` üretir, kaynak OpenStreetMap, ODbL). Kendi dosyası olmayan komşunun (Çekya, İrlanda, San Marino) sınırdaki istasyonları kalıyor.
- İki kez bildirilen: aynı noktada iki şirket adıyla duran aynı istasyon (Fransa 443, Hollanda 188, Almanya 207). Kapı numarası ya da güç çelişiyorsa birleştirilmez; Hollanda'da biri 30 günden eskiyse canlı olan kalır. Ayrıca yazılışı farklı aynı ad ("Talstraße 97", "Talstr. 97"), Türkiye'de cihaz numaralı adlar.
- Olanaksız güç: Fransa'da 24-30 kW DC duvar şarjı AC görünüyordu; 24-40 kW "AC" 22'ye iniyor; ABD'de gücü yazılmamış DC istasyon yanındaki AC'nin 12 kW'ını alıyordu; İngiltere'de sokak lambasındaki 7 kW priz DC görünüyordu.
- Yanlış yer: Kuzey Denizi'ndeki 5 Hollanda kaydı, Afrika açığındaki Fransa kaydı, posta kodundan 75 km uzakta kalan 27 Hollanda kaydı (bunların en az ikisinde yanlış olan posta kodu olabilir).
- Deneme: `node store-kit/probe/clean.mjs` (35 geçti), eskiler `power` 91, `names` 43, `around` 67 geçti.
- OpenStreetMap ülkeleri ve Türkiye kaynak dosyayla denenemedi (Geofabrik buradan açılmıyor, EPDK günde bir indirme veriyor); kurallar bu ülkelerde var olan dosyalar üstünde denendi.
- **Birleştirirken:** `main`'e gelen her `fetch-stations.mjs` değişikliği istasyon işini hemen başlatır; ilk çalışmada istasyon sayıları yukarıdaki kadar düşer, bu beklenen sonuçtur.

## Çalıştırırken
- Node 24 gerekir (`npx cap` Node 22'de çalışmıyor).
- Tarayıcı denemeleri için `PW_CHROMIUM` kurulu tarayıcıyı, `TABAN` taban dalın ayrı kopyasını göstermeli.

## Sırada
- Bölüm 2 bitti, dal birleştirilmeyi bekliyor.

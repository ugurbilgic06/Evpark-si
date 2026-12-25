# Evpark denetimi: ilerleme

Dal: `claude/hesapa-evpark`. Taban: `claude/project-thread-njfgk8`. Birleştirme yapılmadı.

## 2.1 Araç düzeltmeleri (bitti)
- CarPlay: `upcomingManeuvers` atanmadan önce manevra oturuma ekleniyor (iOS 17.4 ve sonrası). **Derlenmedi, cihazda doğrulanmadı.**
- Android Auto: teslim alınan her `Surface` sanal ekrandan sonra bırakılıyor. Android'de derlendi (CAR_NAV=1 ve CAR_NAV'sız); araçta denenmedi.
- Android sesli anons: ses odağı reddedilirse anons okunmuyor, odak kaybında kuyruk boşaltılıyor. Yeni deneme `scripts/arac-ses-test.mjs` eski kodda kalıyor, yeni kodda geçiyor (9/9).
- `npm run test:nav`: 194/194.
- `node scripts/arac-check.mjs`: 18.837 denetimin 18.835'i geçti. Kalan iki satır tek başına yeniden çalıştırıldı:
  - "kapsam dışı durak / önizleme" zaman aşımıydı; tek başına geçti (34/34).
  - "harita farklı piksel": taban dal kendisiyle karşılaştırılınca da 1-25 piksel fark çıkıyor. Bu dalda `index.html` değişmedi; ölçüm bu makinede oynuyor.

## Çalıştırırken
- Node 24 gerekir (`npx cap` Node 22'de çalışmıyor).
- Tarayıcı denemeleri için `PW_CHROMIUM` kurulu tarayıcıyı, `TABAN` taban dalın ayrı kopyasını göstermeli.

## Sırada
- 2.2 rota ve şarj planı, 2.3 diller ve taşma, 2.4 istasyon verisi.

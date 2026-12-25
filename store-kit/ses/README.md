# Plus yol tarifi sesleri

`store-kit/app-flags.json` içindeki `voicePacks` boşken seçim gizlidir. Paketler 25 Aralık 2026'da `https://ses.vardan.systems` adresine yüklendi (Cloudflare Worker `evpark-ses`, yalnız statik dosya, CORS açık, dışarıdan yalnız okuma). Aşağıdaki komutların çalışma dizini `store-kit/ses`, Node sürümü en az 22.

## Çevrimdışı sayım ve deneme

```sh
node say.js
node uret.js
node --test test.mjs
node browser.mjs
```

Son komut yerel Chromium gerektirir. Gerekirse `PW_CHROMIUM` ile yolu verin. Playwright yalnızca 127.0.0.1 üzerinde uygulamayı açar, ağ yanıtlarını ve yerel eklentiyi taklit eder. Ekran görüntüleri çalışma alanında `cikti/ses` altındadır.

`say.js` telefondaki çeviri, küçük harf, manevra ve yuvarlama işlevlerini çalıştırır. İki araçtaki sözlükleri ve üç platformun en uzak anons eşiğini denetler. Her dilde 55 mesafe öneki, 32 talimat, bunların 32 “Ardından” biçimi, 3 uyarı ve 41 hız sınırı vardır. 14 dilde 2.282 metin, altı sesle 13.692 kayıt ve 84 paket eder.

- Mesafeler 10–90 m, 100–950 m, 1.000–1.700 m, 2 km, 50–450 yarda ve 0,3–1,2 mil aralıklarını kapsar. 35 m ve altındaki anons mesafeyi atlasa da kısa değerler listede kalır. Araçların tam mil ve Arapça rakam yazımları aynı kayda bağlanır.
- Önekin sonundaki boşluk anahtarın parçasıdır. Modele gönderilirken kırpılır. Önek devam eden bir cümle tonunda okunur. Talimat ve varsa “Ardından” ayrı kayıtlardır. Çıkışlar 1–8, hız sınırları mevcut kamera verisindeki pozitif değerler ve mph biçimleridir. Sıfır, bilinmeyen hız veya dokuzuncu çıkış gibi eksik bir parça varsa tüm anons telefon sesine döner.
- Süre tahmini metin uzunluğuna, sayılara, yazı sistemine ve kayıt başına 0,45 saniyelik paya dayanır. Toplam yaklaşık 495 dakika. 25 Aralık 2026'da OpenRouter'da okunan tarife: ses çıktısı milyon token 9 USD (yüzde 50 indirimli). Saniyede 25 ses tokenı sayılırsa dakikası yaklaşık 0,0135 USD, toplam yaklaşık 7 USD; token hızı ilk üretimde yanıttan doğrulanmalı. Tekrarlar ve ücretli STT bu tahmine dahil değildir. Yerel STT kullanın.

## Yalnız üretim onayından sonra PC oturumunda

Gerçek model fiyatını, PCM yanıtını ve `instructions` desteğini kontrol edin. `MINUTE` ses dakikası başına, `INPUT` milyon girdi tokenı başına doğrulanmış USD değeridir. Aynı çalışma dizinini ve yalnız bu iş için ayrılmış, sıfırlanmayan, sağlayıcıda en fazla 30 USD limitli anahtarı kullanın. Anahtarı oturumun güvenli ortamından `OPENROUTER_API_KEY` olarak sağlayın. Dosyaya, komuta veya sohbete eklemeyin.

```sh
node uret.js --minute "$MINUTE" --input "$INPUT" --out ../../../ses-calisma
node uret.js --produce --cap 30 --minute "$MINUTE" --input "$INPUT" --out ../../../ses-calisma
```

İlk komut kalan işin tahminini verir. İkincisi tüm iş bütçeye sığarsa önce Türkçe ve İngilizceyi kaydeder. 31 Aralık 2026 saat 00.00'dan itibaren Türkiye saatiyle yeni üretim isteği gönderilmez. Betik sağlayıcı limitini ve kullanımını kontrol eder, istek öncesinde bütçeden pay ayırır. Yerel sayaç tahminidir. Sağlayıcı limiti, gerçek fiyat ve süre farkları için gereklidir. Belirsiz istek otomatik tekrarlanmaz. Kesintide aynı komutu çalıştırın. Çökme sonrası `.lock` kaldıysa yalnız önceki sürecin kapandığını doğruladıktan sonra kaldırın. `budget.json` ve `cache` korunmalıdır.

24 kHz mono, işaretli 16 bit küçük sonlu PCM sessiz kenarları kısaltılarak macOS afconvert ile 32 kbit/s AAC/M4A biçimine çevrilir. `samples.json` dosyasındaki 72 örneği yerel STT ile yazıya çevirin. Özellikle yön, sıra sayısı, hız ve birimlere bakın. Önek ve talimatı birlikte dinleyin. Aynı satırlara gerçek dökümü `transcript`, inceleme sonucunu `approved` olarak ekleyip `stt.json` adıyla çalışma dizinine kaydedin. Tüm satırlar onaylanmadan veya örneklerin özeti değiştiğinde kalan diller başlamaz.

```sh
node uret.js --produce --rest --cap 30 --minute "$MINUTE" --input "$INPUT" --out ../../../ses-calisma
```

Paketler çalışma dizininde `packs/<dil>-<1..6>.json` olarak çıkar. Uygulama paketleri yalnız seçildiğinde indirir. Onaydan sonra HTTPS kök adresi ve kimlik bilgisi gerektirmeyen CORS erişimi gerekir. Her JSON v1 paketi, kimlik, cümle anahtarları, Base64 M4A verisi ve kayıt başına SHA-256 içerir. Dosya bütünlüğü yerel olarak denetlenir. Yeni ya da değişen paketin yüklenmesi ayrı onay ister. Uygulama inmiş paketi yeniden indirmez.

## İnternet yokken

İnmiş paket ağ olmadan da çalar. Mağaza yanıt veremiyorsa telefonun bildiği son Plus durumu geçerlidir. Telefon sesine yalnız paket inmemişse, cümle pakette yoksa ya da Plus bittiyse dönülür.

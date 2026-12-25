# Görev 2: Plus doğal sesleri (Görev 1 bittikten sonra, aynı dal)

Mirac 25 Ara 01.36 UTC kartta "Altısı birden" dedi. Plus fiyatı değişmez.

## Sesler (model google/gemini-3.8-flash-tts, OpenRouter, response_format pcm, 24 kHz mono)
| no | ad | voice | tarz |
|---|---|---|---|
| 1 | Sakin kadın | Sulafat | calm, warm woman, unhurried |
| 2 | Sakin erkek | Iapetus | calm, relaxed man, clear and even |
| 3 | Enerjik kadın | Laomedeia | energetic, cheerful young woman, lively but clear |
| 4 | Enerjik erkek | Puck | energetic, upbeat man, lively but clear |
| 5 | Net kadın | Kore | crisp, professional woman |
| 6 | Derin erkek | Algieba | deep, confident man, composed |

## İstenen
- Kalıp cümleler (navTxt, navVd mesafeleri, "Then", kamera, hız sınırı, yeniden rota, varış) 14 uygulama dilinde önceden kaydedilir. Sayılı parçalar ("In %s, %s", çıkış numarası, hız) için hangi tam cümlelerin ya da parçaların kaydedileceğine kodu okuyarak karar ver; ek yerleri doğal duyulmalı.
- Plus kullanıcısı ses seçer ("Dinle" ile); seçilen ses+dil paketi indirilir ve telefonda saklanır. Uygulamaya gömülmez.
- İnternet yoksa, paket inmemişse, cümle pakette yoksa ya da Plus bitmişse Görev 1'deki telefon sesine düşer. Telefon, CarPlay ve Android Auto'da çalışır.
- Sokak adı: uygulama bugün okumuyor. Bu görevde EKLEME; çevrimiçi sunucu gerektirir, ayrı onay ister.

## Üretim
- Önce cümle listesini ve toplam süreyi say, tahmini maliyeti yaz. Toplam harcama tavanı 30 $. 2027'de model fiyatı iki katına çıkıyor; kayıtlar 31 Aralık'tan önce bitsin.
- Üretimi PC oturumu kendi OpenRouter erişimiyle çalıştırır (anahtar Codex'e verilmez, dosyaya ya da sohbete yazılmaz). Önce Türkçe ve İngilizce; yazıya çevirterek (STT) örnekleyip okunuşu denetle, sonra öteki diller.
- Paketlerin yayınlanacağı yer (canlı) için henüz onay yok: depoda ya da PC'de hazır beklet, yayınlama.

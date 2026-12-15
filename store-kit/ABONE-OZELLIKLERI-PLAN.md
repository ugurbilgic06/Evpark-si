# Yalnız abonelere (SI Live) açılacak rehber özellikleri: plan

Karar (15.12.2026): aşağıdaki üç özellik ücretli API kullandığı için yalnız SI Live abonelerine açılır. Anahtarlar alınınca yapılır; anahtar yokken sitede hiçbiri görünmez.

| Özellik | Kaynak | Gereken | Not |
|---|---|---|---|
| Havadan gör (drone turu) | Google Map Tiles API, Photorealistic 3D Tiles | Google Cloud projesi + fatura hesabı + alan adına kısıtlı anahtar | Yalnız 3D kapsamı olan şehirlerde düğme görünür |
| Bina tanıma (kamerayı tut, bilgisi açılsın) | Google ARCore Geospatial API | Aynı Google Cloud projesi; iOS/Android için yerel eklenti | Web sayfasında çalışmaz; yalnız uygulamada. Sitede GPS + pusulalı kamera rehberi kalır |
| Yakındaki restoranlar, puana göre | Tripadvisor Terra (Discover) | Terra hesabı ve anahtarı | Anahtar tarayıcıya konamaz: küçük bir ara sunucu gerekir. Tripadvisor verisi saklanamaz (yalnız konum kimliği), arama motoruna kapalı gösterilmeli, Tripadvisor puan görseli ve atfı zorunlu, başka kaynakların puanıyla yan yana gösterilemez |

Sıra: 1) Google anahtarı → şehir kapsam listesi → Havadan gör. 2) Terra anahtarı + ara sunucu → restoranlar. 3) Uygulamada bina tanıma eklentisi.

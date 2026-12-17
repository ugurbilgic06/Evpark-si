# evpark.si kazanç modeli ve rakip analizi

15 Aralık 2026 · Canlı belge: https://claude.ai/artifact/Qzbf42w5kLWVQEq4Y972Uk

## Özet
Site ve uygulama ücretsiz kalır; gelir üç kaynaktan gelir: **SI Live aboneliği** (19,90 €/$ ay, 159,20 €/$ yıl), **uzaktan ev şarj cihazı ve güneş paneli raporları** (49–249 €) ve otopark, belediye ve bayilere **beyaz etiketli fiyat ve doluluk widget'ları** (site başına ayda 49–199 €). Üçü de "komisyon, reklam ve affiliate yok" kuralına uyar. İlk adım: isteğe bağlı profil ve bildirim sunucusu.

## Elimizdeki araçlar
| Araç | Ülkeler | Avantaj | Dezavantaj |
|---|---|---|---|
| Tüm halka açık şarj noktaları | 18 | Resmî kayıtlar ve OpenStreetMap, günlük | Bazı ülkelerde yalnız OpenStreetMap |
| Günlük kontrol edilen kWh fiyatları | 18 | Operatörün kendi fiyatı, komisyonsuz | Asya ve Avustralya'da çoğu fiyat uygulama içinde |
| İşgal ücreti hesaplayıcı | Ücret yayımlanan ülkeler | Rakiplerde ayrı araç yok | Veri ağdan ağa eksik |
| Canlı şarj doluluğu | FR, NL | Resmî akış, 15 dk | Diğer ülkelerde yok |
| Otoparkta canlı boş yer | DE (1.769), NL (190) | Şarj uygulamalarında yok | İki ülke |
| Arabam nerede, park süresi, fotoğraf | Hepsi | Hesapsız, telefonda kalır | Telefon kapalıyken hatırlatma yok |
| Şarj oturumu (yeşil, sarı, kırmızı) | Hepsi | Ödeme sistemine bağlı değil | Tahmin |
| Hız ve menzil planı | Hepsi | Elektrikli araca özgü | Model tahmini |
| Türkiye fiş kontrolü (EPDK) | TR | Rakibi bulunamadı | Yalnız TR |
| Haberler (5 konu, 14 dil) | Hepsi | Kendiliğinden güncel | Başlık ve bağlantı |
| CarPlay ve Android Auto | Hepsi | Rakipler ücretli veriyor | Apple izni bekleniyor |
| Hesap, bildirim, ödeme | — | — | Yok |

## Rakipler
| Uygulama | Nasıl kazanıyor | Araç ekranı | Şikâyetler |
|---|---|---|---|
| PlugShare (EVgo) | Reklamsız abonelik 14,99 $/yıl, veri/API lisansı, reklam | CarPlay | Bağlantı hataları, zor arayüz |
| Chargemap | Pass kartı 14,90 €, ~%10 komisyon, Boost 77,90 €/yıl | CarPlay | %10 kesinti, fatura itirazları |
| ABRP (Rivian) | Premium 49,99 $/yıl, rota API'si | Yalnız Premium | — |
| Zapmap | Premium 29,99 £/yıl, kart, B2B araçlar | Yalnız Premium | Rota yalnız UK/IE |
| Chargeprice | Premium 24,99 £/yıl, API | CarPlay | Eksik modeller |
| Electromaps | PRO 2,50 €/ay, uygulama içi şarjda ek ücret | CarPlay | Uygulamadan şarj pahalı |
| OVO Charge / Electroverse | Şarj ve roaming marjı | — | Operatörden pahalı, kayıt şart |
| Google/Apple Haritalar, Waze | Reklam ekosistemi | Var | Fiyat yok |
| Şarj@TR (EPDK) | Devlet, ücretsiz | Yok | 2,5 yıldız |
| EV Infra (KR), ENECHANGE (JP) | Ödeme, kendi ağı | ENECHANGE'de yok | Doluluk eksik |

## Kazanç modelleri
| Sıra | Model | Fiyat önerisi | Kurala uygun |
|---|---|---|---|
| 1 | SI Live aboneliği | 19,90 €/$ ay, 159,20 €/$ yıl | Evet |
| 2 | Uzaktan ev şarj ve güneş paneli raporu | 49–99 € temel, 149–249 € görüşmeli | Evet |
| 3 | Beyaz etiketli widget (otopark, belediye, bayi) | 49–199 €/ay | Evet |
| 4 | Fiyat ve işgal ücreti veri lisansı (API) | Yıllık sözleşme | Evet, kaynak lisansları kontrol edilerek |
| 5 | Etiketli kurulumcu rehberi | 29–99 €/ay, sabit | Yalnız sabit ücret ve "Sponsorlu" etiketiyle |

Kullanılmayacak: şarj komisyonu, müşteri (lead) başına ücret, reklam.

## 90 gün
1. Hafta 1–2: mağaza yayını, CarPlay izni, Kore/Tayvan/Singapur/NREL API anahtarları.
2. Hafta 3–5: isteğe bağlı profil, KVKK/GDPR metinleri.
3. Hafta 6–8: güneş ve ev şarj hesaplayıcısı, ücretli rapor siparişi.
4. Hafta 8–10: bildirim sunucusu ve SI Live (mağaza içi ödeme).
5. Hafta 10–12: widget için 3 pilot, kurulumcu rehberi.

Kaynaklar ve ayrıntılar canlı belgede.

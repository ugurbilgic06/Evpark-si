# Görev 1: telefonun sesleriyle ses ayarları (ücretsiz, herkes)

Dal: claude/project-thread-r2pbwi (njfgk8'den açıldı). Yalnız bu işi yap. Harita, ana ekran ve Topluluk'a dokunma (başka konular çalışıyor).

## İstenen
Ayarlar/menüde "Yol tarifi sesi" bölümü:
1. Ses: kadın / erkek. iPhone'da AVSpeechSynthesisVoice.gender ile. Android ses cinsiyetini bildirmez: orada telefonda kurulu, çevrimdışı çalışan sesleri "Ses 1, Ses 2..." diye listele (ağ isteyen ve kurulu olmayan sesleri gösterme). Tahminle cinsiyet yazma.
2. Konuşma hızı: yavaş / normal / hızlı.
3. "Dinle" düğmesi: seçili ses ve hızla örnek cümle (uygulamanın dilinde, mevcut i18n anahtarlarıyla).

## Kurallar
- Seçim dil başına saklanır; dil değişince o dilin seslerine döner. Seçilen ses telefonda yoksa bugünkü davranışa düşer.
- Hiç dokunmayan kullanıcıda davranış aynı kalır (iPhone'da bugün erkek ses seçiliyor, store-kit/ios/App/App/CarNav.swift NavVoice.say).
- Üç yerde de geçerli: telefon (index.html navSay), CarPlay (CarNav.swift), Android Auto (store-kit/android/.../car/GuidanceVoice.java; EvparkVoicePlugin.java). Telefondan araca ayar carState yolu gibi mevcut köprüyle geçer. Telefonda hangi eklentinin konuştuğunu koddan doğrula (TextToSpeech / EvparkVoice).
- Metin yazım kuralları: tr "siz", de "Sie", nl "je", fr "vous"; yeni metinler i18n.js'te 13 dile eklenir; sayılar "#".
- Web sitesinde (speechSynthesis) bölüm ya çalışır ya da gizli kalır; hata vermez.
- Sonraki iş (Plus'ta kayıtlı doğal sesler) için ses seçimini tek yerde tut; şimdi onu yazma.

## Teslim
Mevcut denemeler geçsin, ses seçimi ve geri düşme için küçük bir deneme ekle. Yeni dala commit ve push. Test sürümü, mağaza, canlı yayın YOK. Kısa rapor: ne değişti, neyi deneyemedin.

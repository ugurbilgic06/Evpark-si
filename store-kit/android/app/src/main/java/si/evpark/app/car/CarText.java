package si.evpark.app.car;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Car-screen labels in the app's 11 languages (same table as ios/App/App/CarPlay.swift). */
final class CarText {
    static final String[] LANGS = {"en", "tr", "de", "es", "fr", "it", "pt", "nl", "pl", "ru", "ar"};
    private static final Map<String, String[]> T = new HashMap<>();
    static {
        T.put("Refresh", new String[]{"Yenile", "Aktualisieren", "Actualizar", "Actualiser", "Aggiorna", "Atualizar", "Vernieuwen", "Odśwież", "Обновить", "تحديث"});
        T.put("Charging nearby", new String[]{"Yakındaki şarj", "Laden in der Nähe", "Carga cercana", "Recharge à proximité", "Ricarica vicina", "Carregamento por perto", "Laden in de buurt", "Ładowanie w pobliżu", "Зарядка рядом", "شحن قريب"});
        T.put("Directions", new String[]{"Yol tarifi", "Route", "Cómo llegar", "Itinéraire", "Indicazioni", "Direções", "Route", "Trasa", "Маршрут", "الاتجاهات"});
        T.put("Free now: %d of %d", new String[]{"Şu an boş: %d / %d", "Jetzt frei: %d von %d", "Libres ahora: %d de %d", "Libres maintenant : %d sur %d", "Liberi ora: %d su %d", "Livres agora: %d de %d", "Nu vrij: %d van %d", "Wolne teraz: %d z %d", "Свободно сейчас: %d из %d", "متاح الآن: %d من %d"});
        T.put("Fast DC free: %d of %d", new String[]{"Hızlı DC boş: %d / %d", "DC-Schnelllader frei: %d von %d", "DC rápidos libres: %d de %d", "DC rapides libres : %d sur %d", "DC veloci liberi: %d su %d", "DC rápidos livres: %d de %d", "Snelladers vrij: %d van %d", "Szybkie DC wolne: %d z %d", "Быстрые DC свободно: %d из %d", "شواحن DC السريعة المتاحة: %d من %d"});
        T.put("Live status, %d min ago", new String[]{"Canlı durum, %d dk önce", "Live-Status, vor %d Min.", "Estado en directo, hace %d min", "État en direct, il y a %d min", "Stato in tempo reale, %d min fa", "Estado em direto, há %d min", "Live status, %d min geleden", "Stan na żywo, %d min temu", "Статус онлайн, %d мин назад", "الحالة المباشرة، قبل %d دقيقة"});
        T.put("No stations here. Move the map.", new String[]{"Burada istasyon yok. Haritayı kaydırın.", "Hier keine Ladestationen. Karte verschieben.", "No hay estaciones aquí. Mueve el mapa.", "Aucune borne ici. Déplacez la carte.", "Nessuna stazione qui. Sposta la mappa.", "Sem estações aqui. Mova o mapa.", "Hier geen laadpalen. Verschuif de kaart.", "Brak stacji w tym miejscu. Przesuń mapę.", "Здесь нет станций. Сдвиньте карту.", "لا توجد محطات هنا. حرّك الخريطة."});
        T.put("Location is off. Open evpark.si on your phone and allow location.", new String[]{"Konum kapalı. Telefonda evpark.si'yi açıp konuma izin verin.", "Standort ist aus. Öffne evpark.si auf dem Handy und erlaube den Standort.", "La ubicación está desactivada. Abre evpark.si en el móvil y permite la ubicación.", "La localisation est désactivée. Ouvrez evpark.si sur votre téléphone et autorisez-la.", "La posizione è disattivata. Apri evpark.si sul telefono e consenti la posizione.", "A localização está desligada. Abra o evpark.si no telemóvel e permita a localização.", "Locatie staat uit. Open evpark.si op je telefoon en sta locatie toe.", "Lokalizacja jest wyłączona. Otwórz evpark.si w telefonie i zezwól na lokalizację.", "Геолокация выключена. Откройте evpark.si на телефоне и разрешите доступ.", "الموقع متوقف. افتح evpark.si على هاتفك واسمح بالوصول إلى الموقع."});
        T.put("List price, checked %@. Confirm at the charger.", new String[]{"Liste fiyatı, kontrol %@. Şarj cihazında teyit edin.", "Listenpreis, geprüft am %@. An der Säule bestätigen.", "Precio de lista, revisado el %@. Confírmalo en el cargador.", "Prix catalogue, vérifié le %@. À confirmer sur la borne.", "Prezzo di listino, verificato il %@. Confermalo alla colonnina.", "Preço de tabela, verificado a %@. Confirme no carregador.", "Lijstprijs, gecontroleerd op %@. Controleer bij de laadpaal.", "Cena z cennika, sprawdzona %@. Potwierdź przy ładowarce.", "Цена по прайсу, проверена %@. Уточните на зарядке.", "سعر القائمة، تم التحقق في %@. تأكد منه عند الشاحن."});
        T.put("%d charge points", new String[]{"%d şarj noktası", "%d Ladepunkte", "%d puntos de carga", "%d points de charge", "%d punti di ricarica", "%d pontos de carregamento", "%d laadpunten", "%d punktów ładowania", "Точек зарядки: %d", "%d نقاط شحن"});
        T.put("Charging station", new String[]{"Şarj istasyonu", "Ladestation", "Estación de carga", "Borne de recharge", "Stazione di ricarica", "Posto de carregamento", "Laadstation", "Stacja ładowania", "Зарядная станция", "محطة شحن"});
        T.put("OK", new String[]{"Tamam", "OK", "OK", "OK", "OK", "OK", "OK", "OK", "ОК", "حسنًا"});
    }

    static String lang() {
        String c = Locale.getDefault().getLanguage().toLowerCase(Locale.ROOT);
        for (String l : LANGS) if (l.equals(c)) return l;
        return "en";
    }

    /** Translated label; %d and %@ are filled in order from args. */
    static String t(String key, Object... args) {
        String s = key, l = lang();
        String[] row = T.get(key);
        if (!l.equals("en") && row != null) for (int i = 1; i < LANGS.length; i++) if (LANGS[i].equals(l) && i - 1 < row.length) s = row[i - 1];
        StringBuilder out = new StringBuilder();
        int k = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '%' && i + 1 < s.length() && (s.charAt(i + 1) == 'd' || s.charAt(i + 1) == '@') && k < args.length) {
                out.append(args[k++]); i++;
            } else out.append(c);
        }
        return out.toString();
    }
}

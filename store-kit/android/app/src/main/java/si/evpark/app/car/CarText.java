package si.evpark.app.car;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** Car-screen labels in the app's 14 languages (same table as ios/App/App/CarPlay.swift). */
final class CarText {
    static final String[] LANGS = {"en", "tr", "de", "es", "fr", "it", "pt", "nl", "pl", "ru", "ar", "ko", "zh", "ja"};
    private static final Map<String, String[]> T = new HashMap<>();
    static {
        T.put("Refresh", new String[]{"Yenile", "Aktualisieren", "Actualizar", "Actualiser", "Aggiorna", "Atualizar", "Vernieuwen", "Odśwież", "Обновить", "تحديث", "새로고침", "重新整理", "更新"});
        T.put("Nearest charger", new String[]{"En yakın şarj", "Nächste Ladestation", "Cargador más cercano", "Borne la plus proche", "Colonnina più vicina", "Carregador mais próximo", "Dichtstbijzijnde lader", "Najbliższa ładowarka", "Ближайшая зарядка", "أقرب شاحن", "가장 가까운 충전소", "最近的充電站", "最寄りの充電器"});
        T.put("Cheap DC", new String[]{"Ucuz DC", "Günstig DC laden", "DC económico", "DC à bas prix", "DC economica", "DC económico", "Goedkoop DC-laden", "Tanie DC", "DC недорого", "شحن DC اقتصادي", "저렴한 DC", "平價直流充電", "格安DC充電"});
        T.put("No DC prices nearby.", new String[]{"Yakında fiyatı bilinen DC istasyonu yok.", "Keine DC-Preise in der Nähe.", "No hay precios de DC cerca.", "Aucun tarif DC à proximité.", "Nessun prezzo DC nelle vicinanze.", "Sem preços DC nas proximidades.", "Geen DC-prijzen in de buurt.", "Brak cen DC w pobliżu.", "Рядом нет известных цен на DC.", "لا تتوفر أسعار شحن DC بالقرب منك.", "주변에 요금 정보가 있는 DC 충전소가 없습니다.", "附近沒有已知價格的直流充電站。", "付近に料金がわかるDC充電所はありません。"});
        T.put("Fast charger", new String[]{"Hızlı şarj", "Schnelllader", "Carga rápida", "Recharge rapide", "Ricarica rapida", "Carregamento rápido", "Snellader", "Szybka ładowarka", "Быстрая зарядка", "شحن سريع", "급속 충전", "快充", "急速充電"});
        T.put("Free now", new String[]{"Şu an boş", "Jetzt frei", "Libre ahora", "Libre maintenant", "Libero ora", "Livre agora", "Nu vrij", "Wolne teraz", "Свободно сейчас", "متاح الآن", "지금 사용 가능", "目前空閒", "空きあり"});
        T.put("Directions", new String[]{"Yol tarifi", "Route", "Cómo llegar", "Itinéraire", "Indicazioni", "Direções", "Route", "Trasa", "Маршрут", "الاتجاهات", "길찾기", "路線", "経路"});
        T.put("Directions unavailable", new String[]{"Yol tarifi kullanılamıyor", "Route nicht verfügbar", "Ruta no disponible", "Itinéraire indisponible", "Indicazioni non disponibili", "Direções indisponíveis", "Route niet beschikbaar", "Trasa niedostępna", "Маршрут недоступен", "الاتجاهات غير متاحة", "길찾기를 사용할 수 없습니다", "無法提供路線", "経路案内を利用できません"});
        T.put("Free now: %d of %d", new String[]{"Şu an boş: %d / %d", "Jetzt frei: %d von %d", "Libres ahora: %d de %d", "Libres maintenant : %d sur %d", "Liberi ora: %d su %d", "Livres agora: %d de %d", "Nu vrij: %d van %d", "Wolne teraz: %d z %d", "Свободно сейчас: %d из %d", "متاح الآن: %d من %d", "지금 빈자리: %d / %d", "目前空位：%d / %d", "今空き：%d / %d"});
        T.put("Fast DC free: %d of %d", new String[]{"Hızlı DC boş: %d / %d", "DC-Schnelllader frei: %d von %d", "DC rápidos libres: %d de %d", "DC rapides libres : %d sur %d", "DC veloci liberi: %d su %d", "DC rápidos livres: %d de %d", "Snelladers vrij: %d van %d", "Szybkie DC wolne: %d z %d", "Быстрые DC свободно: %d из %d", "شواحن DC السريعة المتاحة: %d من %d", "DC 급속 빈자리: %d / %d", "直流快充空位：%d / %d", "DC急速の空き：%d / %d"});
        T.put("Live status, %d min ago", new String[]{"Canlı durum, %d dk önce", "Live-Status, vor %d Min.", "Estado en directo, hace %d min", "État en direct, il y a %d min", "Stato in tempo reale, %d min fa", "Estado em direto, há %d min", "Live status, %d min geleden", "Stan na żywo, %d min temu", "Статус онлайн, %d мин назад", "الحالة المباشرة، قبل %d دقيقة", "실시간 상태, %d분 전", "即時狀態，%d 分鐘前", "リアルタイム状況、%d分前"});
        T.put("No stations here. Move the map.", new String[]{"Burada istasyon yok. Haritayı kaydırın.", "Hier keine Ladestationen. Karte verschieben.", "No hay estaciones aquí. Mueve el mapa.", "Aucune borne ici. Déplacez la carte.", "Nessuna stazione qui. Sposta la mappa.", "Sem estações aqui. Mova o mapa.", "Hier geen laadpalen. Verschuif de kaart.", "Brak stacji w tym miejscu. Przesuń mapę.", "Здесь нет станций. Сдвиньте карту.", "لا توجد محطات هنا. حرّك الخريطة.", "여기에는 충전소가 없습니다. 지도를 옮겨 주세요.", "這裡沒有充電站，請移動地圖。", "ここに充電スポットはありません。地図を動かしてください。"});
        T.put("Location is off. When it is safe, open Evpark on your phone and allow location.", new String[]{"Konum kapalı. Güvenli olduğunda telefonda Evpark'ı açıp konuma izin verin.", "Standort ist aus. Öffnen Sie Evpark auf dem Handy und erlauben Sie den Standort, sobald es sicher ist.", "La ubicación está desactivada. Cuando sea seguro, abre Evpark en el móvil y permite la ubicación.", "La localisation est désactivée. Quand vous pouvez le faire en toute sécurité, ouvrez Evpark sur votre téléphone et autorisez-la.", "La posizione è disattivata. Quando è sicuro, apri Evpark sul telefono e consenti la posizione.", "A localização está desligada. Quando for seguro, abra o Evpark no telemóvel e permita a localização.", "Locatie staat uit. Open Evpark op je telefoon en sta locatie toe zodra dat veilig kan.", "Lokalizacja jest wyłączona. Gdy będzie to bezpieczne, otwórz Evpark w telefonie i zezwól na lokalizację.", "Геолокация выключена. Когда это будет безопасно, откройте Evpark на телефоне и разрешите доступ.", "الموقع متوقف. عندما يكون ذلك آمنًا، افتح Evpark على هاتفك واسمح بالوصول إلى الموقع.", "위치가 꺼져 있습니다. 안전할 때 휴대폰에서 Evpark를 열고 위치를 허용하세요.", "定位已關閉。請在安全時於手機開啟 Evpark 並允許定位。", "位置情報がオフです。安全なときにスマートフォンで Evpark を開き、位置情報を許可してください。"});
        T.put("List price, checked %@. Confirm at the charger.", new String[]{"Liste fiyatı, kontrol %@. Şarj cihazında teyit edin.", "Listenpreis, geprüft am %@. An der Säule bestätigen.", "Precio de lista, revisado el %@. Confírmalo en el cargador.", "Prix catalogue, vérifié le %@. À confirmer sur la borne.", "Prezzo di listino, verificato il %@. Confermalo alla colonnina.", "Preço de tabela, verificado a %@. Confirme no carregador.", "Lijstprijs, gecontroleerd op %@. Controleer bij de laadpaal.", "Cena z cennika, sprawdzona %@. Potwierdź przy ładowarce.", "Цена по прайсу, проверена %@. Уточните на зарядке.", "سعر القائمة، تم التحقق في %@. تأكد منه عند الشاحن.", "공시 요금, %@ 확인. 충전기에서 확인하세요.", "公告價格，%@ 查核。請在充電樁確認。", "公表料金、%@確認。充電器で確認してください。"});
        T.put("Price at this station without a subscription, source: %@", new String[]{"Bu istasyonun aboneliksiz fiyatı, kaynak: %@", "Preis an dieser Station ohne Abo, Quelle: %@", "Precio en esta estación sin suscripción, fuente: %@", "Prix de cette station sans abonnement, source : %@", "Prezzo di questa stazione senza abbonamento, fonte: %@", "Preço nesta estação sem subscrição, fonte: %@", "Prijs van deze laadplek zonder abonnement, bron: %@", "Cena na tej stacji bez abonamentu, źródło: %@", "Цена этой станции без подписки, источник: %@", "سعر هذه المحطة بدون اشتراك، المصدر: %@", "이 충전소의 비구독 요금, 출처: %@", "此站的免訂閱價格，來源：%@", "この充電スポットの会員登録なしの料金、出典：%@"});
        T.put("%d charge points", new String[]{"%d şarj noktası", "%d Ladepunkte", "%d puntos de carga", "%d points de charge", "%d punti di ricarica", "%d pontos de carregamento", "%d laadpunten", "%d punktów ładowania", "Точек зарядки: %d", "%d نقاط شحن", "충전기 %d기", "%d 個充電樁", "充電口 %d 口"});
        T.put("Charging station", new String[]{"Şarj istasyonu", "Ladestation", "Estación de carga", "Borne de recharge", "Stazione di ricarica", "Posto de carregamento", "Laadstation", "Stacja ładowania", "Зарядная станция", "محطة شحن", "충전소", "充電站", "充電スポット"});
        T.put("OK", new String[]{"Tamam", "OK", "OK", "OK", "OK", "OK", "OK", "OK", "ОК", "حسنًا", "확인", "確定", "OK"});
    }

    /** The language chosen in the app, when the app has told the car screen (navigation builds); else the phone's language */
    static volatile String app;

    static String lang() {
        String a = app;
        if (a != null) for (String l : LANGS) if (l.equals(a)) return l;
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

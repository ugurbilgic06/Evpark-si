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
        T.put("Fast charger", new String[]{"Hızlı şarj", "Schnelllader", "Carga rápida", "Recharge rapide", "Ricarica rapida", "Carregamento rápido", "Snellader", "Szybka ładowarka", "Быстрая зарядка", "شحن سريع", "급속 충전", "快充", "急速充電"});
        T.put("Free now", new String[]{"Şu an boş", "Jetzt frei", "Libre ahora", "Libre maintenant", "Libero ora", "Livre agora", "Nu vrij", "Wolne teraz", "Свободно сейчас", "متاح الآن", "지금 사용 가능", "目前空閒", "空きあり"});
        T.put("Directions", new String[]{"Yol tarifi", "Route", "Cómo llegar", "Itinéraire", "Indicazioni", "Direções", "Route", "Trasa", "Маршрут", "الاتجاهات", "길찾기", "路線", "経路"});
        T.put("Directions unavailable", new String[]{"Yol tarifi kullanılamıyor", "Route nicht verfügbar", "Ruta no disponible", "Itinéraire indisponible", "Indicazioni non disponibili", "Direções indisponíveis", "Route niet beschikbaar", "Trasa niedostępna", "Маршрут недоступен", "الاتجاهات غير متاحة", "길찾기를 사용할 수 없습니다", "無法提供路線", "経路案内を利用できません"});
        T.put("Free now: %d of %d", new String[]{"Şu an boş: %d / %d", "Jetzt frei: %d von %d", "Libres ahora: %d de %d", "Libres maintenant : %d sur %d", "Liberi ora: %d su %d", "Livres agora: %d de %d", "Nu vrij: %d van %d", "Wolne teraz: %d z %d", "Свободно сейчас: %d из %d", "متاح الآن: %d من %d", "지금 빈자리: %d / %d", "目前空位：%d / %d", "今空き：%d / %d"});
        T.put("Fast DC free: %d of %d", new String[]{"Hızlı DC boş: %d / %d", "DC-Schnelllader frei: %d von %d", "DC rápidos libres: %d de %d", "DC rapides libres : %d sur %d", "DC veloci liberi: %d su %d", "DC rápidos livres: %d de %d", "Snelladers vrij: %d van %d", "Szybkie DC wolne: %d z %d", "Быстрые DC свободно: %d из %d", "شواحن DC السريعة المتاحة: %d من %d", "DC 급속 빈자리: %d / %d", "直流快充空位：%d / %d", "DC急速の空き：%d / %d"});
        T.put("Live status, %d min ago", new String[]{"Canlı durum, %d dk önce", "Live-Status, vor %d Min.", "Estado en directo, hace %d min", "État en direct, il y a %d min", "Stato in tempo reale, %d min fa", "Estado em direto, há %d min", "Live status, %d min geleden", "Stan na żywo, %d min temu", "Статус онлайн, %d мин назад", "الحالة المباشرة، قبل %d دقيقة", "실시간 상태, %d분 전", "即時狀態，%d 分鐘前", "リアルタイム状況、%d分前"});
        T.put("Allow location", new String[]{"Konuma izin ver", "Standort erlauben", "Permitir ubicación", "Autoriser la position", "Consenti posizione", "Permitir localização", "Locatie toestaan", "Zezwól na lokalizację", "Разрешить геолокацию", "السماح بالموقع", "위치 허용", "允許定位", "位置情報を許可"});
        T.put("Search maps", new String[]{"Haritada ara", "Auf Karte suchen", "Buscar en mapas", "Chercher sur la carte", "Cerca sulla mappa", "Buscar no mapa", "Zoek op de kaart", "Szukaj na mapie", "Поиск на карте", "بحث في الخرائط", "지도에서 검색", "在地圖上搜尋", "地図で検索"});
        T.put("When parked, allow location for evpark.si on your phone.", new String[]{"Park ettikten sonra telefonda evpark.si için konuma izin verin.", "Erlaube evpark.si im geparkten Auto den Standortzugriff auf deinem Handy.", "Cuando aparques, permite a evpark.si acceder a la ubicación en tu móvil.", "À l’arrêt, autorisez evpark.si à accéder à la position sur votre téléphone.", "A veicolo parcheggiato, consenti a evpark.si di accedere alla posizione sul telefono.", "Ao estacionar, permita que o evpark.si acesse a localização no celular.", "Geef evpark.si na het parkeren toegang tot je locatie op je telefoon.", "Po zaparkowaniu zezwól evpark.si na dostęp do lokalizacji w telefonie.", "После парковки разрешите evpark.si доступ к геопозиции на телефоне.", "بعد ركن السيارة، اسمح لتطبيق evpark.si بالوصول إلى الموقع على هاتفك.", "주차 후 휴대폰에서 evpark.si의 위치 접근을 허용하세요.", "停車後，請在手機上允許 evpark.si 存取位置。", "駐車後、スマートフォンで evpark.si に位置情報の利用を許可してください。"});
        T.put("No location. When parked, turn on phone location and refresh.", new String[]{"Konum alınamadı. Park ettikten sonra telefonun konumunu açıp yenileyin.", "Kein Standort. Aktiviere nach dem Parken die Ortung am Handy und aktualisiere.", "Sin ubicación. Cuando aparques, activa la ubicación en el móvil y actualiza.", "Position introuvable. À l’arrêt, activez la localisation du téléphone et actualisez.", "Posizione non disponibile. Dopo aver parcheggiato, attiva la posizione sul telefono e aggiorna.", "Sem localização. Ao estacionar, ative a localização no celular e atualize.", "Geen locatie. Zet na het parkeren de locatie op je telefoon aan en vernieuw.", "Brak lokalizacji. Po zaparkowaniu włącz lokalizację w telefonie i odśwież.", "Нет геопозиции. После парковки включите геолокацию на телефоне и обновите список.", "تعذّر تحديد الموقع. بعد ركن السيارة، فعّل الموقع على هاتفك وحدّث القائمة.", "위치를 찾을 수 없습니다. 주차 후 휴대폰 위치를 켜고 새로고침하세요.", "無法定位。停車後請開啟手機定位並重新整理。", "位置を取得できません。駐車後にスマートフォンの位置情報をオンにして更新してください。"});
        T.put("Finding chargers…", new String[]{"Şarj istasyonları aranıyor…", "Ladestationen werden gesucht…", "Buscando cargadores…", "Recherche de bornes…", "Ricerca colonnine…", "Buscando carregadores…", "Laadpunten zoeken…", "Wyszukiwanie ładowarek…", "Поиск зарядных станций…", "جارٍ البحث عن شواحن…", "충전소 검색 중…", "正在搜尋充電站…", "充電器を検索中…"});
        T.put("Stations unavailable. Try refreshing.", new String[]{"İstasyonlar yüklenemedi. Yenilemeyi deneyin.", "Ladestationen nicht verfügbar. Bitte aktualisieren.", "Estaciones no disponibles. Prueba a actualizar.", "Bornes indisponibles. Essayez d’actualiser.", "Colonnine non disponibili. Prova ad aggiornare.", "Estações indisponíveis. Tente atualizar.", "Laadpunten niet beschikbaar. Probeer te vernieuwen.", "Stacje niedostępne. Spróbuj odświeżyć.", "Станции недоступны. Обновите список.", "المحطات غير متاحة. جرّب التحديث.", "충전소 정보를 불러올 수 없습니다. 새로고침하세요.", "無法載入充電站。請重新整理。", "充電スポットを取得できません。更新してください。"});
        T.put("No confirmed free chargers. Refresh or try Nearest charger.", new String[]{"Boş olduğu doğrulanan şarj yok. Yenileyin veya En yakın şarj’ı deneyin.", "Kein freier Ladepunkt bestätigt. Aktualisieren oder „Nächste Ladestation“ wählen.", "Sin cargadores libres confirmados. Actualiza o pulsa «Cargador más cercano».", "Aucune borne libre confirmée. Actualisez ou choisissez « Borne la plus proche ».", "Nessuna disponibilità confermata. Aggiorna o scegli «Colonnina più vicina».", "Nenhum carregador livre confirmado. Atualize ou escolha «Carregador mais próximo».", "Geen vrije lader bevestigd. Vernieuw of kies ‘Dichtstbijzijnde lader’.", "Nie potwierdzono dostępności. Odśwież lub wybierz „Najbliższa ładowarka”.", "Нет подтверждённых свободных мест. Обновите или выберите «Ближайшая зарядка».", "لا توجد شواحن متاحة مؤكدة. حدّث القائمة أو اختر «أقرب شاحن».", "확인된 빈자리가 없습니다. 새로고침하거나 ‘가장 가까운 충전소’를 선택하세요.", "尚無確認可用的充電站。請重新整理或選擇「最近的充電站」。", "空きが確認できません。更新するか「最寄りの充電器」を選んでください。"});
        T.put("No matches within 50 km. Try another area.", new String[]{"50 km içinde uygun istasyon yok. Başka bir bölgede deneyin.", "Keine Treffer im Umkreis von 50 km. Versuche es in einer anderen Gegend.", "Sin resultados en 50 km. Prueba en otra zona.", "Aucun résultat dans un rayon de 50 km. Essayez une autre zone.", "Nessun risultato entro 50 km. Prova in un’altra zona.", "Nenhum resultado em 50 km. Tente outra região.", "Geen resultaten binnen 50 km. Probeer een ander gebied.", "Brak wyników w promieniu 50 km. Spróbuj w innej okolicy.", "В радиусе 50 км ничего не найдено. Попробуйте в другом районе.", "لا نتائج في نطاق 50 كم. جرّب منطقة أخرى.", "50km 이내에 검색 결과가 없습니다. 다른 지역에서 시도하세요.", "50 公里內沒有符合的充電站。請改在其他地區搜尋。", "50 km 圏内に該当する充電器がありません。別の地域でお試しください。"});
        T.put("Go back and reopen to refresh.", new String[]{"Yenilemek için geri dönüp tekrar açın.", "Zum Aktualisieren zurückgehen und erneut öffnen.", "Vuelve atrás y abre de nuevo para actualizar.", "Revenez en arrière puis rouvrez pour actualiser.", "Torna indietro e riapri per aggiornare.", "Volte e abra de novo para atualizar.", "Ga terug en open opnieuw om te vernieuwen.", "Aby odświeżyć, wróć i otwórz ponownie.", "Вернитесь и откройте снова для обновления.", "ارجع وافتح مرة أخرى للتحديث.", "뒤로 이동한 다음 다시 열어 새로고침하세요.", "請返回並重新開啟以更新。", "戻って開き直すと更新できます。"});
        T.put("List price, checked %@. Confirm at the charger.", new String[]{"Liste fiyatı, kontrol %@. Şarj cihazında teyit edin.", "Listenpreis, geprüft am %@. An der Säule bestätigen.", "Precio de lista, revisado el %@. Confírmalo en el cargador.", "Prix catalogue, vérifié le %@. À confirmer sur la borne.", "Prezzo di listino, verificato il %@. Confermalo alla colonnina.", "Preço de tabela, verificado a %@. Confirme no carregador.", "Lijstprijs, gecontroleerd op %@. Controleer bij de laadpaal.", "Cena z cennika, sprawdzona %@. Potwierdź przy ładowarce.", "Цена по прайсу, проверена %@. Уточните на зарядке.", "سعر القائمة، تم التحقق في %@. تأكد منه عند الشاحن.", "공시 요금, %@ 확인. 충전기에서 확인하세요.", "公告價格，%@ 查核。請在充電樁確認。", "公表料金、%@確認。充電器で確認してください。"});
        T.put("%d charge points", new String[]{"%d şarj noktası", "%d Ladepunkte", "%d puntos de carga", "%d points de charge", "%d punti di ricarica", "%d pontos de carregamento", "%d laadpunten", "%d punktów ładowania", "Точек зарядки: %d", "%d نقاط شحن", "충전기 %d기", "%d 個充電樁", "充電口 %d 口"});
        T.put("Charging station", new String[]{"Şarj istasyonu", "Ladestation", "Estación de carga", "Borne de recharge", "Stazione di ricarica", "Posto de carregamento", "Laadstation", "Stacja ładowania", "Зарядная станция", "محطة شحن", "충전소", "充電站", "充電スポット"});
        T.put("OK", new String[]{"Tamam", "OK", "OK", "OK", "OK", "OK", "OK", "OK", "ОК", "حسنًا", "확인", "確定", "OK"});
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

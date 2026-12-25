package si.evpark.app.car;

import android.content.Context;

import androidx.car.app.model.Distance;
import androidx.car.app.navigation.model.Maneuver;

import java.text.NumberFormat;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Texts of the car screen's navigation: the phone's navigation strings (i18n.js) in the app's 14 languages, the same table
 * as ios/App/App/CarNav.swift, and the maneuver, distance and time wording (navTxt, navVd and fmtMin in index.html).
 */
final class NavText {
    // English key: [tr, de, es, fr, it, pt, nl, pl, ru, ar, ko, zh, ja]
    private static final Map<String, String[]> T = new HashMap<>();
    static {
        T.put("Fastest", new String[]{"En hızlı", "Am schnellsten", "Más rápida", "La plus rapide", "Più veloce", "Mais rápida", "Snelste", "Najszybsza", "Самый быстрый", "الأسرع", "가장 빠름", "最快", "最速"});
        T.put("No", new String[]{"Hayır", "Nein", "No", "Non", "No", "Não", "Nee", "Nie", "Нет", "لا", "아니요", "不用", "いいえ"});
        T.put("Add to favourites", new String[]{"Favorilere ekle", "Zu Favoriten hinzufügen", "Añadir a favoritos", "Ajouter aux favoris", "Aggiungi ai preferiti", "Adicionar aos favoritos", "Toevoegen aan favorieten", "Dodaj do ulubionych", "Добавить в избранное", "إضافة إلى المفضلة", "즐겨찾기에 추가", "加入最愛", "お気に入りに追加"});
        T.put("Recentre", new String[]{"Ortala", "Zentrieren", "Centrar", "Recentrer", "Centra", "Centrar", "Centreren", "Wyśrodkuj", "По центру", "توسيط", "현재 위치로", "置中", "現在地"});
        T.put("Search places", new String[]{"Yer ara", "Ort suchen", "Buscar lugar", "Rechercher un lieu", "Cerca luogo", "Procurar lugar", "Plaats zoeken", "Szukaj miejsca", "Поиск мест", "ابحث عن مكان", "장소 검색", "搜尋地點", "場所を検索"});
        T.put("Recent places", new String[]{"Son yerler", "Letzte Orte", "Lugares recientes", "Lieux récents", "Luoghi recenti", "Locais recentes", "Recente plaatsen", "Ostatnie miejsca", "Недавние места", "الأماكن الأخيرة", "최근 장소", "最近地點", "最近の場所"});
        T.put("Add stop", new String[]{"Durak ekle", "Zwischenstopp hinzufügen", "Añadir parada", "Ajouter un arrêt", "Aggiungi tappa", "Adicionar paragem", "Stop toevoegen", "Dodaj przystanek", "Добавить остановку", "إضافة محطة", "경유지 추가", "新增停靠點", "経由地を追加"});
        T.put("Go here", new String[]{"Buraya git", "Hierhin fahren", "Ir aquí", "Y aller", "Vai qui", "Ir para aqui", "Hierheen rijden", "Jedź tutaj", "Ехать сюда", "الذهاب إلى هنا", "여기로 이동", "前往這裡", "ここへ行く"});
        T.put("Remove stop", new String[]{"Durağı kaldır", "Stopp entfernen", "Quitar parada", "Supprimer l’arrêt", "Rimuovi tappa", "Remover paragem", "Stop verwijderen", "Usuń przystanek", "Убрать остановку", "إزالة المحطة", "경유지 삭제", "移除停靠點", "経由地を削除"});
        T.put("Stop", new String[]{"Durak", "Zwischenstopp", "Parada", "Arrêt", "Tappa", "Paragem", "Stop", "Przystanek", "Остановка", "محطة", "경유지", "停靠點", "経由地"});
        T.put("You have reached the stop", new String[]{"Durağa vardınız", "Sie haben den Zwischenstopp erreicht", "Has llegado a la parada", "Vous êtes à l’arrêt prévu", "Hai raggiunto la tappa", "Chegou à paragem", "Je bent bij de tussenstop", "Jesteś na przystanku", "Вы прибыли на остановку", "وصلت إلى المحطة", "경유지에 도착했습니다", "已抵達停靠點", "経由地に到着しました"});
        T.put("Your destination is on the left", new String[]{"Varış noktanız solda", "Ihr Ziel ist links", "Tu destino está a la izquierda", "Votre destination est à gauche", "La destinazione è a sinistra", "O destino fica à esquerda", "Je bestemming ligt links", "Cel jest po lewej stronie", "Пункт назначения слева", "وجهتك على اليسار", "목적지는 왼쪽에 있습니다", "目的地在左側", "目的地は左側です"});
        T.put("Your destination is on the right", new String[]{"Varış noktanız sağda", "Ihr Ziel ist rechts", "Tu destino está a la derecha", "Votre destination est à droite", "La destinazione è a destra", "O destino fica à direita", "Je bestemming ligt rechts", "Cel jest po prawej stronie", "Пункт назначения справа", "وجهتك على اليمين", "목적지는 오른쪽에 있습니다", "目的地在右側", "目的地は右側です"});
        T.put("You have arrived", new String[]{"Varış noktasına ulaştınız", "Sie haben Ihr Ziel erreicht", "Has llegado a tu destino", "Vous êtes à destination", "Hai raggiunto la destinazione", "Chegou ao destino", "Je bent op je bestemming", "Jesteś na miejscu", "Вы прибыли", "لقد وصلت إلى وجهتك", "목적지에 도착했습니다", "你已抵達目的地", "目的地に到着しました"});
        T.put("Start the route", new String[]{"Rotaya başlayın", "Route starten", "Inicia la ruta", "Démarrez l'itinéraire", "Inizia il percorso", "Inicie o percurso", "Start de route", "Rozpocznij trasę", "Начните движение по маршруту", "ابدأ المسار", "경로 안내를 시작합니다", "開始沿路線行駛", "ルート案内を開始します"});
        T.put("At the roundabout, take exit %s", new String[]{"Dönel kavşakta %s. çıkıştan çıkın", "Im Kreisverkehr die %s. Ausfahrt nehmen", "En la rotonda, toma la salida %s", "Au rond-point, prenez la sortie %s", "Alla rotonda, prendi l'uscita %s", "Na rotunda, tome a saída %s", "Neem op de rotonde afslag %s", "Na rondzie zjedź %s. zjazdem", "На круговом движении — съезд %s", "في الدوار، اسلك المخرج %s", "회전교차로에서 %s번째 출구로 나가세요", "在圓環從第%s個出口駛出", "ロータリーで%s番目の出口を出てください"});
        T.put("Enter the roundabout", new String[]{"Dönel kavşağa girin", "In den Kreisverkehr fahren", "Entra en la rotonda", "Entrez dans le rond-point", "Entra nella rotonda", "Entre na rotunda", "Rij de rotonde op", "Wjedź na rondo", "Въезжайте на круговое движение", "ادخل الدوار", "회전교차로에 진입하세요", "駛入圓環", "ロータリーに入ってください"});
        T.put("Exit the roundabout", new String[]{"Dönel kavşaktan çıkın", "Den Kreisverkehr verlassen", "Sal de la rotonda", "Sortez du rond-point", "Esci dalla rotonda", "Saia da rotunda", "Verlaat de rotonde", "Zjedź z ronda", "Съезжайте с кругового движения", "اخرج من الدوار", "회전교차로를 빠져나가세요", "駛出圓環", "ロータリーを出てください"});
        T.put("Keep left", new String[]{"Soldan devam edin", "Links halten", "Mantente a la izquierda", "Restez à gauche", "Tieni la sinistra", "Mantenha-se à esquerda", "Houd links aan", "Trzymaj się lewej strony", "Держитесь левее", "الزم اليسار", "왼쪽 방향을 유지하세요", "靠左行駛", "左方向です"});
        T.put("Keep right", new String[]{"Sağdan devam edin", "Rechts halten", "Mantente a la derecha", "Restez à droite", "Tieni la destra", "Mantenha-se à direita", "Houd rechts aan", "Trzymaj się prawej strony", "Держитесь правее", "الزم اليمين", "오른쪽 방향을 유지하세요", "靠右行駛", "右方向です"});
        T.put("Merge left", new String[]{"Soldan yola katılın", "Links einfädeln", "Incorpórate por la izquierda", "Insérez-vous par la gauche", "Immettiti a sinistra", "Entre na via pela esquerda", "Voeg links in", "Włącz się do ruchu z lewej strony", "Перестройтесь влево", "اندمج إلى اليسار", "왼쪽으로 합류하세요", "向左匯入", "左から合流してください"});
        T.put("Merge right", new String[]{"Sağdan yola katılın", "Rechts einfädeln", "Incorpórate por la derecha", "Insérez-vous par la droite", "Immettiti a destra", "Entre na via pela direita", "Voeg rechts in", "Włącz się do ruchu z prawej strony", "Перестройтесь вправо", "اندمج إلى اليمين", "오른쪽으로 합류하세요", "向右匯入", "右から合流してください"});
        T.put("Go straight on", new String[]{"Düz devam edin", "Geradeaus weiterfahren", "Sigue recto", "Continuez tout droit", "Prosegui dritto", "Siga em frente", "Ga rechtdoor", "Jedź prosto", "Двигайтесь прямо", "استمر للأمام", "직진하세요", "直行", "直進です"});
        T.put("Take the ramp on the left", new String[]{"Soldaki bağlantı yoluna girin", "Links auf die Auffahrt fahren", "Toma el acceso de la izquierda", "Prenez la bretelle à gauche", "Prendi la rampa a sinistra", "Siga pelo acesso à esquerda", "Neem de oprit links", "Wjedź na łącznicę po lewej", "Поверните на въезд слева", "اسلك المنحدر على اليسار", "왼쪽 진입로로 들어가세요", "從左側匝道駛入", "左側の入口から入ってください"});
        T.put("Take the ramp on the right", new String[]{"Sağdaki bağlantı yoluna girin", "Rechts auf die Auffahrt fahren", "Toma el acceso de la derecha", "Prenez la bretelle à droite", "Prendi la rampa a destra", "Siga pelo acesso à direita", "Neem de oprit rechts", "Wjedź na łącznicę po prawej", "Поверните на въезд справа", "اسلك المنحدر على اليمين", "오른쪽 진입로로 들어가세요", "從右側匝道駛入", "右側の入口から入ってください"});
        T.put("Take the exit on the left", new String[]{"Soldaki çıkışı kullanın", "Links die Ausfahrt nehmen", "Toma la salida de la izquierda", "Prenez la sortie à gauche", "Prendi l'uscita a sinistra", "Saia pela saída à esquerda", "Neem de afrit links", "Zjedź zjazdem po lewej", "Сверните на съезд слева", "اسلك المخرج على اليسار", "왼쪽 출구로 나가세요", "從左側出口駛出", "左側の出口を出てください"});
        T.put("Take the exit on the right", new String[]{"Sağdaki çıkışı kullanın", "Rechts die Ausfahrt nehmen", "Toma la salida de la derecha", "Prenez la sortie à droite", "Prendi l'uscita a destra", "Saia pela saída à direita", "Neem de afrit rechts", "Zjedź zjazdem po prawej", "Сверните на съезд справа", "اسلك المخرج على اليمين", "오른쪽 출구로 나가세요", "從右側出口駛出", "右側の出口を出てください"});
        T.put("At the end of the road, turn left", new String[]{"Yolun sonunda sola dönün", "Am Ende der Straße links abbiegen", "Al final de la calle, gira a la izquierda", "Au bout de la route, tournez à gauche", "Alla fine della strada, svolta a sinistra", "No fim da estrada, vire à esquerda", "Sla aan het einde van de weg linksaf", "Na końcu drogi skręć w lewo", "В конце дороги поверните налево", "في نهاية الطريق، انعطف يسارًا", "길 끝에서 좌회전하세요", "在道路盡頭左轉", "突き当たりを左折です"});
        T.put("At the end of the road, turn right", new String[]{"Yolun sonunda sağa dönün", "Am Ende der Straße rechts abbiegen", "Al final de la calle, gira a la derecha", "Au bout de la route, tournez à droite", "Alla fine della strada, svolta a destra", "No fim da estrada, vire à direita", "Sla aan het einde van de weg rechtsaf", "Na końcu drogi skręć w prawo", "В конце дороги поверните направо", "في نهاية الطريق، انعطف يمينًا", "길 끝에서 우회전하세요", "在道路盡頭右轉", "突き当たりを右折です"});
        T.put("Make a U-turn", new String[]{"U dönüşü yapın", "Wenden", "Cambia de sentido", "Faites demi-tour", "Fai inversione a U", "Faça inversão de marcha", "Keer om", "Zawróć", "Развернитесь", "استدر للخلف", "유턴하세요", "迴轉", "Uターンしてください"});
        T.put("Turn sharp left", new String[]{"Keskin sola dönün", "Scharf links abbiegen", "Gira bruscamente a la izquierda", "Tournez franchement à gauche", "Svolta decisamente a sinistra", "Vire acentuadamente à esquerda", "Sla scherp linksaf", "Skręć ostro w lewo", "Резко поверните налево", "انعطف بحدة إلى اليسار", "왼쪽으로 급하게 꺾으세요", "向左急轉", "大きく左方向です"});
        T.put("Turn sharp right", new String[]{"Keskin sağa dönün", "Scharf rechts abbiegen", "Gira bruscamente a la derecha", "Tournez franchement à droite", "Svolta decisamente a destra", "Vire acentuadamente à direita", "Sla scherp rechtsaf", "Skręć ostro w prawo", "Резко поверните направо", "انعطف بحدة إلى اليمين", "오른쪽으로 급하게 꺾으세요", "向右急轉", "大きく右方向です"});
        T.put("Turn slightly left", new String[]{"Hafif sola dönün", "Leicht links abbiegen", "Gira ligeramente a la izquierda", "Tournez légèrement à gauche", "Svolta leggermente a sinistra", "Vire ligeiramente à esquerda", "Sla flauw linksaf", "Skręć lekko w lewo", "Плавно поверните налево", "انعطف قليلًا إلى اليسار", "왼쪽으로 살짝 꺾으세요", "微向左轉", "斜め左方向です"});
        T.put("Turn slightly right", new String[]{"Hafif sağa dönün", "Leicht rechts abbiegen", "Gira ligeramente a la derecha", "Tournez légèrement à droite", "Svolta leggermente a destra", "Vire ligeiramente à direita", "Sla flauw rechtsaf", "Skręć lekko w prawo", "Плавно поверните направо", "انعطف قليلًا إلى اليمين", "오른쪽으로 살짝 꺾으세요", "微向右轉", "斜め右方向です"});
        T.put("Turn left", new String[]{"Sola dönün", "Links abbiegen", "Gira a la izquierda", "Tournez à gauche", "Svolta a sinistra", "Vire à esquerda", "Sla linksaf", "Skręć w lewo", "Поверните налево", "انعطف يسارًا", "좌회전하세요", "左轉", "左折です"});
        T.put("Turn right", new String[]{"Sağa dönün", "Rechts abbiegen", "Gira a la derecha", "Tournez à droite", "Svolta a destra", "Vire à direita", "Sla rechtsaf", "Skręć w prawo", "Поверните направо", "انعطف يمينًا", "우회전하세요", "右轉", "右折です"});
        T.put("Then %s", new String[]{"Ardından %s", "Dann %s", "Después, %s", "Puis %s", "Poi %s", "Depois, %s", "Daarna: %s", "Następnie %s", "Затем %s", "ثم %s", "그다음 %s", "然後%s", "その先、%s"});
        T.put("In %s, %s", new String[]{"%s sonra %s", "In %s %s", "En %s, %s", "Dans %s, %s", "Tra %s, %s", "Daqui a %s, %s", "Over %s, %s", "Za %s %s", "Через %s %s", "بعد %s، %s", "%s 앞에서 %s", "%s後，%s", "%s先、%s"});
        T.put("%s metres", new String[]{"%s metre", "%s Metern", "%s metros", "%s mètres", "%s metri", "%s metros", "%s meter", "%s metrów", "%s метров", "%s متر", "%s미터", "%s公尺", "%sメートル"});
        T.put("%s kilometres", new String[]{"%s kilometre", "%s Kilometern", "%s kilómetros", "%s kilomètres", "%s chilometri", "%s quilómetros", "%s kilometer", "%s kilometry", "%s километра", "%s كيلومتر", "%s킬로미터", "%s公里", "%sキロ"});
        T.put("%s yards", new String[]{"%s yarda", "%s Yards", "%s yardas", "%s yards", "%s iarde", "%s jardas", "%s yard", "%s jardów", "%s ярдов", "%s ياردة", "%s야드", "%s碼", "%sヤード"});
        T.put("%s miles", new String[]{"%s mil", "%s Meilen", "%s millas", "%s miles", "%s miglia", "%s milhas", "%s mijl", "%s mili", "%s мили", "%s ميل", "%s마일", "%s英里", "%sマイル"});
        T.put("Speed camera", new String[]{"Hız kamerası", "Blitzer", "Radar", "Radar", "Autovelox", "Radar", "Flitspaal", "Fotoradar", "Камера", "كاميرا سرعة", "과속 단속 카메라", "測速照相", "オービス"});
        T.put("Speed camera ahead", new String[]{"İleride hız kamerası var", "Achtung, Blitzer voraus", "Radar más adelante", "Radar en approche", "Autovelox più avanti", "Radar à frente", "Flitspaal verderop", "Uwaga, fotoradar", "Впереди камера", "كاميرا سرعة أمامك", "전방에 과속 단속 카메라가 있습니다", "前方有測速照相", "この先、オービスがあります"});
        T.put("Speed limit %s", new String[]{"Hız sınırı %s", "Tempolimit %s", "Límite de velocidad %s", "Vitesse limitée à %s", "Limite di velocità %s", "Limite de velocidade %s", "Maximumsnelheid %s", "Ograniczenie prędkości %s", "Ограничение скорости %s", "الحد الأقصى للسرعة %s", "제한 속도 %s", "速限 %s", "制限速度%s"});
        T.put("Rerouting…", new String[]{"Rota yeniden hesaplanıyor…", "Route wird neu berechnet …", "Recalculando la ruta…", "Recalcul de l'itinéraire…", "Ricalcolo del percorso…", "A recalcular o percurso…", "Route wordt herberekend…", "Wyznaczam nową trasę…", "Перестраиваю маршрут…", "جارٍ إعادة حساب المسار…", "경로를 다시 찾는 중…", "正在重新規劃路線…", "ルートを再検索しています…"});
        T.put("Could not get a route. Check your connection and try again.", new String[]{"Rota alınamadı. Bağlantınızı kontrol edip yeniden deneyin.", "Keine Route gefunden. Prüfen Sie die Verbindung und versuchen Sie es noch einmal.", "No se pudo obtener la ruta. Revisa la conexión e inténtalo de nuevo.", "Impossible d'obtenir l'itinéraire. Vérifiez la connexion et réessayez.", "Impossibile ottenere il percorso. Controlla la connessione e riprova.", "Não foi possível obter o percurso. Verifique a ligação e tente novamente.", "Geen route gevonden. Controleer je verbinding en probeer het opnieuw.", "Nie udało się wyznaczyć trasy. Sprawdź połączenie i spróbuj ponownie.", "Не удалось построить маршрут. Проверьте подключение и попробуйте снова.", "تعذّر الحصول على مسار. تحقّق من الاتصال وحاول مرة أخرى.", "경로를 가져오지 못했습니다. 연결을 확인하고 다시 시도하세요.", "無法取得路線，請檢查網路後再試一次。", "ルートを取得できませんでした。接続を確認して、もう一度お試しください。"});
        T.put("Evpark cannot guide this route yet. Your map app can.", new String[]{"Evpark bu rotada henüz yol tarifi veremiyor; harita uygulamanız verebilir.", "Für diese Route kann Evpark noch nicht navigieren, Ihre Karten-App schon.", "Evpark aún no puede guiarte en esta ruta; tu app de mapas sí.", "Evpark ne peut pas encore vous guider sur cet itinéraire ; votre app de cartes, si.", "Evpark non può ancora guidarti su questo percorso; la tua app di mappe sì.", "A Evpark ainda não consegue guiá-lo neste percurso; a sua app de mapas consegue.", "Evpark kan je op deze route nog niet de weg wijzen; je kaarten-app wel.", "Evpark nie poprowadzi jeszcze tą trasą; Twoja aplikacja z mapami tak.", "Evpark пока не может вести по этому маршруту, а ваше приложение с картами может.", "لا يستطيع Evpark إرشادك في هذا المسار بعد، لكن تطبيق الخرائط لديك يستطيع.", "Evpark는 아직 이 경로를 안내할 수 없습니다. 지도 앱에서는 가능합니다.", "Evpark 目前還無法為這條路線導航，你的地圖 App 可以。", "このルートはまだEvparkで案内できません。地図アプリなら案内できます。"});
        T.put("Open in %s", new String[]{"%s ile aç", "In %s öffnen", "Abrir en %s", "Ouvrir dans %s", "Apri in %s", "Abrir no %s", "Openen in %s", "Otwórz w %s", "Открыть в %s", "افتح في %s", "%s에서 열기", "在 %s 開啟", "%sで開く"});
        T.put("End", new String[]{"Bitir", "Beenden", "Finalizar", "Terminer", "Termina", "Terminar", "Stoppen", "Zakończ", "Завершить", "إنهاء", "종료", "結束", "終了"});
        T.put("Waiting for GPS…", new String[]{"GPS bekleniyor…", "Warte auf GPS …", "Esperando al GPS…", "En attente du GPS…", "In attesa del GPS…", "A aguardar o GPS…", "Wachten op gps…", "Czekam na GPS…", "Ожидание GPS…", "بانتظار GPS…", "GPS 신호를 기다리는 중…", "正在等待 GPS…", "GPSを待っています…"});
        T.put("%s without traffic", new String[]{"trafiksiz %s", "%s ohne Verkehr", "%s sin tráfico", "%s hors trafic", "%s senza traffico", "%s sem trânsito", "%s zonder verkeer", "%s bez korków", "%s без пробок", "%s دون ازدحام", "%s(교통 미반영)", "%s（未計路況）", "%s（渋滞考慮なし）"});
        T.put("min", new String[]{"dk", "Min.", "min", "min", "min", "min", "min", "min", "мин", "د", "분", "分", "分"});
        T.put("h", new String[]{"sa", "Std.", "h", "h", "h", "h", "u", "godz.", "ч", "س", "시간", "小時", "時間"});
        T.put("Favourites", new String[]{"Favoriler", "Favoriten", "Favoritos", "Favoris", "Preferiti", "Favoritos", "Favorieten", "Ulubione", "Избранное", "المفضلة", "즐겨찾기", "收藏", "お気に入り"});
        T.put("Chargers", new String[]{"Şarj noktaları", "Ladepunkte", "Cargadores", "Bornes", "Colonnine", "Carregadores", "Laadpunten", "Ładowarki", "Зарядки", "الشواحن", "충전소", "充電站", "充電スポット"});
        T.put("Cancel", new String[]{"Vazgeç", "Abbrechen", "Cancelar", "Annuler", "Annulla", "Cancelar", "Annuleren", "Anuluj", "Отмена", "إلغاء", "취소", "取消", "キャンセル"});
        T.put("Start", new String[]{"Başla", "Los geht's", "Empezar", "Commencer", "Inizia", "Começar", "Beginnen", "Zaczynamy", "Начать", "ابدأ", "시작하기", "開始", "はじめる"});
        T.put("Route", new String[]{"Rota", "Route", "Ruta", "Itinéraire", "Percorso", "Rota", "Route", "Trasa", "Маршрут", "المسار", "경로", "路線", "ルート"});
        T.put("Navigation on the car screen comes with Evpark Plus. When it is safe, you can turn it on in Evpark on your phone.", new String[]{"Araç ekranında navigasyon Evpark Plus’a dahildir. Güvenli olduğunda telefonunuzdaki Evpark’tan açabilirsiniz.", "Die Navigation auf dem Autodisplay gehört zu Evpark Plus. Sobald es sicher ist, können Sie es in Evpark auf Ihrem Handy aktivieren.", "La navegación en la pantalla del coche forma parte de Evpark Plus. Cuando sea seguro, puedes activarlo en Evpark en tu móvil.", "La navigation sur l’écran de la voiture fait partie d’Evpark Plus. Quand vous pouvez le faire en toute sécurité, activez-le dans Evpark sur votre téléphone.", "La navigazione sullo schermo dell’auto fa parte di Evpark Plus. Quando è sicuro, puoi attivarlo in Evpark sul telefono.", "A navegação no ecrã do carro faz parte do Evpark Plus. Quando for seguro, pode ativá-lo no Evpark, no seu telemóvel.", "Navigatie op het autoscherm hoort bij Evpark Plus. Je kunt het aanzetten in Evpark op je telefoon zodra dat veilig kan.", "Nawigacja na ekranie samochodu jest częścią Evpark Plus. Gdy będzie to bezpieczne, możesz ją włączyć w Evpark na telefonie.", "Навигация на экране автомобиля входит в Evpark Plus. Когда это будет безопасно, включите её в Evpark на телефоне.", "التنقل على شاشة السيارة جزء من Evpark Plus. عندما يكون ذلك آمنًا، يمكنك تفعيله من Evpark على هاتفك.", "차량 화면 내비게이션은 Evpark Plus에 포함됩니다. 안전할 때 휴대폰의 Evpark에서 켤 수 있습니다.", "車機螢幕導航包含在 Evpark Plus 中，可在安全時於手機上的 Evpark 開啟。", "車の画面でのナビは Evpark Plus に含まれます。安全なときにスマートフォンの Evpark でオンにできます。"});
        // The first trips without Plus (21 Dec 2026: drivers and the store reviewers can try guidance in the car)
        T.put("Free trip %s of %s", new String[]{"Ücretsiz yolculuk: %s/%s", "Kostenlose Fahrt %s von %s", "Viaje gratis %s de %s", "Trajet gratuit %s sur %s", "Viaggio gratuito %s di %s", "Viagem gratuita %s de %s", "Gratis rit %s van %s", "Darmowa trasa %s z %s", "Бесплатная поездка %s из %s", "رحلة مجانية %s من %s", "무료 주행 %s/%s", "免費導航 %s/%s", "無料ナビ %s/%s"});
        T.put("You have used the 3 free trips on the car screen.", new String[]{"Araç ekranındaki 3 ücretsiz yolculuğu kullandınız.", "Sie haben die 3 kostenlosen Fahrten auf dem Autodisplay genutzt.", "Has usado los 3 viajes gratis en la pantalla del coche.", "Vous avez utilisé les 3 trajets gratuits sur l’écran de la voiture.", "Hai usato i 3 viaggi gratuiti sullo schermo dell’auto.", "Já usou as 3 viagens gratuitas no ecrã do carro.", "Je hebt de 3 gratis ritten op het autoscherm gebruikt.", "Wykorzystano 3 darmowe trasy na ekranie samochodu.", "Вы использовали 3 бесплатные поездки на экране автомобиля.", "لقد استخدمت الرحلات المجانية الثلاث على شاشة السيارة.", "차량 화면의 무료 주행 3회를 모두 사용했습니다.", "您已用完車機螢幕上的 3 次免費導航。", "車の画面での無料ナビ3回を使い切りました。"});
    }

    static final String PLUS = "Navigation on the car screen comes with Evpark Plus. When it is safe, you can turn it on in Evpark on your phone.";
    static final String FREE = "Free trip %s of %s";
    static final String FREE_USED = "You have used the 3 free trips on the car screen.";

    private static final Map<String, String> TTS = new HashMap<>();
    static {
        String[] tags = {"en", "en-GB", "tr", "tr-TR", "de", "de-DE", "es", "es-ES", "fr", "fr-FR", "it", "it-IT", "pt", "pt-PT", "nl", "nl-NL",
                "pl", "pl-PL", "ru", "ru-RU", "ar", "ar-SA", "ko", "ko-KR", "zh", "zh-TW", "ja", "ja-JP"};
        for (int i = 0; i < tags.length; i += 2) TTS.put(tags[i], tags[i + 1]);
    }

    private NavText() { }

    /** Translated text; %s, %d and %@ are filled in order from args. Keys outside this table come from CarText. */
    static String t(String key, Object... args) {
        String[] row = T.get(key);
        if (row == null) return CarText.t(key, args);
        String s = key, l = CarText.lang();
        if (!l.equals("en")) for (int i = 1; i < CarText.LANGS.length; i++) if (CarText.LANGS[i].equals(l) && i - 1 < row.length) s = row[i - 1];
        StringBuilder out = new StringBuilder();
        int k = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '%' && i + 1 < s.length() && "sd@".indexOf(s.charAt(i + 1)) >= 0 && k < args.length) {
                out.append(args[k++]);
                i++;
            } else out.append(c);
        }
        return out.toString();
    }

    /** The voice: the app's language; American English where the map uses feet */
    static Locale voice(Context c) {
        String l = CarText.lang();
        String tag = l.equals("en") && CarState.feet(c) ? "en-US" : TTS.get(l);
        return Locale.forLanguageTag(tag == null ? "en-GB" : tag);
    }

    /** What to do at a maneuver (navTxt in index.html; the road's name is shown, not spoken) */
    static String instruction(NavRoute.Step s) {
        String t = s.type, m = s.mod;
        boolean L = m.contains("left"), R = m.contains("right");
        if (t.equals("arrive")) return t(L ? "Your destination is on the left" : R ? "Your destination is on the right" : "You have arrived");
        if (t.equals("depart")) return t("Start the route");
        if (t.equals("roundabout") || t.equals("rotary")) return s.exit > 0 ? t("At the roundabout, take exit %s", s.exit) : t("Enter the roundabout");
        if (t.equals("exit roundabout") || t.equals("exit rotary")) return t("Exit the roundabout");
        if (t.equals("fork")) return t(L ? "Keep left" : "Keep right");
        if (t.equals("merge")) return t(L ? "Merge left" : R ? "Merge right" : "Go straight on");
        if (t.equals("on ramp")) return t(L ? "Take the ramp on the left" : "Take the ramp on the right");
        if (t.equals("off ramp")) return t(L ? "Take the exit on the left" : "Take the exit on the right");
        if (t.equals("end of road")) return t(L ? "At the end of the road, turn left" : "At the end of the road, turn right");
        switch (m) {
            case "uturn": return t("Make a U-turn");
            case "sharp left": return t("Turn sharp left");
            case "sharp right": return t("Turn sharp right");
            case "slight left": return t(t.equals("turn") ? "Turn slightly left" : "Keep left");
            case "slight right": return t(t.equals("turn") ? "Turn slightly right" : "Keep right");
            case "left": return t("Turn left");
            case "right": return t("Turn right");
            default: return t("Go straight on");
        }
    }

    /** The host's maneuver type for the guidance card and the car's instrument cluster */
    static int maneuver(NavRoute.Step s) {
        String t = s.type, m = s.mod;
        boolean L = m.contains("left"), R = m.contains("right");
        switch (t) {
            case "stop":
            case "arrive": return L ? Maneuver.TYPE_DESTINATION_LEFT : R ? Maneuver.TYPE_DESTINATION_RIGHT : Maneuver.TYPE_DESTINATION;
            case "depart": return Maneuver.TYPE_DEPART;
            case "roundabout":
            case "rotary": return s.exit > 0 ? Maneuver.TYPE_ROUNDABOUT_ENTER_AND_EXIT_CCW : Maneuver.TYPE_ROUNDABOUT_ENTER_CCW;
            case "exit roundabout":
            case "exit rotary": return s.exit > 0 ? Maneuver.TYPE_ROUNDABOUT_EXIT_CCW : L ? Maneuver.TYPE_KEEP_LEFT : R ? Maneuver.TYPE_KEEP_RIGHT : Maneuver.TYPE_STRAIGHT;
            case "fork": return L ? Maneuver.TYPE_FORK_LEFT : Maneuver.TYPE_FORK_RIGHT;
            case "merge": return L ? Maneuver.TYPE_MERGE_LEFT : R ? Maneuver.TYPE_MERGE_RIGHT : Maneuver.TYPE_MERGE_SIDE_UNSPECIFIED;
            case "on ramp": return L ? Maneuver.TYPE_ON_RAMP_NORMAL_LEFT : Maneuver.TYPE_ON_RAMP_NORMAL_RIGHT;
            case "off ramp": return L ? Maneuver.TYPE_OFF_RAMP_NORMAL_LEFT : Maneuver.TYPE_OFF_RAMP_NORMAL_RIGHT;
            case "end of road": return L ? Maneuver.TYPE_TURN_NORMAL_LEFT : Maneuver.TYPE_TURN_NORMAL_RIGHT;
            default: break;
        }
        switch (m) {
            case "uturn": return Maneuver.TYPE_U_TURN_LEFT;
            case "sharp left": return Maneuver.TYPE_TURN_SHARP_LEFT;
            case "sharp right": return Maneuver.TYPE_TURN_SHARP_RIGHT;
            case "slight left": return t.equals("turn") ? Maneuver.TYPE_TURN_SLIGHT_LEFT : Maneuver.TYPE_KEEP_LEFT;
            case "slight right": return t.equals("turn") ? Maneuver.TYPE_TURN_SLIGHT_RIGHT : Maneuver.TYPE_KEEP_RIGHT;
            case "left": return Maneuver.TYPE_TURN_NORMAL_LEFT;
            case "right": return Maneuver.TYPE_TURN_NORMAL_RIGHT;
            default: return Maneuver.TYPE_STRAIGHT;
        }
    }

    /** Lower-cases the first letter, for an instruction in the middle of a sentence ("In 300 metres, turn left") */
    static String lc(Context c, String t) {
        if (t.isEmpty()) return t;
        return t.substring(0, 1).toLowerCase(voice(c)) + t.substring(1);
    }

    static String fx(Context c, double v, int digits) {
        NumberFormat f = NumberFormat.getNumberInstance(voice(c));
        f.setMinimumFractionDigits(0);
        f.setMaximumFractionDigits(digits);
        return f.format(v);
    }

    /** Spoken distances (navVd in index.html): metres (2 km once, on fast roads), or yards and miles where the map uses miles */
    static String spoken(Context c, double m) {
        if (CarState.miles(c)) {
            double y = m * 1.09361;
            if (y < 450) return t("%s yards", Math.max(50, Math.round(y / 50) * 50));
            return t("%s miles", fx(c, Math.round(m / 160.934) / 10.0, 1));
        }
        if (m >= 1750) return t("%s kilometres", 2);
        long r = m < 100 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / (m < 1000 ? 50 : 100)) * (m < 1000 ? 50 : 100);
        return t("%s metres", r);
    }

    /** Distances for the guidance card and the trip estimate; the car writes them out in its own language */
    static Distance distance(Context c, double m) {
        m = Math.max(0, m);
        if (CarState.miles(c)) {
            double mi = m / 1609.344;
            if (mi < 0.1) {
                return CarState.feet(c) ? Distance.create(Math.max(10, Math.round(m * 3.28084 / 10) * 10), Distance.UNIT_FEET)
                        : Distance.create(Math.max(10, Math.round(m * 1.09361 / 10) * 10), Distance.UNIT_YARDS);
            }
            return mi < 10 ? Distance.create(Math.round(mi * 10) / 10.0, Distance.UNIT_MILES_P1) : Distance.create(Math.round(mi), Distance.UNIT_MILES);
        }
        if (m < 1000) return Distance.create(Math.max(10, Math.round(m / 10) * 10), Distance.UNIT_METERS);
        double km = m / 1000;
        return km < 10 ? Distance.create(Math.round(km * 10) / 10.0, Distance.UNIT_KILOMETERS_P1) : Distance.create(Math.round(km), Distance.UNIT_KILOMETERS);
    }

    /** A short distance for a list row or a notification: "850 m", "4.2 km", "0.8 mi" */
    static String shortKm(Context c, double km) {
        if (CarState.miles(c)) return fx(c, Math.round(km / 1.609344 * 10) / 10.0, 1) + " mi";
        return km < 1 ? Math.round(km * 1000) + " m" : fx(c, Math.round(km * 10) / 10.0, 1) + " km";
    }

    /** Minutes as on the phone (fmtMin): "25 min", "1 h 10 min" */
    static String minutes(double s) {
        long total = Math.max(1, Math.round(s / 60));
        if (total < 60) return total + " " + t("min");
        return total / 60 + " " + t("h") + (total % 60 > 0 ? " " + total % 60 + " " + t("min") : "");
    }
}

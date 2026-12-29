// Inserted inside the app closure before the first language selection.
if (NATIVE && NAVF.design) cockpit = (function(){
  Object.assign(I18N, {
    "Country and city":["Ülke ve şehir","Land und Stadt","País y ciudad","Pays et ville","Paese e città","País e cidade","Land en stad","Kraj i miasto","Страна и город","البلد والمدينة","국가 및 도시","國家與城市","国と都市"],
    "Filters":["Süzgeçler","Filter","Filtros","Filtres","Filtri","Filtros","Filters","Filtry","Фильтры","عوامل التصفية","필터","篩選條件","フィルター"],
    "Walking times":["Yürüme süreleri","Gehzeiten","Tiempos a pie","Temps de marche","Tempi a piedi","Tempos a pé","Looptijden","Czas dojścia","Время пешком","مدة المشي","도보 시간","步行時間","徒歩時間"],
    "Map legend":["Açıklama anahtarı","Kartenlegende","Leyenda del mapa","Légende de la carte","Legenda della mappa","Legenda do mapa","Kaartlegenda","Legenda mapy","Условные обозначения","مفتاح الخريطة","지도 범례","地圖圖例","地図の凡例"],
    "Data sources":["Veri kaynakları","Datenquellen","Fuentes de datos","Sources des données","Fonti dei dati","Fontes de dados","Gegevensbronnen","Źródła danych","Источники данных","مصادر البيانات","데이터 출처","資料來源","データ提供元"],
    "No data for this area.":["Bu bölge için veri yok.","Keine Daten für dieses Gebiet.","No hay datos para esta zona.","Aucune donnée pour cette zone.","Nessun dato per questa zona.","Sem dados para esta área.","Geen gegevens voor dit gebied.","Brak danych dla tego obszaru.","Нет данных для этого района.","لا توجد بيانات لهذه المنطقة.","이 지역의 데이터가 없습니다.","此區域沒有資料。","この地域のデータはありません。"],
    "My favourites":["Favorilerim", "Meine Favoriten", "Mis favoritos", "Mes favoris", "I miei preferiti", "Os meus favoritos", "Mijn favorieten", "Moje ulubione", "Моё избранное", "مفضلاتي", "내 즐겨찾기", "我的最愛", "お気に入り"],
    "Ask to add to favourites on arrival":["Varışta favorilere eklemeyi sor", "Bei Ankunft nach dem Hinzufügen zu Favoriten fragen", "Preguntar si quiero añadir el destino a favoritos al llegar", "Proposer d’ajouter le lieu aux favoris à l’arrivée", "Chiedi se aggiungere ai preferiti all’arrivo", "Perguntar se quero adicionar aos favoritos à chegada", "Bij aankomst vragen om toe te voegen aan favorieten", "Pytaj o dodanie do ulubionych po przyjeździe", "Предлагать добавить в избранное по прибытии", "السؤال عن الإضافة إلى المفضلة عند الوصول", "도착 시 즐겨찾기 추가 여부 묻기", "抵達時詢問是否加入最愛", "到着時にお気に入りへの追加を確認"],
    "Add this place to favourites?":["Burayı favorilere ekleyeyim mi?", "Diesen Ort zu den Favoriten hinzufügen?", "¿Añadir este lugar a favoritos?", "Ajouter ce lieu aux favoris ?", "Aggiungere questo luogo ai preferiti?", "Adicionar este local aos favoritos?", "Deze plek toevoegen aan favorieten?", "Dodać to miejsce do ulubionych?", "Добавить это место в избранное?", "هل تريد إضافة هذا المكان إلى المفضلة؟", "이 장소를 즐겨찾기에 추가할까요?", "要將此地點加入最愛嗎？", "この場所をお気に入りに追加しますか？"],
    "Add":["Ekle", "Hinzufügen", "Añadir", "Ajouter", "Aggiungi", "Adicionar", "Toevoegen", "Dodaj", "Добавить", "إضافة", "추가", "加入", "追加"],
    "Report a speed camera here":["Hız kamerası bildir", "Blitzer hier melden", "Informar de un radar aquí", "Signaler un radar ici", "Segnala un autovelox qui", "Comunicar um radar aqui", "Flitspaal hier melden", "Zgłoś tu fotoradar", "Сообщить о камере здесь", "الإبلاغ عن كاميرا سرعة هنا", "여기 단속 카메라 신고하기", "回報此處有測速照相", "ここにあるオービスを報告"],
    "In %s":["%s sonra","In %s","En %s","Dans %s","Tra %s","Daqui a %s","Over %s","Za %s","Через %s","بعد %s","%s 후","%s 後","%s 先"],
    "Assumed planned level of %s":["Planlanan %s varsayıldı","Geplanter Ladestand von %s angenommen","Se ha supuesto la carga prevista del %s","Niveau prévu de %s supposé","Si presume il livello previsto del %s","Assumiu-se o nível previsto de %s","Geplande lading van %s aangenomen","Przyjęto planowany poziom %s","Принят плановый заряд %s","افتُرض مستوى الشحن المخطط له وهو %s","계획된 충전량 %s로 가정했습니다","已假設電量為預定的 %s","予定の残量 %s と仮定しました"],
    "Stop not added. Evpark could not find a route via this stop. Your previous route is still active.":["Durak eklenmedi. Evpark bu duraktan geçen bir rota bulamadı. Önceki rotanız geçerli.","Stopp nicht hinzugefügt. Evpark hat keine Route über diesen Stopp gefunden. Ihre bisherige Route bleibt aktiv.","No se añadió la parada. Evpark no encontró una ruta por esta parada. Se mantiene la ruta anterior.","Étape non ajoutée. Evpark n’a pas trouvé de trajet passant par cette étape. Votre trajet précédent reste actif.","Sosta non aggiunta. Evpark non ha trovato un percorso che includa questa sosta. Il percorso precedente resta attivo.","Paragem não adicionada. A Evpark não encontrou uma rota por esta paragem. A rota anterior continua ativa.","Tussenstop niet toegevoegd. Evpark vond geen route via deze tussenstop. Je vorige route blijft actief.","Nie dodano przystanku. Evpark nie znalazł trasy przez ten przystanek. Poprzednia trasa pozostaje aktywna.","Остановка не добавлена. Evpark не нашёл путь через эту остановку. Прежний маршрут остаётся активным.","لم تُضف المحطة. لم يجد Evpark مسارًا يمر بهذه المحطة. لا يزال مسارك السابق نشطًا.","이 경유지를 지나는 경로를 찾을 수 없어 추가하지 않았습니다. 기존 경로를 유지합니다.","未加入停靠點。Evpark 找不到經過此停靠點的路線。原路線仍然有效。","この経由地を通るルートが見つからなかったため、経由地を追加せずに元のルートを維持しています。"],
    "Evpark cannot guide the changed route. Your previous route is still active.":["Evpark değiştirilen rotada yol gösteremiyor. Önceki rotanız geçerli.","Evpark kann Sie auf der geänderten Route nicht führen. Ihre bisherige Route bleibt aktiv.","Evpark no puede guiarte por la ruta modificada. Se mantiene la ruta anterior.","Evpark ne peut pas vous guider sur le trajet modifié. Votre trajet précédent reste actif.","Evpark non può guidarti sul percorso modificato. Il percorso precedente resta attivo.","A Evpark não consegue orientar na rota alterada. A rota anterior continua ativa.","Evpark kan je niet langs de gewijzigde route leiden. Je vorige route blijft actief.","Evpark nie może prowadzić po zmienionej trasie. Poprzednia trasa pozostaje aktywna.","Evpark не может вести по изменённому маршруту. Прежний маршрут остаётся активным.","يتعذّر على Evpark إرشادك على المسار المعدّل. لا يزال مسارك السابق نشطًا.","변경된 경로는 Evpark에서 안내할 수 없어 기존 경로를 유지합니다.","Evpark 無法為修改後的路線提供導航。原路線仍然有效。","変更後のルートは Evpark で案内できないため、元のルートを維持しています。"],
    "Change destination":["Hedefi değiştir","Ziel ändern","Cambiar destino","Changer de destination","Cambia destinazione","Alterar destino","Bestemming wijzigen","Zmień cel","Изменить пункт назначения","تغيير الوجهة","목적지 변경","變更目的地","目的地を変更"],
    "Use this place as your new destination?":["Bu yeri yeni hedefiniz olarak seçmek istiyor musunuz?","Möchten Sie diesen Ort als neues Ziel wählen?","¿Quieres elegir este lugar como nuevo destino?","Voulez-vous choisir ce lieu comme nouvelle destination ?","Vuoi scegliere questo luogo come nuova destinazione?","Quer escolher este lugar como novo destino?","Wil je deze plek als nieuwe bestemming kiezen?","Czy wybrać to miejsce jako nowy cel?","Выбрать это место новым пунктом назначения?","هل تريد اختيار هذا المكان وجهة جديدة؟","이 장소를 새 목적지로 설정할까요?","要將這個地點設為新目的地嗎？","この場所を新しい目的地にしますか？"],
    "Your current stops will be removed.":["Mevcut duraklarınız silinecek.","Ihre bisherigen Stopps werden gelöscht.","Se eliminarán las paradas actuales.","Vos étapes actuelles seront supprimées.","Le soste attuali saranno eliminate.","As paragens atuais serão removidas.","Je huidige tussenstops worden verwijderd.","Obecne przystanki zostaną usunięte.","Текущие остановки будут удалены.","ستُحذف محطات التوقف الحالية.","기존 경유지가 삭제됩니다.","將刪除目前的停靠點。","現在の経由地は削除されます。"],
    "Add a suggested charging stop to complete the plan.":["Planı tamamlamak için önerilen şarj durağını ekleyin.","Fügen Sie einen vorgeschlagenen Ladestopp hinzu, um die Planung abzuschließen.","Añade una parada de carga sugerida para completar el plan.","Ajoutez une étape de recharge suggérée pour compléter le trajet.","Aggiungi una sosta di ricarica suggerita per completare il piano.","Adicione uma paragem de carregamento sugerida para concluir o plano.","Voeg een voorgestelde laadstop toe om je plan af te maken.","Dodaj proponowany postój na ładowanie, aby uzupełnić plan.","Добавьте предложенную остановку для зарядки, чтобы завершить план.","أضف محطة شحن مقترحة لإكمال الخطة.","계획을 완료하려면 추천 충전소를 추가하세요.","請加入建議的充電站以完成計畫。","候補の充電スポットを追加してプランを完成させてください。"],
    "Suggestion":["Öneri","Vorschlag","Sugerencia","Suggestion","Suggerimento","Sugestão","Suggestie","Propozycja","Рекомендация","اقتراح","추천","建議","候補"],
    "Enter starting point":["Başlangıcı gir","Startpunkt eingeben","Introducir origen","Saisir le départ","Inserisci partenza","Introduzir partida","Vertrekpunt invoeren","Wpisz punkt startowy","Указать начало пути","إدخال نقطة الانطلاق","출발지 입력","輸入起點","出発地を入力"],
    "Only the next stop will open in %s.":["%s yalnızca sıradaki durağa yönlendirecek.","%s führt Sie nur zum nächsten Halt.","%s solo te llevará a la siguiente parada.","%s vous guidera uniquement vers la prochaine étape.","%s ti guiderà solo alla prossima sosta.","%s só dará indicações até à próxima paragem.","%s brengt je alleen naar de volgende stop.","%s poprowadzi tylko do następnego przystanku.","%s проложит путь только до следующей остановки.","سيرشدك %s إلى المحطة التالية فقط.","%s에서 다음 경유지까지만 안내합니다.","%s 只會導航至下一個停靠點。","%s では次の経由地までのみ案内します。"],
    "Battery level":["Pil yüzdesi","Akkustand","Nivel de batería","Niveau de batterie","Livello batteria","Nível da bateria","Accuniveau","Poziom baterii","Уровень заряда","مستوى البطارية","배터리 잔량","電量","バッテリー残量"],
    "About %s today on a full charge":["Tam şarjla bugün yaklaşık %s","Heute etwa %s mit vollem Akku","Hoy unos %s con una carga completa","Environ %s aujourd’hui à pleine charge","Oggi circa %s a piena carica","Hoje cerca de %s com carga completa","Vandaag ongeveer %s met een volle accu","Dziś około %s przy pełnym naładowaniu","Сегодня около %s при полной зарядке","حوالي %s اليوم بشحن كامل","오늘 완전 충전 시 약 %s","今天充滿電約可行駛 %s","今日の満充電時の航続距離は約%s"],
    "Next stop":["Sıradaki durak","Nächster Halt","Próxima parada","Prochain arrêt","Prossima sosta","Próxima paragem","Volgende stop","Następny przystanek","Следующая остановка","المحطة التالية","다음 경유지","下一站","次の経由地"],
    "Departure %s":["Çıkış %s","Abfahrt %s","Salida %s","Départ %s","Partenza %s","Partida %s","Vertrek %s","Wyjazd %s","Отправление %s","المغادرة %s","출발 %s","出發 %s","出発時 %s"],
    "Charge cost":["Maliyet","Ladekosten","Coste de carga","Coût de recharge","Costo di ricarica","Custo da carga","Laadkosten","Koszt ładowania","Стоимость зарядки","تكلفة الشحن","충전 비용","充電費用","充電費用"],
    "Cheapest %s":["En ucuz %s","Günstigster Tarif %s","Más barato en %s","Tarif %s le plus bas","Tariffa %s più bassa","Mais barato em %s","Goedkoopste %s","Najtańsze %s","Минимум %s","أرخص %s","최저가 %s","最便宜的 %s","最安の%s"],
    "%s idle fee":["%s işgaliye","Blockiergebühr für %s","Ocupación de %s","Occupation de %s","Sosta di %s","Ocupação de %s","Blokkeertarief voor %s","Postój przez %s","Простой %s","رسوم إشغال %s","%s 점유 요금","占用 %s 的費用","%sの超過料金"],
    "After charging":["Şarj sonrası","Nach dem Laden","Después de cargar","Après la recharge","Dopo la ricarica","Após a carga","Na het laden","Po ładowaniu","После зарядки","بعد الشحن","충전 후","充電後","充電後"],
    "Receipt check":["Fiş kontrolü","Beleg prüfen","Revisar recibo","Vérifier le reçu","Verifica ricevuta","Verificar recibo","Bon controleren","Sprawdź paragon","Проверка чека","التحقق من الإيصال","영수증 확인","核對收據","レシート確認"],
    "Welcome to Evpark":["Evpark’a hoş geldiniz","Willkommen bei Evpark","Bienvenido a Evpark","Bienvenue sur Evpark","Benvenuto in Evpark","Boas-vindas ao Evpark","Welkom bij Evpark","Witamy w Evpark","Добро пожаловать в Evpark","مرحبًا بك في Evpark","Evpark에 오신 것을 환영합니다","歡迎使用 Evpark","Evpark へようこそ"],
    "Find nearby chargers, compare prices and plan your route.":["Yakındaki şarj istasyonlarını bulun, fiyatları karşılaştırın ve rotanızı planlayın.","Finden Sie Ladesäulen in der Nähe, vergleichen Sie Preise und planen Sie Ihre Route.","Encuentra cargadores cercanos, compara precios y planifica tu ruta.","Trouvez des bornes à proximité, comparez les prix et planifiez votre trajet.","Trova le colonnine vicine, confronta i prezzi e pianifica il percorso.","Encontre postos próximos, compare preços e planeie o percurso.","Vind laadpunten in de buurt, vergelijk prijzen en plan je route.","Znajdź pobliskie ładowarki, porównaj ceny i zaplanuj trasę.","Найдите ближайшие зарядные станции, сравните цены и спланируйте маршрут.","اعثر على محطات الشحن القريبة وقارن الأسعار وخطط لمسارك.","주변 충전소를 찾고 요금을 비교하고 경로를 계획하세요.","尋找附近的充電站、比較價格並規劃路線。","近くの充電器を探し、料金を比較してルートを計画できます。"],
    "Location access":["Konum izni","Standortzugriff","Acceso a la ubicación","Accès à votre position","Accesso alla posizione","Acesso à localização","Locatietoegang","Dostęp do lokalizacji","Доступ к геопозиции","الوصول إلى الموقع","위치 권한","位置權限","位置情報の許可"],
    "Choose":["Seç","Auswählen","Elegir","Choisir","Scegli","Escolher","Kies","Wybierz","Выбрать","اختيار","선택","選擇","選択"],
    "Estimated range":["Tahmini menzil","Geschätzte Reichweite","Autonomía estimada","Autonomie estimée","Autonomia stimata","Autonomia estimada","Geschat bereik","Szacowany zasięg","Запас хода","المدى المقدّر","예상 주행 거리","預估續航里程","推定航続距離"],
    "Enter battery level":["Pil yüzdesi gir","Akkustand eingeben","Indicar batería","Indiquer la charge","Inserisci carica","Indicar carga","Vul je accuniveau in","Podaj stan baterii","Указать заряд","أدخل نسبة الشحن","배터리 잔량 입력","輸入電量","充電率を入力"],
    "Search places or stations":["Yer veya istasyon ara","Ort oder Ladesäule suchen","Buscar lugar o estación","Lieu ou borne à chercher","Cerca luogo o stazione","Procurar local ou posto","Zoek plaats of laadpunt","Szukaj miejsca lub stacji","Поиск мест и станций","ابحث عن مكان أو محطة","장소 또는 충전소 검색","搜尋地點或充電站","場所や充電所を検索"],
    "Search along route":["Yol üstünde ara","Entlang der Route suchen","Buscar en la ruta","Rechercher sur le trajet","Cerca lungo il percorso","Procurar no percurso","Zoek langs je route","Szukaj na trasie","Поиск по пути","بحث على الطريق","경로 주변 검색","沿途搜尋","経路沿いを検索"],
    "Coffee":["Kahve","Kaffee","Café","Café","Caffè","Café","Koffie","Kawa","Кофе","قهوة","커피","咖啡","コーヒー"],
    "Toilets":["Tuvalet","Toiletten","Aseos","Toilettes","Servizi","WC","Toilet","Toalety","Туалет","دورات مياه","화장실","洗手間","トイレ"],
    "Type to search":["Yazarak ara","Textsuche","Escribir","Au clavier","Digita","Escrever","Typ om te zoeken","Wpisz nazwę","Ввести текст","بحث بالكتابة","직접 입력","輸入搜尋","文字で検索"],
    "Stops":["Duraklar","Stopps","Paradas","Étapes","Tappe","Paragens","Tussenstops","Przystanki","Остановки","التوقفات","경유지","停靠點","経由地"],
    "Move up":["Yukarı taşı","Nach oben","Subir","Monter","Sposta su","Subir","Omhoog","W górę","Выше","لأعلى","위로","上移","上へ"],
    "Move down":["Aşağı taşı","Nach unten","Bajar","Descendre","Sposta giù","Descer","Omlaag","W dół","Ниже","لأسفل","아래로","下移","下へ"],
    "Back to driving":["Sürüşe dön","Zurück zur Fahrt","Volver a conducir","Reprendre le guidage","Torna alla guida","Voltar à condução","Terug naar de rit","Wróć do jazdy","К навигации","العودة للقيادة","주행으로 돌아가기","返回導航","運転に戻る"],
    "Start driving":["Sürüşe başla","Fahrt starten","Iniciar viaje","Démarrer le trajet","Inizia il viaggio","Iniciar viagem","Rit starten","Rozpocznij jazdę","Начать поездку","بدء القيادة","주행 시작","開始行駛","運転を開始"],
    "React":["Tepki ver","Reagieren","Reaccionar","Réagir","Reagisci","Reagir","Reageer","Zareaguj","Оценить","تفاعل","반응하기","回應","リアクション"],
    "Appearance":["Görünüm","Darstellung","Apariencia","Apparence","Aspetto","Aspeto","Weergave","Wygląd","Оформление","المظهر","화면 모드","外觀","外観"],
    "System":["Sistem","Systemeinstellung","Sistema","Système","Sistema","Sistema","Systeem","Systemowy","Системное","النظام","시스템","系統","システム"],
    "Day":["Gündüz","Tag","Día","Jour","Giorno","Dia","Dag","Dzień","День","نهار","주간","白天","昼"],
    "Night":["Gece","Nacht","Noche","Nuit","Notte","Noite","Nacht","Noc","Ночь","ليل","야간","夜間","夜"],
    "Idle fees":["İşgaliye","Blockiergebühren","Cargos por ocupación","Frais d’occupation","Costi di occupazione","Taxas de ocupação","Blokkeertarieven","Opłaty postojowe","Плата за простой","رسوم الانتظار","점유 요금","佔用費","超過料金"],
    "Choose a destination":["Hedef seçin","Wählen Sie ein Ziel","Elige un destino","Choisissez une destination","Scegli una destinazione","Escolha um destino","Kies je bestemming","Wybierz cel","Выберите пункт назначения","اختر وجهة","목적지 선택","選擇目的地","目的地を選択"],
    "Search unavailable. Try again later.":["Arama yapılamadı. Daha sonra tekrar deneyin.","Suche nicht verfügbar. Versuchen Sie es später erneut.","Búsqueda no disponible. Inténtalo más tarde.","Recherche indisponible. Réessayez plus tard.","Ricerca non disponibile. Riprova più tardi.","Pesquisa indisponível. Tente mais tarde.","Zoeken lukt niet. Probeer het later opnieuw.","Wyszukiwanie niedostępne. Spróbuj później.","Поиск недоступен. Повторите позже.","البحث غير متاح. حاول لاحقًا.","지금은 검색할 수 없습니다. 나중에 다시 시도하세요.","目前無法搜尋，請稍後再試。","検索できません。後でもう一度お試しください。"]
  });
  const root = document.documentElement;
  const one = (selector, box = document) => box.querySelector(selector);
  const icon = (id, size = 22) => '<svg aria-hidden="true" width="'+size+'" height="'+size+'"><use href="#ev-'+id+'"/></svg>';
  const brand = '<span class="ev-brand" data-raw dir="ltr">'+icon('bolt',26)+'<b>EVPARK</b></span>';
  const tr = key => hesc(Tf(key));
  const button = (key, body, fn, cls = 'ev-key') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.innerHTML = body || tr(key);
    b.setAttribute('aria-label', Tf(key)); b.onclick = fn;
    return b;
  };
  function add(parent, tag, cls, html = '') {
    const el = document.createElement(tag);
    el.className = cls; el.innerHTML = html; parent.append(el); return el;
  }

  // NOAA fractional-year approximation, UTC. The standard horizon includes
  // refraction and solar radius. The elevation test works in polar regions too.
  function nightAt([lat, lon], date){
    const rad = Math.PI / 180, y = date.getUTCFullYear(), start = Date.UTC(y,0,1);
    const a = 2*Math.PI*(date-start-43200000)/(Date.UTC(y+1,0,1)-start);
    const C = Math.cos, S = Math.sin;
    const eq = 229.18*(.000075+.001868*C(a)-.032077*S(a)-.014615*C(2*a)-.040849*S(2*a));
    const dec = .006918-.399912*C(a)+.070257*S(a)-.006758*C(2*a)+.000907*S(2*a)-.002697*C(3*a)+.00148*S(3*a);
    const hour = (date.getUTCHours()*15+date.getUTCMinutes()/4+eq/4+lon-180)*rad;
    return S(lat*rad)*S(dec)+C(lat*rad)*C(dec)*C(hour) < S(-.833*rad);
  }
  const pref = cmGet('evpark-theme','auto');
  function theme(pos){
    const me = NV && (pos || NEARME || NV.d.me);
    const mode = me ? (nightAt(me,new Date()) ? 'dark' : 'light') : appearance.value;
    if ((root.dataset.theme || 'auto') === mode) return;
    if (mode === 'auto') delete root.dataset.theme; else root.dataset.theme = mode;
    window.dispatchEvent(new Event('ev-theme')); topTint();
  }
  const settings = add(one('#mycar .wrap'),'div','ev-settings card');
  settings.append($('lang'),$('hdr-t'));
  const askLabel = add(settings,'label','ev-ask','<input id="ev-ask-fav" type="checkbox"> <span>Ask to add to favourites on arrival</span>');
  const ask = one('input',askLabel);
  ask.checked=cmGet('evpark-ask-fav',true);
  ask.onchange=()=>{ cmPut('evpark-ask-fav',ask.checked); carState(); };
  const label = add(settings,'label','','Appearance');
  const appearance = add(label,'select','','<option value="auto">System</option><option value="light">Day</option><option value="dark">Night</option>');
  appearance.setAttribute('data-tr','');
  appearance.value = ['dark','light'].includes(pref) ? pref : 'auto';
  appearance.onchange = () => { cmPut('evpark-theme',appearance.value); theme(); };
  theme();
  setInterval(() => { if (NV) theme(); },60000);
  const weather=add(document.body,'dialog','ev-modal ev-deck ev-weather');
  weather.setAttribute('aria-labelledby','ev-wx-title');
  const weatherHead=add(weather,'div','ev-dialog-head','<b id="ev-wx-title">Range weather</b>');
  weatherHead.append(button('Close','×',()=>weather.close()));
  const section=$('wx-cities').closest('section');
  weather.append(section);
  function openWeather(){
    weather.showModal(); weather.scrollTop=0; $('wx-cities').scrollLeft=0;
  }
  const weatherKey=button('Range weather','<span>Range weather</span>'+icon('chev'),openWeather);
  weatherKey.id='ev-weather';
  $('car-card').after(weatherKey);
  const tools = add(settings,'details','','<summary>Your tools</summary>');
  tools.append($('tg-list'));
  for (const [id,name] of Object.entries({locations:'map',trip:'route',community:'chat',pricing:'tools',home:'car'})){
    const a = one('.tabs a[href="#'+id+'"]');
    if (a) one('svg',a).outerHTML = icon(name);
  }
  for (const title of document.querySelectorAll('#mycar h2:first-child,#trip .wrap>h2,#community h2,#pricing .wrap>h2')){
    if (title.parentNode.matches('.wrap')) title.insertAdjacentHTML('afterend',brand);
  }
  function welcome(ov, done){
    const main = one('[data-s="0"]',ov), languages = one('.onb-lw',main);
    // Retain the existing on-device location explanation in settings.
    const privacy=add(settings,'details','ev-privacy','<summary>Location access</summary>');
    privacy.append(one('[data-s="2"] .onb-p',ov));
    main.replaceChildren(languages);
    languages.insertAdjacentHTML('afterbegin',brand);
    add(main,'div','ev-art','<div class="ev-scene" aria-hidden="true"></div>');
    add(main,'div','ev-intro','<h2 id="onb-h">Welcome to Evpark</h2><p>Find nearby chargers, compare prices and plan your route.</p>');
    introSlides=carousel(one('.ev-intro',main));
    // Keep the welcome open when inspecting a station. Leave it on explicit directions.
    window.addEventListener('click',e=>{
      if (!ov.hidden && $('site').open && e.target.closest('#site .si-quick .go-rt,#site .si-quick button.ev-key')) done();
    },true);
    const deck = add(main,'div','ev-deck ev-setup');
    deck.innerHTML = '<button data-go="1">'+icon('car',30)+'<span><b>Your car</b><small id="ev-choice" data-raw></small></span><span class="ev-key">Choose</span></button>'+
      '<button id="ev-location">'+icon('map',30)+'<span><b>Location access</b><small>See the stations nearest to you</small></span><span class="ev-key">Continue</span></button>'+
      '<button class="ev-yellow" id="ev-start"><span>Start</span>'+icon('arrow')+'</button>';
    const explanation=one('.onb-p',privacy).cloneNode(true);
    explanation.className='ev-location-info';
    $('ev-location').after(explanation);
    $('ev-start').onclick = () => { done(); if (nearFrom.ok) meTrack(); };
    const locationKey=$('ev-location').lastChild;
    if (cmGet('evpark-welcome-location',false)){
      locationKey.textContent='✓';
      navigator.permissions?.query({name:'geolocation'}).then(p=>{
        if (p.state==='denied') { cmPut('evpark-welcome-location',null); locationKey.textContent=Tf('Try again'); }
      }).catch(()=>{});
    }
    $('ev-location').onclick = () => {
      const b = $('ev-location'); b.disabled = true;
      const finish = ok => {
        cmPut('evpark-welcome-location',ok);
        b.disabled = false; b.lastChild.textContent = ok ? '✓' : Tf('Try again');
        if (ok && ov.hidden) meTrack();
      };
      if (!navigator.geolocation) return finish(false);
      navigator.geolocation.getCurrentPosition(p => {
        if (!nearAuto.done && !cmGet('evpark-onb',0)) cnt('loc');
        nearAuto.done = 1; nearFrom([p.coords.latitude,p.coords.longitude],{__quiet:1}); finish(true);
      }, () => finish(false), {maximumAge:120000,timeout:10000});
    };
    refresh();
  }

  // The real map, controls and station list retain their original handlers.
  const wrap = one('#locations > section > .wrap');
  const mapBox = one('.mapbox');
  const deck = add(wrap,'div','ev-deck ev-near');
  let size='closed';
  const grip = button('Charging stations','<i></i>',()=>setSheet(size==='min'?'closed':size==='closed'?'half':size==='half'?'full':'closed'),'ev-grip');
  grip.setAttribute('aria-expanded','false');
  deck.append(grip);
  const sheetWindow=add(deck,'div','ev-sheet-window');
  const stack=add(sheetWindow,'div','ev-stack');
  const head=add(stack,'div','ev-sheet-head');
  const peek=add(head,'div','ev-peek');
  const summary = add(peek,'div','ev-summary');
  const nearbySlides=carousel(peek);
  let introSlides, scheduled=false, slideSource;
  function carousel(parent){
    const box=add(parent,'div','ev-carousel');
    box.hidden=true; box.dataset.raw='';
    const rail=add(box,'div','ev-rail'), dots=add(box,'div','ev-dots');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let timer, selected;
    const index=()=>Math.round(Math.abs(rail.scrollLeft)/(rail.clientWidth||1));
    function active(){
      const i=index();
      Array.from(dots.children).forEach((dot,j)=>dot.classList.toggle('on',j===i));
    }
    function schedule(ms=4500){
      clearTimeout(timer);
      if (parent===peek || motion.matches || rail.children.length<2) return;
      timer=setTimeout(()=>{
        if (rail.clientWidth && !document.hidden && !document.querySelector('dialog[open]') &&
            !rail.querySelector(':focus-visible')){
          const i=(index()+1)%rail.children.length;
          rail.scrollTo({left:(root.dir==='rtl'?-1:1)*rail.clientWidth*i,behavior:'smooth'});
        }
        schedule();
      },ms);
    }
    if (parent!==peek){
      motion.addEventListener?.('change',()=>schedule());
      for (const event of ['pointerdown','pointerup','touchend','wheel','keydown']){
        rail.addEventListener(event,()=>schedule(10000),{passive:true});
      }
      rail.onscroll=active;
    }
    function select(kind){
      selected=kind;
      for (const card of rail.children) card.hidden=card.dataset.kind!==kind;
      for (const key of dots.children){
        key.classList.toggle('on',key.dataset.show===kind);
        key.setAttribute('aria-pressed',String(key.dataset.show===kind));
      }
    }
    return cards=>{
      rail.replaceChildren(); dots.replaceChildren();
      box.hidden=!cards.length;
      const tabbed=parent===peek && cards.length>1;
      for (const {kind,label,tab,value,detail,caption,criterion,iconId,i,target} of cards){
        const station=i!=null;
        const card=add(rail,'div','ev-highlight');
        const info=add(card,station?'button':'div','ev-card-info',
          '<strong dir="ltr">'+hesc(value)+(['network','cheapest'].includes(kind)?'<em>/kWh</em>':'')+'</strong>'+
          '<span>'+icon(iconId,16)+hesc(Tf(label))+'</span><b dir="auto">'+hesc(detail)+'</b>'+
          '<small dir="auto">'+hesc(caption)+'</small>'+(criterion?'<small>'+hesc(criterion)+'</small>':''));
        card.dataset.kind=kind;
        if (station){
          card.dataset.station=i;
          info.type='button';
          info.onclick=()=>{ schedule(10000); siteOpen(i); };
          card.append(button('Directions','',()=>{
            schedule(10000);
            if (parent!==peek) $('ev-start').click();
            routeTo({...target});
          },'ev-directions'));
        }
        if (tabbed){
          const title=tab || (kind==='count'?'Charging stations':'Cheapest');
          const key=add(dots,'button','',hesc(Tf(title)));
          key.type='button';
          key.dataset.show=kind;
          key.onclick=()=>select(kind);
        } else if (cards.length>1) add(dots,'i','');
      }
      box.classList.toggle('ev-tabbed',tabbed);
      if (parent===peek) select(cards.some(c=>c.kind===selected)?selected:cards[0]?.kind);
      else { rail.scrollLeft=0; active(); schedule(); }
    };
  }
  // Scan the loaded rows once. Keep prices numeric until their ordering is final.
  function highlights(data,country,me,tar,match){
    let count=0, fast=0, strongest, nearest, cheapest, power, network;
    if (!match && tar?.cur) for (const n of tar.nets) if (n[2]>0 && (!network || n[2]<network[2])) network=n;
    data.s.forEach((x,i)=>{
      if (match && !match(data,x)) return;
      count++;
      const kw=x[2];
      if (kw>=50) fast++;
      if (!(kw>0)) return;
      if (!strongest || kw>strongest.kw) strongest={i,kw};
      if (!me) return;
      const distance=km(me,x);
      if (distance<=25 && (!power || kw>power.kw)) power={i,kw};
      if (kw<50) return;
      if (!nearest || distance<nearest.distance) nearest={i,distance};
      if (distance>15 || !tar?.cur) return;
      const price=prAt(data,x,country,true);
      if (price>0 && (!cheapest || price<cheapest.price)) cheapest={i,price};
    });
    const station=(kind,label,iconId,i,value,criterion,distance)=>{
      const x=data.s[i], op=data.ops[x[4]]||'';
      const detail=x[5]||op||Tf('Charging station');
      const extra=distance || (kind!=='cheapest' && tar?.cur ? prAt(data,x,country) : '');
      const caption=[op!==detail && op,kind!=='power' && x[2]+' kW',extra].filter(Boolean).join(' · ');
      const tab={nearest:'Nearest',cheapest:'Cheapest',power:'Top power'}[kind];
      return {kind,label,tab,iconId,i,value,detail,caption,criterion,target:{la:x[0],lo:x[1],n:detail,c:country}};
    };
    const most=p=>station('power','Most powerful','bolt',p.i,nf(p.kw)+' kW',null,
      p===power?dist(km(me,data.s[p.i])):'');
    const national=[{kind:'count',iconId:'globe',label:'Charging stations',value:nf(count),
      detail:Tf('%s fast chargers',nf(fast)),caption:'≥ 50 kW'}];
    if (strongest) national.push(most(strongest));
    if (network) national.push({kind:'network',iconId:'cheap',label:'Lowest DC network price',
      value:cfmt(network[2],tar),detail:network[0],caption:'DC'});
    const nearby=[];
    if (nearest) nearby.push(station('nearest','Nearest fast charger','target',nearest.i,dist(nearest.distance)));
    if (cheapest) nearby.push(station('cheapest','Cheapest fast charger','cheap',cheapest.i,
      prAt(data,data.s[cheapest.i],country).replace('/kWh',''),Tf('Within 15 km, by list price')));
    if (power) nearby.push(most(power));
    if (match && !nearby.length) nearby.push(national[0]);
    return {national,nearby};
  }
  function scheduleSlides(){
    if (scheduled || NV) return;
    scheduled=true;
    function render(){
      scheduled=false;
      if (drag || frame){ pendingSlides=true; return; }
      if ((RT || NV) && $('onb').hidden) return;
      const data=ST[stShown], tar=tarIn(stShown);
      const source=[data,tar,stShown,lang,dSym(),mi(),stationFilter,...(NEARME||[])];
      if (slideSource?.length===source.length && source.every((x,i)=>x===slideSource[i])) return;
      slideSource=source;
      const {national,nearby}=data?.s?.length?highlights(data,stShown,NEARME,tar,stationFilter?.matches):{national:[],nearby:[]};
      arrange();
      introSlides?.(national);
      nearbySlides(NEARME?nearby:national);
    }
    if (window.requestIdleCallback) window.requestIdleCallback(render,{timeout:1600});
    else requestAnimationFrame(()=>setTimeout(render,0));
  }
  const searchField='<span class="ev-well">'+icon('find')+'<span>Search places or stations</span></span>';
  const search=button('Search places or stations',brand+searchField,()=>openSearch(),'ev-search ev-key');
  const sheetSearch=button('Search places or stations',searchField,()=>openSearch(),'ev-sheet-search ev-key');
  head.append(sheetSearch);
  const shortcuts=add(wrap,'div','ev-place-pills');
  const mapFilters=TERCIH && prefBar('map');
  const planBox = $('rt');
  wrap.prepend(search,mapBox,planBox);
  const stations=$('st-list'), locate=one('.st-bar',wrap);
  const sort=add(head,'div','ev-sort');
  const list=add(stack,'div','ev-list');
  if (TERCIH) list.append(prefBar('list'));
  list.append(stations);
  sheetSearch.before(locate);
  // Keep the original list nodes, indices and delegated station actions.
  let order='nearest';
  for (const [id,label] of [['nearest','Nearest'],['cheapest','Cheapest'],['power','Top power']]){
    const key=button(label,label,()=>{
      order=id;
      arrange();
      list.scrollTop=0;
    },'');
    key.dataset.sort=id;
    sort.append(key);
  }
  const stationUpdates=new MutationObserver(arrange);
  function arrange(){
    if (drag || frame){ pendingRows=true; return; }
    pendingRows=false;
    stationUpdates.disconnect();
    const rows=[...stations.querySelectorAll('.st-row')];
    const country=nearFrom.country || stShown, data=ST[country];
    const hasRows=!stations.hidden && rows.length>0;
    deck.classList.toggle('ev-local',hasRows);
    if (hasRows && locate.parentNode!==list) stations.after(locate);
    else if (!hasRows && locate.parentNode!==head) sheetSearch.before(locate);
    for (const key of sort.children) key.setAttribute('aria-pressed',String(key.dataset.sort===order));
    if (hasRows && data && NEARME){
      const ranked=rows.map(row=>{
        const x=data.s[row.dataset.i], distance=km(NEARME,x);
        const price=prAt(data,x,country);
        const kw=one('.kw-c',row);
        const amount=one('small',kw) || add(kw,'small','');
        amount.dataset.raw='';
        amount.textContent=price || '—';
        one('.kw-c+span small',row).textContent=[data.ops[x[4]],dist(distance)].filter(Boolean).join(' · ');
        one('.go-rt',row).textContent=Tf('Directions');
        const score=order==='power'?-(x[2]||0):order==='cheapest'?(prAt(data,x,country,true)||Infinity):distance;
        return {row,score,distance};
      });
      ranked.sort((a,b)=>a.score-b.score || a.distance-b.distance);
      if (ranked.some(({row},i)=>row!==rows[i])) stations.append(...ranked.map(r=>r.row));
    }
    stationUpdates.observe(stations,{childList:true,attributes:true,attributeFilter:['hidden']});
    measureSheet();
  }

  const discover=add(list,'div','ev-discover','<h3>Discover</h3>');
  const detailHead=add(deck,'div','ev-section-head');
  const backKey=button('Back',icon('chev',20)+'<span>Back</span>',closeDetail,'ev-key ev-section-back');
  detailHead.append(backKey);
  const title=add(detailHead,'h3','');
  const sectionBody=add(deck,'div','ev-list ev-section-body');
  const storage=add(deck,'div','ev-storage');
  storage.hidden=true;
  const cheap=one('.today',wrap), guide=one('.mc-go[href="#weather"]',wrap);
  const sights=$('sights'), sightsHome=sights.parentNode;
  storage.append($('st-meta'),...Array.from(wrap.children).filter(el=>![deck,search,shortcuts,mapBox,planBox].includes(el)));
  const guideBack=button('Back',icon('chev',20)+'<span>Back</span>',()=>{location.hash='#locations';},'ev-key ev-section-back');
  $('cguide').before(guideBack);
  const filterNodes=[$('loc-filters'),$('locs')];
  if (TERCIH){
    const prefs=prefBar('filters');
    storage.append(prefs); filterNodes.unshift(prefs);
  }
  const groups=[
    ['area','Country and city','globe',[$('st-meta'),$('loc-cities'),$('loc-far')]],
    ['layers','Show on the map','map',[$('map-lay'),$('cam-rep'),$('cam-rep-msg')]],
    ['filters','Filters','tools',filterNodes],
    ['dc','Fast charger','bolt',[$('loc-filters'),$('locs')]],
    ['card','Card payment','receipt',[$('loc-filters'),$('locs')]],
    ['nearby','Nearby','target',[$('locs-h'),$('loc-far'),$('locs')]],
    ['food','Food','food'],['sights','Sights','flag',[sights]],
    ['stay','Hotels','house'],['walk','Walking times','clock'],
    ['cheap','Cheapest right now','cheap',[cheap]],
    ['guide','City guide','route'],
    ['sources','Data sources','find',[$('st-meta'),$('loc-src')]],
    ['legend','Map legend','map',[$('st-key')]]
  ];
  let detail, returnTop;
  for (const [id,label,symbol,nodes] of groups){
    const key=button(label,icon(symbol)+'<span>'+label+'</span>'+icon('chev',18),()=>{
      if (id==='guide'){ guide.click(); return; }
      if (id==='sights') one('[data-c="sights"]',$('g-cats')).click();
      if (frame) rest('full');
      detail=key;
      returnTop=list.scrollTop;
      deck.dataset.section=id;
      title.textContent=label;
      sectionBody.append(...(nodes||[]));
      if (id==='area'){
        const region=RCODE[stShown] || stShown.toUpperCase();
        if (region){
          const name=add(sectionBody,'h3','');
          name.dataset.raw='';
          name.textContent=region;
          if (Intl.DisplayNames && /^[A-Z]{2}$/.test(region))
            name.textContent=new Intl.DisplayNames([lang],{type:'region'}).of(region);
          sectionBody.prepend(name);
        }
      }
      if (id==='sources') add(sectionBody,'p','note','Places: OpenStreetMap. Stories and pictures: Wikipedia. Updated every week.');
      if (id==='stay' || id==='walk' || id==='food') walkRows(id);
      if (id==='card' || id==='dc'){
        const option=one('[data-f="'+id+'"]',$('loc-filters'));
        if (option.hidden || $('loc-filters').hidden) storage.append($('loc-filters'),$('locs'));
      }
      if (![...sectionBody.children].some(el=>!el.hidden && el.offsetHeight)) add(sectionBody,'p','lead','No data for this area.');
      sectionBody.scrollTop=0;
      backKey.focus({preventScroll:true});
    },'ev-key');
    key.dataset.explore=id;
    discover.append(key);
  }
  function walkRows(id){
    for (const site of RP?.sites||[]){
      if (!placeMatches(site)) continue;
      const places=site.near.filter(v=>id==='walk' || v.k===id);
      if (!places.length) continue;
      const group=add(sectionBody,'article','card','<h3 data-raw>'+hesc(site.n)+'</h3>');
      const items=add(group,'ul','rnear');
      for (const v of places) add(items,'li','','<span>'+hesc(NK[v.k])+'</span><b data-raw>'+hesc(v.n)+'</b><small>'+v.m+' min</small>');
      const link=add(group,'a','btn go-rt','Directions');
      link.href='https://www.google.com/maps/dir/?api=1&destination='+site.la+','+site.lo;
      Object.assign(link.dataset,{la:site.la,lo:site.lo,n:site.n});
    }
  }
  function closeDetail(){
    if (!detail) return;
    for (const node of [...sectionBody.children]){
      if (node===sights) sightsHome.insertBefore(sights,$('g-list'));
      else if (node.id || node===cheap) storage.append(node);
      else node.remove();
    }
    delete deck.dataset.section;
    list.scrollTop=returnTop;
    detail.focus({preventScroll:true});
    detail=null;
    measureSheet();
  }
  // The sheet stays as tall as the usable viewport. Its resting positions
  // depend on real translated content, including safe areas and wrapped rows.
  const scroller=()=>detail?sectionBody:list;
  // closed: car, nearest station. min: the car row only, the rest of the screen is map.
  const snapY={full:0,half:0,closed:0,min:0};
  const low=()=>size==='closed'||size==='min';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const translate=(el,dy)=>{ el.style.transform='translate3d(0,'+dy+'px,0)'; };
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  let sheetY=0, safeTop=0, peekHeight=0, listY=0, maxScroll=0, drag, frame=0, wheelEnd=0;
  let scrollDirty=false, pendingLayout=false, pendingSlides=false;
  let paintLabels, pendingPaint=false, pendingRows=false, mapPadding=0;
  deck.dataset.size=size;

  function measureSheet(){
    if (drag || frame){ pendingLayout=true; return; }
    pendingLayout=false;
    const height=deck.clientHeight;
    if (!height || detail) return;
    const local=deck.classList.contains('ev-local');
    const rows=[...stations.querySelectorAll('.st-row')];
    for (const row of rows) if (row.hidden) row.hidden=false;
    safeTop=grip.offsetTop;
    peekHeight=peek.offsetHeight;
    const closed=44+peekHeight+(local?0:locate.offsetHeight+8);
    const headerHeight=44+head.offsetHeight;
    // Measure the entire scroll range even when the closed list is clipped.
    const top=list.getBoundingClientRect().top-list.scrollTop;
    const content=discover.getBoundingClientRect().bottom-top;
    maxScroll=Math.max(0,Math.round(content+16-(height-safeTop-headerHeight)));
    const available=Math.min(innerHeight*.62,height-safeTop-144);
    const items=local?rows:[...discover.querySelectorAll('button')];
    let half=headerHeight, count=0;
    for (const item of items){
      const next=Math.ceil(headerHeight+item.getBoundingClientRect().bottom-top+8);
      if (count && next>available && half>=closed+48) break;
      half=next;
      count++;
    }
    snapY.closed=Math.max(0,height-closed);
    const min=Math.min(closed,44+summary.offsetHeight+8);
    snapY.min=Math.max(0,height-min);
    snapY.half=clamp(height-half,0,Math.max(0,snapY.closed-1));
    sheetY=snapY[size];
    if (size==='half' && local) rows.slice(count).forEach(row=>row.hidden=true);
    drawSheet();
    // Leave the map rendered down to the lowest stop, even behind the
    // preview. Pulling it down never exposes an empty strip or resizes GL.
    const inset=Math.max(0,min-12)+'px';
    const changed=mapBox.style.getPropertyValue('--sheet-inset')!==inset;
    if (changed) mapBox.style.setProperty('--sheet-inset',inset);
    const cover=size==='full'?0:snapY.min-sheetY;
    mapBox.style.setProperty('--sheet-cover',cover+'px');
    if (changed && !NV && !RT) MAP?.resize();
    // Centre on the exposed map. Restore the home camera before route fitting.
    const bottom=cover?Math.max(0,cover+12-safeTop):0;
    if (MAP && !NV && bottom!==mapPadding){
      mapPadding=bottom;
      pendingPaint=false; // MapLibre will redraw labels on idle.
      MAP.setPadding({bottom});
    }
  }
  const sheetLayout=new ResizeObserver(measureSheet);
  for (const el of [deck,peek,head,stations,discover]) sheetLayout.observe(el);

  // MapLibre reuses this canvas for routes and driving. Only the home map
  // consumes these offsets. The controls never reflow at a sheet stop.
  function drawMapControls(closed){
    const room=sheetY-safeTop;
    const offset=sheetY-snapY.min;
    const fade=clamp((room-68)/40,0,1);
    mapBox.style.setProperty('--controls-y',offset+'px');
    mapBox.style.setProperty('--controls-opacity',fade);
    mapBox.style.setProperty('--controls-visibility',fade?'inherit':'hidden');
    const pills=clamp((room-180)/64,0,1);
    // The map keys start 56px above the sheet. Leave 12px between the two 44px rows.
    translate(shortcuts,sheetY-112);
    shortcuts.style.opacity=pills;
    shortcuts.style.visibility=pills?'':'hidden';
    // The search in the sheet takes over as the map search leaves the viewport.
    translate(search,(closed-1)*(safeTop+80));
  }
  function drawSheet(){
    if (scrollDirty){
      scroller().scrollTop=listY;
      scrollDirty=false;
    }
    if (deck.dataset.motion==='scroll' && size==='full') return;
    const closed=clamp((sheetY-snapY.half)/Math.max(1,snapY.closed-snapY.half),0,1);
    const inset=Math.max(0,safeTop-sheetY);
    translate(deck,sheetY);
    translate(grip,inset-safeTop);
    drawMapControls(closed);
    if (detail){
      translate(detailHead,inset-safeTop);
      translate(sectionBody,inset-safeTop);
      return;
    }
    // One continuous strip. The preview sits immediately above the search
    // and list and rolls out through the clip below the handle.
    translate(sheetWindow,inset);
    translate(stack,peekHeight*closed);
    // Below the closed stop only the car row stays: fade out what would peek above the tabs.
    const under=snapY.min>snapY.closed?clamp((sheetY-snapY.closed)/(snapY.min-snapY.closed),0,1):0;
    for (const el of peek.children) if (el!==summary){
      el.style.opacity=under?1-under:'';
      el.style.visibility=under===1?'hidden':'';
    }
  }

  function rest(next){
    cancelAnimationFrame(frame);
    frame=0; drag=null; scrollDirty=false;
    if (next==='full' && size==='full' && deck.dataset.motion==='scroll'){
      delete deck.dataset.motion;
      return flushSheetUpdates();
    }
    if (next!==size) pendingPaint=true;
    if (next!=='full'){
      closeDetail();
      list.scrollTop=0;
    }
    size=next;
    deck.dataset.size=next==='min'?'closed':next;
    delete deck.dataset.motion;
    const full=size==='full', closed=low();
    grip.setAttribute('aria-expanded',String(!closed));
    grip.setAttribute('aria-label',Tf(full?'Map':'Charging stations'));
    mapBox.inert=full;
    search.hidden=!closed;
    search.classList.toggle('ev-search',closed);
    sheetSearch.classList.toggle('ev-search',!closed);
    measureSheet();
    if (detail) { sheetY=0; drawSheet(); }
    flushSheetUpdates();
  }
  function flushSheetUpdates(){
    if (pendingRows) arrange();
    else if (pendingLayout) measureSheet();
    if (pendingSlides){ pendingSlides=false; scheduleSlides(); }
    if (pendingPaint && size!=='full'){ pendingPaint=false; paintLabels?.(); }
  }
  function prepareSheet(){
    cancelAnimationFrame(frame);
    frame=0;
    deck.dataset.motion='drag';
    search.classList.add('ev-search');
    search.hidden=false;
    for (const row of stations.querySelectorAll('.st-row[hidden]')) row.hidden=false;
  }
  function nearest(projected){
    return Object.keys(snapY).reduce((a,b)=>
      Math.abs(projected-snapY[a])<Math.abs(projected-snapY[b])?a:b);
  }
  function settle(next,v=0){
    const end=snapY[next];
    if (reduced.matches || Math.abs(sheetY-end)<.5) return rest(next);
    deck.dataset.motion='spring';
    // Exact critically damped solution, with finger velocity in px/ms.
    const start=performance.now(), offset=sheetY-end, k=.019;
    function tick(now){
      const t=Math.max(0,now-start);
      sheetY=clamp(end+(offset+(v+k*offset)*t)*Math.exp(-k*t),0,snapY.min);
      if (Math.abs(sheetY-end)<.35 || t>600) return rest(next);
      drawSheet();
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  function setSheet(next){
    if (detail) closeDetail();
    if (!deck.clientHeight || reduced.matches) return rest(next);
    prepareSheet();
    settle(next);
  }
  function coast(v){
    deck.dataset.motion='scroll';
    let last=performance.now();
    function tick(now){
      const decay=Math.exp(-Math.max(0,now-last)/280);
      last=now;
      listY=clamp(listY-v*280*(1-decay),0,maxScroll);
      scroller().scrollTop=listY;
      v*=decay;
      if (!listY || listY===maxScroll || Math.abs(v)<.02) return rest('full');
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  // One vertical gesture owns both surfaces. Never ask WebKit to hand a
  // native pan back midway through a touch sequence.
  let blockClick=false;
  function begin(id,p,target,time){
    if (drag) return;
    blockClick=false;
    if (target.closest('input,select,textarea')) return;
    // Read the resting scroll offset once. No geometry reads on move or spring frames.
    const box=scroller(), header=!box.contains(target);
    // A tap in the header still activates its button while the list coasts.
    if (header && deck.dataset.motion==='scroll'){
      cancelAnimationFrame(frame);
      frame=0;
      delete deck.dataset.motion;
    }
    const interrupted=!!frame;
    listY=Math.max(0,box.scrollTop);
    if (size==='full' || interrupted) maxScroll=Math.max(0,box.scrollHeight-box.clientHeight);
    if (interrupted){
      cancelAnimationFrame(frame);
      frame=0;
      if (deck.dataset.motion==='spring') deck.dataset.motion='drag';
    }
    drag={id,x:p.clientX,y:p.clientY,time,velocity:0,interrupted,
      header:header && (!sheetY || listY>0),moved:false};
  }
  function move(id,p,time){
    if (drag?.id!==id) return;
    const dy=p.clientY-drag.y;
    if (!drag.moved){
      if (Math.abs(dy)<4 || Math.abs(dy)<Math.abs(p.clientX-drag.x)) return;
      if (!drag.interrupted && size==='full') deck.dataset.motion='scroll';
      drag.moved=blockClick=true;
    }
    const dt=Math.max(1,time-drag.time);
    const speed=clamp(dy/dt,-4,4);
    drag.velocity=dt>80?speed:drag.velocity+(speed-drag.velocity)*(1-Math.exp(-dt/24));
    drag.time=time; drag.y=p.clientY;
    // A pull from anywhere in the fixed header bypasses the list offset.
    // A body drag consumes that offset before moving the sheet.
    const old=listY, previous=sheetY;
    if (drag.header) sheetY=clamp(sheetY+dy,0,snapY.min);
    else {
      const delta=sheetY+dy;
      sheetY=clamp(delta,0,snapY.min);
      if (delta<0) listY=Math.min(maxScroll,listY-delta);
      else if (listY>0){
        sheetY=Math.max(0,delta-listY);
        listY=Math.max(0,listY-delta);
      }
    }
    if (previous!==sheetY && deck.dataset.motion!=='drag') prepareSheet();
    if (listY!==old) scrollDirty=true;
    if (!frame && (scrollDirty || previous!==sheetY)) frame=requestAnimationFrame(()=>{
      frame=0;
      drawSheet();
    });
  }
  function release(id,time,cancelled=false){
    if (drag?.id!==id) return;
    const {moved,interrupted,header,velocity,time:last}=drag;
    drag=null;
    if (!moved && !interrupted) return flushSheetUpdates();
    blockClick=true;
    cancelAnimationFrame(frame);
    frame=0;
    drawSheet();
    const v=cancelled?0:velocity*clamp((90-(time-last))/60,0,1);
    if (!sheetY){
      if (!header && listY>0 && !reduced.matches && Math.abs(v)>.06){
        if (deck.dataset.motion!=='scroll') rest('full');
        return coast(v);
      }
      return rest('full');
    }
    let projected=sheetY+v*150;
    if (size==='full' && sheetY<snapY.half) projected=Math.min(projected,snapY.half);
    settle(nearest(projected),v);
  }
  deck.addEventListener('click',e=>{
    if (!blockClick || !e.detail) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    blockClick=false;
  },true);
  // WebKit may cancel a button's pointer stream when a native pan starts.
  // Own touch moves in capture phase, leaving an unmoved tap to the button.
  const touchEvents='ontouchstart' in window || !window.PointerEvent;
  if (window.PointerEvent){
    deck.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button || (touchEvents && e.pointerType==='touch')) return;
      begin(e.pointerId,e,e.target,e.timeStamp);
      // Capture on the original control so a tap still reaches it and a
      // child losing implicit touch capture cannot end the drag prematurely.
      if (drag?.id===e.pointerId && !e.target.hasPointerCapture(e.pointerId)) e.target.setPointerCapture(e.pointerId);
    });
    deck.addEventListener('pointermove',e=>move(e.pointerId,e,e.timeStamp));
    deck.addEventListener('pointerup',e=>{
      if (drag?.id===e.pointerId && drag.moved && e.clientY!==drag.y) move(e.pointerId,e,e.timeStamp);
      release(e.pointerId,e.timeStamp);
    });
    for (const event of ['pointercancel','lostpointercapture']){
      deck.addEventListener(event,e=>release(e.pointerId,e.timeStamp,true));
    }
  }
  if (touchEvents){
    deck.addEventListener('touchstart',e=>{
      if (e.touches.length===1) begin('touch',e.touches[0],e.target,e.timeStamp);
      else release('touch',e.timeStamp,true);
    },{capture:true,passive:true});
    deck.addEventListener('touchmove',e=>{
      if (drag?.id!=='touch' || e.touches.length!==1) return;
      move('touch',e.touches[0],e.timeStamp);
      if (drag.moved && e.cancelable) e.preventDefault();
    },{capture:true,passive:false});
    deck.addEventListener('touchend',e=>{
      const t=e.changedTouches[0];
      if (drag?.id==='touch' && drag.moved && t && t.clientY!==drag.y) move('touch',t,e.timeStamp);
      release('touch',e.timeStamp);
    },true);
    deck.addEventListener('touchcancel',e=>release('touch',e.timeStamp,true),true);
  }
  window.addEventListener('blur',()=>{ if (drag) release(drag.id,0,true); });
  $('st-near').addEventListener('click',e=>{ if (e.isTrusted) setSheet('full'); });
  deck.addEventListener('wheel',e=>{
    if (!e.deltaY || e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
    const now=performance.now(), locked=now<wheelEnd;
    if (!locked && size==='full' && (e.deltaY>0 || scroller().scrollTop>0)) return;
    e.preventDefault();
    wheelEnd=now+160;
    if (!locked && !drag) setSheet(e.deltaY>0?(size==='min'?'closed':'full'):size==='full'?'half':size==='closed'||size==='min'?'min':'closed');
  },{passive:false});
  arrange();
  const battery = add(document.body,'dialog','ev-modal ev-deck');
  battery.setAttribute('aria-labelledby','ev-level-title');
  battery.innerHTML = '<form method="dialog"><div class="ev-dialog-head"><label for="ev-level" id="ev-level-title">Battery level</label><button type="button" class="ev-key" aria-label="Close">×</button></div>'+
    '<small data-raw></small><input id="ev-level" type="number" inputmode="numeric" required min="0" max="100">'+
    '<input id="ev-slide" type="range" min="0" max="100" aria-labelledby="ev-level-title"><output data-raw for="ev-level ev-slide"></output><button class="ev-yellow">Save</button></form>';
  const slide=$('ev-slide');
  function fullRange(){
    return myCar?.[2] ? dv(myCar[2]*(wx.live ? factor(wx.t) : 1)) : null;
  }
  function fullLabel(){
    return wx.live && fullRange()!=null ? Tf('About %s today on a full charge',Math.round(fullRange())+' '+dU()) : '';
  }
  function preview(){
    const ok=level.validity.valid && level.value!=='';
    if (ok) slide.value=level.value;
    one('output',battery).textContent=ok && fullRange()!=null ? Math.round(fullRange()*level.value/100)+' '+dU() : '';
  }
  slide.oninput=()=>{level.value=slide.value; preview();};
  const level = $('ev-level'), initial = cmGet('evpark-level', null);
  level.oninput=preview;
  let entered = initial != null;
  $('car-start').min = 0;
  if (entered) $('car-start').value = initial;
  $('car-start').oninput = () => { entered = true; cmPut('evpark-level',+$('car-start').value); refresh(); };
  one('button',battery).onclick = () => battery.close();
  one('form',battery).onsubmit = () => {
    $('car-start').value=level.value;
    $('car-start').dispatchEvent(new Event('input'));
    if (NV){
      NV.level=+level.value;
      delete NV.assumed;
      showAssumption(NV);
      remainingPlan(NV);
      driveLevel(NV);
      return;
    }
    rtAgain();
  };
  function changeLevel(){
    // Reuse the actual car selectors so a first-time driver can stay on this trip.
    const choose=!myCar && (NV || RT);
    if (choose){
      const fields=['car-make','car-model','car-year'].map(id=>$(id).closest('.field'));
      one('.ev-dialog-head',battery).after(...fields);
      battery.addEventListener('close',()=>{
        $('car-spec').before(...fields);
        if (NV) remainingPlan(NV);
        else rtAgain();
      },{once:true});
    }
    level.value = entered ? (NV ? Math.round(NV.level) : $('car-start').value) : '';
    slide.value = level.value || $('car-start').value;
    level.placeholder = choose ? '%' : '';
    one('small',battery).textContent=myCar ? [$('hw-car').textContent,fullLabel()].filter(Boolean).join(' · ') : '';
    preview(); battery.showModal();
    if (choose) $('car-make').focus();
    else { level.focus(); level.select(); }
  }
  function chooseCar(){
    location.hash = '#home';
    if ($('car-card').hidden) $('car-open').click();
  }
  const formLevel=button('Enter charge','',changeLevel);
  formLevel.id='ev-form-level';
  formLevel.dataset.raw='';
  const startField=$('car-start').closest('.field');
  startField.before(formLevel);
  startField.hidden=true;
  const profile = add($('mc-car'),'div','ev-profile card');
  $('fmc').before(profile);
  const parking = document.createElement('details');
  $('fmc').before(parking); add(parking,'summary','','Find my car'); parking.append($('fmc'));
  parking.setAttribute('data-tool','findcar'); toolsApply();
  const profileLoc = button('Location access',icon('map')+'<span>Location access</span>',()=>{ location.hash='#locations'; setSheet('full'); $('st-near').click(); });
  parking.before(profileLoc);
  const carOpen=$('car-open');
  const carTitle=one('.code',carOpen);
  carTitle.className='ev-kicker';
  carTitle.insertAdjacentHTML('afterbegin',icon('slashes',14));
  const specs=add(one('.pl-car',carOpen),'small','ev-spec');
  specs.dataset.raw='';
  const change=add(carOpen,'span','ev-key',icon('car')+'<span>Change car</span>');
  function rangeView(){
    const value = +$('car-start').value, show = fullRange()!=null && entered;
    const arc = '<svg class="ev-arc" aria-hidden="true" viewBox="0 0 80 80" fill="none">'+['100 100',(entered ? value : 0)+' 101'].map((dash,i)=>
      '<circle cx="40" cy="40" r="35" transform="rotate(-90 40 40)" pathLength="100" stroke="var(--'+(i?'brass':'line')+')" stroke-width="6" stroke-dasharray="'+dash+'"/>').join('')+'</svg>';
    const dial = () => button('Enter battery level',arc+(entered ? pct(value)+icon('edit',16) : icon('battery',38)),changeLevel,'ev-dial ev-cell');
    const car = myCar ? $('hw-car').textContent : Tf('Choose your car');
    if ($('ev-choice')) $('ev-choice').textContent = car;
    const range = show ? Math.round(fullRange()*value/100) : null;
    const formText=show?Tf('Charge %s · estimated range %s',pct(value),range+'\u00a0'+dU()):
      entered?Tf('Charge %s',pct(value)):Tf('Enter charge');
    formLevel.innerHTML=icon('battery')+'<span>'+hesc(formText)+'</span>'+icon('edit',18);
    formLevel.setAttribute('aria-label',formText);
    const name = button('Change car','<b>'+hesc(myCar ? car.split(' ').slice(0,2).join(' ') : Tf('Your car'))+'</b><small>'+hesc(myCar ? car.split(' ').slice(2).join(' ') || nf(myCar[1])+' kWh' : car)+'</small>',chooseCar,'ev-name');
    name.dataset.raw = '';
    const km = '<small>'+icon('slashes',14)+tr('Estimated range')+'</small><strong>' + range+' <em>'+dU()+'</em></strong>';
    summary.replaceChildren(dial(),name, show ? button('Estimated range',km,changeLevel,'ev-range') : button('Enter battery level','',changeLevel,'ev-yellow'));
    profile.hidden = !myCar;
    specs.textContent = myCar ? [myCar[1] && nf(myCar[1])+' kWh',myCar[2] && (myCar[3].toUpperCase()+' '+Math.round(dv(myCar.rated || myCar[2]))+' '+dU())].filter(Boolean).join(' · ') : '';
    one('span',change).textContent=Tf(myCar ? 'Change car' : 'Choose your car');
    if (myCar){
      profile.innerHTML = '<div class="ev-kicker">'+icon('slashes',14)+tr('Estimated range')+'</div>'+
        '<div class="ev-range">'+(show ? '<strong>'+range+' <em>'+dU()+'</em></strong>' : '')+'</div>';
      profile.append(dial());
      if (fullLabel()) add(profile,'small','ev-full',hesc(fullLabel())).dataset.raw='';
      profile.append(button('Enter battery level',icon('edit')+tr('Enter battery level'),changeLevel,'ev-yellow'));
    }
  }
  // Repaint only OpenFreeMap's original layers. Route, camera and live
  // availability layers keep their own colours when the theme changes.
  function palette(m, ids){
    function paint(){
      const dark=root.dataset.theme ? root.dataset.theme==='dark' : NIGHTMQ?.matches;
      const land=dark?'#020304':'#cbd0d5', water=dark?'#071926':'#93afc2';
      const halo=dark?'#08090a':'#eef1f4';
      for (const id of new Set(ids)){
        const layer=m.getLayer(id);
        if (!layer) continue;
        const key=(id+' '+(layer.sourceLayer||'')).toLowerCase();
        const wet=/water|river|ocean/.test(key);
        const set=(prop,value)=>m.setPaintProperty(id,prop,value);
        switch (layer.type){
          case 'background': set('background-color',land); break;
          case 'raster': set('raster-opacity',0); break;
          case 'fill-extrusion':
            m.setLayoutProperty(id,'visibility','visible');
            set('fill-extrusion-color',dark?'#1b1c1e':'#b7bcc2');
            set('fill-extrusion-opacity',.94);
            break;
          case 'fill':
            if (m.getPaintProperty(id,'fill-pattern')) { set('fill-opacity',0); break; }
            set('fill-color',wet?water:/building/.test(key)?(dark?'#141517':'#aeb5bd'):
              /park|forest|grass|wood|garden/.test(key)?(dark?'#060e09':'#b9c8bc'):land);
            if (m.getPaintProperty(id,'fill-outline-color')) set('fill-outline-color',land);
            break;
          case 'line': {
            const road=/transportation|highway|road|motorway|street|primary|bridge/.test(key);
            set('line-color',wet?water:/cas(e|ing)|outline/.test(key)?(dark?'#111214':'#717880'):
              road?(dark?'#77787b':'#f1f3f5'):(dark?'#383a3e':'#9ba2aa'));
            break;
          }
          case 'symbol':
            const place = layer.sourceLayer==='poi' && /^poi_r(1|7|20)$/.test(id);
            if (!place && /poi|shield|aeroway|transportation_name.*ref/.test(key)){
              m.setLayoutProperty(id,'visibility','none');
            } else {
              set('text-color',dark?'#e6e8eb':'#2c343b');
              set('text-halo-color',halo); set('text-halo-width',1.3);
              set('icon-opacity',place ? .9 : 0);
            }
            break;
        }
      }
    }
    paint();
    window.addEventListener('ev-theme',paint);
    NIGHTMQ?.addEventListener?.('change',paint);
  }
  function tabs(view){
    const active = RT && view==='locations' ? 'trip' : view;
    for (const a of document.querySelectorAll('.tabs a')){
      const current=a.hash==='#'+active || (a.dataset.v||'').split(' ').includes(active);
      a.classList.toggle('on',current);
      if (current) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    }
  }
  function collapseCredits(){
    const attr=one('.maplibregl-ctrl-attrib',mapBox);
    if (!attr) return;
    attr.classList.remove('maplibregl-compact-show');
    attr.open=false;
  }
  function credits(m){
    m.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:placeCredits()}), 'bottom-left');
    const attr=one('.maplibregl-ctrl-attrib',mapBox);
    attr.dataset.raw='';
    // MapLibre initially expands compact credits as soon as the first
    // tile source supplies its licence. Leave subsequent toggles to MapLibre.
    const initial=new MutationObserver(()=>{
      if (!attr.classList.contains('maplibregl-compact')) return;
      initial.disconnect(); collapseCredits();
    });
    initial.observe(attr,{attributes:true,attributeFilter:['class']});
    if (attr.classList.contains('maplibregl-compact')){ initial.disconnect(); collapseCredits(); }
  }
  function mapMode(){
    collapseCredits();
    if (MAP) layApply();
    if ($('locations').classList.contains('on')) tabs('locations');
  }
  one('.tabs a[href="#locations"]').addEventListener('click',()=>{ if (RT) rtClear(); });
  function labelCandidates(hits,data,country){
    const candidates=[];
    for (const {properties:{i}} of hits){
      const x=data.s[i];
      if (!x) continue;
      const price=prAt(data,x,country);
      if (price || x[2]) candidates.push({i,x,price});
    }
    return candidates.sort((a,b)=>Number(!!b.price)-Number(!!a.price) || (b.x[2]||0)-(a.x[2]||0));
  }
  function map(m){
    mapMode();
    // A fresh gesture restarts the full delay. GPS camera moves have no original event.
    for (const event of ['movestart','move','moveend','touchstart','touchend','touchcancel']){
      m.on(event,e=>{
        if (!NV || !e.originalEvent) return;
        if (event==='movestart'){
          NV.follow=false;
          $('nav-c').hidden=false;
        }
        if (!NV.follow) scheduleCenter(NV);
      });
    }
    const pins = [];
    function paint(){
      if (frame || drag || size==='full'){ pendingPaint=true; return; }
      pins.splice(0).forEach(p => p.remove());
      const data = ST[stShown];
      if (!data || NV || RT || !LAY.st || m.getZoom()<CITY_ZOOM || !m.getLayer('st-pt')) return;
      const controls=[...mapBox.querySelectorAll('.maplibregl-ctrl,button:not(.ev-tag)'),search,...shortcuts.children,deck]
        .map(el=>el.getBoundingClientRect()).filter(r=>r.width && r.height);
      const bounds=mapBox.getBoundingClientRect();
      const taken = [];
      const hits = m.queryRenderedFeatures({layers:['st-pt']});
      for (const {i,x,price} of labelCandidates(hits,data,stShown)){
        const ll = [x[1],x[0]], p = m.project(ll);
        if (p.x < 56 || p.x > mapBox.clientWidth-78 || p.y < 113 || p.y > mapBox.clientHeight-16 ||
          taken.some(a => Math.abs(a.x-p.x)<108 && Math.abs(a.y-p.y)<54)) continue;
        const el = button('Charging station',price ? hesc(price.replace('/kWh',''))+'<small>/kWh</small>' : icon('bolt',14)+x[2]+' kW',
          e => { e.stopPropagation(); siteOpen(i); },'ev-tag');
        el.dataset.raw = ''; el.dir = 'ltr';
        const pin=new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-10]}).setLngLat(ll).addTo(m);
        const {width,height}=el.getBoundingClientRect();
        const left=bounds.left+p.x-width/2, top=bounds.top+p.y-10-height;
        const rect={left,top,right:left+width,bottom:top+height+12};
        if (left<bounds.left || rect.right>bounds.right || controls.some(b=>
            left<b.right+4 && rect.right>b.left-4 && top<b.bottom+4 && rect.bottom>b.top-4)){
          pin.remove(); continue;
        }
        taken.push(p); controls.push(rect); pins.push(pin);
        if (pins.length >= 14) break;
      }
    }
    // Without a station file there is no station layer click handler.
    m.on('click',e=>{ if (!m.getLayer('st-pt')) tapWay(e); });
    paintLabels=paint;
    m.on('idle',paint);
    if (size==='half') measureSheet();
    m.on('idle',wayLabels);
    document.fonts.ready.then(paint);
    m.on('moveend',()=>fastPins(RT));
    m.on('movestart',()=>pins.splice(0).forEach(p => p.remove()));
    if (NV) {
      m.resize(); if (NV.r) { navDraw(); drawWays(NV); } pinStops(NV.stops);
      if (NV.last) navFix(NV.last.g,true);
    }
    else if (RT){ pinStops(RT.stops||[]); fastPins(RT); }
  }
  const closeSite=$('site-x');
  closeSite.textContent='×'; closeSite.setAttribute('aria-label','Close');
  // Announce the station on entry. The close key gets its ring on keyboard focus.
  $('si-name').tabIndex=-1; $('si-name').setAttribute('autofocus','');
  function site(c, sn, price, op){
    const row = one('#si-body .si-quick');
    $('si-body').prepend(row);
    if (price){
      const amount=add($('si-body'),'strong','ev-price',hesc(price));
      amount.dataset.raw=''; row.before(amount);
    }
    $('si-body').append(row.lastElementChild);
    row.append(button('Add stop',icon('plus',18)+tr('Add stop'),()=>{
      if (!$('site').open) return;
      $('site').close(); addStop({la:c[0],lo:c[1],n:sn || Tf('Charging station'),op});
    }));
    if (NV){
      const go=one('.go-rt',row);
      go.textContent=Tf('Change destination');
      go.classList.remove('go-rt'); go.onclick=e=>{
        e.preventDefault(); $('site').close(); changeDestination({la:c[0],lo:c[1],n:sn});
      };
    }
    $('site').scrollTop = 0;
  }

  // Route card and in-drive editor share a single ordered list. Never edit
  // an in-flight request's array in place, even when two actions race.
  let draft = [];
  const confirmTarget=add(document.body,'dialog','ev-modal ev-deck ev-target');
  confirmTarget.setAttribute('aria-labelledby','ev-confirm-title');
  function changeDestination(place){
    const n=NV;
    if (!n || same(n.busy?.edit?.d||n.d,place) || confirmTarget.open) return;
    const dest=navPlace(place);
    confirmTarget.innerHTML='<div class="ev-dialog-head"><b id="ev-confirm-title">'+tr('Change destination')+'</b></div>'+
      '<h2 data-raw>'+hesc(dest.n)+'</h2><p>'+tr('Use this place as your new destination?')+
      (n.stops.length || n.busy?.edit?.via?.length ? ' '+tr('Your current stops will be removed.') : '')+'</p>';
    const close=()=>confirmTarget.close();
    one('.ev-dialog-head',confirmTarget).append(button('Close','×',close));
    add(confirmTarget,'div','ev-actions').append(button('Cancel','',close),button('Change destination','',()=>{
      if (!confirmTarget.open) return;
      close();
      if (NV===n && !n.arrived) navEdit(dest,[]);
    },'ev-yellow'));
    confirmTarget.showModal();
  }
  function clearEditError(n){
    if (!n.failedEdit) return;
    n.failedEdit=null;
    if ($('ev-retry') || one('.ev-alternate',$('nav-msg'))) navMsg('');
  }
  // A failed edit must not turn the active route into a different trip.
  // The external action explicitly hands over the attempted itinerary.
  function unavailableEdit(box,d,close){
    const app=NAV==='e' ? navAlt() : NAV;
    const previous=(NV || RT).stops || [];
    const added=d.stops?.some(p=>!previous.some(s=>same(s,p)));
    box.textContent=Tf(added ?
      'Stop not added. Evpark could not find a route via this stop. Your previous route is still active.' :
      'Evpark cannot guide the changed route. Your previous route is still active.');
    if (d.stops?.length && app!=='g') box.append(' '+Tf('Only the next stop will open in %s.',NAVAPPS[app]));
    const label=Tf('Open in %s',NAVAPPS[app]);
    const open=button(label,'',()=>{
      openMap(navUrl(d,NV || d.gps ? null : d.me,app));
      if (NV) navEnd(); else close();
    });
    open.classList.add('ev-alternate');
    add(box,'span','ev-actions').append(open,button('Close','',close));
  }
  function editError(n,edit,out){
    n.failedEdit=edit;
    if (out){
      const box=$('nav-msg'); box.hidden=false;
      return unavailableEdit(box,{...edit.d,stops:edit.via},()=>clearEditError(n));
    }
    navMsg(Tf('Could not get a route. Check your connection and try again.'));
    const retry=button('Try again','',()=>{
      if (NV===n && n.failedEdit===edit && !n.busy) navEdit(edit.d,edit.via);
    });
    retry.id='ev-retry';
    add($('nav-msg'),'span','ev-actions').append(retry,button('Close','',()=>clearEditError(n)));
    setTimeout(()=>{ if (NV===n && n.failedEdit===edit) clearEditError(n); },15000);
  }
  window.addEventListener('online',()=>{ if (NV?.failedEdit) $('ev-retry')?.click(); });
  const notice=add(planBox,'small','ev-external');
  notice.hidden=true;
  function externalNotice(d,app){
    notice.hidden=!(d?.stops?.length && (app==='a' || app==='w'));
    notice.textContent=notice.hidden?'':Tf('Only the next stop will open in %s.',NAVAPPS[app]);
  }
  function locationOff(d){
    $('rt-go').disabled=true;
    $('rt-m').textContent=Tf('Location is off. Turn it on for Evpark in your phone settings to navigate.');
    const actions=add($('rt-m'),'span','ev-actions');
    actions.append(button('Try again','',()=>routeTo({...navPlace(d),stops:d.stops,arrivalChoice:d.arrivalChoice})),
      button('Enter starting point','',()=>{
        draft=(d.stops||[]).slice(); drawLine(draftLine,draft);
        const input=$('rp-b');
        input.__p=navPlace(d); input.value=input.__p.n;
        $('rp-a').value=''; $('rp-a').__p=null;
        rtClear(); location.hash='#trip';
        requestAnimationFrame(()=>$('rp-a').focus());
      }));
  }
  const expand=button('Route',icon('chev',20),()=>expandPlan(!planBox.classList.contains('ev-expanded')),'ev-expand');
  expand.setAttribute('aria-expanded','false');
  one('.rt-hd',planBox).prepend(expand);
  const shortScreen=matchMedia('(max-height:690px)');
  function fitPreview(points,d,duration){
    MAP.resize();
    MAP.setMinZoom(0);
    const bounds=new maplibregl.LngLatBounds();
    for (const p of points) bounds.extend(p);
    for (const r of d.alts||[]) for (const p of r.co) bounds.extend(p);
    const h=mapBox.clientHeight;
    let padding={top:Math.min(88,h*.4),right:68,bottom:Math.min(84,h*.35),left:38};
    if (shortScreen.matches){
      for (const s of d.stops||[]) bounds.extend([s.lo,s.la]);
      const map=mapBox.getBoundingClientRect(), key=search.getBoundingClientRect();
      // Keep the 44px stop pins clear of the search key, credits and card lip.
      const gap=28;
      padding={left:key.right-map.left+gap,right:gap,top:Math.max(gap,key.top-map.top+18),
        bottom:map.bottom-planBox.getBoundingClientRect().top+gap};
    }
    MAP.fitBounds(bounds,{padding,pitch:0,bearing:0,maxZoom:16,duration});
  }
  function expandPlan(on){
    planBox.classList.toggle('ev-expanded',on);
    expand.setAttribute('aria-expanded',String(on));
    const route=RT?.alts?.[RT.ai];
    if (shortScreen.matches && MAP && route && !NV) fitPreview(route.co,RT,0);
    else MAP?.resize();
  }
  const cta = one('.cta',planBox);
  const strip=button('Enter charge','',changeLevel,'ev-energy');
  strip.id='ev-route-level'; strip.dataset.raw=''; strip.hidden=true;
  one('.rt-hd',planBox).after(strip,$('rt-ways'));
  const scroll = add(planBox,'div','ev-plan-scroll');
  const detailedPlan=VARIS || TERCIH || KIYAS;
  if (detailedPlan){
    // Keep the current charge next to the target, even on a short phone.
    planBox.classList.add('ev-detailed');
    scroll.append(strip,$('rt-ways'));
  }
  if (GMON) scroll.append($('rt-address'));
  const line = add(scroll,'div','ev-line');
  const arrival = add(one('.rt-hd>div',planBox),'b','ev-arrival');
  arrival.dataset.raw='';
  const fastKey=button('Fast chargers on the way',icon('bolt',17)+'<span>Fast chargers on the way</span>'+icon('chev',16),()=>{
    const group=one('.ev-fast',scroll);
    if (!group) return;
    expandPlan(true);
    group.scrollIntoView({block:'start'});
    one('a',group)?.focus({preventScroll:true});
  },'ev-fast-key');
  fastKey.hidden=true;
  (detailedPlan ? scroll : planBox).append(fastKey);
  const addButton = button('Add stop',icon('plus')+'<span>Add stop</span>',()=>openSearch(true),'ev-add');
  scroll.append($('rt-wx'),$('rt-al'),$('rt-cam'),$('rt-app'));
  const foot = add(planBox,'div','ev-foot');
  foot.append($('rt-m'),addButton);
  planBox.append(notice,cta);
  const favourites=add(one('#trip .wrap'),'section','card ev-favourites');
  $('rp').after(favourites);
  const placeName=k=>k==='work'?Tf('Work'):lang==='en'?'Home':Tf('My home');
  const placeAdd=k=>Tf(k==='home'?'Add home':'Add work');
  const placeDialog=add(document.body,'dialog','ev-modal ev-deck ev-place-dialog',
    '<div class="ev-dialog-head"><h3 id="ev-place-title"></h3></div>'+
    '<input type="search" class="ev-well" autocomplete="off" maxlength="200" data-tr placeholder="Address" aria-label="Address">'+
    '<div class="ev-addresses" role="status" data-raw></div>');
  placeDialog.setAttribute('aria-labelledby','ev-place-title');
  mapSearchKeys(one('input',placeDialog),one('.ev-addresses',placeDialog));
  one('.ev-dialog-head',placeDialog).append(button('Close','×',()=>placeDialog.close()));
  const currentPlace=button('Save my current location',icon('target')+'<span>Save my current location</span>',null,'ev-key ev-here');
  placeDialog.append(currentPlace);
  function editPlace(k){
    const input=one('input',placeDialog), box=one('.ev-addresses',placeDialog);
    const old=savedPlaces()[k];
    $('ev-place-title').textContent=old?placeName(k):placeAdd(k);
    input.value=old?.n||'';
    box.replaceChildren();
    let pending, delay, version=0;
    function stop(){
      version++; clearTimeout(delay); pending?.abort();
    }
    placeDialog.onclose=stop;
    function save(p){
      if (writePlace(k,{la:p.la,lo:p.lo,n:p.n,c:ccAt([p.la,p.lo],true)||stShown})) placeDialog.close();
      else box.textContent=Tf('Could not save this place.');
    }
    input.oninput=()=>{
      stop(); box.replaceChildren();
      const q=limit(input), id=version;
      if (q.length<2) return;
      delay=setTimeout(async()=>{
        const request=pending=timedRequest();
        try{
          const rows=await photonSuggestions(q,request.signal);
          if (id!==version) return;
          if (!rows.length) box.textContent=Tf('Could not find that place.');
          for (const p of rows){
            const name=[p.n,p.w].filter(Boolean).join(' · ');
            box.append(button(name,hesc(name),()=>save({...p,n:p.overture ? [p.n,p.area].join(' · ') : name})));
          }
          addMapSearch(box,q,rows);
        }catch{
          if (id!==version) return;
          box.textContent=Tf('Search unavailable. Try again later.');
          addMapSearch(box,q);
        }finally{ request.finish(); }
      },220);
    };
    currentPlace.onclick=()=>{
      stop();
      const id=version;
      const fail=()=>{ if (id===version) box.textContent=Tf('Location unavailable. Allow location access and try again.'); };
      if (!navigator.geolocation) return fail();
      box.textContent=Tf('Finding where you are…');
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if (id!==version || !placeDialog.open) return;
        const la=coords.latitude,lo=coords.longitude;
        save({la,lo,n:la.toFixed(5)+', '+lo.toFixed(5)});
      },fail,{maximumAge:10000,timeout:10000,enableHighAccuracy:true});
    };
    placeDialog.showModal();
    if (old){ input.focus(); input.select(); }
  }
  function writePlace(k,p){
    const places=savedPlaces();
    if (p) places[k]=p; else delete places[k];
    cmPut('evpark-places',places);
    if (JSON.stringify(savedPlaces()[k])!==JSON.stringify(p)) return false;
    routeFavourites(); carState();
    if (dialog.open) typed($('ev-query'),one('.ev-results',dialog));
    return true;
  }
  function placeButtons(container,rows=false,asStop=false){
    const places=savedPlaces();
    for (const k of ['home','work']){
      const p=places[k], name=p?placeName(k):placeAdd(k);
      if (NV && asStop && !p) continue;
      const row=rows?add(container,'div','ev-place-row'):container;
      const short=!rows && !p && name.length>12?'+ '+placeName(k):name;
      const text=rows && p?'<span><b>'+hesc(name)+'</b><small dir="auto">'+hesc(p.n)+'</small></span>':'<span>'+hesc(short)+'</span>';
      const go=button(name,icon(k,20)+text,()=>{
        if (!p) return editPlace(k);
        const target={...p,n:placeName(k)};
        const stops=rows || dialog.open ? draft.slice() : [];
        if (dialog.open) dialog.close();
        if (asStop) addStop(target);
        else routeFavourite(target,stops);
      });
      if (asStop && p){
        go.setAttribute('aria-label',Tf('Add stop')+' · '+name);
        go.disabled=same(NV?.busy?.edit?.d||NV?.d||RT,p) || (NV?.busy?.edit?.via||NV?.stops||RT?.stops||draft).some(s=>same(s,p));
      }
      go.dataset.place=k;
      row.append(go);
      if (rows && p) row.append(button('Change','',()=>editPlace(k)),button('Delete','',()=>writePlace(k)));
    }
  }
  function routeFavourites(){
    shortcuts.replaceChildren(); placeButtons(shortcuts);
    if (mapFilters) shortcuts.prepend(mapFilters);
    favourites.replaceChildren();
    const saved=favs();
    add(favourites,'h3','',tr('My favourites'));
    placeButtons(favourites,true);
    for (const f of saved){
      const p=navPlace(f);
      const b=button('Directions','<b dir="auto" data-raw>'+hesc(p.n)+'</b>'+icon('route'),
        ()=>routeFavourite(f,draft.slice()));
      b.setAttribute('aria-label',Tf('Directions')+' · '+p.n);
      favourites.append(b);
    }
  }
  routeFavourites();

  function routeFavourite(f,stops=[]){
    cancelForm();
    const selection=favouriteSelection={};
    const go=data=>{
      if (selection!==favouriteSelection || NV) return;
      if (data) stHere(f.c);
      routeTo({...navPlace(f),c:f.c,stops});
    };
    if (f.c && f.c!==stShown) stGet(f.c,go);
    else go();
  }
  function savedPlaces(){
    const data=cmGet('evpark-places',{});
    const places={};
    for (const k of ['home','work']){
      const p=data[k];
      if (Number.isFinite(p?.la) && Number.isFinite(p.lo) && Math.abs(p.la)<=90 && Math.abs(p.lo)<=180) places[k]=p;
    }
    return places;
  }
  function isPlace(p,places=savedPlaces()){
    // History keeps the label in the language used when driving. A charger
    // at the same coordinates can still have a separate name and star.
    return Object.keys(places).some(k=>{
      if (!favIs(places[k],[p.la,p.lo])) return false;
      const key=k==='home'?'My home':'Work';
      return p.n===places[k].n || p.n===(k==='home'?'Home':'Work') || I18N[key].includes(p.n);
    });
  }
  function carFavourites(){
    const places=savedPlaces();
    return Object.keys(places).map(k=>({...places[k],n:placeName(k)}))
      .concat(favs().filter(f=>!isPlace(f,places)).slice(0,50));
  }
  function canSave(p,list){
    return Math.abs(p.la)<=90 && Math.abs(p.lo)<=180 && list.length<(PLUS.on?50:3) &&
      !Object.values(savedPlaces()).some(f=>favIs(f,[p.la,p.lo])) && !list.some(f=>favIs(f,[p.la,p.lo]));
  }
  function receiveFavourites(result){
    const list=favs(), before=list.length;
    for (const p of result?.pendingFavs||[]){
      if (canSave(p,list)) list.unshift({...navPlace(p),op:'',c:ccAt([p.la,p.lo],true)});
    }
    if (list.length===before) return;
    favSave(list); favMarks();
  }
  const question=add(document.body,'dialog','ev-modal ev-deck ev-question',
    '<h3 id="ev-question">Add this place to favourites?</h3><p dir="auto" data-raw></p>');
  question.setAttribute('aria-labelledby','ev-question');
  question.append(button('No','No',()=>question.close()),button('Add','Add',()=>{
    const p=NV?.d;
    if (p && NV.arrived && stoppedHere(NV) && ask.checked && canSave(p,favs())){
      favToggle([p.la,p.lo],p.n,p.op); favMarks();
    }
    question.close();
  },'ev-yellow'));
  function stoppedHere(n){
    const speed=n.last?.g.coords.speed;
    return Number.isFinite(speed) && speed>=0 && speed<0.5 && nvM(n.last.p,[n.d.lo,n.d.la])<80;
  }
  function arrivalDelay(n,quiet){
    // The car owns the arrival card on a handed-off trip.
    n.offer=!quiet && !CARG && ask.checked && canSave(n.d,favs());
    return n.offer && !stoppedHere(n) ? 90000 : 15000;
  }
  function progress(n){
    if (!n.arrived) { pruneWays(n); return; }
    if (n.ways) { delete n.ways; rtAltLines(null); }
    if (!stoppedHere(n) || !ask.checked || !canSave(n.d,favs()) || CARG){
      if (question.open) question.close();
      return;
    }
    if (!n.offer) return;
    n.offer=false;
    clearTimeout(n.closeArrival);
    one('p',question).textContent=navPlace(n.d).n;
    question.showModal();
    const arrived=n.arrived;
    n.closeArrival=setTimeout(()=>{ if (NV===n && n.arrived===arrived) navEnd(); },15000);
  }
  function scheduleCenter(n){
    clearTimeout(n.centerTimer);
    n.centerTimer=setTimeout(()=>{
      if (NV===n && !n.follow && !n.arrived) $('nav-c').click();
    },10000);
  }
  function leaveDrive(n){
    clearTimeout(n.centerTimer);
    clearTimeout(n.closeArrival);
    if (question.open) question.close();
  }

  const draftLine = add($('rp'),'div','ev-line');
  one('.rp-go').before(draftLine);
  draftLine.after(button('Add stop',icon('plus')+'<span>Add stop</span>',()=>{
    // The form's stops belong to the trip being typed, never to a route already on the card.
    // If the form still names that route's destination, its stops come along.
    if (!NV && RT){ draft=$('rp-b').value.trim()===RT.n ? (RT.stops||[]).slice() : []; rtClear(); drawLine(draftLine,draft); }
    openSearch(true);
  },'ev-add'));
  const same = (a,b) => a && b && a.la === b.la && a.lo === b.lo;
  function editStops(stops){
    if (NV) {
      const edit=NV.busy?.edit;
      if (edit && stops.length===edit.via.length && stops.every((x,i)=>same(x,edit.via[i]))) return;
      navEdit(edit?.d||NV.d,stops); return;
    }
    if (!RT){
      draft = stops; location.hash = '#trip'; drawLine(draftLine,draft);
      return;
    }
    const d = {...navPlace(RT),streetOnly:RT.streetOnly,streetQuery:RT.streetQuery,me:RT.me,gps:RT.gps,from:RT.from,stops,rollback:RT.alts ? RT : RT.rollback};
    if (RT.holidayId){ d.holidayId=RT.holidayId; d.holidayChoice=RT.holidayChoice; }
    if (RT.arrivalChoice!=null) d.arrivalChoice=RT.arrivalChoice;
    if (RT.kiyas) d.kiyas={...RT.kiyas};
    routeTo(d);
  }
  // A station card has no projection along the route. Compare the added
  // length of each possible pair of edges without reordering existing stops.
  function cheapestGap(start,stops,dest,x){
    const xy=p=>[p.lo,p.la], point=xy(x);
    let best=Infinity, index=stops.length, a=start;
    for (let i=0;i<=stops.length;i++){
      const b=stops[i] || dest;
      if (a && b){
        const delta=nvM(a,point)+nvM(point,xy(b))-nvM(a,xy(b));
        if (delta<best){ best=delta; index=i; }
      }
      if (b) a=xy(b);
    }
    return index;
  }
  function insertAt(n,stops,dest,x){
    const r=n ? n.r : RT?.alts?.[RT.ai];
    if (r && x.at!=null){
      const before=stops.findIndex((s,i)=>{
        const index=n?.busy?.edit ? n.stops.findIndex(p=>same(s,p)) : i;
        return (index<0 ? s.at : r.cum[r.indices[index+(n?.leg||0)]]) > x.at;
      });
      return before<0 ? stops.length : before;
    }
    if (!dest || !stops.length) return stops.length;
    const start=n && r ? rtAt(r.co,r.cum,n.along).reverse() : (dest.me || NEARME)?.slice().reverse();
    return cheapestGap(start,stops,dest,x);
  }
  function stopKey(stops){ return stops.map(s=>s.la+','+s.lo).join('|'); }
  function addStop(x){
    const edit=NV?.busy?.edit;
    const stops = edit?.via || (NV ? NV.stops : RT ? RT.stops : draft) || [];
    const dest=edit?.d || (NV ? NV.d : RT);
    if (stops.some(s=>same(s,x)) || same(dest,x)) return;
    const order=stops.slice(), place=navPlace(x);
    const operator=x.kiyasOp ?? (x.op || null);
    if (operator!=null && (KIYAS || TERCIH)) place.kiyasOp=operator;
    if (x.at!=null) place.at=x.at;
    if (x.extra!=null) place.extra=x.extra;
    order.splice(insertAt(NV,stops,dest,x),0,place);
    if (place.extra!=null) place.extraFor=stopKey(order);
    editStops(order);
  }
  function ahead(m){
    const k=dv(Math.max(0,m)/1000);
    return Tf('In %s',k<.05 ? dist(m/1000) : fx(k,1)+' '+dU());
  }
  function extraTime(minutes){ return '+'+minutes+' '+Tf('min'); }
  function stopDetail(s,m){
    return [ahead(m),s.extra!=null ? extraTime(s.extra) : ''].filter(Boolean).join(' · ');
  }
  function drawLine(box, stops, dest, r, leg = 0){
    box.replaceChildren();
    const point = (name, node, more='') => {
      const row = add(box,'div','ev-point','<i>'+node+'</i><div><b data-raw>'+hesc(name)+'</b><small data-raw>'+hesc(more)+'</small></div>');
      return row;
    };
    if (dest) point(!NV && dest.from || Tf('My location'),'●',myCar && entered ? pct(NV ? Math.round(NV.level) : +$('car-start').value) : '');
    stops.forEach((s,i) => {
      const m = r && r.cum[r.indices[leg+i]];
      const row = point(s.n,i+1,m==null ? '' : NV ? stopDetail(s,Math.max(0,m-NV.along)) : dist(m/1000));
      row.dataset.at = m;
      const change = (key,symbol,delta) => {
        const b = button(key,icon(symbol),()=>{
          if (b.disabled) return; b.disabled=true;
          const arr = stops.slice(); arr.splice(i,1);
          if (delta) arr.splice(i+delta,0,s);
          editStops(arr);
        },'ev-key ev-shift');
        b.dataset.move = delta; b.setAttribute('aria-label',Tf(key)+', '+s.n); row.append(b);
      };
      if (i) change('Move up','chev',-1);
      if (i+1<stops.length) change('Move down','chev',1);
      change('Remove stop','trash',0);
    });
    if (dest) point(dest.n,icon('flag',18));
    else if (stops.length) add(box,'strong','ev-goal',tr('Choose a destination'));
  }
  let markers = [], chargers=[];
  const wayPins=[];
  // MapLibre click points and projected vertices both use CSS pixels, even on Retina.
  function roadDistance(p,co){
    let best=Infinity, a=MAP.project(co[0]);
    for (let j=1;j<co.length;j++){
      const b=MAP.project(co[j]), x=b.x-a.x, y=b.y-a.y;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
      const dx=p.x-a.x-t*x, dy=p.y-a.y-t*y;
      best=Math.min(best,dx*dx+dy*dy);
      a=b;
    }
    return Math.sqrt(best);
  }
  function tapWay(e){
    const d=NV?NV.ways:RT;
    if (!d?.alts || d.alts.length<2 || !MAP.getLayer('rt-alt-ln') ||
        e.originalEvent?.target?.closest?.('.mk,.maplibregl-marker,.maplibregl-popup,.maplibregl-ctrl')) return false;
    let nearest=Infinity, index;
    d.alts.forEach((r,i)=>{
      if (i===d.ai || (NV && d.until[i]==null)) return;
      const distance=roadDistance(e.point,r.co);
      if (distance<nearest){ nearest=distance; index=i; }
    });
    if (nearest>24 || roadDistance(e.point,d.alts[d.ai].co)<nearest+4) return false;
    if (NV) pickWay(index); else d.pick(index);
    return true;
  }
  function clearWays(){ wayPins.splice(0).forEach(p=>p.remove()); }
  function wayLabels(){
    const d=RT;
    if (NV || !d?.pick || d.alts.length<2 || !MAP?.getLayer('rt-alt-ln')) return;
    clearWays();
    clearRoads();
    // Keep the price pins, selected road, controls and the other time label clear.
    const taken=chargers.map(pin=>MAP.project(pin.getLngLat()));
    const fastest=navDur(d.alts[0]);
    d.alts.forEach((r,i)=>{
      if (i===d.ai) return;
      const diff=navDur(r)-fastest;
      const time=diff>0?'+'+fmtMin(diff/60):Tf('Fastest');
      for (const f of [.5,.65,.35,.8,.2,.9,.1]){
        const ll=rtAt(r.co,r.cum,r.dist*f).reverse(), p=MAP.project(ll);
        if (p.x<65 || p.x>mapBox.clientWidth-65 || p.y<84 || p.y>mapBox.clientHeight-56 ||
            taken.some(t=>Math.abs(t.x-p.x)<116 && Math.abs(t.y-p.y)<52)) continue;
        if (MAP.queryRenderedFeatures([[p.x-22,p.y-14],[p.x+22,p.y+14]],{layers:['rt-ln']}).length) continue;
        if (!MAP.queryRenderedFeatures(p,{layers:['rt-alt-ln']}).some(x=>+x.properties.i===i)) continue;
        const el=button('Route',hesc(time),e=>{
          e.stopPropagation();
          if (!NV && RT===d) d.pick(i);
        },'ev-way-time');
        el.dataset.raw='';
        el.setAttribute('aria-label',Tf('Route')+' · '+time);
        wayPins.push(new maplibregl.Marker({element:el}).setLngLat(ll).addTo(MAP));
        taken.push(p);
        break;
      }
    });
  }
  // A badge over a way steals its tap. Measured on the geometry, so it holds
  // before the lines are drawn; checked again once the camera has settled.
  function clearRoads(){
    if (!RT?.alts) return;
    chargers=chargers.filter(pin=>{
      const p=MAP.project(pin.getLngLat()), el=pin.getElement();
      const x=el.offsetWidth/2, y=el.offsetHeight/2;
      const spots=[[-x,0],[-x/2,0],[0,0],[x/2,0],[x,0],[0,-y],[0,y]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
      if (!RT.alts.some(r=>spots.some(q=>roadDistance(q,r.co)<20))) return true;
      pin.remove();
      return false;
    });
  }
  function fastPins(d){
    chargers.splice(0).forEach(p=>p.remove());
    if (!MAP || NV || !d || shortScreen.matches || myCar?.[6]===1) return;
    const selected=d.charges?.stops.map(s=>s.o)||[];
    const map=mapBox.getBoundingClientRect(), gap=4;
    const top=search.getBoundingClientRect().bottom-map.top;
    const bottom=planBox.getBoundingClientRect().top-map.top;
    const taken=[d,...(d.stops||[])].map(p=>({...MAP.project([p.lo,p.la]),w:22,h:22}));
    for (const control of mapBox.querySelectorAll('.maplibregl-ctrl')){
      const r=control.getBoundingClientRect(), w=r.width/2, h=r.height/2;
      if (w && h) taken.push({x:r.left-map.left+w,y:r.top-map.top+h,w,h});
    }
    for(const o of new Set([...selected,...(d.fast||[])])){
      const x=o[1], ll=[x[1],x[0]], pt=MAP.project(ll);
      if (pt.x<0 || pt.x>map.width || pt.y<top || pt.y>bottom) continue;
      const el=button('Charging station',icon('bolt',16)+x[2]+' kW',e=>{
        e.stopPropagation();
        const row=[...scroll.querySelectorAll('a[data-la]')].find(a=>+a.dataset.la===x[0] && +a.dataset.lo===x[1]);
        const suggestion=[...line.querySelectorAll('[data-charge]')].find(r=>+r.dataset.charge===o[0]);
        if (suggestion) suggestion.scrollIntoView({block:'nearest'});
        else if (row){ expandPlan(true); row.scrollIntoView({block:'nearest'}); row.focus({preventScroll:true}); }
      },'ev-route-kw');
      el.setAttribute('aria-label',(x[5]||o[2]||Tf('Charging station'))+', '+x[2]+' kW');
      const pin=new maplibregl.Marker({element:el}).setLngLat(ll).addTo(MAP);
      const w=el.offsetWidth/2, h=el.offsetHeight/2;
      // Keep the station inside its badge. Alternative roads need centered
      // badges because clearRoads and wayLabels use the projected coordinates.
      const offsets=d.alts?.length===1 ? [0,gap-h,h-gap] : [0];
      const dy=offsets.find(dy=>{
        const y=pt.y+dy;
        return pt.x-w>=gap && pt.x+w<=map.width-gap && y-h>=top+gap && y+h<=bottom-gap &&
          !taken.some(p=>Math.abs(pt.x-p.x)<w+p.w+gap && Math.abs(y-p.y)<h+p.h+gap);
      });
      if (dy===undefined){ pin.remove(); continue; }
      if (dy) pin.setOffset([0,dy]);
      taken.push({x:pt.x,y:pt.y+dy,w,h});
      chargers.push(pin);
      if (chargers.length===4) break;
    }
    if (d.alts?.length>1) clearRoads();
  }
  function pinStops(stops){
    markers.splice(0).forEach(m => m.remove());
    if (NV) fastPins(null);
    const next = $('ev-next');
    if (next){
      next.hidden = !NV || !stops.length;
      if (!next.hidden){
        next.innerHTML = '<small>'+tr('Next stop')+'</small><b dir="auto">'+hesc(stops[0].n)+'</b>';
        next.setAttribute('aria-label',cln(Tf('Next stop'))+stops[0].n);
      }
    }
    if (!MAP) return;
    stops.forEach((s,i)=>{
      const el = button('Stop',String(i+1),e=>{ e.stopPropagation(); if (NV) editor(); else line.querySelectorAll('[data-at]')[i]?.scrollIntoView({block:'nearest'}); },'ev-pin');
      markers.push(new maplibregl.Marker({element:el}).setLngLat([s.lo,s.la]).addTo(MAP));
    });
  }
  function plan(d){
    clearWays();
    if (KIYAS && !d?.inf) $('rt-kiyas')?.remove();
    if (d && (!low() || drag || frame)) rest('closed');
    wrap.classList.toggle('ev-routing',!!d); deck.hidden = !!d;
    mapMode(); fastPins(d);
    strip.hidden=!d?.inf;
    // The map must measure the final card height before rtLine fits the roads.
    planBox.classList.toggle('ev-options',d?.alts?.length>1);
    fastKey.hidden=true;
    if (!d){
      // Station indices in the nearby list and slides belong to the last location fix.
      const country=nearFrom.country;
      if (NEARME && country && country!==stShown && ST[country]) stHere(country);
      scheduleSlides(); expandPlan(false); pinStops([]); restoreMapMinZoom();
    }
    else {
      const r = d.alts?.[d.ai];
      if (!d.inf) $('rt-al').replaceChildren();
      if (r){ delete d.rollback; draft=[]; drawLine(draftLine,draft); }
      $('rt-go').disabled = !r && !d.inf && !d.out;
      arrival.textContent = '';
      if (d.inf) { eta(d.inf[1]); mergePlan(d); }
      else drawLine(line,d.stops||[],d,r);
      pinStops(d.stops||[]); scroll.scrollTop = 0;
    }
    requestAnimationFrame(()=>MAP?.resize());
  }
  function planError(d,out){
    if (RT!==d) return;
    if (out && !d.rollback){
      d.out=1;
      plan(d); navPick(stShown);
      $('rt-m').textContent=Tf('Evpark cannot guide this route yet. Your map app can.');
      // Fit the requested points, but don't draw straight lines as roads.
      const points=[d.me.slice().reverse(),...d.stops.map(s=>[s.lo,s.la]),[d.lo,d.la]];
      rtLine({coordinates:points,fitOnly:true},d.me,d);
      expandPlan(true);
      return;
    }
    if (d.rollback){
      const old = d.rollback; RT = old; plan(old); routeAddress(old);
      const r=old.alts[old.ai];
      rtLine({coordinates:r.co},old.me,old); rtWays(old);
      rtInfo(...old.inf); rtAlong(r.co,old);
      $('rt-n').textContent = old.n; rtFav(); navPick(stShown);
    }
    const previous=RT;
    const box=$('rt-m');
    if (out) return unavailableEdit(box,d,()=>{ if (RT===previous) rtAgain(); });
    box.textContent=Tf('Could not get a route. Check your connection and try again.');
    const actions=add(box,'span','ev-actions');
    const clear=()=>{
      window.removeEventListener('online',retry);
      if (RT!==previous || !actions.isConnected) return;
      if (previous.inf) rtAgain(); else rtClear();
    };
    const retry=()=>{
      window.removeEventListener('online',retry);
      if (RT===previous && !NV && actions.isConnected) routeTo({...d});
    };
    actions.append(button('Try again','',retry),button('Close','',clear));
    window.addEventListener('online',retry,{once:true});
    setTimeout(()=>{
      window.removeEventListener('online',retry);
      if (!NV && previous.inf) clear();
    },15000);
  }
  function eta(min){
    arrival.textContent = min == null ? '' : Tf('Arrival %s',new Date(Date.now()+min*60000).toLocaleTimeString(nvLang(),{hour:'2-digit',minute:'2-digit'}));
  }
  // Keep suggestions distinct from confirmed waypoints. The route service
  // only sees a suggested charger after the driver accepts it.
  function chargingPlan(out,d,choice){
    d.charges=null;
    // Limit both suggestions and confirmed charges at a shared pin. A
    // missing operator must not silently turn another network into a stop.
    const stops=d.stops||[], fixed=stops.filter(s=>s.kiyasOp!=null);
    if (fixed.length) out=out.filter(([,x,op])=>!fixed.some(s=>
      s.la===x[0] && s.lo===x[1] && s.kiyasOp!==op));
    const candidates=rtPlan(out,d);
    if (!candidates || candidates.no) return candidates;
    if (plusGate()) return choice ? rtComparePlans(candidates,out,d,choice) : candidates;
    // Re-run the energy model using only routed stations, at their leg ends.
    const r=d.route||d.alts?.[d.ai];
    const accepted=stops.flatMap((s,i)=>{
      const here=o=>o[1][0]===s.la && o[1][1]===s.lo;
      const o=out.find(here);
      if (!o) return [];
      const at=r?.cum[r.indices[(d.leg||0)+i]];
      return [[at==null ? o[0] : Math.max(0,at-(d.offset||0))/1000,...o.slice(1)]];
    });
    const plan=rtPlan(accepted,d,true);
    if (choice && !candidates.fail){
      // Use routed leg lengths for confirmed stops. Once the routed stops
      // suffice, compare allocations there without undoing the driver's edits.
      const known=new Map(accepted.map(o=>[o[1],o]));
      const pool=!plan.fail ? accepted : !accepted.length ? out :
        out.filter(o=>o[0]>=5 || known.has(o[1])).map(o=>known.get(o[1])||o).sort((a,b)=>a[0]-b[0]);
      const fast=!plan.fail ? plan : !accepted.length ? candidates : rtPlan(pool,d,true);
      if (!fast.fail){
        const selected=rtComparePlans(fast,pool,d,choice,known);
        for (const s of selected.stops) s.suggested=!known.has(s.o[1]);
        d.charges=selected.stops.some(s=>s.suggested)
          ? {fail:true,incomplete:true,stops:selected.stops} : selected;
        return d.charges;
      }
    }
    if (plan.fail && d.arrivalTarget!=null){
      // A partial plan charges to 80% at every stop. Use one feasible chain for
      // both routed and suggested stops, with the routed distances where known.
      const routed=new Map(accepted.map(o=>[o[1],o]));
      const combined=accepted.length ? rtPlan(out.filter(o=>o[0]>=5 || routed.has(o[1]))
        .map(o=>routed.get(o[1])||o),d,true) : candidates;
      if (combined.fail) return combined;
      plan.stops=combined.stops;
      for (const s of plan.stops) s.suggested=!routed.has(s.o[1]);
      plan.incomplete=true;
      d.charges=plan;
      return plan;
    }
    if (plan.fail){
      const suggestions=candidates.stops.filter(s=>!accepted.some(o=>o[1]===s.o[1]));
      suggestions.forEach(s=>s.suggested=true);
      plan.incomplete=suggestions.length>0 && !candidates.fail;
      plan.stops.push(...suggestions);
      plan.stops.sort((a,b)=>a.o[0]-b.o[0]);
    }
    d.charges=plan;
    return plan;
  }
  function chargeRow(s,price){
    return '<span class="ev-transition"><span>'+hesc(Tf('Arrival %s',pct(Math.max(0,Math.round(s.arr)))))+
      '</span>'+icon('arrow',19)+'<span>'+hesc(Tf('Departure %s',pct(s.to)))+'</span></span>'+
      '<span class="ev-duration">'+icon('clock',16)+hesc([dist(s.o[0]),'≈ '+fmtMin(s.min),price].filter(Boolean).join(' · '))+'</span>';
  }
  function mergePlan(d){
    if (d.inf) routeLevel(d);
    drawLine(line,d.stops||[],d,d.alts?.[d.ai]);
    fastPins(d);
    const heading=one('#rt-al > .code');
    if (heading){
      const group=add($('rt-al'),'div','ev-fast');
      heading.before(group); heading.remove();
      group.append(...document.querySelectorAll('#rt-al > a.go-rt, #rt-al > .rt-radar'));
    }
    fastKey.hidden=!one('#rt-al .ev-fast a');
    const charges=d.charges;
    if (!charges || !d.inf) return;
    const plan=one('#rt-al .rt-plan');
    if (!plan) return;
    const rows=[...plan.querySelectorAll('li:not(.end)')];
    const mins=charges.stops.reduce((total,s)=>total+(s.suggested?0:s.min),0);
    if (mins){
      eta(d.inf[1]+mins);
      arrival.textContent+=' · '+cln(Tf('Charging time'))+fmtMin(mins);
    }
    charges.stops.forEach((s,i)=>{
      const a=rows[i]?.querySelector('a'); if (!a) return;
      const at=s.o[0]*1000, x=s.o[1], content=rows[i].innerHTML;
      // Preserve the directions link in the merged row. Refreshes reuse the source plan.
      const item=add(line,'div','ev-point ev-suggestion','<i>'+icon('bolt',17)+'</i><div>'+content+'</div>');
      item.dataset.charge=s.o[0];
      const target={la:x[0],lo:x[1],at,n:a.dataset.n};
      if (KIYAS || TERCIH) target.kiyasOp=s.o[2];
      const existing=(d.stops||[]).findIndex(p=>same(p,target));
      if(existing!==-1){
        const stop=line.querySelectorAll('[data-at]')[existing];
        stop.children[1].innerHTML=content; item.remove();
      } else {
        const before=[...line.querySelectorAll('[data-at]')].find(row=>Number(row.dataset.at)>at);
        item.append(button('Add stop',icon('plus'),()=>addStop(target)));
        (before||item.previousElementSibling).before(item);
      }
    });
    plan.classList.add('ev-merged');
    if (charges.fail && (mins || charges.incomplete)) $('rt-m').textContent=dist(d.inf[0])+' · '+fmtMin(d.inf[1]+mins)+' · '+
      Tf(charges.incomplete?'Add a suggested charging stop to complete the plan.':'No fast charger within reach on this route in our data. Charge before you leave.');
    if (!charges.fail && mins){
      // Use the plan's final battery, not the no-stop range warning.
      $('rt-m').textContent=dist(d.inf[0])+' · '+fmtMin(d.inf[1]+mins);
      const end=line.lastElementChild;
      add(end,'b','ev-end-charge',icon('battery',20)+pct(Math.max(0,Math.round(charges.left))));
    }
  }
  // F is the whole-route average. For part of a trip, integrate just the
  // weather segments crossed, in kilometres relative to the plan's start.
  function effectiveRange(sf,weather){
    return myCar[2]*sf*(weather?.F || (wx.live?factor(wx.t):1));
  }
  function chargeUsed(d,from,to){
    if (to<=from) return 0;
    if (!d.wx?.seg?.length) return 100*(to-from)/effectiveRange(d.sf,d.wx);
    let km=0;
    for (const [a,b,cost] of d.wx.seg) km+=Math.max(0,Math.min(to,b)-Math.max(from,a))*cost;
    return 100*km/(myCar[2]*(d.sf||1));
  }
  function levelText(value,approx=true){
    const rounded=Math.round(value);
    const tone=rounded<10?'low':rounded<20?'amber':'normal';
    return '<bdi dir="ltr" class="ev-'+tone+'">'+(approx?'≈':'')+hesc(pct(rounded))+'</bdi>';
  }
  function energy(button,now,left,driving,label,count=0){
    let html;
    if (!myCar && !driving) html=tr('Choose your car to see your arrival charge');
    else if (!myCar || !entered) html=tr(driving?'Enter charge':'Enter your charge level');
    else {
      const target=left==null?'':left<0?'<b class="ev-low">'+tr('Charging required')+'</b>':
        '<span>'+tr(label)+' '+levelText(left)+'</span>';
      html=icon('battery',22)+'<span>'+tr('Now')+' '+levelText(now,driving)+'</span>';
      if (left!=null) html+=(driving?' · ':icon('arrow',17))+target;
      if (!driving) html+='<small>'+tr('estimated')+(count?' · '+hesc(cln(Tf('Stops')))+count:'')+'</small>';
    }
    if (button.rendered!==html){
      button.innerHTML=html; button.rendered=html;
      button.removeAttribute('aria-label');
    }
  }
  function routeLevel(d){
    const [k,min]=d.inf;
    d.sf=rtSf(k,min); d.km=k;
    const now=+$('car-start').value;
    const plan=d.charges;
    const left=plan?.left ?? (entered && myCar?now-100*k/effectiveRange(d.sf,d.wx):null);
    strip.hidden=false;
    const below=d.arrivalTarget!=null && plan?.left==null && left+1e-9<d.arrivalTarget;
    energy(strip,now,left,false,below?'Without charging':'On arrival',plan?.stops.filter(s=>!s.suggested).length);
    if (d.alts) ways(d);
  }
  function ways(d){
    const box=$('rt-ways'), routes=d.alts;
    box.hidden=routes.length<2;
    if (box.hidden){ box.replaceChildren(); return; }
    const first=navDur(routes[0]);
    box.setAttribute('aria-label',Tf('Routes'));
    const html=routes.map((r,i)=>{
      const seconds=navDur(r), k=r.dist/1000, min=seconds/60, selected=i===d.ai;
      const diff=seconds>first?'+'+fmtMin((seconds-first)/60):Tf('Fastest');
      const key='way'+i;
      if (!selected && entered && myCar && k>30 && !r.forecastRequested){
        r.forecastRequested=true;
        rtWx(r.co,d,k,min,key);
      }
      const weather=d.wxc?.[key] || (selected?d.wx:null);
      const direct=entered && myCar ? +$('car-start').value-100*k/effectiveRange(rtSf(k,min),weather) : null;
      const left=selected && d.charges?.left!=null?d.charges.left:direct;
      const value=left==null?'':left<0?'<span class="ev-low">'+icon('bolt',15)+tr('Charging required')+'</span>':
        '<span class="ev-left">'+icon('battery',15)+levelText(left)+'</span>';
      return '<button type="button" data-raw role="radio" aria-checked="'+selected+'" data-i="'+i+'">'+
        '<b>'+hesc(fmtMin(min))+'</b><span>'+hesc(dist(k))+'</span>'+value+'<small>'+hesc(diff)+'</small></button>';
    }).join('');
    if (box.rendered!==html || !box.childElementCount){ box.innerHTML=html; box.rendered=html; }
  }
  function driveLevel(n){
    const d=n.plan;
    const stop=d?.charges?.stops.find(s=>!s.suggested && d.offset+1000*s.o[0]>=n.along);
    let left=null;
    if (myCar && entered && n.r && d){
      const end=stop?d.offset+1000*stop.o[0]:n.r.dist;
      const at=Math.max(n.along,n.furthest||0,d.offset);
      left=n.level-chargeUsed(d,(at-d.offset)/1000,(end-d.offset)/1000);
    }
    energy($('ev-drive-energy'),n.level,left,true,stop?'At stop':'On arrival');
  }
  function consume(n,at){
    if (!entered || !myCar || !n.plan) return;
    const d=n.plan, from=Math.max(d.offset,n.furthest||0);
    n.furthest=Math.max(at,from);
    n.level=Math.max(0,n.level-chargeUsed(d,(from-d.offset)/1000,(n.furthest-d.offset)/1000));
  }
  function chargeSeconds(n){
    const d=n.plan, p=d?.charges;
    if (!p) return 0;
    return p.stops.reduce((sum,s)=>sum+(!s.suggested && s.o[0]*1000+d.offset>n.along ? s.min*60 : 0),0);
  }
  // Compare the two polylines at each vertex of either one. Different sampling
  // densities on a shared road must not count as a fork.
  function forkDistance(a,b){
    let i=0,j=0,shared=0;
    function point(r,k,x){
      const p=r.co[k],q=r.co[k+1], span=r.cum[k+1]-r.cum[k];
      const t=span ? (x-r.cum[k])/span : 0;
      return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    }
    if (nvM(a.co[0],b.co[0])>8) return 0;
    while (i+1<a.co.length && j+1<b.co.length){
      const x=Math.min(a.cum[i+1],b.cum[j+1]);
      if (nvM(point(a,i,x),point(b,j,x))>6) return shared;
      shared=x;
      if (a.cum[i+1]<=x) i++;
      if (b.cum[j+1]<=x) j++;
    }
    return shared;
  }
  function drawWays(n){
    if (!n.ways) return rtAltLines(null);
    const {alts,ai,until}=n.ways;
    rtAltLines({ai,alts:alts.map((r,i)=>until[i]!=null?r:null)});
  }
  function pruneWays(n){
    if (!n.ways) return;
    const {until,ai,alts}=n.ways;
    if (n.via || n.edited || n.r!==alts[ai]) { delete n.ways; return rtAltLines(null); }
    let changed=false;
    until.forEach((limit,i)=>{
      if (limit!=null && n.along>limit) { until[i]=null; changed=true; }
    });
    if (changed) drawWays(n);
  }
  function setupWays(n){
    const alts=n.d.alts, ai=alts?.indexOf(n.r)??-1;
    if (n.edited || n.stops.length || ai<0 || alts.length<2) delete n.ways;
    else n.ways={alts,ai,until:alts.map((r,i)=>i===ai?null:forkDistance(n.r,r))};
    drawWays(n);
  }
  // The indices and rounded distances used as voice keys can differ on the same road.
  function sharedPrompts(n,old,limit){
    const said={}, camSaid={};
    const samePoint=(a,b)=>a.at<=limit && b.at<=limit && Math.abs(a.at-b.at)<=10 &&
      nvM(rtAt(old.r.co,old.r.cum,a.at).reverse(),rtAt(n.r.co,n.r.cum,b.at).reverse())<=10;
    for (const key of Object.keys(old.said||{})){
      const [index,stage]=key.split(':'), s=old.r.st[index];
      if (!s) continue;
      const i=n.r.st.findIndex(t=>t.type===s.type && t.mod===s.mod && t.exit===s.exit && samePoint(s,t));
      if (i>=0) said[i+':'+stage]=1;
    }
    for (const c of old.cams||[]){
      if (!old.camSaid[Math.round(c.at)]) continue;
      const match=n.cams.find(t=>samePoint(c,t));
      if (match) camSaid[Math.round(match.at)]=1;
    }
    n.said=said;
    n.camSaid=camSaid;
  }
  function pickWay(i){
    const n=NV;
    if (!n?.ways || n.busy || n.arrived || n.off || n.stops.length || n.edited) return;
    pruneWays(n);
    if (n.ways?.until[i]==null) return;
    navHush();
    const old=n.ways, r=old.alts[i];
    const prompts={r:n.r,said:n.said,cams:n.cams,camSaid:n.camSaid};
    n.d.ai=i; n.r=r; n.si=0;
    while (n.si+2<r.co.length && r.cum[n.si+1]<=n.along) n.si++;
    n.step=1; n.wrong=0; n.lvUp=1; n.camTxt='';
    n.ways={alts:old.alts,ai:i,until:old.alts.map((alt,k)=>
      k===i || (k!==old.ai && old.until[k]==null) ? null : forkDistance(r,alt))};
    navCamsFit(); sharedPrompts(n,prompts,old.until[i]);
    navDraw(); drawWays(n);
    if (n.last) navFix(n.last.g,true);
    remainingPlan(n,true);
    carGo(n.d,true);
  }
  function replan(n){
    clearWays();
    setupWays(n);
    // A detour time holds only for the set of stops it was measured with.
    const key=stopKey(n.stops);
    n.stops.forEach(s=>{ if (s.extraFor!==key) delete s.extra; });
    showAssumption(n);
    n.furthest=0;
    const r = n.r, k = r.dist/1000, min = navDur(r)/60;
    pinStops(n.stops);
    const d = n.plan = {km:k,sf:rtSf(k,min),wxk:'drive',level:n.level,offset:0,stops:n.stops,route:r,...driveTarget(n.d)};
    if (myCar){ rtAlong(r.co,d); rtWx(r.co,d,k,min); }
    // Refresh what is on screen for the new route, keeping the typed words.
    const mode=$('nav-panel').hidden ? '' : $('nav-panel').dataset.mode;
    if (mode==='edit') editor();
    else if (mode && !confirmTarget.open){
      if (mode==='text') typed($('nav-q'),$('nav-results'));
      else if (mode==='results') category(shownCategory);
    }
  }
  function charge(d,out){
    d.charge = rtPlanHtml(out,d);
    if (NV?.plan === d && NV.r) navShow();
    if (NV?.plan === d && $('ev-charging')) showCharge(d);
  }
  function showCharge(d){
    const area = $('ev-charging');
    area.innerHTML = (d.wx ? '<p data-raw>'+hesc(rtWxSay(d.wx))+'</p>' : '') + (d.charge||'');
    for (const a of area.querySelectorAll('a.go-rt')){
      a.classList.remove('go-rt'); a.removeAttribute('href');
      const target={la:+a.dataset.la,lo:+a.dataset.lo,n:a.dataset.n};
      const suggestion=d.charges?.stops.find(s=>s.o[1][0]===target.la && s.o[1][1]===target.lo);
      if ((KIYAS || TERCIH) && suggestion) target.kiyasOp=suggestion.o[2];
      if (suggestion) target.at=d.offset+1000*suggestion.o[0];
      if (!NV.stops.some(s=>same(s,target))) a.append(button('Add stop','',()=>addStop(target)));
    }
    const plus = one('.rt-plus',area);
    if (plus){
      const trip=NV;
      plus.removeAttribute('id');
      plus.onclick=()=>plusOpen('route',()=>{ if (NV===trip && trip.r) remainingPlan(trip); });
    }
  }
  function arrived(n,reached,edit){
    clearEditError(n);
    cancelEstimates();
    if (edit) navEdit(edit.d,edit.via.filter(s=>!same(s,reached)));
    const charged=n.plan?.charges?.stops.find(s=>!s.suggested && s.o[1][0]===reached.la && s.o[1][1]===reached.lo);
    if (charged){
      n.level=charged.to;
      n.assumed=charged.to;
      showAssumption(n);
    }
    pinStops(n.stops);
    remainingPlan(n);
  }
  function showAssumption(n){
    const row=$('ev-assumed');
    row.hidden=n.assumed==null;
    if (!row.hidden) one('span',row).textContent=Tf('Assumed planned level of %s',pct(n.assumed));
  }
  function wayWeather(n,offset,previous){
    // Drive forecasts are relative to their plan's start, way forecasts to km 0.
    const weather=previous ? previous.wx : n.d.wxc?.['way'+n.d.ai];
    const start=(offset-(previous?.offset||0))/1000;
    if (!weather?.seg || !start) return weather;
    const seg=weather.seg.filter(s=>s[1]>start).map(([a,b,c,t])=>[Math.max(0,a-start),b-start,c,t]);
    const km=(n.r.dist-offset)/1000;
    const cost=seg.reduce((sum,[a,b,c])=>sum+Math.max(0,Math.min(km,b)-a)*c,0);
    return {...weather,seg,F:cost>0?km/cost:weather.F};
  }
  function driveTarget(d){
    const target=d.arrivalTarget==null ? {} : {arrivalTarget:d.arrivalTarget,holiday:d.holiday,la:d.la,lo:d.lo};
    if (d.kiyas) Object.assign(target,{kiyas:d.kiyas,holiday:d.holiday,la:d.la,lo:d.lo});
    return target;
  }
  function remainingPlan(n,cachedOnly=false){
    if (!n.r || n.arrived) return;
    const r=n.r, offset=Math.max(n.along,r.cum[n.legStart]);
    const co=[rtAt(r.co,r.cum,offset).reverse(),...r.co.slice(Math.max(n.legStart,n.si)+1)];
    const k=(r.dist-offset)/1000, min=navRemT()/60;
    n.furthest=offset;
    const previous=n.plan;
    n.plan={km:k,sf:rtSf(k,min),cachedOnly,wxk:'remaining',level:n.level,offset,stops:n.stops,route:r,leg:n.leg,...driveTarget(n.d)};
    if (!cachedOnly && previous?.route===r && previous.wx && previous.offset<=offset)
      n.plan.wx=wayWeather(n,offset,previous);
    else if (cachedOnly || n.d.alts?.[n.d.ai]===r) n.plan.wx=wayWeather(n,offset);
    if (myCar){ rtAlong(co,n.plan); if (!cachedOnly) rtWx(co,n.plan,k,min); }
    if ($('nav-panel').dataset.mode==='edit' && !$('nav-panel').hidden) editor();
    navShow();
  }

  // Project onto actual segments, including the fractional first one. The
  // grid avoids a stations × segments scan. A POI behind either end is out.
  function corridor(n){
    const r = n.r;
    if (!r || r.dist <= n.along) throw Error('route');
    const i = Math.max(n.si || 0,n.legStart || 0);
    const coords = [rtAt(r.co,r.cum,n.along).reverse(),...r.co.slice(i+1)];
    const grid = new Map(), cell = (x,y) => x+','+y;
    let at = n.along;
    for (let j=1;j<coords.length;j++){
      const a = coords[j-1], b = coords[j], len = nvM(a,b);
      if (!len) continue;
      const segment = {a,b,len,at};
      const cos = Math.max(.01,Math.cos(a[1]*Math.PI/180));
      const dx = .009/cos;
      for (let x=Math.floor((Math.min(a[0],b[0])-dx)*10);x<=Math.floor((Math.max(a[0],b[0])+dx)*10);x++){
        for(let y=Math.floor((Math.min(a[1],b[1])-.009)*20);y<=Math.floor((Math.max(a[1],b[1])+.009)*20);y++){
          const key=cell(x,y);
          if (!grid.has(key)) grid.set(key,[]);
          grid.get(key).push(segment);
        }
      }
      at += len;
    }
    function project(p){
      const cos = Math.cos(p.la*Math.PI/180);
      let best=801, pos, outside;
      for (const {a,b,len,at} of grid.get(cell(Math.floor(p.lo*10),Math.floor(p.la*20)))||[]){
        const x=(p.lo-a[0])*cos, y=p.la-a[1], u=(b[0]-a[0])*cos, v=b[1]-a[1];
        const t=(x*u+y*v)/(u*u+v*v);
        const k=Math.max(0,Math.min(1,t)), distance=Math.hypot(x-k*u,y-k*v)*111195;
        if (distance<best){
          best=distance; pos=at+k*len;
          outside=at===n.along && t<0 || at+len>=r.dist-1 && t>1;
        }
      }
      if (outside || best>800 || pos<n.along || pos>r.dist+1) return;
      return {...p,at:pos,w:[ahead(pos-n.along),p.w].filter(Boolean).join(' · ')};
    }
    return {coords,project};
  }
  const categories = ['Charging','Food','Coffee','Shop','Toilets','Type to search'];
  const filters = [null,'amenity~"^(restaurant|fast_food|food_court)$"','amenity=cafe','shop~"^(supermarket|convenience|grocery)$"','amenity=toilets'];
  async function along(n,category,signal){
    const {coords,project} = corridor(n);
    let places = [];
    if (!category){
      // Use only local station registers, even when crossing a border.
      const match = typeof stationFilter === 'object' && stationFilter?.matches;
      const countries = new Set([stShown]);
      for (let i=0;i<coords.length;i+=40) countries.add(ccAt([coords[i][1],coords[i][0]],true));
      const seen = new Set();
      for (const code of countries){
        if (!code || !/^[a-z]{2}$/.test(code)) continue;
        const d = ST[code] || await fetch('stations/'+code+'.json',{signal}).then(r=>r.ok?r.json():null);
        if (!d) continue;
        for (const x of d.s){
          if (match && !match(d,x)) continue;
          const key=x[0]+','+x[1];
          if (seen.has(key)) continue;
          seen.add(key);
          const p = project({la:x[0],lo:x[1],n:x[5] || d.ops[x[4]] || Tf('Charging station'),op:d.ops[x[4]]||'',w:x[2]?x[2]+' kW':''});
          if (p) places.push(p);
        }
      }
    } else {
      // One POST per tap. Thin the query to ~100 m and check the returned
      // centres against the original geometry locally.
      let last;
      const path = coords.filter((p,i)=>{
        if (last && i<coords.length-1 && nvM(last,p)<100) return false;
        last=p; return true;
      }).map(([lon,lat])=>lat.toFixed(5)+','+lon.toFixed(5)).join(',');
      const q='[out:json][timeout:12];nwr['+filters[category]+'](around:900,'+path+');out center;';
      const res = await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal,
        headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q)});
      if (!res.ok) throw Error('Overpass');
      const data = await res.json();
      if (data.remark || !Array.isArray(data.elements)) throw Error('Overpass');
      for (const el of data.elements){
        const center=el.center||el;
        const p=project({la:center.lat,lo:center.lon,n:el.tags?.['name:'+lang] || el.tags?.name || el.tags?.brand || Tf(categories[category])});
        if (p) places.push(p);
      }
    }
    return places.filter(p=>p.at>n.along+1).sort((a,b)=>a.at-b.at).slice(0,24);
  }

  // Compare with the current Valhalla driving time (no charging or dwell).
  // Use a single summary request per candidate, without navReq's wider retry.
  let estimate, estimateQueue=Promise.resolve();
  function cancelEstimates(){
    estimate?.abort();
    estimate=null;
  }
  function detours(n,places,removing,paint){
    cancelEstimates();
    if (!n?.r || n.busy || NAVK!=='valhalla' || NAVU!=='https://route.vardan.systems') return;
    const run=estimate=new AbortController(), r=n.r, along=n.along, via=n.stops.slice();
    const base=navRemT(), [lat,lon]=rtAt(r.co,r.cum,along);
    const cache=r.detours ||= new Map();
    const current=()=>!run.signal.aborted && NV===n && n.r===r;
    const jobs=[];
    for (const [i,p] of places.slice(0,3).entries()){
      if (p.extra!=null || same(n.d,p)) continue;
      const order=via.slice();
      if (removing) order.splice(i,1);
      else {
        if (via.some(s=>same(s,p))) continue;
        order.splice(insertAt(n,via,n.d,p),0,p);
      }
      const locations=[{lat,lon},...order.concat(n.d).map(x=>({lat:x.la,lon:x.lo}))];
      const key=JSON.stringify([Math.floor(along/100),removing,locations.slice(1)]);
      const show=value=>{
        if (value>0 && current()){ p.extra=value; if (removing) p.extraFor=stopKey(via); paint(i,p); }
      };
      if (cache.has(key)){ show(cache.get(key)); continue; }
      jobs.push({key,locations,show});
    }
    estimateQueue=estimateQueue.then(async()=>{
      for (const {key,locations,show} of jobs){
        if (!current()) break;
        const request=new AbortController(), abort=()=>request.abort();
        const timeout=setTimeout(abort,5000);
        run.signal.addEventListener('abort',abort,{once:true});
        try {
          const q={locations:locations.map(p=>({...p,search_cutoff:2000})),costing:'auto',directions_type:'none',units:'kilometers'};
          const response=await fetch('https://route.vardan.systems/route?json='+encodeURIComponent(JSON.stringify(q)),
            {signal:request.signal,redirect:'error'});
          if (!response.ok) continue;
          const time=(await response.json()).trip?.summary?.time;
          if (!current() || request.signal.aborted || !Number.isFinite(time) || time<=0) continue;
          const delta=(removing ? base-time : time-base);
          const minutes=delta>0 ? Math.max(1,Math.round(delta/60)) : 0;
          if (cache.size>=128) cache.delete(cache.keys().next().value);
          cache.set(key,minutes);
          show(minutes);
        } catch { /* Optional estimate. Never block an action or fall back. */ }
        finally {
          clearTimeout(timeout);
          run.signal.removeEventListener('abort',abort);
        }
      }
    });
    return estimateQueue;
  }

  const dialog = add(document.body,'dialog','ev-modal ev-search-page');
  dialog.innerHTML = '<div><input class="ev-well" type="search" id="ev-query" autocomplete="off" data-tr placeholder="Search places or stations"><button class="ev-key" aria-label="Close">×</button></div><div class="ev-results" data-raw></div>';
  let seq = 0, timer, ctl;
  function cancel(){ cancelEstimates(); if (confirmTarget.open) confirmTarget.close(); seq++; clearTimeout(timer); ctl?.abort(); }
  dialog.onclose = cancel;
  one('button',dialog).onclick = ()=>dialog.close();
  function openSearch(asStop=false){
    if (NV) return quick();
    dialog.asStop=asStop;
    const q = $('ev-query'); q.value=''; dialog.showModal(); q.focus(); typed(q,one('.ev-results',dialog));
  }
  $('ev-query').oninput = e=>typed(e.target,one('.ev-results',dialog));
  mapSearchKeys($('ev-query'),one('.ev-results',dialog));
  function results(box,places,estimateNow=true){
    box.replaceChildren(); box.scrollTop=0;
    const stopButtons=new Map();
    if (!places.length) box.textContent=Tf('Could not find that place.');
    for (const p of places){
      const item = add(box,'article','ev-result','<b dir="auto">'+hesc(p.n)+'</b><small>'+hesc(p.w||p.op||'')+'</small>');
      const buttons = add(item,'div','ev-actions');
      const go = button(NV?'Change destination':'Directions',NV?'':icon('go',20)+tr('Directions'),()=>{
        if (NV) changeDestination(p);
        else if (dialog.open){ dialog.close(); routeTo({...navPlace(p),streetOnly:p.streetOnly,streetQuery:p.streetQuery,stops:draft.slice()}); }
      },NV?'ev-key':'ev-yellow');
      const stop = button('Add stop','',()=>{ if (!NV) dialog.close(); addStop(p); },NV?'ev-yellow':'ev-key');
      stopButtons.set(p,stop);
      stop.disabled = same(NV?.d||RT,p) || (NV?.busy?.edit?.via||NV?.stops||RT?.stops||draft).some(s=>same(s,p));
      buttons.append(...(NV?[stop,go]:[go,stop]));
    }
    if (NV && estimateNow) detours(NV,places,false,(_,p)=>{
      const stop=stopButtons.get(p);
      add(stop,'bdi','ev-extra',hesc(extraTime(p.extra)));
      stop.setAttribute('aria-label',Tf('Add stop')+' '+extraTime(p.extra));
    });
  }
  let submission;
  let favouriteSelection;
  function cancelForm(){
    favouriteSelection=null;
    if (!submission) return;
    submission.abort(); submission=null; $('rp-out').textContent='';
  }
  function limit(input){
    const q=input.value.slice(0,200).replace(/[\uD800-\uDBFF]$/,'');
    if (input.value!==q) input.value=q;
    return q.trim();
  }
  function timedRequest(){
    const request=new AbortController();
    const t=setTimeout(()=>request.abort(),8000);
    request.finish=()=>clearTimeout(t);
    request.signal.addEventListener('abort',request.finish,{once:true});
    return request;
  }
  for (const id of ['rp-a','rp-b']){
    const input=$(id);
    input.maxLength=200;
    input.addEventListener('input',()=>{limit(input); cancelForm(); input.lookup?.abort();},true);
  }
  $('rp-sw').addEventListener('click',cancelForm);
  async function suggest(input,q){
    input.lookup?.abort();
    const request=input.lookup=timedRequest();
    try { return await photonSuggestions(q,request.signal); }
    finally { request.finish(); }
  }
  async function submitRoute(a,b,out){
    const key=JSON.stringify([a,b,draft]);
    if (NV || submission?.key===key) return;
    cancelForm();
    $('rp-a').lookup?.abort(); $('rp-b').lookup?.abort();
    const request=submission=timedRequest();
    request.key=key;
    out.textContent=Tf('Working out the route…');
    try {
      const [from,to]=await Promise.all([a && pick($('rp-a'),a,request.signal),pick($('rp-b'),b,request.signal)]);
      if (submission!==request || NV || request.signal.aborted) return;
      routeTo({la:to.la,lo:to.lo,n:to.n||b,streetOnly:to.streetOnly,streetQuery:to.streetQuery,from:a,me:from?[from.la,from.lo]:null,stops:draft.slice()});
    } catch (error) {
      if (submission===request) placeError(out,error);
    } finally {
      request.abort();
      if (submission===request) submission=null;
    }
  }
  function typed(input,box){
    cancel();
    input.maxLength=200;
    const token=seq, q=limit(input), data=ST[stShown], me=NEARME||RT?.me;
    const recent = [...favs(),...navRecent()];
    const local = [], needle=q.toLocaleLowerCase(lang);
    if (data) data.s.forEach(x=>{
      if (stationFilter && !stationFilter.matches(data,x)) return;
      const op=data.ops[x[4]], name=x[5]||op;
      if (!name || (!q && !me) || !(name+' '+op).toLocaleLowerCase(lang).includes(needle)) return;
      const k=me?km(me,x):0;
      local.push({n:name,la:x[0],lo:x[1],op:op||'',k,w:[op,me&&!NV?dist(k):'',prAt(data,x,stShown)].filter(Boolean).join(' · ')});
    });
    local.sort((a,b)=>a.k-b.k);
    const draw = (hits,settled=true)=>{
      if (token!==seq) return;
      const seen = new Set();
      let places=[...hits,...recent.filter(x=>navPlace(x).n.toLocaleLowerCase(lang).includes(needle)),...local].filter(x=>{
        const key=x.la+','+x.lo; if (seen.has(key)) return false; seen.add(key); return true;
      });
      if (NV){
        if (!NV.r || NV.r.dist<=NV.along) places=[];
        else {
          const {project}=corridor(NV);
          places=places.map(project).filter(p=>p && p.at>NV.along+1).sort((a,b)=>a.at-b.at);
        }
      }
      const shown=places.slice(0,20);
      results(box,shown,settled);
      if (settled) addMapSearch(box,q,shown);
      if (!q && (!NV || Object.keys(savedPlaces()).length)){
        const top=document.createElement('div');
        top.className='ev-places-search'; placeButtons(top,false,!!NV || dialog.asStop);
        if (!places.length) box.replaceChildren();
        box.prepend(top);
      }
    };
    draw([],q.length<2);
    if (q.length>=2) timer=setTimeout(()=>{
      const request=ctl=timedRequest();
      photonSuggestions(q,request.signal).then(draw).catch(()=>draw([])).finally(request.finish);
    },220);
  }
  // MapLibre centres the vehicle in the padded viewport. Aim 70% down
  // the exposed road, allowing for the 82px marker on very short maps.
  function drivePadding(h){
    const top=one('#nav .nav-hd').getBoundingClientRect().bottom;
    // Only the centre stop card can obscure the puck above the dashboard.
    const next=$('ev-next').getBoundingClientRect();
    const bottom=next.height?next.top:one('#nav .nav-bot').getBoundingClientRect().top;
    const road=Math.max(0,bottom-top);
    const target=top+Math.min(.7*road,Math.max(road/2,road-48));
    const delta=Math.round(2*target-h);
    return {top:Math.max(0,delta),bottom:Math.max(0,-delta),left:0,right:0};
  }
  function drive(el){
    clearWays();
    const hd = one('.nav-hd',el), find=$('nav-search');
    const bottom=one('.nav-bot',el);
    const instruction=add(one('.nav-tx',hd),'div','ev-maneuver');
    instruction.append($('nav-i'),$('nav-r'));
    $('nav-r').dir='auto';
    $('nav-i').dir='auto';
    const resize=new ResizeObserver(()=>{
      fit();
      const header=hd.offsetHeight, footer=bottom.offsetHeight;
      const room=el.clientHeight-header-footer;
      el.style.setProperty('--header-height',header+'px');
      el.style.setProperty('--footer-height',footer+'px');
      // Allow for the 184px tool column, the 60px stop row and their gaps.
      el.classList.toggle('ev-tools-row',room<278);
      el.classList.toggle('ev-credits-top',room<214);
      el.classList.toggle('ev-tools-inline',room<150);
      if (NV?.last && NV.mk) navFollow(NV.mk.getLngLat(),NV.mk.getRotation());
    });
    const gauge=button('Enter charge','',changeLevel,'ev-energy');
    gauge.id='ev-drive-energy'; gauge.dataset.raw=''; bottom.append(gauge);
    resize.observe(el); resize.observe(hd); resize.observe(bottom);
    const tools=add(hd,'div','ev-drive-tools');
    tools.append($('nav-cmp'),find,$('nav-v'));
    const assumed=add(hd,'div','ev-assumed','<span role="status" data-raw></span>');
    assumed.id='ev-assumed'; assumed.hidden=true;
    assumed.append(button('Enter battery level',icon('edit'),changeLevel),button('Close','×',()=>{
      delete NV.assumed; showAssumption(NV);
    }));
    find.innerHTML=icon('find',26);
    find.setAttribute('aria-label',Tf('Search along route'));
    find.onclick=()=>quick();
    const edit=button('Stops',icon('route',28),editor); edit.id='ev-edit-stops';
    const next=button('Stop','',editor); next.id='ev-next'; next.hidden=true; next.dataset.raw='';
    one('.nav-bot',el).append(edit,next); resize.observe(next);
    const speed=add(one('.nav-bot',el),'div','ev-dial ev-speed',icon('speed',108));
    speed.append($('nav-sp'));
    $('nav-cancel').onclick=navSearchClose;
    $('nav-panel').onkeydown=e=>{
      if (e.key==='Escape') navSearchClose();
      if (e.key==='Enter' && e.target===$('nav-q') && !e.isComposing){
        e.preventDefault(); one('#nav-results .ev-actions button:not(:disabled)')?.focus();
      }
    };
    $('nav-q').oninput=e=>typed(e.target,$('nav-results'));
    const fit=()=>{
      const v=window.visualViewport, panel=$('nav-panel');
      if (panel.hidden){
        if (speed.parentNode!==bottom) bottom.append(speed);
        return;
      }
      const h=v?.height || innerHeight, y=v?.offsetTop || 0;
      const quick=panel.dataset.mode==='quick';
      panel.classList.toggle('compact',h<520);
      if (speed.parentNode!==hd) hd.append(speed);
      const gap=h<520 ? 6 : speed.offsetWidth+18;
      const available=h-hd.offsetHeight-gap;
      const target=quick ? Math.min(370,h*.44) : h*.59;
      // A turned phone with the keyboard up leaves too little: keep a usable list.
      const height=Math.max(Math.min(170,h-56),Math.min(target,available));
      panel.style.top=(y+h-height)+'px';
      el.style.setProperty('--panel-top',panel.style.top);
      el.style.setProperty('--visible-top',y+'px');
      panel.style.height=height+'px';
    };
    window.visualViewport?.addEventListener('resize',fit);
    window.visualViewport?.addEventListener('scroll',fit);
    $('nav-panel').fit=fit;
    window.addEventListener('resize',fit);
  }
  function panel(mode,title){
    cancel();
    const box=$('nav-results'), p=$('nav-panel'), q=$('nav-q');
    p.hidden=false; p.dataset.mode=mode; q.hidden=mode!=='text'; q.value='';
    q.placeholder=Tf('Search along route'); q.setAttribute('aria-label',q.placeholder);
    one('.ev-panel-title',p)?.remove();
    $('ev-resume')?.remove();
    if (q.hidden && mode!=='quick'){
      q.blur(); const t=add(p.firstElementChild,'div','ev-panel-title');
      if (mode==='results') t.append(button('Search along route',icon('chev'),()=>quick(),'ev-key ev-back'));
      t.append(document.createTextNode(Tf(title)));
      q.after(t);
    }
    box.replaceChildren(); box.scrollTop=0; p.fit();
    return box;
  }
  function quick(asStop=false){
    if (!NV || NV.arrived) return;
    const box=panel('quick','Search along route');
    if (asStop && Object.keys(savedPlaces()).length) placeButtons(add(box,'div','ev-places-search'),false,true);
    categories.forEach((key,i)=>{
      const b=button(key,icon(['bolt','food','coffee','market','wc','keyboard'][i],44)+tr(key),()=>category(i),i?'ev-key':'ev-yellow');
      b.dataset.category=i; box.append(b);
    });
  }
  let shownCategory;
  async function category(i){
    if (i===5){
      const box=panel('text'); $('nav-q').focus(); typed($('nav-q'),box); return;
    }
    shownCategory=i;
    const n=NV, r=n.r, box=panel('results',categories[i]), token=seq;
    box.textContent='…'; ctl=new AbortController();
    timer=setTimeout(()=>ctl.abort(),15000);
    try {
      const hits=await along(n,i,ctl.signal);
      if (token===seq && n===NV){
        if (n.r===r) results(box,hits.filter(hit=>hit.at>n.along+1));
        else quick();
      }
    } catch(e){
      if (token===seq) box.textContent=Tf('Search unavailable. Try again later.');
    } finally { if (token===seq) clearTimeout(timer); }
  }
  function editorTime(){
    const info=one('#nav-results .ev-time');
    if (info && NV?.r && !NV.busy?.edit){
      const rows=document.querySelectorAll('#nav-results .ev-line [data-at]');
      rows.forEach((row,i)=>{
        if (NV.stops[i] && Number.isFinite(+row.dataset.at))
          one('small',row).textContent=stopDetail(NV.stops[i],Math.max(0,+row.dataset.at-NV.along));
      });
    }
    if (info) info.textContent=$('nav-eta').textContent+' · '+$('nav-rem').textContent;
  }
  function editor(){
    const n=NV;
    if (!n || n.arrived || confirmTarget.open) return;
    const box=panel('edit','Stops');
    add(box,'strong','ev-time'); editorTime();
    const back=button('Back to driving',icon('go')+tr('Back to driving'),navSearchClose,'ev-yellow');
    back.id='ev-resume';
    const edit=n.busy?.edit;
    const list=add(box,'div','ev-line');
    drawLine(list,edit?.via||n.stops,edit?.d||n.d,edit?null:n.r,n.leg);
    if (!edit) detours(n,n.stops,true,editorTime);
    box.append(button('Add stop',icon('plus')+tr('Add stop'),()=>quick(true),'ev-key'));
    box.after(back);
    if (myCar){
      const adjust=button('Enter battery level',icon('edit')+tr('Enter battery level'),changeLevel,'ev-key');
      adjust.id='ev-drive-level'; box.append(adjust);
    }
    add(box,'div','ev-charge').id='ev-charging'; if (n.plan) showCharge(n.plan);
  }

  // The dials open the original calculators. Their readouts are derived
  // from the same inputs and published tariffs, including local currency.
  const prices = one('#pricing .acc-list');
  const dials = add(prices.parentNode,'div','ev-instruments');
  prices.before(dials);
  function openTool(detail){
    detail.open=true;
    detail.scrollIntoView({block:'start'});
    one('summary',detail).focus({preventScroll:true});
  }
  function instruments(){
    dials.replaceChildren();
    for (const linked of document.querySelectorAll('#pricing .ev-linked')) linked.classList.remove('ev-linked');
    const t=tarNow();
    function dial(id,title,symbol,value,unit,caption,body){
      const detail=$(id).closest('details');
      if (detail.hidden) return;
      const b=button(title,'<span class="ev-dial">'+icon('meter',124)+icon(symbol,19)+'<strong dir="auto">'+hesc(value)+'</strong><b>'+hesc(unit)+'</b></span>'+
        '<span><strong>'+hesc(title)+icon('chev')+'</strong><span class="ev-kicker">'+icon('slashes',14)+hesc(caption)+'</span>'+body+'</span>',
        ()=>openTool(detail),'ev-instrument');
      b.removeAttribute('aria-label');
      b.dataset.raw=''; b.dataset.detail=id; dials.append(b);
      detail.classList.add('ev-linked');
    }
    if (t){
      const cheapest = i=>t.nets.filter(n=>n[i]>0).sort((a,b)=>a[i]-b[i])[0];
      const ac=cheapest(1),dc=cheapest(2),net=dc||ac;
      if (net){
        const ties=ac && t.nets.filter(n=>n[1]===ac[1]).map(n=>n[0]);
        dial('pr-code',Tf('Prices'),'bolt',cfmt(net[2]||net[1],t),'/kWh',Tf('Cheapest %s',dc?'DC':'AC'),
          '<b>'+hesc(net[0])+'</b>'+(dc && ac ? '<small>AC '+hesc(cfmt(ac[1],t)+' · '+ties.join(', '))+'</small>' : ''));
      }
      const cost=$('c-total').textContent;
      const selected=t.nets.slice().sort((a,b)=>netMin(a)-netMin(b))[+$('c-net').value];
      if (cost && selected && +$('c-batt').value>0 && +$('c-to').value>+$('c-from').value){
        const useDC=$('c-type').value==='dc' ? !!selected[2] : !selected[1];
        const rate=selected[useDC?2:1];
        const car=myCar && +$('c-batt').value===Math.round(myCar[1]) && $('hw-car').textContent.split(' · ')[0];
        if(rate) dial('c-total',Tf('Charge cost'),'tools',cost,$('c-energy').textContent.split(' × ')[0],
          pct($('c-from').value)+' → '+pct($('c-to').value),
          (car ? '<b>'+hesc(car)+'</b>' : '')+'<small>'+hesc(selected[0]+(useDC?' DC':' AC')+' · '+cfmt(rate,t)+'/kWh')+'</small>');
      }
      const fees=t.nets.filter(n=>n[3] && !n[3].app).map(n=>[n[0],idleFee(n[3],piIdle,!!n[2])])
        .filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1]);
      const time=piIdle ? fmtMin(piIdle) : '0 '+Tf('min');
      if (fees.length) dial('pi-idles',Tf('%s idle fee',time),'clock',cfmt(fees[0][1],t),time,Tf('After charging'),
        fees.slice(0,3).map(([name,v])=>'<span class="ev-fee">'+hesc(name)+'<b>'+hesc(cfmt(v,t))+'</b></span>').join(''));
    }
    const shortcuts=add(dials,'div','ev-shortcuts');
    if (defterButton) shortcuts.append(defterButton);
    if (tarifemButton) shortcuts.append(tarifemButton);
    if (FIYAT) shortcuts.append(fiyatButton);
    if (siteraporButton) shortcuts.append(siteraporButton);
    for(const [id,name,symbol] of [['ph-h','Cheapest network today','cheap'],['bill','Receipt check','receipt'],['invest','Home charging and solar','home']]){
      const target=id==='invest' ? one('#pricing .mc-go') : $(id).closest('details');
      if (!target || target.hidden) continue;
      const link=button(name,icon(symbol,20)+'<span>'+tr(name)+'</span>'+icon('chev',18),
        ()=>id==='invest' ? target.click() : openTool(target));
      link.dataset.detail=id;
      shortcuts.append(link);
      target.classList.add('ev-linked');
    }
  }
  function refresh(){
    rangeView(); instruments(); scheduleSlides();
    if (shortcuts.lang!==lang){ shortcuts.lang=lang; routeFavourites(); }
    if (RT && !NV) mergePlan(RT);
    if (draft.length) drawLine(draftLine,draft);
    $('wx-icon').closest('.wx').classList.toggle('ev-no-weather',!wx.live);
  }
  const observer = new MutationObserver(refresh);
  for (const id of ['c-total','pi-idles','car-range','hw-car','wx-temp']) observer.observe($(id),{childList:true});
  if (COMMON){
    $('cm-feed').addEventListener('click',e=>{
      const bar=e.target.closest('.cm-bar');
      if (!bar) return;
      const toggle=e.target.closest('.ev-react');
      const open=toggle && !bar.classList.contains('ev-expanded');
      bar.classList.toggle('ev-expanded',!!open);
      one('.ev-react',bar)?.setAttribute('aria-expanded',String(!!open));
    });
  }
  function decorateFeed(){
    for (const bar of document.querySelectorAll('#cm-feed .cm-bar')){
      if (one('.ev-react',bar)) continue;
      const react=button('React',icon('up',20)+tr('React'),null,'ev-key ev-react');
      react.setAttribute('aria-expanded','false');
      bar.prepend(react);
      one('.cm-k .vh',bar).classList.remove('vh');
    }
  }
  function back(){
    if (location.hash!=='#locations') return false;
    if (RT){ rtClear(); return true; }
    if (detail){ closeDetail(); return true; }
    if (!low() || frame || drag){ setSheet('closed'); return true; }
    return false;
  }
  return {scheduleSlides,tapWay,ways,routeLevel,driveLevel,isPlace,carFavourites,routeFavourites,receiveFavourites,leaveDrive,progress,arrivalDelay,pickWay,theme,nightAt,back,clearEditError,editError,externalNotice,locationOff,cancelForm,submitRoute,suggest,drivePadding,editorTime,mergePlan,consume,chargeUsed,chargeSeconds,vehicle:icon('vehicle',62),refresh,welcome,map,mapMode,palette,tabs,credits,chargingPlan,radar:icon('radar',23),chargeRow,site,plan,planError,eta,drive,editor,cancel,replan,charge,arrived,
    decorateFeed,along,addStop,editStops,fitPreview,remainingPlan,draft:()=>draft.slice(),entered:()=>entered};
})();

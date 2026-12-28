// Evpark push: the alert texts in the app's 14 languages, the languages, and the range factor and temperature format
// they use. Kept apart from worker.js so the local test can read them: a Worker module exports only its handlers.
export const LANGS = ['en', 'tr', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'pl', 'ru', 'ar', 'ko', 'zh', 'ja'];

// What each alert says, in the app's languages: [title, body]. {t} the night's lowest temperature, {p} the range lost,
// {s} a shared charger page's name (the residents' own text) and {u} the number of the charge point that came free.
export const TX = {
  // {s} is an optional public station name followed by a separator.
  available: {
    en: ['A charge point became available', '{s}The data may be delayed. Tap to check before you go.'],
    tr: ['Bir şarj noktası boşaldı', '{s}Veriler gecikebilir. Yola çıkmadan kontrol etmek için dokunun.'],
    de: ['Ein Ladepunkt wurde frei', '{s}Die Daten können verzögert sein. Tippen Sie hier, um vor der Fahrt nachzusehen.'],
    es: ['Se ha liberado un punto de carga', '{s}Los datos pueden llegar con retraso. Toca para comprobarlo antes de salir.'],
    fr: ['Un point de recharge s’est libéré', '{s}Les données peuvent arriver en retard. Touchez pour vérifier avant de partir.'],
    it: ['Si è liberato un punto di ricarica', '{s}I dati possono arrivare in ritardo. Tocca per verificare prima di partire.'],
    pt: ['Ficou livre um ponto de carregamento', '{s}Os dados podem chegar com atraso. Toque para verificar antes de sair.'],
    nl: ['Er is een laadpunt vrijgekomen', '{s}De gegevens kunnen vertraagd zijn. Tik om te controleren voordat je vertrekt.'],
    pl: ['Zwolnił się punkt ładowania', '{s}Dane mogą docierać z opóźnieniem. Dotknij, aby sprawdzić przed wyjazdem.'],
    ru: ['Освободилась точка зарядки', '{s}Данные могут запаздывать. Нажмите, чтобы проверить перед выездом.'],
    ar: ['أصبحت نقطة شحن متاحة', '{s}قد تتأخر البيانات. اضغط للتحقق قبل الانطلاق.'],
    ko: ['충전기에 자리가 났습니다', '{s}정보가 늦게 도착할 수 있습니다. 출발 전에 눌러서 확인하세요.'],
    zh: ['有充電樁空出來了', '{s}資料可能有延遲。出發前請點一下確認。'],
    ja: ['充電器が空きました', '{s}情報が遅れることがあります。出発前にタップしてご確認ください。']
  },
  price: {
    en: ['{s} prices have changed', 'Tap to see the new rates and what a charge costs.'],
    tr: ['{s} fiyatları değişti', 'Yeni tarifeyi ve şarj maliyetini görmek için dokunun.'],
    de: ['Preisänderung bei {s}', 'Tippen Sie hier für die neuen Preise und Ihre Ladekosten.'],
    es: ['Han cambiado los precios de {s}', 'Toque para ver las nuevas tarifas y el coste de la recarga.'],
    fr: ['Les tarifs de {s} ont changé', 'Touchez pour voir les nouveaux tarifs et le coût de votre recharge.'],
    it: ['Sono cambiate le tariffe di {s}', 'Tocchi per vedere le nuove tariffe e il costo della ricarica.'],
    pt: ['Os preços de {s} mudaram', 'Toque para ver as novas tarifas e o custo do carregamento.'],
    nl: ['Nieuwe tarieven bij {s}', 'Tik voor de nieuwe tarieven en de kosten van je laadbeurt.'],
    pl: ['Zmiana cen w sieci {s}', 'Dotknij, aby zobaczyć nowe stawki i koszt ładowania.'],
    ru: ['Цены в сети {s} изменились', 'Нажмите, чтобы узнать новые тарифы и стоимость зарядки.'],
    ar: ['تغيّرت أسعار {s}', 'اضغط للاطّلاع على التعرفة الجديدة وتكلفة الشحن.'],
    ko: ['{s} 충전 요금 변경', '새 요금과 충전 비용을 확인하려면 누르세요.'],
    zh: ['{s} 充電費率已調整', '點一下查看新費率和充電費用。'],
    ja: ['{s} の料金が変わりました', 'タップして新しい料金と充電費用を確認できます。']
  },
  broken: {
    en: ['Favourite charger reported out of order', 'A driver reported it a moment ago. Tap to see it and the chargers nearby.'],
    tr: ['Favori istasyonunuz arızalı bildirildi', 'Bir sürücü az önce bildirdi. Görmek ve yakındaki istasyonlara bakmak için dokunun.'],
    de: ['Lieblingsladestation als außer Betrieb gemeldet', 'Ein Fahrer hat das gerade gemeldet. Tippen Sie, um sie und Ladestationen in der Nähe zu sehen.'],
    es: ['Su estación favorita, reportada fuera de servicio', 'Un conductor lo acaba de reportar. Toque para verla, junto con las estaciones cercanas.'],
    fr: ['Votre borne favorite signalée hors service', 'Un conducteur vient de la signaler. Touchez pour la voir, ainsi que les bornes proches.'],
    it: ['Stazione preferita segnalata fuori servizio', 'Un conducente l’ha appena segnalata. Tocchi per vederla insieme alle stazioni vicine.'],
    pt: ['Posto favorito reportado fora de serviço', 'Um condutor acabou de o reportar. Toque para o ver, e aos postos próximos.'],
    nl: ['Favoriet laadstation gemeld als buiten gebruik', 'Een bestuurder heeft het net gemeld. Tik om het te zien, samen met laadstations in de buurt.'],
    pl: ['Ulubiona stacja zgłoszona jako nieczynna', 'Kierowca właśnie to zgłosił. Dotknij, aby ją zobaczyć i sprawdzić pobliskie stacje.'],
    ru: ['Избранная станция: сообщили о неисправности', 'Водитель только что сообщил об этом. Нажмите, чтобы посмотреть её и станции рядом.'],
    ar: ['تم الإبلاغ عن تعطل محطتك المفضلة', 'أبلغ سائق عن ذلك قبل قليل. اضغط لرؤيتها ورؤية المحطات القريبة.'],
    ko: ['즐겨찾는 충전소에 고장 신고가 들어왔습니다', '방금 한 운전자가 신고했습니다. 눌러서 해당 충전소와 근처 충전소를 확인하세요.'],
    zh: ['您收藏的充電站被回報故障', '剛有駕駛回報。點一下即可查看該站及附近的充電站。'],
    ja: ['お気に入りの充電ステーションに故障の報告', 'ドライバーがたった今報告しました。タップしてその場所と近くの充電ステーションを確認できます。']
  },
  queue: {
    en: ['Queue at your favourite charger', 'A driver reported a queue a moment ago. Tap to see it and the chargers nearby.'],
    tr: ['Favori istasyonunuzda sıra var', 'Bir sürücü az önce sıra olduğunu bildirdi. Görmek ve yakındaki istasyonlara bakmak için dokunun.'],
    de: ['Warteschlange an Ihrer Lieblingsladestation', 'Ein Fahrer hat gerade eine Warteschlange gemeldet. Tippen Sie, um sie und Ladestationen in der Nähe zu sehen.'],
    es: ['Hay cola en su estación favorita', 'Un conductor acaba de reportar una cola. Toque para verla, junto con las estaciones cercanas.'],
    fr: ['File d’attente à votre borne favorite', 'Un conducteur vient de signaler une file d’attente. Touchez pour la voir, ainsi que les bornes proches.'],
    it: ['C’è coda alla stazione preferita', 'Un conducente ha appena segnalato una coda. Tocchi per vederla insieme alle stazioni vicine.'],
    pt: ['Há fila no seu posto favorito', 'Um condutor acabou de reportar uma fila. Toque para a ver, e aos postos próximos.'],
    nl: ['Wachtrij bij uw favoriete laadstation', 'Een bestuurder heeft net een wachtrij gemeld. Tik om die te zien, samen met laadstations in de buurt.'],
    pl: ['Kolejka na ulubionej stacji', 'Kierowca właśnie zgłosił kolejkę. Dotknij, aby ją zobaczyć i sprawdzić pobliskie stacje.'],
    ru: ['Очередь на избранной станции', 'Водитель только что сообщил об очереди. Нажмите, чтобы посмотреть станцию и станции рядом.'],
    ar: ['يوجد انتظار في محطتك المفضلة', 'أبلغ سائق عن طابور انتظار قبل قليل. اضغط لرؤيتها ورؤية المحطات القريبة.'],
    ko: ['즐겨찾는 충전소에 대기 줄이 있습니다', '방금 한 운전자가 대기 줄을 신고했습니다. 눌러서 해당 충전소와 근처 충전소를 확인하세요.'],
    zh: ['您收藏的充電站需排隊', '剛有駕駛回報需要排隊。點一下即可查看該站及附近的充電站。'],
    ja: ['お気に入りの充電ステーションで順番待ち', 'ドライバーがたった今、順番待ちを報告しました。タップしてその場所と近くの充電ステーションを確認できます。']
  },
  cold: {
    en: ['Frost tonight, down to {t}', 'Expect about {p}% less range in the morning. If you can, warm the car while it is still plugged in.'],
    tr: ['Bu gece don bekleniyor, en düşük {t}', 'Sabah menzil yaklaşık %{p} kısa olur. Mümkünse aracı fişteyken ısıtın.'],
    de: ['Heute Nacht Frost, bis {t}', 'Morgen früh etwa {p} % weniger Reichweite. Heizen Sie das Auto möglichst vor, solange es noch am Ladekabel hängt.'],
    es: ['Helada esta noche, hasta {t}', 'Por la mañana tendrá cerca de un {p} % menos de autonomía. Si puede, climatice el coche mientras sigue enchufado.'],
    fr: ['Gel cette nuit, jusqu’à {t}', 'Comptez environ {p} % d’autonomie en moins demain matin. Si possible, préchauffez la voiture tant qu’elle est branchée.'],
    it: ['Gelo stanotte, fino a {t}', 'Domattina circa il {p}% di autonomia in meno. Se può, scaldi l’auto mentre è ancora collegata alla presa.'],
    pt: ['Geada esta noite, até {t}', 'De manhã conte com cerca de {p}% menos autonomia. Se puder, aqueça o carro enquanto ainda está ligado à tomada.'],
    nl: ['Vannacht vorst, tot {t}', 'Reken morgenochtend op ongeveer {p}% minder bereik. Verwarm de auto zo mogelijk voor terwijl hij nog aan de lader hangt.'],
    pl: ['Dziś w nocy mróz, do {t}', 'Rano zasięg będzie mniejszy o około {p}%. Jeśli możesz, ogrzej samochód, póki jest jeszcze podłączony.'],
    ru: ['Ночью мороз, до {t}', 'Утром запас хода будет примерно на {p}% меньше. По возможности прогрейте машину, пока она ещё на зарядке.'],
    ar: ['صقيع الليلة، حتى {t}', 'توقّع مدى أقل بنحو {p}% في الصباح. إن أمكن، دفّئ السيارة وهي ما زالت موصولة بالشاحن.'],
    ko: ['오늘 밤 영하, 최저 {t}', '아침에는 주행 가능 거리가 약 {p}% 줄어듭니다. 가능하면 충전기에 연결된 상태에서 차를 미리 데워 두세요.'],
    zh: ['今晚低溫結霜，最低 {t}', '明早續航約減少 {p}%。可以的話，請在車輛仍接著充電時先預熱。'],
    ja: ['今夜は氷点下、最低 {t}', '朝は航続距離が約{p}%短くなります。可能なら、充電ケーブルにつないだまま車を暖めておきましょう。']
  },
  turn: {
    en: ['{s}: your turn', 'Charge point {u} is free. Tap to see it, and say when you plug in.'],
    tr: ['{s}: sıra sende', '{u} numaralı ünite boşaldı. Görmek için dokun; taktığında Evpark’ta söyle.'],
    de: ['{s}: du bist dran', 'Ladepunkt {u} ist frei. Tippe, um ihn zu sehen, und gib Bescheid, wenn du ansteckst.'],
    es: ['{s}: es tu turno', 'El cargador {u} está libre. Toca para verlo y avisa cuando enchufes.'],
    fr: ['{s} : c’est votre tour', 'La borne {u} est libre. Touchez pour la voir et signalez quand vous branchez.'],
    it: ['{s}: tocca a te', 'La colonnina {u} è libera. Tocca per vederla e segnala quando colleghi l’auto.'],
    pt: ['{s}: é a sua vez', 'O carregador {u} está livre. Toque para o ver e avise quando ligar o carro.'],
    nl: ['{s}: jij bent aan de beurt', 'Laadpunt {u} is vrij. Tik om het te zien en meld het als je inplugt.'],
    pl: ['{s}: Twoja kolej', 'Ładowarka {u} jest wolna. Dotknij, aby ją zobaczyć, i daj znać, gdy podłączysz auto.'],
    ru: ['{s}: ваша очередь', 'Зарядный пост {u} свободен. Нажмите, чтобы открыть, и отметьте, когда подключитесь.'],
    ar: ['{s}: حان دورك', 'الشاحن رقم {u} متاح الآن. اضغط لرؤيته، وأخبر الآخرين عندما توصل سيارتك.'],
    ko: ['{s}: 차례가 되었어요', '{u}번 충전기가 비었습니다. 눌러서 확인하고, 연결하면 알려 주세요.'],
    zh: ['{s}：輪到你了', '{u} 號充電樁空出來了。點一下查看，插上後記得告訴大家。'],
    ja: ['{s}：あなたの番です', '{u}番の充電器が空きました。タップして確認し、接続したら知らせてください。']
  },
  reply: {
    en: ['New reply to your comment', 'Tap to read it in Community.'],
    tr: ['Yorumunuza yanıt geldi', 'Topluluk’ta okumak için dokunun.'],
    de: ['Neue Antwort auf Ihren Kommentar', 'Tippen Sie, um sie in der Community zu lesen.'],
    es: ['Nueva respuesta a su comentario', 'Toque para leerla en Comunidad.'],
    fr: ['Nouvelle réponse à votre commentaire', 'Touchez pour la lire dans Communauté.'],
    it: ['Nuova risposta al suo commento', 'Tocchi per leggerla in Community.'],
    pt: ['Nova resposta ao seu comentário', 'Toque para a ler em Comunidade.'],
    nl: ['Nieuwe reactie op uw bericht', 'Tik om die te lezen in Community.'],
    pl: ['Nowa odpowiedź na Twój komentarz', 'Dotknij, aby przeczytać ją w Społeczności.'],
    ru: ['Новый ответ на ваш комментарий', 'Нажмите, чтобы прочитать его в Сообществе.'],
    ar: ['رد جديد على تعليقك', 'اضغط لقراءته في المجتمع.'],
    ko: ['내 댓글에 새 답글이 달렸습니다', '눌러서 커뮤니티에서 확인하세요.'],
    zh: ['您的留言有新回覆', '點一下即可在社群中閱讀。'],
    ja: ['あなたのコメントに新しい返信', 'タップしてコミュニティで読めます。']
  }
};

// The app's range at a temperature, as a share of the range at 20 °C (the same table as factor() in index.html)
export function factor(t) { const p = [[-20, .6], [-10, .7], [0, .8], [10, .92], [20, 1], [25, 1], [35, .9], [45, .82]];
  if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return .82; }
export const deg = (l, t) => { t = Math.round(t); return t + '°C' + (l === 'en' ? ' (' + Math.round(t * 9 / 5 + 32) + '°F)' : ''); };

// Inserted inside the app closure before the first language selection.
if (NATIVE && NAVF.design) cockpit = (function(){
  Object.assign(I18N, {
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
  const label = add(settings,'label','','Appearance');
  const appearance = add(label,'select','','<option value="auto">System</option><option value="light">Day</option><option value="dark">Night</option>');
  appearance.setAttribute('data-tr','');
  appearance.value = ['dark','light'].includes(pref) ? pref : 'auto';
  appearance.onchange = () => { cmPut('evpark-theme',appearance.value); theme(); };
  theme();
  setInterval(() => { if (NV) theme(); },60000);
  settings.after($('wx-cities').closest('section'));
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
    add(main,'div','ev-art',icon('hero',390));
    add(main,'div','ev-intro','<h2 id="onb-h">Welcome to Evpark</h2><p>Find nearby chargers, compare prices and plan your route.</p>');
    const deck = add(main,'div','ev-deck ev-setup');
    deck.innerHTML = '<button data-go="1">'+icon('car',30)+'<span><b>Your car</b><small id="ev-choice" data-raw></small></span><span class="ev-key">Choose</span></button>'+
      '<button id="ev-location">'+icon('map',30)+'<span><b>Location access</b><small>See the stations nearest to you</small></span><span class="ev-key">Continue</span></button>'+
      '<button class="ev-yellow" id="ev-start"><span>Start</span>'+icon('arrow')+'</button>';
    $('ev-start').onclick = () => { done(); if (nearFrom.ok) meTrack(); };
    $('ev-location').onclick = () => {
      const b = $('ev-location'); b.disabled = true;
      const finish = ok => {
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
  const grip = button('Stations near me','<i></i>',()=>{
    const expanded=deck.classList.toggle('ev-expanded');
    grip.setAttribute('aria-expanded',String(expanded)); MAP?.resize();
  },'ev-grip');
  deck.append(grip);
  const summary = add(deck,'div','ev-summary');
  const list = add(deck,'div','ev-list');
  const search = button('Search places or stations',brand+'<span class="ev-well">'+icon('find')+'<span>Search places or stations</span></span>',openSearch,'ev-search ev-key');
  const planBox = $('rt');
  wrap.prepend(search,mapBox,planBox);
  const extra = [...wrap.children].filter(el => ![deck,search,mapBox,planBox,$('st-list')].includes(el));
  list.append($('st-list'),...extra);
  list.prepend(one('.st-bar',list));
  const battery = add(document.body,'dialog','ev-modal ev-deck');
  battery.innerHTML = '<form method="dialog"><label><b>Enter battery level</b><input id="ev-level" type="number" inputmode="numeric" required min="0" max="100"></label><div class="ev-actions"><button type="button" class="ev-key">Close</button><button class="ev-yellow">Save</button></div></form>';
  const level = $('ev-level'), initial = cmGet('evpark-level', null);
  let entered = initial != null;
  $('car-start').min = 0;
  if (entered) $('car-start').value = initial;
  $('car-start').oninput = () => { entered = true; cmPut('evpark-level',+$('car-start').value); refresh(); };
  one('button',battery).onclick = () => battery.close();
  one('form',battery).onsubmit = () => {
    $('car-start').value = level.value; $('car-start').dispatchEvent(new Event('input')); rtAgain();
  };
  function changeLevel(){
    level.value = entered ? $('car-start').value : ''; battery.showModal(); level.focus();
  }
  function chooseCar(){
    location.hash = '#home';
    if ($('car-card').hidden) $('car-open').click();
  }
  const profile = add($('mc-car'),'div','ev-profile card');
  $('fmc').before(profile);
  const parking = document.createElement('details');
  $('fmc').before(parking); add(parking,'summary','','Find my car'); parking.append($('fmc'));
  parking.setAttribute('data-tool','findcar'); toolsApply();
  const profileLoc = button('Location access',icon('map')+'<span>Location access</span>',()=>{ location.hash='#locations'; $('st-near').click(); });
  parking.before(profileLoc);
  function rangeView(){
    const value = +$('car-start').value, show = myCar && entered;
    const arc = '<svg class="ev-arc" viewBox="0 0 80 80" fill="none">'+['3 1',(entered ? value : 0)+' 101'].map((dash,i)=>
      '<path d="M15 65 A35.35 35.35 0 1 1 65 65" pathLength="100" stroke="var(--'+(i?'brass':'line')+')" stroke-width="6" stroke-dasharray="'+dash+'"/>').join('')+'</svg>';
    const dial = () => button('Enter battery level',arc+(entered ? pct(value)+icon('edit',16) : icon('battery',38)),changeLevel,'ev-dial ev-cell');
    const car = myCar ? $('hw-car').textContent : Tf('Choose your car');
    if ($('ev-choice')) $('ev-choice').textContent = car;
    const range = show ? Math.round(dv(myCar[2]*(wx.live ? factor(wx.t) : 1)*value/100)) : null;
    const name = button('Change car','<b>'+hesc(myCar ? car.split(' ').slice(0,2).join(' ') : Tf('Your car'))+'</b><small>'+hesc(myCar ? car.split(' ').slice(2).join(' ') || nf(myCar[1])+' kWh' : car)+'</small>',chooseCar,'ev-name');
    name.dataset.raw = '';
    const km = '<small>'+icon('slashes',14)+tr('Estimated range')+'</small><strong>' + range+' <em>'+dU()+'</em></strong>';
    summary.replaceChildren(dial(),name, show ? button('Estimated range',km,changeLevel,'ev-range') : button('Enter battery level','',changeLevel,'ev-yellow'));
    profile.hidden = !myCar;
    if (myCar){
      profile.innerHTML = '<div class="ev-range">'+ (show ? km : nf(myCar[1])+' kWh')+'</div>';
      profile.append(dial(),button('Enter battery level',icon('edit')+tr('Enter battery level'),changeLevel,'ev-yellow'));
    }
  }
  function map(m){
    const pins = [];
    function paint(){
      pins.splice(0).forEach(p => p.remove());
      const data = ST[stShown];
      if (!data || NV || RT || !LAY.st || !m.getLayer('st-pt')) return;
      const taken = [];
      const hits = m.queryRenderedFeatures({layers:['st-pt']});
      for (const hit of hits){
        const i = hit.properties.i, x = data.s[i]; if (!x) continue;
        const ll = [x[1],x[0]], p = m.project(ll);
        if (p.x < 56 || p.x > mapBox.clientWidth-78 || p.y < 113 || p.y > mapBox.clientHeight-16 ||
          taken.some(a => Math.abs(a.x-p.x)<108 && Math.abs(a.y-p.y)<54)) continue;
        const price = prAt(data,x,stShown);
        if (!price && !x[2]) continue;
        taken.push(p);
        const el = button('Charging station',price ? hesc(price.replace('/kWh',''))+'<small>/kWh</small>' : icon('bolt',14)+x[2]+' kW',
          e => { e.stopPropagation(); siteOpen(i); },'ev-tag');
        el.dataset.raw = ''; el.dir = 'ltr';
        pins.push(new maplibregl.Marker({element:el,anchor:'bottom',offset:[0,-10]}).setLngLat(ll).addTo(m));
        if (pins.length >= 14) break;
      }
    }
    m.on('idle',paint);
    m.on('movestart',()=>pins.splice(0).forEach(p => p.remove()));
    if (NV) { m.resize(); if (NV.r) navDraw(); pinStops(NV.stops); }
    else if (RT) pinStops(RT.stops||[]);
  }
  function site(c, sn){
    const row = one('#si-body .si-quick');
    $('si-body').prepend(row);
    $('si-body').append(row.lastElementChild);
    row.append(button('Add stop',icon('plus',18)+tr('Add stop'),()=>{
      $('site').close(); addStop({la:c[0],lo:c[1],n:sn || Tf('Charging station')});
    }));
    if (NV){
      const go=one('.go-rt',row);
      go.classList.remove('go-rt'); go.onclick=e=>{
        e.preventDefault(); $('site').close(); navEdit({la:c[0],lo:c[1],n:sn},[]);
      };
    }
    $('site').scrollTop = 0;
  }

  // Route card and in-drive editor share a single ordered list. Never edit
  // an in-flight request's array in place, even when two actions race.
  let draft = [], pending = null;
  const cta = one('.cta',planBox);
  const scroll = add(planBox,'div','ev-plan-scroll');
  const line = add(scroll,'div','ev-line');
  const arrival = add(planBox,'b','ev-arrival');
  const addButton = button('Add stop',icon('plus')+'<span>Add stop</span>',openSearch,'ev-add');
  scroll.append($('rt-wx'),$('rt-ways'),$('rt-al'),$('rt-cam'),$('rt-app'));
  const foot = add(planBox,'div','ev-foot');
  foot.append($('rt-m'),addButton);
  planBox.append(cta);
  const draftLine = add($('rp'),'div','ev-line');
  one('.rp-go').before(draftLine);
  draftLine.after(button('Add stop',icon('plus')+'<span>Add stop</span>',openSearch,'ev-add'));
  const same = (a,b) => a && b && a.la === b.la && a.lo === b.lo;
  function editStops(stops){
    if (NV) { navEdit(NV.d,stops); return; }
    if (!RT){
      draft = stops; location.hash = '#trip'; drawLine(draftLine,draft);
      return;
    }
    if (!pending && RT.alts) pending = RT;
    const d = {...navPlace(RT),me:RT.me,gps:RT.gps,from:RT.from,stops};
    routeTo(d);
  }
  function addStop(x){
    const stops = (NV ? NV.stops : RT ? RT.stops : draft) || [];
    if (stops.some(s=>same(s,x)) || same(NV ? NV.d : RT,x)) return;
    const order = stops.slice(), r = NV ? NV.r : RT?.alts?.[RT.ai];
    const before = r && x.at != null ? order.findIndex((s,i)=>r.cum[r.indices[i+(NV?.leg||0)]] > x.at) : -1;
    order.splice(before < 0 ? order.length : before,0,navPlace(x)); editStops(order);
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
      const row = point(s.n,i+1,m != null ? dist(Math.max(0,m-(NV?.along||0))/1000) : '');
      row.dataset.at = m;
      const change = (key,symbol,delta) => {
        const b = button(key,icon(symbol),()=>{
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
  let markers = [];
  function pinStops(stops){
    markers.splice(0).forEach(m => m.remove());
    const next = $('ev-next');
    if (next){
      next.hidden = !NV || !stops.length;
      if (!next.hidden){
        next.textContent = cln(Tf('Stop')) + stops[0].n;
        next.setAttribute('aria-label',next.textContent);
      }
    }
    if (!MAP) return;
    stops.forEach((s,i)=>{
      const el = button('Stop',String(i+1),e=>{ e.stopPropagation(); if (NV) editor(); else line.children[i+1]?.scrollIntoView({block:'nearest'}); },'ev-pin');
      markers.push(new maplibregl.Marker({element:el}).setLngLat([s.lo,s.la]).addTo(MAP));
    });
  }
  function plan(d){
    wrap.classList.toggle('ev-routing',!!d); deck.hidden = !!d;
    if (!d){ pending = null; pinStops([]); }
    else {
      const r = d.alts?.[d.ai];
      if (r){ pending=null; draft=[]; drawLine(draftLine,draft); }
      $('rt-go').disabled = !!(d.stops?.length && !r);
      arrival.textContent = '';
      if (d.inf && d.charges) { eta(d.inf[1]); mergePlan(d); }
      else drawLine(line,d.stops||[],d,r);
      pinStops(d.stops||[]); scroll.scrollTop = 0;
    }
    requestAnimationFrame(()=>MAP?.resize());
  }
  function planError(d){
    if (pending && pending !== d){
      const old = pending; pending = null; RT = old; plan(old); rtAgain(); rtWays(old);
      $('rt-n').textContent = old.n; rtFav(); navPick(stShown);
    }
    $('rt-m').textContent = Tf('Could not get a route. Check your connection and try again.');
  }
  function eta(min){
    arrival.textContent = min == null ? '' : Tf('Arrival %s',new Date(Date.now()+min*60000).toLocaleTimeString(nvLang(),{hour:'2-digit',minute:'2-digit'}));
  }
  // Keep suggestions distinct from confirmed waypoints. The route service
  // only sees a suggested charger after the driver accepts it.
  function mergePlan(d){
    drawLine(line,d.stops||[],d,d.alts?.[d.ai]);
    const charges=d.charges;
    if (!charges || !d.inf) return;
    const plan=one('#rt-al .rt-plan');
    if (!plan) return;
    const rows=[...plan.querySelectorAll('li:not(.end)')];
    const mins=charges.stops.reduce((total,s)=>total+s.min,0);
    if (!charges.fail && mins){
      eta(d.inf[1]+mins);
      arrival.textContent+=' · '+cln(Tf('Charging time'))+fmtMin(mins);
    }
    charges.stops.forEach((s,i)=>{
      const a=rows[i]?.querySelector('a'); if (!a) return;
      const at=s.o[0]*1000, x=s.o[1];
      const item=add(line,'div','ev-point ev-suggestion','<i>'+icon('bolt',17)+'</i><div>'+a.innerHTML+'</div>');
      const target={la:x[0],lo:x[1],at,n:a.dataset.n};
      const existing=(d.stops||[]).findIndex(p=>same(p,target));
      if(existing!==-1){
        const stop=line.querySelectorAll('[data-at]')[existing];
        stop.children[1].innerHTML=a.innerHTML; item.remove();
      } else {
        const before=[...line.querySelectorAll('[data-at]')].find(row=>Number(row.dataset.at)>at);
        item.append(button('Add stop',icon('plus'),()=>addStop(target)));
        (before||item.previousElementSibling).before(item);
      }
    });
    plan.classList.add('ev-merged');
  }
  function consume(n,at){
    if (!entered || !myCar || !n.plan) return;
    const d=n.plan, delta=Math.max(0,at-(n.furthest||0));
    n.furthest=Math.max(at,n.furthest||0);
    const range=myCar[2]*d.sf*(d.wx?.F || (wx.live?factor(wx.t):1));
    if (range>0) n.level=Math.max(0,n.level-delta/(10*range));
  }
  function chargeSeconds(n){
    const d=n.plan, p=d?.charges;
    if (!p || p.fail) return 0;
    return p.stops.reduce((sum,s)=>sum+(s.o[0]*1000+d.offset>n.along ? s.min*60 : 0),0);
  }
  function replan(n){
    n.furthest=0;
    const r = n.r, k = r.dist/1000, min = navDur(r)/60;
    pinStops(n.stops);
    const d = n.plan = {km:k,sf:rtSf(k,min),wxk:'drive',level:n.level,offset:0};
    if (myCar){ rtAlong(r.co,d); rtWx(r.co,d,k,min); }
    if (!$('nav-panel').hidden) editor();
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
      if (suggestion) target.at=d.offset+1000*suggestion.o[0];
      if (!NV.stops.some(s=>same(s,target))) a.append(button('Add stop','',()=>addStop(target)));
    }
    const plus = one('.rt-plus',area);
    if (plus){ plus.removeAttribute('id'); plus.onclick = ()=>plusOpen(''); }
  }
  function arrived(n){
    pinStops(n.stops);
    if (!n.r) return;
    const co = n.r.co.slice(n.legStart);
    const k = (n.r.dist - n.along)/1000, min = navRemT()/60;
    n.plan = {km:k,sf:rtSf(k,min),wxk:'remaining',level:n.level,offset:n.r.cum[n.legStart]};
    if (myCar){ rtAlong(co,n.plan); rtWx(co,n.plan,k,min); }
    if (!$('nav-panel').hidden) editor();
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
      return {...p,at:pos,w:[dist((pos-n.along)/1000),p.w].filter(Boolean).join(' · ')};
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
      const countries = new Set([stShown]);
      for (let i=0;i<coords.length;i+=40) countries.add(ccAt([coords[i][1],coords[i][0]],true));
      const seen = new Set();
      for (const code of countries){
        if (!code || !/^[a-z]{2}$/.test(code)) continue;
        const d = ST[code] || await fetch('stations/'+code+'.json',{signal}).then(r=>r.ok?r.json():null);
        if (!d) continue;
        for (const x of d.s){
          const key=x[0]+','+x[1];
          if (seen.has(key)) continue;
          seen.add(key);
          const p = project({la:x[0],lo:x[1],n:x[5] || d.ops[x[4]] || Tf('Charging station'),w:x[2]?x[2]+' kW':''});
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

  const dialog = add(document.body,'dialog','ev-modal ev-search-page');
  dialog.innerHTML = '<div><input class="ev-well" type="search" id="ev-query" autocomplete="off" data-tr placeholder="Search places or stations"><button class="ev-key" aria-label="Close">×</button></div><div class="ev-results" data-raw></div>';
  let seq = 0, timer, ctl;
  function cancel(){ seq++; clearTimeout(timer); ctl?.abort(); }
  dialog.onclose = cancel;
  one('button',dialog).onclick = ()=>dialog.close();
  function openSearch(){
    if (NV) return quick();
    const q = $('ev-query'); q.value=''; dialog.showModal(); q.focus(); typed(q,one('.ev-results',dialog));
  }
  $('ev-query').oninput = e=>typed(e.target,one('.ev-results',dialog));
  function results(box,places){
    box.replaceChildren(); box.scrollTop=0;
    if (!places.length) box.textContent=Tf('Could not find that place.');
    for (const p of places){
      const item = add(box,'article','ev-result','<b dir="auto">'+hesc(p.n)+'</b><small>'+hesc(p.w||p.op||'')+'</small>');
      const buttons = add(item,'div','ev-actions');
      const go = button(NV?'Go here':'Directions',icon('go',20)+tr(NV?'Go here':'Directions'),()=>{
        if (NV) navEdit(navPlace(p),[]);
        else { dialog.close(); routeTo({...navPlace(p),stops:draft.slice()}); }
      },NV?'ev-key':'ev-yellow');
      const stop = button('Add stop','',()=>{ if (!NV) dialog.close(); addStop(p); },NV?'ev-yellow':'ev-key');
      stop.disabled = same(NV?.d||RT,p) || (NV?.stops||RT?.stops||draft).some(s=>same(s,p));
      buttons.append(...(NV?[stop,go]:[go,stop]));
    }
  }
  function typed(input,box){
    cancel();
    const token=seq, q=input.value.trim(), data=ST[stShown], me=NEARME||RT?.me;
    const recent = [...favs(),...navRecent()];
    const local = [], needle=q.toLocaleLowerCase(lang);
    if (data) data.s.forEach(x=>{
      const op=data.ops[x[4]], name=x[5]||op;
      if (!name || (!q && !me) || !(name+' '+op).toLocaleLowerCase(lang).includes(needle)) return;
      const k=me?km(me,x):0;
      local.push({n:name,la:x[0],lo:x[1],k,w:[op,me?dist(k):'',prAt(data,x,stShown)].filter(Boolean).join(' · ')});
    });
    local.sort((a,b)=>a.k-b.k);
    const draw = hits=>{
      if (token!==seq) return;
      const seen = new Set();
      results(box,[...hits,...recent.filter(x=>navPlace(x).n.toLocaleLowerCase(lang).includes(needle)),...local].filter(x=>{
        const key=x.la+','+x.lo; if (seen.has(key)) return false; seen.add(key); return true;
      }).slice(0,20));
    };
    draw([]);
    if (q.length>=2) timer=setTimeout(()=>photonSuggestions(q).then(draw).catch(()=>draw([])),220);
  }
  function drive(el){
    const hd = one('.nav-hd',el), find=$('nav-search');
    hd.append(find);
    find.innerHTML=icon('find',26)+'<span>Search along route</span>';
    find.setAttribute('aria-label','Search along route');
    find.onclick=quick;
    const edit=button('Stops',icon('route',28),editor); edit.id='ev-edit-stops';
    const next=button('Stop','',editor); next.id='ev-next'; next.hidden=true; next.dataset.raw='';
    one('.nav-bot',el).append(edit,next);
    const speed=add(one('.nav-bot',el),'div','ev-dial ev-speed',icon('speed',108));
    speed.append($('nav-sp'));
    $('nav-cancel').onclick=navSearchClose;
    $('nav-panel').onkeydown=e=>{
      if (e.key==='Escape') navSearchClose();
      if (e.key==='Enter' && e.target===$('nav-q') && !e.isComposing){
        e.preventDefault(); one('#nav-results .ev-result button:not(:disabled)')?.focus();
      }
    };
    $('nav-q').oninput=e=>typed(e.target,$('nav-results'));
    const fit=()=>{
      const v=window.visualViewport, panel=$('nav-panel');
      if (!v || panel.hidden) return;
      panel.style.top=v.offsetTop+'px'; panel.style.height=v.height+'px';
      panel.classList.toggle('compact',v.height<300);
    };
    window.visualViewport?.addEventListener('resize',fit);
    window.visualViewport?.addEventListener('scroll',fit);
    $('nav-panel').fit=fit;
  }
  function panel(mode,title){
    cancel();
    const box=$('nav-results'), p=$('nav-panel'), q=$('nav-q');
    p.hidden=false; p.dataset.mode=mode; q.hidden=mode!=='text'; q.value='';
    q.placeholder=Tf('Search along route'); q.setAttribute('aria-label',q.placeholder);
    one('.ev-panel-title',p)?.remove();
    if (q.hidden){
      q.blur(); const t=add(p.firstElementChild,'div','ev-panel-title');
      if (mode==='results') t.append(button('Search along route',icon('chev'),quick,'ev-key ev-back'));
      t.append(document.createTextNode(Tf(title)));
      q.after(t);
    }
    box.replaceChildren(); box.scrollTop=0; p.fit();
    return box;
  }
  function quick(){
    if (!NV || NV.arrived) return;
    const box=panel('quick','Search along route');
    categories.forEach((key,i)=>{
      const b=button(key,icon(['bolt','food','coffee','market','wc','keyboard'][i],44)+tr(key),()=>category(i),i?'ev-key':'ev-yellow');
      b.dataset.category=i; box.append(b);
    });
  }
  async function category(i){
    if (i===5){
      const box=panel('text'); $('nav-q').focus(); typed($('nav-q'),box); return;
    }
    const n=NV, r=n.r, box=panel('results',categories[i]), token=seq;
    box.textContent='…'; ctl=new AbortController();
    timer=setTimeout(()=>ctl.abort(),15000);
    try {
      const hits=await along(n,i,ctl.signal);
      if (token===seq && n===NV && n.r===r) results(box,hits);
    } catch(e){
      if (token===seq) box.textContent=Tf('Search unavailable. Try again later.');
    } finally { if (token===seq) clearTimeout(timer); }
  }
  function editorTime(){
    const info=one('#nav-results .ev-time');
    if (info) info.textContent=$('nav-eta').textContent+' · '+$('nav-rem').textContent;
  }
  function editor(){
    const n=NV;
    if (!n || n.arrived) return;
    const box=panel('edit','Stops');
    add(box,'strong','ev-time'); editorTime();
    const back=button('Back to driving',icon('go')+tr('Back to driving'),navSearchClose,'ev-yellow');
    back.id='ev-resume';
    drawLine(add(box,'div','ev-line'),n.stops,n.d,n.r,n.leg);
    box.append(button('Add stop',icon('plus')+tr('Add stop'),quick,'ev-key'),back);
    add(box,'div','ev-charge').id='ev-charging'; if (n.plan) showCharge(n.plan);
  }

  // The dials open the original calculators. Their readouts are derived
  // from the same inputs and published tariffs, including local currency.
  const prices = one('#pricing .acc-list');
  const dials = add(prices.parentNode,'div','ev-instruments');
  prices.before(dials);
  function instruments(){
    dials.replaceChildren();
    const t=tarNow();
    if (!t) return;
    function dial(id,key,symbol,value,unit,caption,more){
      const detail=$(id).closest('details');
      const b=button(key,'<span class="ev-dial">'+icon('meter',124)+icon(symbol,19)+'<strong dir="auto">'+hesc(value)+'</strong><b>'+hesc(unit)+'</b></span>'+
        '<span><strong>'+tr(key)+icon('chev')+'</strong><small>'+icon('slashes',14)+hesc(caption)+'</small><b>'+hesc(more)+'</b></span>',()=>{
          detail.open=true; detail.scrollIntoView({block:'start'});
        },'ev-instrument');
      b.dataset.raw=''; b.dataset.detail=id; dials.append(b);
    }
    const cheapest = i=>t.nets.filter(n=>n[i]>0).sort((a,b)=>a[i]-b[i])[0];
    const net = cheapest(2)||cheapest(1);
    if (net) dial('pr-code','Prices','bolt',cfmt(net[2]||net[1],t),'/kWh',net[2]?'DC':'AC',net[0]);
    const cost=$('c-total').textContent;
    if (cost) dial('c-total','Cost','tools',cost,$('c-energy').textContent.split(' × ')[0],pct($('c-from').value)+' → '+pct($('c-to').value),$('c-net').selectedOptions[0]?.textContent||'');
    const fees=t.nets.filter(n=>n[3] && !n[3].app).map(n=>[n[0],idleFee(n[3],piIdle,!n[1])]).filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1]);
    if (fees.length) dial('pi-idles','Idle fees','clock',cfmt(fees[0][1],t),fmtMin(piIdle),fees[0][0],fees.slice(1,3).map(([name,v])=>name+' '+cfmt(v,t)).join(' · '));
  }
  function refresh(){
    rangeView(); instruments();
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
    if (deck.classList.contains('ev-expanded')){ grip.click(); return true; }
    return false;
  }
  return {theme,nightAt,back,editorTime,mergePlan,consume,chargeSeconds,vehicle:icon('vehicle',62),refresh,welcome,map,site,plan,planError,eta,drive,editor,cancel,replan,charge,arrived,
    decorateFeed,along,addStop,editStops,draft:()=>draft.slice(),entered:()=>entered};
})();

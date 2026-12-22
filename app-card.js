/* Uygulama kartı: mağazada yayında olan mobil uygulamayı sitede öne çıkarır.
   - Telefonda ekranın altında küçük bir kart, bilgisayarda köşede karekodlu kart. Sayfayı kilitlemez, içeriği kapatmaz.
   - Kart yalnız uygulamanın yayında olduğu mağaza için çıkar: AYAR.ios ya da AYAR.android null ise o telefonda görünmez.
   - iPhone'da Safari, apple-itunes-app etiketi varsa Apple'ın kendi bandını gösterir; kart orada çıkmaz, öteki tarayıcılarda çıkar.
   - Kapatan kişiye AYAR.gun gün görünmez. Bu bilgi yalnız o tarayıcıda durur, hiçbir yere gönderilmez.
   Kapatmak için: AYAR.acik = false. Sayfadan: UygKart.gizle(). */
(function (w, d) {
  'use strict';
  var AYAR = {
    acik: true,
    simge: "/icon-192.png",
    ios: {
      yol: "https://apps.apple.com/app/id6849529700"
    },
    android: null,
    dil: "en",
    metin: {
      en: {
        baslik: "The Evpark app",
        iphone: "Every charger in your pocket, free",
        android: "Every charger in your pocket, free",
        bilgisayar: "Scan with your iPhone camera. Free on the App Store.",
        indir: "Get",
        kapat: "Close",
        kareAdi: "evpark.si/app"
      },
      tr: {
        baslik: "Evpark uygulaması",
        iphone: "Sesli navigasyon ve hız kamerası uyarısı, ücretsiz",
        android: "Sesli navigasyon ve hız kamerası uyarısı, ücretsiz",
        bilgisayar: "iPhone kameranızla okutun. Sesli navigasyonlu uygulama App Store'da ücretsiz.",
        indir: "İndir",
        kapat: "Kapat",
        kareAdi: "evpark.si/app"
      },
      de: {
        baslik: "Die Evpark-App",
        iphone: "Jede Ladesäule in Ihrer Tasche, kostenlos",
        android: "Jede Ladesäule in Ihrer Tasche, kostenlos",
        bilgisayar: "Mit der iPhone-Kamera scannen. Kostenlos im App Store.",
        indir: "Laden",
        kapat: "Schließen",
        kareAdi: "evpark.si/app"
      },
      es: {
        baslik: "La app Evpark",
        iphone: "Todos los cargadores en tu bolsillo, gratis",
        android: "Todos los cargadores en tu bolsillo, gratis",
        bilgisayar: "Escanéalo con la cámara del iPhone. Gratis en el App Store.",
        indir: "Obtener",
        kapat: "Cerrar",
        kareAdi: "evpark.si/app"
      },
      fr: {
        baslik: "L'appli Evpark",
        iphone: "Toutes les bornes dans votre poche",
        android: "Toutes les bornes dans votre poche",
        bilgisayar: "Scannez avec l'appareil photo de l'iPhone. Gratuite sur l'App Store.",
        indir: "Obtenir",
        kapat: "Fermer",
        kareAdi: "evpark.si/app"
      },
      it: {
        baslik: "L'app Evpark",
        iphone: "Ogni colonnina in tasca, gratis",
        android: "Ogni colonnina in tasca, gratis",
        bilgisayar: "Inquadra il codice con l'iPhone. Gratis sull'App Store.",
        indir: "Ottieni",
        kapat: "Chiudi",
        kareAdi: "evpark.si/app"
      },
      pt: {
        baslik: "A app Evpark",
        iphone: "Todos os carregadores no seu bolso, grátis",
        android: "Todos os carregadores no seu bolso, grátis",
        bilgisayar: "Leia o código com a câmara do iPhone. Grátis na App Store.",
        indir: "Obter",
        kapat: "Fechar",
        kareAdi: "evpark.si/app"
      },
      nl: {
        baslik: "De Evpark-app",
        iphone: "Stemnavigatie en flitsers, gratis",
        android: "Stemnavigatie en flitsers, gratis",
        bilgisayar: "Scan met de camera van je iPhone. Gratis in de App Store.",
        indir: "Download",
        kapat: "Sluiten",
        kareAdi: "evpark.si/app"
      },
      pl: {
        baslik: "Aplikacja Evpark",
        iphone: "Każda ładowarka w kieszeni, za darmo",
        android: "Każda ładowarka w kieszeni, za darmo",
        bilgisayar: "Zeskanuj aparatem iPhone'a. Za darmo w App Store.",
        indir: "Pobierz",
        kapat: "Zamknij",
        kareAdi: "evpark.si/app"
      },
      ru: {
        baslik: "Приложение Evpark",
        iphone: "Все зарядки в кармане, бесплатно",
        android: "Все зарядки в кармане, бесплатно",
        bilgisayar: "Наведите камеру iPhone на код. Бесплатно в App Store.",
        indir: "Скачать",
        kapat: "Закрыть",
        kareAdi: "evpark.si/app"
      },
      ar: {
        baslik: "تطبيق Evpark",
        iphone: "كل الشواحن في جيبك مجانًا",
        android: "كل الشواحن في جيبك مجانًا",
        bilgisayar: "امسح الرمز بكاميرا iPhone. مجانًا على App Store.",
        indir: "تنزيل",
        kapat: "إغلاق",
        kareAdi: "evpark.si/app"
      },
      ko: {
        baslik: "Evpark 앱",
        iphone: "모든 충전기를 손안에, 무료",
        android: "모든 충전기를 손안에, 무료",
        bilgisayar: "iPhone 카메라로 스캔하세요. App Store에서 무료.",
        indir: "받기",
        kapat: "닫기",
        kareAdi: "evpark.si/app"
      },
      zh: {
        baslik: "Evpark App",
        iphone: "所有充電站盡在你的口袋，免費",
        android: "所有充電站盡在你的口袋，免費",
        bilgisayar: "用 iPhone 相機掃描，App Store 免費下載。",
        indir: "取得",
        kapat: "關閉",
        kareAdi: "evpark.si/app"
      },
      ja: {
        baslik: "Evparkアプリ",
        iphone: "すべての充電器をポケットに。無料",
        android: "すべての充電器をポケットに。無料",
        bilgisayar: "iPhoneのカメラで読み取ってください。App Storeで無料。",
        indir: "入手",
        kapat: "閉じる",
        kareAdi: "evpark.si/app"
      }
    },
    renk: {
      zemin: "#0B0D10",
      yazi: "#F3F5F7",
      soluk: "#B9C0C8",
      cizgi: "rgba(255,255,255,.12)",
      dugme: "#F5B800",
      dugmeYazi: "#0B0D10"
    },
    z: 38,
    yan: "sol",
    bekle: 6000,
    gun: 14,
    altCubuk: [".tabs"],
    yukariKay: [".wa"],
    beklet: "dialog[open],.cam:not([hidden]),.rt-hd",
    dugmeler: "#app-sec .cta,.mk-plan a[href*=\"apps.apple.com\"]",
    yolGizle: [/\/(privacy|legal)\.html$/, /^\/(app|s)\//],
    kare: {
      n: 33,
      d: "M4 4h7v1h-7zM12 4h2v1h-2zM18 4h1v1h-1zM20 4h1v1h-1zM22 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM16 5h3v1h-3zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h4v1h-4zM19 6h2v1h-2zM22 6h1v1h-1zM24 6h3v1h-3zM28 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM13 7h1v1h-1zM17 7h3v1h-3zM22 7h1v1h-1zM24 7h3v1h-3zM28 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM14 8h2v1h-2zM17 8h2v1h-2zM22 8h1v1h-1zM24 8h3v1h-3zM28 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM14 9h2v1h-2zM20 9h1v1h-1zM22 9h1v1h-1zM28 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h7v1h-7zM15 11h2v1h-2zM18 11h2v1h-2zM4 12h1v1h-1zM6 12h1v1h-1zM10 12h2v1h-2zM13 12h1v1h-1zM19 12h1v1h-1zM23 12h1v1h-1zM26 12h1v1h-1zM28 12h1v1h-1zM4 13h1v1h-1zM6 13h1v1h-1zM11 13h1v1h-1zM13 13h2v1h-2zM16 13h1v1h-1zM18 13h6v1h-6zM25 13h1v1h-1zM27 13h2v1h-2zM4 14h1v1h-1zM6 14h5v1h-5zM12 14h1v1h-1zM16 14h5v1h-5zM22 14h1v1h-1zM24 14h3v1h-3zM28 14h1v1h-1zM6 15h3v1h-3zM13 15h4v1h-4zM19 15h2v1h-2zM22 15h2v1h-2zM25 15h1v1h-1zM5 16h1v1h-1zM7 16h1v1h-1zM9 16h2v1h-2zM12 16h1v1h-1zM16 16h1v1h-1zM20 16h1v1h-1zM22 16h2v1h-2zM28 16h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM18 17h2v1h-2zM21 17h3v1h-3zM27 17h2v1h-2zM4 18h8v1h-8zM13 18h2v1h-2zM16 18h4v1h-4zM21 18h2v1h-2zM25 18h2v1h-2zM28 18h1v1h-1zM8 19h1v1h-1zM11 19h3v1h-3zM15 19h2v1h-2zM19 19h1v1h-1zM23 19h3v1h-3zM4 20h2v1h-2zM7 20h1v1h-1zM9 20h2v1h-2zM12 20h2v1h-2zM17 20h2v1h-2zM20 20h5v1h-5zM27 20h1v1h-1zM12 21h1v1h-1zM17 21h1v1h-1zM20 21h1v1h-1zM24 21h1v1h-1zM28 21h1v1h-1zM4 22h7v1h-7zM12 22h2v1h-2zM15 22h1v1h-1zM20 22h1v1h-1zM22 22h1v1h-1zM24 22h1v1h-1zM28 22h1v1h-1zM4 23h1v1h-1zM10 23h1v1h-1zM17 23h1v1h-1zM19 23h2v1h-2zM24 23h1v1h-1zM27 23h1v1h-1zM4 24h1v1h-1zM6 24h3v1h-3zM10 24h1v1h-1zM13 24h5v1h-5zM19 24h6v1h-6zM28 24h1v1h-1zM4 25h1v1h-1zM6 25h3v1h-3zM10 25h1v1h-1zM13 25h2v1h-2zM16 25h1v1h-1zM20 25h2v1h-2zM24 25h1v1h-1zM26 25h2v1h-2zM4 26h1v1h-1zM6 26h3v1h-3zM10 26h1v1h-1zM12 26h2v1h-2zM16 26h6v1h-6zM23 26h3v1h-3zM27 26h2v1h-2zM4 27h1v1h-1zM10 27h1v1h-1zM13 27h1v1h-1zM15 27h2v1h-2zM18 27h3v1h-3zM23 27h2v1h-2zM4 28h7v1h-7zM12 28h1v1h-1zM17 28h2v1h-2zM20 28h1v1h-1zM22 28h1v1h-1zM25 28h1v1h-1zM28 28h1v1h-1z"
    }
  };
  if (w.UygKart) return;

  var ANAHTAR = 'uyg-kart', ua = navigator.userAgent, sayfadaKapali = false, kart = null;
  w.UygKart = { gizle: function () { sayfadaKapali = true; yenile(); } };
  if (!AYAR.acik) return;

  // Uygulamanın kendi içinde, ana ekrana eklenmiş sitede ve çerçevede çıkmaz.
  var kabuk = w.Capacitor && w.Capacitor.isNativePlatform && w.Capacitor.isNativePlatform();
  if (kabuk || navigator.standalone === true || w.matchMedia('(display-mode: standalone)').matches || w.top !== w.self) return;

  var iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua);
  var safari = iphone && /Version\/\d/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPT\/|GSA\/|DuckDuckGo|Ddg\//.test(ua);
  var telefon = iphone || android;
  var magaza = iphone ? AYAR.ios : android ? AYAR.android : null;

  // Uygulama yalnız bazı ülkelerin mağazasındaysa kart da yalnız oranın saat diliminde çıkar.
  function bolgede(m) {
    if (!m) return false;
    if (!m.saatDilimi) return true;
    try { return m.saatDilimi.indexOf(Intl.DateTimeFormat().resolvedOptions().timeZone) > -1; } catch (e) { return false; }
  }

  // Sayfadaki data-uygulama bağlantıları (başlık, alt bilgi) yalnız bu cihaz için yayında bir mağaza varsa görünür;
  // telefonda doğrudan mağazaya, bilgisayarda karekodlu sayfaya gider.
  var uygun = telefon ? bolgede(magaza) : bolgede(AYAR.ios) || bolgede(AYAR.android);
  [].forEach.call(d.querySelectorAll('a[data-uygulama]'), function (a) { a.hidden = !uygun; if (telefon && uygun) a.href = magaza.yol; });

  if (!uygun) return;
  if (safari && d.querySelector('meta[name="apple-itunes-app"]')) return;
  if (!telefon && !w.matchMedia('(hover: hover) and (min-width: 1000px) and (min-height: 600px)').matches) return;
  if ((AYAR.yolGizle || []).some(function (r) { return r.test(location.pathname); })) return;

  try { if (+localStorage.getItem(ANAHTAR) > Date.now()) return; } catch (e) {}
  function ertele(gun) { try { localStorage.setItem(ANAHTAR, String(Date.now() + gun * 864e5)); } catch (e) {} }

  var R = AYAR.renk, dil, M;
  function sayfaDili() { return (d.documentElement.lang || '').slice(0, 2).toLowerCase(); }

  var CSS = ':host{all:initial;position:fixed;z-index:' + (AYAR.z || 900) + ';font-family:var(--uk-yazi);color:' + R.yazi + '}' +
    ':host([hidden]){display:none}*{box-sizing:border-box}' +
    '.k{position:relative;display:grid;align-items:center;background:' + R.zemin + ';border:1px solid ' + R.cizgi + ';border-radius:16px;box-shadow:0 12px 36px -12px rgba(0,0,0,.45);' +
    'transform:translateY(calc(100% + 40px));opacity:0;visibility:hidden;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .25s,visibility 0s .35s}' +
    '.k.on{transform:none;opacity:1;visibility:visible;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .25s,visibility 0s}' +
    '.tel{grid-template-columns:auto 1fr auto auto;gap:10px;padding:10px 4px 10px 10px;max-width:560px;margin:0 auto}' +
    '.pc{width:160px;padding:12px;gap:8px;grid-template-columns:minmax(0,1fr)}.pc .u{display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:center;padding-inline-end:18px}' +
    '.i{display:block;width:46px;height:46px;border-radius:11px}.pc .i{width:34px;height:34px;border-radius:9px}' +
    '.b{display:block;font-weight:700;font-size:15px;line-height:1.2}.a{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin-top:2px;font-size:13px;line-height:1.3;color:' + R.soluk + '}' +
    '.pc .b{font-size:14px}.pc .a{display:block;margin:0;font-size:12.5px;line-height:1.35}' +
    '.g{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:999px;background:' + R.dugme + ';color:' + R.dugmeYazi + ';font-weight:700;font-size:14px;line-height:1;text-decoration:none;white-space:nowrap}' +
    '.x{display:grid;place-items:center;width:36px;height:44px;padding:0;border:0;background:none;color:inherit;opacity:.7;cursor:pointer}.x:hover{opacity:1}.x svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}' +
    '.pc .x{position:absolute;top:0;inset-inline-end:0;width:36px;height:36px}' +
    '.q{display:block;width:100%;height:auto;border-radius:10px;background:#fff}.q path{fill:#111}' +
    'a:focus-visible,button:focus-visible{outline:3px solid ' + R.dugme + ';outline-offset:2px}' +
    '@media (max-width:350px){.tel .i{display:none}}' +
    '@media (prefers-reduced-motion:reduce){.k,.k.on{transition:none}}@media print{:host{display:none}}';

  function kacis(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function kur() {
    dil = sayfaDili();
    M = AYAR.metin[dil] || AYAR.metin[AYAR.dil];
    var KAPAT = '<button class="x" type="button" aria-label="' + kacis(M.kapat) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>';
    var ev = d.createElement('uygulama-karti'), kok = ev.attachShadow({ mode: 'open' }), st = d.createElement('style');
    ev.style.setProperty('--uk-yazi', w.getComputedStyle(d.body).fontFamily);
    st.textContent = CSS;
    kok.appendChild(st);
    var k = d.createElement('section');
    k.className = 'k ' + (telefon ? 'tel' : 'pc');
    k.dir = d.documentElement.dir || 'ltr';
    k.setAttribute('aria-label', M.baslik);
    k.innerHTML = telefon
      ? '<img class="i" src="' + kacis(AYAR.simge) + '" alt="" width="46" height="46"><div><span class="b">' + kacis(M.baslik) + '</span><span class="a">' + kacis(iphone ? M.iphone : M.android) + '</span></div>' +
        '<a class="g" href="' + kacis(magaza.yol) + '" target="_blank" rel="noopener">' + kacis(M.indir) + '</a>' + KAPAT
      : '<div class="u"><img class="i" src="' + kacis(AYAR.simge) + '" alt="" width="34" height="34"><span class="b">' + kacis(M.baslik) + '</span></div>' +
        '<svg class="q" viewBox="0 0 ' + AYAR.kare.n + ' ' + AYAR.kare.n + '" role="img" aria-label="' + kacis(M.kareAdi) + '" shape-rendering="crispEdges"><path d="' + AYAR.kare.d + '"/></svg>' +
        '<span class="a">' + kacis(M.bilgisayar) + '</span>' + KAPAT;
    kok.appendChild(k);
    k.querySelector('.x').addEventListener('click', function () { ertele(AYAR.gun); w.UygKart.gizle(); });
    var g = k.querySelector('.g');
    if (g) g.addEventListener('click', function () { ertele(30); setTimeout(w.UygKart.gizle, 400); });
    d.body.appendChild(ev);
    yerlestir(ev);
    return { ev: ev, k: k };
  }

  // Alttaki sabit çubuğun (sekme çubuğu, satın alma şeridi) üstüne oturur.
  function yerlestir(ev) {
    var alt = telefon ? 10 : 20;
    (AYAR.altCubuk || []).forEach(function (s) {
      var c = d.querySelector(s), r = c && c.getBoundingClientRect();
      if (r && r.height && w.getComputedStyle(c).position === 'fixed' && r.bottom >= w.innerHeight - 40) alt = Math.max(alt, w.innerHeight - r.top + 8);
    });
    ev.style.bottom = 'calc(' + alt + 'px + env(safe-area-inset-bottom, 0px))';
    if (telefon) ev.style.left = ev.style.right = '10px';
    else ev.style[AYAR.yan === 'sag' ? 'right' : 'left'] = '10px'; // 1440 px'lik ekranda içeriğin ilk harflerini örtmesin
  }

  function gorunur(s) {
    return [].some.call(d.querySelectorAll(s), function (e) {
      var r = e.getBoundingClientRect(), c = w.getComputedStyle(e);
      return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.opacity !== '0' && r.bottom > 0 && r.top < w.innerHeight;
    });
  }
  function yaziyor() { var e = d.activeElement; return telefon && !!e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.nodeName); }

  // Kart şu an görünmeli mi: sayfada kapatılmadıysa, klavye açık değilse, başka pencere (AYAR.beklet) ekranda değilse.
  // Telefonda sayfanın kendi mağaza düğmesi (AYAR.dugmeler) ekrandayken de çekilir; bilgisayarda karekod kalır.
  var hazir = false;
  function yenile() {
    var ac = hazir && !sayfadaKapali && !yaziyor() && !(AYAR.beklet && gorunur(AYAR.beklet)) && !(telefon && AYAR.dugmeler && gorunur(AYAR.dugmeler));
    if (kart && dil !== sayfaDili()) { kart.ev.remove(); kart = null; } // sayfanın dili değişti
    if (!kart) { if (!ac) return; kart = kur(); kart.k.getBoundingClientRect(); }
    if (kart.k.classList.contains('on') === ac) return;
    kart.k.classList.toggle('on', ac);
    if (ac) yerlestir(kart.ev);
    // Karşılıklı duran yüzen düğmeler (WhatsApp, yardım) kart açıkken yukarı kayar.
    if (telefon) (AYAR.yukariKay || []).forEach(function (s) {
      [].forEach.call(d.querySelectorAll(s), function (e) { e.style.transition = 'translate .35s'; e.style.translate = ac ? '0 -' + (kart.k.offsetHeight + 8) + 'px' : ''; });
    });
  }

  function basla() {
    if (hazir) return;
    hazir = true;
    yenile();
    var sira = 0;
    function sonra() { if (!sira) sira = setTimeout(function () { sira = 0; yenile(); }, 150); }
    w.addEventListener('scroll', sonra, { passive: true });
    w.addEventListener('resize', function () { if (kart) yerlestir(kart.ev); });
    d.addEventListener('focusin', sonra);
    d.addEventListener('focusout', sonra);
    d.addEventListener('click', sonra);
    setInterval(yenile, 1500);
  }
  // İlk ekranda hemen çıkmaz: birkaç saniye sonra ya da ziyaretçi sayfayı kaydırınca.
  function kaydi() { if (w.scrollY > w.innerHeight * 0.6) { w.removeEventListener('scroll', kaydi); basla(); } }
  function kurul() { setTimeout(basla, AYAR.bekle || 5000); w.addEventListener('scroll', kaydi, { passive: true }); }
  if (d.readyState === 'complete') kurul(); else w.addEventListener('load', kurul);
})(window, document);

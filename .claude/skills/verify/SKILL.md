---
name: verify
description: Evpark'ta bir değişikliği var olan denemelerle ve uygulamayı telefon boyunda dolaşarak uçtan uca dener, kırmaya çalışır. Site, uygulama ya da sunucu kodunda davranışı veya görünümü değiştiren işi teslim etmeden önce kullan; yalnız belge ya da veri tazeleme için değil.
user-invocable: true
---

# Evpark'ta değişikliği doğrula

Komutlar depo kökünden, Node 22+. Deneme sırasında gerçek sunuculara istek gitmez, gerçek satın alma yapılmaz. Kapsam ve kurallar: `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/SECURITY.md`.

## 1. Değişen yere göre çalıştır

| Değişen | Komut |
|---|---|
| `store-kit/{community,counter,push,queue,report,weather}/` | `node --no-warnings store-kit/<ad>/test.mjs` (`push/texts.js` dahil) |
| `.github/scripts/fetch-stations.mjs` | `node store-kit/probe/power.mjs`, `names.mjs`, `around.mjs` |
| `index.html` içinde şarj planı | `git show <taban>:index.html > <geçici>/old.html; node store-kit/probe/plan.mjs <geçici>/old.html index.html` |
| `index.html`, `i18n.js`, `app-design.css`, navigasyon | `cd store-kit && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci && npm run test:nav`, sonra 2. adım |
| `store-kit/ios`, `store-kit/android` | GitHub Actions "App · build check (no signing)"; burada iOS derlenmez |

Playwright tarayıcısı ayrı bir yerdeyse `PW_CHROMIUM=<yol>` ver (bulut konteynerinde `/opt/pw-browsers/chromium`).

## 2. Uygulamayı aç ve dolaş

Depodaki `app-flags.json` hepsi kapalıdır; bu "yayında kapalı" demek değildir, paketler bayrakları derlemede açar (`store-kit/.apk-run`). Açıp kur, dosyayı geri koy (kopyayı depo dışına al). Kodu her düzelttiğinde yeniden kur: sayfa `www/` kopyasından gelir.

```bash
cd store-kit
tmp=$(mktemp -d); cp app-flags.json $tmp/
printf '{"rep":1,"nav":1,"design":1,"comm":1,"car":1,"rwx":1,"push":1,"bq":1}' > app-flags.json
npm run web; cp $tmp/app-flags.json .
python3 -m http.server 8795 --bind 127.0.0.1 --directory www   # arka planda; iş bitince kapat
curl -sf -o /dev/null http://127.0.0.1:8795/index.html && echo hazır   # kapı doluysa boş sayfa "hatasız" görünür
```

Geçici klasörde (depoya koyma) kısa bir Playwright betiği yaz:

- `viewport` 360x640, sonra 390x844 ve 820x1180; `hasTouch: true`.
- `addInitScript`: `window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {}}` ve `localStorage` (`evpark-lang`, `evpark-car` örn. `Tesla|Model Y Long Range|2025`). Karşılamayı atlamak için `evpark-onb`; araç yazıp bunu yazmazsan kayıtlı Tesla Model Y ilk açılışta silinir.
- **Dış istekleri kes:** `ctx.route(u => u.hostname !== '127.0.0.1', r => r.abort())`, `serviceWorkers: 'block'`. Yoksa deneme canlı sayaç ve sunuculara yazar. Harita karoları bu yüzden boş kalır; harita görünümünü burada yargılama.
- `page.on('pageerror')` ve konsol hatalarını topla; her ekranın görüntüsünü alıp kendin bak.

## 3. Kırmayı dene

Değişikliğe değenleri seç:

- İlk açılış (boş depolama), ikinci açılış, karşılamanın ortasında yenileme.
- Konum reddedilmiş ya da kapalı; ağ yok; yarım kalan istek.
- Gündüz ve gece (`colorScheme: 'dark'`); 360x640'ta asıl düğme kaydırmadan görünüyor mu, yana taşma var mı.
- Diller: `tr`, `de` (uzun sözler), `ar` (sağdan sola), `ja`; ekranda İngilizce kalmış metin; ülkenin parası.
- Aynı düğmeye iki kez; pencere açıkken geri; arama kutusuna boş, çok uzun, `<b>x</b>`, emoji.
- Plus teklifi yüklenemiyor (burada olağan): hiçbir şey kilitlenmemeli. 4. favori.
- Navigasyon: `store-kit/scripts/nav-search-test.mjs`'i geçici klasöre kopyala (depo kökünü mutlak yol yap, yanına `store-kit/node_modules` bağla) ve kendi adımlarını ekle: durak eklerken rota sunucusu yanıt vermesin, rota dışına çık, kamera uyarısı sırasında dokun, 360x640 ve yatay.
- Bayraklar kapalıyken ve site olarak (Capacitor taklidi yok): istenmediyse hiçbir şey değişmemeli.

## 4. Bildir

Ne çalıştırdın, kaç geçti/kaldı, neyi kırmaya çalıştın, ne buldun (ekran görüntüsüyle) ve neyi deneyemedin (gerçek telefon, harita, araç ekranı). Derlenmedi ya da açılmadıysa hatayı ver. Kusur senin değişikliğindense düzelt ve yalnız kalan denemeyi yinele; eski kusursa yalnız yaz.

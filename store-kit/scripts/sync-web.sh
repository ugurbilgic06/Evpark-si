#!/usr/bin/env bash
# Copies the website (the repository root) into www/, the folder the app ships with.
# The app also fetches fresh data from https://evpark.si; the copied data is only the offline fallback.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=..
rm -rf www && mkdir -p www
for f in index.html i18n.js night-map.json manifest.webmanifest favicon.png apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png bay06.mp4 bay06.jpg og-image.jpg tariffs.json cars.json privacy.html legal.html; do
  [ -e "$ROOT/$f" ] && cp "$ROOT/$f" www/
done
for d in vendor fonts img stations news places guide data video cams; do
  [ -d "$ROOT/$d" ] && cp -r "$ROOT/$d" www/
done
rm -rf www/guide/t # city guide texts in other languages, 2.4 MB: the app reads them from evpark.si
# Feature flags for this build, from app-flags.json: new features ship off and a build turns them on there
# (rep: station and speed camera reports; nav: navigation inside the app; navu/navk: route server address and kind;
# design: the app's own look from app-design.css, direction B "map first" chosen by Mirac on 20 Dec 2026;
# comm: the Community tab, news with reactions and comments, server store-kit/community; gid: the Google web client id for
# Sign in with Google on Android, set when it exists; car: the phone talks to Evpark's navigation on the car screen, CarPlay
# builds signed with ios/App/App/CarPlayNav.entitlements; rwx: the weather on the way on the route card, from our weather server
# evpark-wx.vardan.systems, store-kit/weather; push: alerts through FCM topics, server store-kit/push, needs the
# FirebaseMessaging plugin; bq: shared chargers, a page for the charge points that residents share, server store-kit/queue. A link
# to a page, evpark.si/s/#CODE, opens in such a build once evpark.si serves the two files of /.well-known/. Android needs nothing else;
# the iPhone also needs com.apple.developer.associated-domains = [applinks:evpark.si] in the .entitlements file of the build, which
# can be signed only after Associated Domains is on for the App ID).
# The design goes in as a <style> right before i18n.js: after every style block of the page, so it wins where it should,
# and only in the app copy, so the website does not carry it. Every selector in it starts with html.native.
node -e '
const fs = require("fs"), f = JSON.parse(fs.readFileSync("app-flags.json", "utf8")), p = "www/index.html", a = "<script src=\"i18n.js\"></script>";
const h = fs.readFileSync(p, "utf8"); if (h.split(a).length !== 2) throw new Error("i18n.js script tag not found once in index.html");
const d = f.design ? "<style id=\"app-design\">\n" + fs.readFileSync("app-design.css", "utf8") + "</style>\n" : "";
if (h.lastIndexOf("</style>") > h.indexOf(a)) throw new Error("a style block comes after i18n.js: the design would not be last");
fs.writeFileSync(p, h.replace(a, () => d + "<script>window.EVP_FLAGS = " + JSON.stringify(f) + ";</script>\n" + a)); console.log("flags: " + JSON.stringify(f) + (d ? ", design " + d.length + " bytes" : ""));'
# No service worker inside the app: the app shell is already on the device.
echo "www ready: $(du -sh www | cut -f1)"

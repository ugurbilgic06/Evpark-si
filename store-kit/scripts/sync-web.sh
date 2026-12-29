#!/usr/bin/env bash
# Copies the website (the repository root) into www/, the folder the app ships with.
# The app also fetches fresh data from https://evpark.si; the copied data is only the offline fallback.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=..
rm -rf www && mkdir -p www
cp android/app/src/main/res/raw/evpark.wav www/
for f in index.html i18n.js night-map.json manifest.webmanifest favicon.png apple-touch-icon.png icon-192.png icon-512.png icon-maskable-512.png bay06.mp4 bay06.jpg og-image.jpg tariffs.json cars.json privacy.html legal.html; do
  [ -e "$ROOT/$f" ] && cp "$ROOT/$f" www/
done
for d in vendor fonts img stations news places guide data video cams; do
  [ -d "$ROOT/$d" ] && cp -r "$ROOT/$d" www/
done
rm -rf www/guide/t # city guide texts in other languages, 2.4 MB: the app reads them from evpark.si
# Feature flags for this build, from app-flags.json: new features ship off and a build turns them on there
# (rep: station and speed camera reports; nav: navigation inside the app; navu/navk: route server address and kind;
# design: the app's own look from app-design.css, Kokpit controls from app-design.js;
# comm: the Community tab, news with reactions and comments, server store-kit/community; gid: the Google web client id for
# Sign in with Google on Android, set when it exists; car: the phone talks to Evpark's navigation on the car screen, CarPlay
# builds signed with ios/App/App/CarPlayNav.entitlements; rwx: the weather on the way on the route card, from our weather server
# evpark-wx.vardan.systems, store-kit/weather; push: alerts through FCM topics, server store-kit/push, needs the
# FirebaseMessaging plugin; adim: more steps for our counter, store-kit/counter, only once the privacy page names them and the counter's
# ADIM_SAY is on; bq: shared chargers, a page for the charge points that residents share, server store-kit/queue. A link
# to a page, evpark.si/s/#CODE, opens in such a build once evpark.si serves the two files of /.well-known/. Android needs nothing else;
# the iPhone also needs com.apple.developer.associated-domains = [applinks:evpark.si] in the .entitlements file of the build, which
# can be signed only after Associated Domains is on for the App ID).
# The design goes in as a <style> right before i18n.js: after every style block of the page, so it wins where it should,
# and only in the app copy, so the website does not carry it. Every selector in it starts with html.native.
node --input-type=module -e '
import fs from "node:fs";
import {appHtml} from "./scripts/app-html.mjs";
const flags = JSON.parse(fs.readFileSync("app-flags.json", "utf8"));
if (flags.poi !== 0 && flags.poi !== false && fs.existsSync("../poi/tr-20261216")) {
  fs.copyFileSync("../place-loader.js", "www/place-loader.js");
  fs.cpSync("../poi", "www/poi", {recursive:true});
} else {
  flags.poi = 0;
}
// The EV Charging grids can open before the phone WebView. Android POI builds
// have no EvparkCar plugin. Use the same build flags as appHtml, never a saved preference.
if (flags.ucuzdc === 1) {
  const {carDC} = await import("./scripts/ucuzdc.mjs");
  const read = path => JSON.parse(fs.readFileSync("www/"+path,"utf8"));
  fs.writeFileSync("www/ucuzdc.json", JSON.stringify(carDC(flags,read("tariffs.json"),read("data/fiyat.json"))));
}
// fiyat: the same price comparison as the static site. data/fiyat.json is already in data/.
if (flags.fiyat === 1) {
  fs.mkdirSync("www/fiyat", {recursive:true});
  for (const f of ["core.js","panel.js","panel.css","app.js"]) fs.copyFileSync("../fiyat/"+f,"www/fiyat/"+f);
}
if (flags.defter === 1) {
  fs.mkdirSync("www/defter", {recursive:true});
  for (const f of ["core.js","panel.js","panel.css"]) fs.copyFileSync("../defter/"+f,"www/defter/"+f);
}
if (flags.tarifem === 1) {
  fs.mkdirSync("www/tarifem", {recursive:true});
  for (const f of ["core.js","panel.js","panel.css"]) fs.copyFileSync("../tarifem/"+f,"www/tarifem/"+f);
}
if (flags.bosalinca === 1 && flags.push) {
  fs.mkdirSync("www/bosalinca", {recursive:true});
  fs.copyFileSync("../bosalinca/core.js","www/bosalinca/core.js");
}
if (flags.siterapor === 1) {
  fs.mkdirSync("www/siterapor", {recursive:true});
  // Native PDF export checks this build flag directly, outside the WebView.
  fs.writeFileSync("www/siterapor/enabled",String(flags.siterapor));
  for (const f of ["core.js","panel.js","panel.css"]) fs.copyFileSync("../siterapor/"+f,"www/siterapor/"+f);
}
fs.writeFileSync("www/index.html", appHtml(flags));
console.log("flags", flags);'
# No service worker inside the app: the app shell is already on the device.
echo "www ready: $(du -sh www | cut -f1)"

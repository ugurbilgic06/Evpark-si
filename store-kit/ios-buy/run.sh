#!/usr/bin/env bash
# iPhone purchase trial (macOS): opens the app as it ships in the simulator and buys Evpark Plus from Xcode's test store. No money, no Apple
# account, no record in RevenueCat's project. run.sh OUT IOS KIT [test ...]
# OUT: results.txt, the server's log, pictures. IOS: 26.1 or 27.2, or several ("26.1 26.0"): the first one that is there (a test started from the command line does not reach the test store on
# 26.3 to 26.5, Apple FB22237318). KIT: the store-kit folder of a throwaway copy of the repository: its Xcode project is changed here.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1"; OUT=$(cd "$1" && pwd); IOS=$2; KIT=$(cd "$3" && pwd); shift 3; T=$(mktemp -d)
TESTS=${*:-Trip Monthly AskToBuy Restore Refused Window}; APP=si.evpark.app
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }

node "$HERE/products.mjs" "$HERE/Products.storekit"
cd "$KIT"
npm ci --no-audit --no-fund --loglevel=error
npm run web | tail -2
cp "$HERE/trial.js" www/
node -e 'const fs = require("fs"), p = "www/index.html", a = "<script src=\"i18n.js\"></script>", h = fs.readFileSync(p, "utf8"); if (h.split(a).length !== 2) throw new Error("no place for trial.js"); fs.writeFileSync(p, h.replace(a, "<script src=\"trial.js\"></script>\n" + a));'
npx cap sync ios > "$T/sync.log" 2>&1 || { tail -20 "$T/sync.log"; exit 1; }
# Only here: the app may talk http to the imitation server on this computer
/usr/libexec/PlistBuddy -c 'Add :NSAppTransportSecurity dict' -c 'Add :NSAppTransportSecurity:NSAllowsArbitraryLoads bool true' ios/App/App/Info.plist
ruby -e 'require "xcodeproj"' 2> /dev/null || sudo gem install xcodeproj -N
ruby "$HERE/prepare.rb" "$KIT/ios/App/App.xcodeproj" "$HERE"
xcodebuild -version
cd ios/App
xcodebuild build-for-testing -project App.xcodeproj -scheme EvparkBuy -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$T/dd" ARCHS="$(uname -m)" CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM= > "$T/build.log" 2>&1 || { grep -E "error:" "$T/build.log" | sort -u | head -30; tail -20 "$T/build.log"; exit 1; }
RUN=$(find "$T/dd/Build/Products" -name "*.xctestrun" | head -1); echo "built: $(basename "$RUN")"

read -r R D < <(xcrun simctl list runtimes -j | python3 -c '
import json, re, sys
all = json.load(sys.stdin)["runtimes"]
for want in sys.argv[1].split():
    for r in all:
        t = [d for d in r.get("supportedDeviceTypes", []) if re.fullmatch(r"iPhone \d+( Pro)?", d["name"])]
        if t and r.get("isAvailable") and r["version"] in (want, want + ".1") and ".iOS-" in r["identifier"]:
            print(r["identifier"], max(t, key=lambda d: int(d["name"].split()[1]))["identifier"]); sys.exit()
' "$IOS") || { echo "NOT OK  iOS $IOS is not on this machine" | tee "$OUT/results.txt"; exit 1; }
echo "simulator: $R, $D, $(uname -m)"
U=$(xcrun simctl create "evpark-buy" "$D" "$R"); xcrun simctl boot "$U"; limit 600 xcrun simctl bootstatus "$U" > /dev/null 2>&1 || true
LINES="/tmp/evpark-buy-$U.txt" # the test writes here (Buy.swift, say)
: > "$OUT/results.txt"
for t in $TESTS; do
  rm -f "$LINES"; seen=0; echo "== $t" | tee -a "$OUT/results.txt"
  node "$HERE/revenuecat.mjs" "$OUT/server-$t.txt" & S=$!
  limit 560 xcodebuild test-without-building -xctestrun "$RUN" -destination "platform=iOS Simulator,id=$U" -only-testing:"EvparkBuy/$t" > "$T/$t.log" 2>&1 & P=$!
  while kill -0 "$P" 2> /dev/null; do
    n=$(grep -cs '^picture ' "$LINES" || true)
    if [ "${n:-0}" -gt "$seen" ]; then seen=$((seen + 1)); f=$(grep '^picture ' "$LINES" | sed -n "${seen}p" | cut -d' ' -f2); sleep 1
      xcrun simctl io "$U" screenshot "$T/$f.png" > /dev/null 2>&1 && sips -Z 1100 -s format jpeg -s formatOptions 72 "$T/$f.png" --out "$OUT/$f.jpg" > /dev/null || true; fi
    sleep 0.5
  done
  wait "$P" || true; kill "$S" 2> /dev/null || true
  if [ -s "$LINES" ]; then grep -v '^picture ' "$LINES"; else echo "NOT OK  $t wrote nothing"; tail -25 "$T/$t.log"; fi | tee -a "$OUT/results.txt"
  { grep -hE "error: -\[|Testing failed|crashed|Restarting after unexpected exit" "$T/$t.log" || true; } | head -5 | sed 's/^/NOT OK  /' | tee -a "$OUT/results.txt"
  { grep '/v1/receipts' "$OUT/server-$t.txt" || true; } | sed 's/^/        the server got: /' | tee -a "$OUT/results.txt"
  xcrun simctl uninstall "$U" "$APP" || true # the next test starts like a new installation
done
xcrun simctl shutdown "$U"; xcrun simctl delete "$U"; rm -f "$LINES"
echo "$(grep -c '^ok ' "$OUT/results.txt") ok, $(grep -c '^NOT OK' "$OUT/results.txt" || true) not ok" | tee -a "$OUT/results.txt"
! grep -q '^NOT OK' "$OUT/results.txt"

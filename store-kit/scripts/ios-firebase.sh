#!/bin/sh
# An Xcode build phase of the iPhone app: puts Firebase's settings for alerts, GoogleService-Info.plist, into the app.
# Only a build with alerts on (push in app-flags.json, which sync-web.sh writes into index.html) gets it: without the file the
# alerts plugin starts nothing, so other builds talk to neither Firebase nor Apple's push service.
# The file is not in the repository. It is in evpark-gizli in the home folder of the Macs that build the app, or where
# EVP_FIREBASE_PLIST points (an xcodebuild setting or an environment variable).
set -eu
out="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/GoogleService-Info.plist"
src="${EVP_FIREBASE_PLIST:-$HOME/evpark-gizli/GoogleService-Info.plist}"
rm -f "$out"
if ! grep -Eq 'window\.EVP_FLAGS = \{[^}]*"push": ?(1|true)[,}]' "$SRCROOT/App/public/index.html"; then
  echo "Alerts are off in this build: no Firebase settings."
  exit 0
fi
if [ ! -f "$src" ]; then
  echo "error: alerts are on (push in app-flags.json), but $src is missing."
  exit 1
fi
id=$(/usr/libexec/PlistBuddy -c 'Print :BUNDLE_ID' "$src")
if [ "$id" != "$PRODUCT_BUNDLE_IDENTIFIER" ]; then
  echo "error: $src is for $id, not for $PRODUCT_BUNDLE_IDENTIFIER."
  exit 1
fi
cp "$src" "$out"
echo "Alerts are on: Firebase settings added."

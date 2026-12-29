#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME}"
: "${SIGN_KEY:?Set SIGN_KEY to your private PKCS12 keystore outside this project}"
: "${SIGN_PASS:?Set SIGN_PASS privately}"
BT="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
JAR="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p dist "$out/classes" "$out/assets"
cp web/weights.js "$out/assets/"
cp -R workspace "$out/assets/"
if [ -n "${ECJ:-}" ]; then
  java -jar "$ECJ" -nowarn -proc:none -1.8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$out/classes" android/*.java
else
  javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$out/classes" android/*.java
fi
"$BT/d8" --min-api 28 --lib "$JAR" --output "$out" "$out"/classes/in/ayaan/optimus/*.class
"$BT/aapt" package -f -M android/AndroidManifest.xml -S android/res -A "$out/assets" -I "$JAR" -F "$out/unsigned.apk"
(cd "$out" && "$BT/aapt" add unsigned.apk classes.dex)
python3 android/native/pack.py "$out/unsigned.apk"
"$BT/zipalign" -f 4 "$out/unsigned.apk" "$out/aligned.apk"
rm "$out/unsigned.apk"
"$BT/apksigner" sign --v4-signing-enabled false --ks "$SIGN_KEY" --ks-pass env:SIGN_PASS --out dist/OPTIMUS.apk "$out/aligned.apk"
"$BT/apksigner" verify --verbose dist/OPTIMUS.apk
"$BT/zipalign" -c 4 dist/OPTIMUS.apk

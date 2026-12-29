#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" dist
BT="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
JAR="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
if [ -n "${ECJ:-}" ];then
  java -jar "$ECJ" -proc:none -nowarn -1.8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$tmp/classes" android/LocalAssets.java android/Engine.java checks/android/ModelProbe.java
else
  javac -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$tmp/classes" android/LocalAssets.java android/Engine.java checks/android/ModelProbe.java
fi
"$BT/d8" --min-api 28 --lib "$JAR" --output "$tmp" "$tmp/classes/in/ayaan/optimus/ModelProbe.class"
"$BT/aapt" package -f -I "$JAR" -M checks/android/AndroidManifest.xml -F "$tmp/probe.apk"
(cd "$tmp"; "$BT/aapt" add probe.apk classes.dex)
"$BT/zipalign" -f 4 "$tmp/probe.apk" "$tmp/aligned.apk"
"$BT/apksigner" sign --ks "$SIGN_KEY" --ks-pass env:SIGN_PASS --out dist/OptimusCheck.apk "$tmp/aligned.apk"

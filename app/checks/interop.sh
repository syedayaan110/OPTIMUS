#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${JSON_JAR:?Set JSON_JAR to org.json 20240303}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
if [ -n "${ECJ:-}" ]; then
  java -jar "$ECJ" -proc:none -nowarn -1.8 -cp "$JSON_JAR" -d "$out" android/Notebook.java android/Assistant.java checks/NativeTest.java
else
  javac -encoding UTF-8 -cp "$JSON_JAR" -d "$out" android/Notebook.java android/Assistant.java checks/NativeTest.java
fi
java -cp "$out:$JSON_JAR" in.ayaan.optimus.NativeTest "$out"
node checks/interop.cjs "$out"
java -cp "$out:$JSON_JAR" in.ayaan.optimus.NativeTest "$out" verify

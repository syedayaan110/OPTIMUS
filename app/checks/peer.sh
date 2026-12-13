#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
temp=$(mktemp -d)
trap 'if [ -n "${pid:-}" ]; then kill "$pid" 2>/dev/null || true;fi; rm -rf "$temp"' EXIT
mcs -out:"$temp/PeerTest.exe" windows/PeerHost.cs checks/PeerTest.cs
files="android/Notebook.java android/Peer.java checks/PeerTest.java"
if [ -n "${ECJ:-}" ];then
 java -jar "$ECJ" -proc:none -nowarn -1.8 -cp "$JSON_JAR" -d "$temp" $files
else
 javac -encoding UTF-8 -cp "$JSON_JAR" -d "$temp" $files
fi
"${MONO:-mono}" "$temp/PeerTest.exe" >"$temp/log" &
pid=$!
for i in {1..100};do if grep -q Ready "$temp/log";then break;fi;sleep 0.1;done
grep -q Ready "$temp/log"
java -cp "$temp:$JSON_JAR" in.ayaan.optimus.PeerTest
wait "$pid"
pid=

#!/bin/bash
# Linux x86-64 JNI cross-check. Use the CPU build selected for your host.
set -eu
cd "$(dirname "$0")/.."
: "${MOBILE_CACHE:?Use the directory prepared by android/native/assets.py}"
: "${LINUX_LLAMA:?Path to the extracted Linux llama.cpp b13171 libraries}"
: "${GGML_BACKEND_PATH:?Absolute path to a compatible libggml-cpu variant}"
: "${JSON_JAR:?Path to org.json-20240303.jar}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
vosk=$(python -c 'import vosk,os;print(os.path.dirname(vosk.__file__))')
root="$MOBILE_CACHE/llama.cpp-b13171"
g++ -std=c++17 -O2 -fPIC -shared -I "$JAVA_HOME/include" -I "$JAVA_HOME/include/linux" \
  -I "$root/include" -I "$root/ggml/include" android/native/engine.cpp -o "$tmp/liboptimus.so" \
  -L"$LINUX_LLAMA" -lllama -L"$vosk" -lvosk
export LD_LIBRARY_PATH="$tmp:$LINUX_LLAMA:$vosk:${LD_LIBRARY_PATH:-}"
javac -encoding UTF-8 -cp "$JSON_JAR" -d "$tmp" android/Engine.java android/Chat.java android/WakeDecision.java \
  checks/EngineTest.java checks/ConversationTest.java checks/WakeTest.java
ffmpeg -v error -f lavfi -i "flite=text='hey optimus':voice=slt" -ar 16000 -f s16le "$tmp/wake.raw"
java -cp "$tmp" in.ayaan.optimus.EngineTest "$MOBILE_CACHE/qwen3.gguf" "$MOBILE_CACHE/vosk-model-small-en-us-0.15" "$tmp/wake.raw"
java -cp "$tmp" in.ayaan.optimus.ConversationTest "$MOBILE_CACHE/qwen3.gguf"
python checks/speech_fixture.py "$MOBILE_CACHE/vosk-model-small-en-us-0.15" "$tmp/trials.jsonl"
java -cp "$tmp:$JSON_JAR" in.ayaan.optimus.WakeTest "$tmp/trials.jsonl"

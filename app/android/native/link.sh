#!/bin/bash
set -eu
native="$(cd "$(dirname "$0")" && pwd)"
cd "${MOBILE_CACHE:?Set MOBILE_CACHE}"
tool="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin"
for abi in arm64-v8a x86_64; do
  target=aarch64
  if [ "$abi" = x86_64 ]; then target=x86_64; fi
  build="build-$abi"
  "$tool/${target}-linux-android28-clang++" -std=c++17 -O2 -fPIC -shared -static-libstdc++ \
    -I llama.cpp-b13171/include -I llama.cpp-b13171/ggml/include "$native/engine.cpp" \
    -o "jni/$abi/liboptimus.so" -Wl,-z,max-page-size=16384 -Wl,--no-undefined \
    -Wl,--start-group "$build/src/libllama.a" "$build/ggml/src/"*.a -Wl,--end-group \
    -L"jni/$abi" -lvosk -llog -landroid -ldl -lm
  "$tool/llvm-strip" --strip-unneeded "jni/$abi/liboptimus.so"
done

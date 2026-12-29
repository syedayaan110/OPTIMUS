#!/usr/bin/env bash
set -euo pipefail
# Disposable CI image only. Never target a connected phone.
test "${GITHUB_ACTIONS:-}" = true
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_SERIAL=emulator-5554
test -c /dev/kvm
if [ ! -w /dev/kvm ]; then
  sudo -n chgrp "$(id -gn)" /dev/kvm
  sudo -n chmod g+rw /dev/kvm
fi
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
mkdir -p "$ANDROID_AVD_HOME"
avd="$ANDROID_AVD_HOME/optimusTest.avd"
printf 'no\n' | avdmanager create avd -n optimusTest --force --path "$avd" -k "$TEST_IMAGE"
# avdmanager and emulator may use different default metadata directories.
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-31\n' "$avd" > "$ANDROID_AVD_HOME/optimusTest.ini"
emulator -list-avds | grep -Fx optimusTest
sed -i -E '/^(disk.dataPartition.size|hw.ramSize|hw.cpu.ncore|hw.keyboard) *=/d' "$avd/config.ini"
printf '%s\n' disk.dataPartition.size=7500M hw.ramSize=4096 hw.cpu.ncore=3 hw.keyboard=yes >> "$avd/config.ini"
adb start-server
emulator -avd optimusTest -port 5554 -no-window -no-boot-anim -no-snapshot -no-audio \
  -gpu swiftshader_indirect -camera-back none -camera-front none -memory 4096 -cores 3 \
  -partition-size 7500 -no-metrics >"$RUNNER_TEMP/emulator.log" 2>&1 &
emupid=$!
cleanup(){
  if [ "$?" != 0 ]; then
    tail -40 "$RUNNER_TEMP/emulator.log"
    timeout 10 adb logcat -b crash -d | tail -50 || true
    df -h .
  fi
  kill "$emupid" 2>/dev/null || true
}
trap cleanup EXIT
boot=''
for ((i=0; i<120; i++)); do
  kill -0 "$emupid"
  boot=$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  if [ "$boot" = 1 ];then break; fi
  sleep 2
done
test "$boot" = 1
test "$(adb shell getprop ro.boot.qemu | tr -d '\r')" = 1 || test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
adb shell input keyevent 82
adb shell df -h /data
adb install --no-incremental --streaming app/dist/OPTIMUS.apk
adb install --no-incremental app/dist/OptimusCheck.apk
adb shell svc wifi disable
adb shell svc data disable
timeout 490 adb shell am instrument -w in.ayaan.optimus.full321.checks/in.ayaan.optimus.ModelProbe | tee "$RUNNER_TEMP/probe.log"
grep -q 'result=ANDROID_FULL_PASS' "$RUNNER_TEMP/probe.log"
# Restore network only after proving bundled generation without connectivity.
adb shell svc data enable
adb shell svc wifi enable
for i in {1..20}; do
  if adb shell dumpsys connectivity | grep 'VALIDATED' >/dev/null; then break; fi
  sleep 2
done
timeout 120 adb shell am instrument -w -e online yes in.ayaan.optimus.full321.checks/in.ayaan.optimus.ModelProbe | tee "$RUNNER_TEMP/online.log"
grep -q 'result=ANDROID_RESEARCH_PASS' "$RUNNER_TEMP/online.log"

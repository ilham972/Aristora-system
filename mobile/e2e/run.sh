#!/usr/bin/env bash
# Runs on the emulator (android.yml's e2e job, inside the emulator runner): install the e2e copy, run the flow, keep
# the pictures, the log and the start-up times. Never fails the job by itself: the flow's result is written to
# e2e/out/result.txt and the next step reads it.
set -u
cd "$(dirname "$0")"
mkdir -p out shots
APK=../android/app/build/outputs/apk/release/app-release.apk
adb install -r "$APK" > out/install.txt 2>&1
adb logcat -c
# Cold-start timing as Android itself reports it (3 opens; the first after install is the slowest).
for i in 1 2 3; do
  adb shell am force-stop org.aristora.app
  sleep 2
  adb shell am start -W -n org.aristora.app/.MainActivity | grep -E "TotalTime|WaitTime" >> out/start-times.txt
  sleep 6
done
adb shell am force-stop org.aristora.app
export MAESTRO_CLI_NO_ANALYTICS=1
"$HOME/maestro/bin/maestro" test flow.yaml --format junit --output out/maestro.xml --debug-output out/maestro-debug > out/maestro.txt 2>&1
echo "maestro=$?" > out/result.txt
adb exec-out screencap -p > shots/99-last-screen.png || true
adb logcat -d > out/logcat.txt || true
grep -E "ReactNativeJS|AndroidRuntime|FATAL|SoLoader|Skia|AudioAPI|Nitro|MMKV" out/logcat.txt | tail -400 > out/logcat-app.txt || true
true

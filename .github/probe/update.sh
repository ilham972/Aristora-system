#!/usr/bin/env bash
# Opens the APK on GitHub twice on an emulator with internet (no sign-in needed), and keeps what expo-updates logs
# (tag dev.expo.updates): does the live update reach the real APK? Run by expo.yml's probe job.
set -u
mkdir -p probe
adb install -r /tmp/ARISTORA.apk > probe/install.txt 2>&1
cat probe/install.txt
adb logcat -c
adb shell am start -n org.aristora.app/.MainActivity
sleep 120
adb exec-out screencap -p > probe/1-first-open.png || true
adb logcat -d > probe/logcat-1.txt || true
adb shell am force-stop org.aristora.app
sleep 3
adb logcat -c
adb shell am start -n org.aristora.app/.MainActivity
sleep 75
adb exec-out screencap -p > probe/2-second-open.png || true
adb logcat -d > probe/logcat-2.txt || true
for n in 1 2; do
  grep -E "dev\.expo\.updates|ReactNativeJS|AndroidRuntime|FATAL|ErrorRecovery" "probe/logcat-$n.txt" | tail -120 > "probe/updates-$n.txt" || true
  echo "=== open $n"; cut -c1-400 "probe/updates-$n.txt"
done

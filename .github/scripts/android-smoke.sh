#!/usr/bin/env bash
# Lance l'APK dans l'émulateur de la CI : installation, démarrage, page prête
# (le pont page ⇄ application répond), aucun plantage. Laisse une capture.
# Usage : android-smoke.sh <apk> <capture.png>
set -euo pipefail
apk=$1
shot=$2
package=fr.estrasse.scancam

adb install -r "$apk" > /dev/null
adb logcat -c
adb shell am start -W -n "$package/.MainActivity" | grep -E "^(Status|TotalTime|WaitTime)" || true

ready=
for _ in $(seq 1 90); do
  if adb logcat -d -s ScanCam:I | grep -q "Page prête"; then ready=1; break; fi
  sleep 1
done
# Le temps que la page se dessine après son premier message.
sleep 4
mkdir -p "$(dirname "$shot")"
adb exec-out screencap -p > "$shot"

echo "== Textes à l'écran"
adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
adb shell cat /sdcard/ui.xml 2>/dev/null | grep -oE '(text|content-desc)="[^"]{1,60}"' | sort -u | head -50 || true
echo "== Journal de ScanCam"
adb logcat -d -s ScanCam:I | tail -n 5

crash=$(adb logcat -d | grep -E "FATAL EXCEPTION|Process: $package" || true)
pid=$(adb shell pidof "$package" || true)
if [ -n "$crash" ]; then
  adb logcat -d -s AndroidRuntime:E | tail -n 80
  echo "::error::ScanCam a planté au lancement."
  exit 1
fi
if [ -z "$pid" ]; then
  echo "::error::ScanCam ne tourne plus après le lancement."
  exit 1
fi
if [ -z "$ready" ]; then
  adb logcat -d | grep -iE "chromium|webview|scancam" | tail -n 80 || true
  echo "::error::La page n'a pas répondu : page non chargée ou pont absent."
  exit 1
fi
echo "ScanCam lancé : page prête, processus $pid, aucun plantage."

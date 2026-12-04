#!/usr/bin/env bash
# Lance l'APK dans l'émulateur de la CI : installation, démarrage, page prête
# (le pont page ⇄ application répond), ni plantage ni « ne répond pas ».
# Deux lancements : à froid, puis après arrêt forcé. Laisse une capture.
# Usage : android-smoke.sh <apk> <capture.png>
set -euo pipefail
apk=$1
shot=$2
package=fr.estrasse.scancam

adb install -r "$apk" > /dev/null
adb logcat -c

launch() {
  echo "== Lancement ($1)"
  adb shell am start -W -n "$package/.MainActivity" | grep -E "^(Status|LaunchState|TotalTime|WaitTime)" || true
  local ready=
  for _ in $(seq 1 90); do
    if [ "$(adb logcat -d -s ScanCam:I | grep -c "Page prête")" -ge "$2" ]; then ready=1; break; fi
    sleep 1
  done
  [ -n "$ready" ] || { echo "::error::La page n'a pas répondu ($1) : page non chargée ou pont absent."; return 1; }
  # Le moteur de lecture (WebAssembly) démarre ensuite : prêt, ou une erreur.
  local engine=
  for second in $(seq 1 60); do
    engine=$(adb logcat -d -s ScanCam:I | grep -E "moteur de lecture (prêt|indisponible)" | sed -n "$2p")
    if [ -n "$engine" ]; then echo "Moteur après ${second} s : ${engine#*ScanCam : }"; break; fi
    sleep 1
  done
  case "$engine" in
    *"moteur de lecture prêt"*) ;;
    *) echo "::error::Le moteur de lecture n'a pas démarré ($1)."; return 1 ;;
  esac
  sleep 3
}

problem=
launch "à froid" 1 || problem=1
if [ -z "$problem" ]; then
  adb shell am force-stop "$package"
  sleep 2
  launch "après arrêt forcé" 2 || problem=1
fi

mkdir -p "$(dirname "$shot")"
adb exec-out screencap -p > "$shot"
echo "== Affichage"
adb logcat -d | grep -E "Displayed $package" || true
echo "== Textes à l'écran"
adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true
adb shell cat /sdcard/ui.xml 2>/dev/null | grep -oE '(text|content-desc)="[^"]{1,60}"' | sort -u | head -n 60 || true
echo "== Journal de ScanCam"
adb logcat -d -s ScanCam:I | tail -n 5
echo "== Console de la page"
adb logcat -d -s chromium:I | tail -n 20 || true

if adb logcat -d | grep -qE "ANR in $package"; then
  echo "== Ne répond pas"
  adb logcat -d | grep -A 15 -E "ANR in $package" | head -n 40 || true
  adb root > /dev/null 2>&1 || true
  sleep 2
  adb wait-for-device
  trace=$(adb shell 'ls -t /data/anr/ 2>/dev/null | head -n 1' | tr -d '\r' || true)
  if [ -n "$trace" ]; then
    echo "== Fil principal ($trace)"
    adb shell "cat /data/anr/$trace" 2>/dev/null | awk '/^"main"/{f=1} f{print; n++} n>=50{exit}' || true
  fi
  echo "::error::ScanCam ne répond pas (ANR)."
  problem=1
fi
if adb logcat -d | grep -qE "FATAL EXCEPTION|Process: $package"; then
  adb logcat -d -s AndroidRuntime:E | tail -n 80
  echo "::error::ScanCam a planté."
  problem=1
fi
pid=$(adb shell pidof "$package" || true)
if [ -z "$pid" ]; then
  echo "::error::ScanCam ne tourne plus après le lancement."
  problem=1
fi
echo "== Système (événements de ScanCam)"
adb logcat -d -b events | grep -E "am_(proc_start|proc_died|kill|anr|crash|low_memory)" | grep -iE "scancam|low_memory" | tail -n 20 || true
adb logcat -d | grep -E "ActivityManager|lowmemorykiller|lmkd|libc|DEBUG|crash_dump|WindowManager" | grep -iE "scancam|kill|died|signal|abort|tombstone" | tail -n 40 || true
adb logcat -d -b crash | tail -n 80 || true
adb shell cat /proc/meminfo | head -n 3 || true
if [ -n "$problem" ]; then
  # Les journaux sont lisibles sans artefact : la capture y est copiée en base64.
  echo "== CAPTURE PNG BASE64 =="
  base64 -w 0 "$shot"
  echo
  echo "== FIN CAPTURE =="
  exit 1
fi
echo "ScanCam lancé deux fois : page prête, processus $pid, ni plantage ni « ne répond pas »."

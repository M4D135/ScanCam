#!/usr/bin/env bash
# Lance l'app iOS dans un simulateur d'iPhone : la page doit être prête (pont
# actif) et le moteur de lecture chargé, dans un contexte sécurisé avec accès
# caméra possible. Capture jointe à la préversion. Usage : ios-smoke.sh UDID APP CAPTURE
set -euo pipefail
udid="$1"; app="$2"; capture="$3"
bundle=fr.estrasse.scancam

xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" "$app"
xcrun simctl privacy "$udid" grant camera "$bundle" || true

for run in 1 2; do
  start=$(date '+%Y-%m-%d %H:%M:%S')
  xcrun simctl launch --terminate-running-process "$udid" "$bundle"
  ready=""
  for attempt in $(seq 1 40); do
    sleep 2
    lines=$(xcrun simctl spawn "$udid" log show --style compact --info --start "$start" \
      --predicate "subsystem == \"$bundle\"" 2>/dev/null || true)
    if grep -q "Page prête, pont actif" <<<"$lines" && grep -q "moteur de lecture prêt" <<<"$lines" \
        && grep -q "contexte sécurisé" <<<"$lines"; then
      ready=yes
      break
    fi
  done
  echo "--- lancement $run"
  grep -E "ScanCam|Page prête" <<<"$lines" | sed -E 's/^.*(ScanCam|Page prête)/\1/' | tail -n 12 || true
  if [ -z "$ready" ]; then
    echo "::error::Lancement $run : page, pont ou moteur de lecture non prêts dans le simulateur"
    exit 1
  fi
  if ! grep -q "contexte sécurisé / caméra : true / true" <<<"$lines"; then
    echo "::error::Lancement $run : la page n'a pas de contexte sécurisé avec getUserMedia"
    exit 1
  fi
done

sleep 2
xcrun simctl io "$udid" screenshot "$capture"
echo "Capture : $capture"

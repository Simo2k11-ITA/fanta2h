#!/usr/bin/env bash
# Costruisce l'app Android firmata e la mette in public/fanta2h.apk (il sito la serve per il download).
# Serve android/firma.properties con la chiave (vedi README). Uso: ./android/costruisci.sh
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -f firma.properties ]; then echo "Manca android/firma.properties (la chiave per firmare)"; exit 1; fi
./gradlew --no-daemon -q assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../public/fanta2h.apk
echo "Pronta: public/fanta2h.apk ($(du -h ../public/fanta2h.apk | cut -f1))"

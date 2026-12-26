#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[HATA] Node.js bulunamadı. Lütfen Node.js 18+ kurun: https://nodejs.org"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[KIZIL KARANTİNA] Bağımlılıklar kuruluyor..."
  npm install
fi

echo "[KIZIL KARANTİNA] Derleme ve LAN sunucusu başlatılıyor..."
npm start -- --build

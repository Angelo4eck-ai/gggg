#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js не найден. Установите LTS: https://nodejs.org"
  exit 1
fi

if [ ! -d server/node_modules ] || [ ! -d client/node_modules ] || [ ! -d desktop/node_modules ]; then
  echo "=== Первый запуск: устанавливаю зависимости ==="
  npm run install:all
fi

if [ ! -d client/dist ]; then
  echo "=== Собираю интерфейс ==="
  npm run build:client
fi

echo "=== Запускаю мессенджер ==="
npm run desktop:dev

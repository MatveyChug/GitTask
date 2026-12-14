#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/gittask"
cd "$APP_DIR"

# Подбираем свободный порт, начиная с 3000 (не трогаем занятые порты бота/VPN)
pick_free_port() {
  for p in 3000 3010 3020 3030 8090 8091; do
    if ! ss -tln 2>/dev/null | grep -qE "[:.]${p}[[:space:]]"; then
      echo "$p"
      return 0
    fi
  done
  echo "3000"
}

if [ ! -f .env ]; then
  APP_PORT="$(pick_free_port)"
  APP_PASS="$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 16 || openssl rand -hex 10)"
  cat > .env <<EOF
PORT=${APP_PORT}
HOST=0.0.0.0
DATA_DIR=./data
APP_PASSWORD=${APP_PASS}
EOF
  chmod 600 .env
  echo "[GitTask] Создан .env (PORT=${APP_PORT})"
else
  APP_PORT="$(grep -E '^PORT=' .env | head -n1 | cut -d= -f2 || echo 3000)"
  APP_PASS="$(grep -E '^APP_PASSWORD=' .env | head -n1 | cut -d= -f2 || echo '')"
fi

mkdir -p data

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "[GitTask] Запуск через Docker Compose..."
  chown -R 1000:1000 data
  docker compose up -d --build
elif command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [ "$NODE_MAJOR" -lt 18 ]; then
    echo "[GitTask] Ошибка: требуется Node.js >= 18 (сейчас $(node -v))"
    exit 1
  fi
  echo "[GitTask] Сборка и запуск через systemd..."
  npm ci --legacy-peer-deps
  npm run build
  NODE_BIN="$(command -v node)"
  sed "s|/usr/bin/node|${NODE_BIN}|g" deploy/gittask.service.example > /etc/systemd/system/gittask.service
  systemctl daemon-reload
  systemctl enable --now gittask
  systemctl restart gittask
else
  echo "[GitTask] Не найден ни Docker Compose, ни Node.js >= 18."
  exit 1
fi

if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow "${APP_PORT}/tcp" >/dev/null || true
  echo "[GitTask] Открыт порт ${APP_PORT}/tcp в UFW"
fi

PUBLIC_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo "========================================"
echo "GitTask запущен!"
echo "URL: http://${PUBLIC_IP:-YOUR_SERVER_IP}:${APP_PORT}"
if [ -n "$APP_PASS" ]; then
  echo "Пароль (APP_PASSWORD): ${APP_PASS}"
fi
echo "Данные хранятся в: ${APP_DIR}/data/gittask-store.json"
echo "========================================"

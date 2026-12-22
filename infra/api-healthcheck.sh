#!/bin/sh
# Contrôle de santé de l'API (compose de production) : interroge /health/ready sur la boucle locale.
# Le port vient de API_PORT : de l'environnement s'il y est, sinon du .env monté (/app/config/.env), sinon 4000.
set -eu

CONFIG_FILE="${API_ENV_FILE:-/app/config/.env}"
PORT="${API_PORT:-}"
if [ -z "$PORT" ] && [ -f "$CONFIG_FILE" ]; then
  # Dernière occurrence ; guillemets, espaces et retours chariot (fichier édité sous Windows) retirés.
  PORT=$(sed -n 's/^API_PORT=//p' "$CONFIG_FILE" | tail -n 1 | tr -d '\r"\047 ')
fi

exec wget -q -O /dev/null "http://127.0.0.1:${PORT:-4000}/api/v1/health/ready"

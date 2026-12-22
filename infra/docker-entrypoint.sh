#!/bin/sh
# Point d'entrée de l'image de l'API : charge le fichier de configuration monté depuis le serveur, puis lance la commande.
#
# Le dossier du serveur (API_CONFIG_DIR, `/opt/fjkm/shared/api` par défaut) est monté en lecture seule dans /app/config :
# on y modifie `.env` à volonté, puis `docker compose restart api` suffit (aucune reconstruction, aucune recréation).
# Les commandes ponctuelles (`docker compose run --rm api node dist/db/migrate-run.js`) lisent le même fichier.
# Une variable déjà posée dans l'environnement du conteneur (NODE_ENV, API_HOST…) l'emporte sur le fichier.
set -eu

CONFIG_FILE="${API_ENV_FILE:-/app/config/.env}"

# Seules les commandes `node` reçoivent le fichier ; toute autre commande (sh, wget…) est lancée telle quelle.
if [ "${1:-}" = "node" ]; then
  shift
  exec node --env-file-if-exists="$CONFIG_FILE" "$@"
fi
exec "$@"

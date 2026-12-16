#!/usr/bin/env bash
# Restauration d'une sauvegarde faite par backup.sh. ATTENTION : écrase les données actuelles.
#
#   ./infra/backup/restore.sh <fjkm-db-….sql.gz[.enc]> [<fjkm-media-….tar.gz[.enc]>]
#
# L'API est arrêtée pendant l'import, puis redémarrée. Le script demande de taper « oui » avant d'écraser quoi que ce soit
# (ou passez --yes). Pour un fichier .enc, BACKUP_PASSPHRASE_FILE doit désigner la phrase secrète.
# Les photos du fichier sont ajoutées au volume (les fichiers de même nom sont remplacés ; les autres sont conservés).
#   MYSQL_RESTORE_CNF  fichier [client] user/password d'un compte qui peut écrire dans la base
#                      (défaut : /etc/fjkm/restore.cnf, droits 600) ; le compte de sauvegarde ne suffit pas.
#   DB_NAME            base à restaurer (défaut : fjkm)
#   ENV_FILE           fichier d'environnement du compose (défaut : infra/.env.production)
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

CNF="${MYSQL_RESTORE_CNF:-/etc/fjkm/restore.cnf}"
DB_NAME="${DB_NAME:-fjkm}"
ENV_FILE="${ENV_FILE:-infra/.env.production}"
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-}"
MEDIA_VOLUME="${MEDIA_VOLUME:-fjkm_api_media}"
UTIL_IMAGE="${UTIL_IMAGE:-alpine:3.25}"
ASSUME_YES=0
FILES=()
for arg in "$@"; do
  case "$arg" in
    --yes) ASSUME_YES=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    -*) echo "Option inconnue : $arg" >&2; exit 2 ;;
    *) FILES+=("$arg") ;;
  esac
done
[[ ${#FILES[@]} -ge 1 && ${#FILES[@]} -le 2 ]] || { echo "Usage : restore.sh <base.sql.gz[.enc]> [<medias.tar.gz[.enc]>]" >&2; exit 2; }
DB_SRC="${FILES[0]}"
MEDIA_SRC="${FILES[1]:-}"
for f in "$DB_SRC" ${MEDIA_SRC:+"$MEDIA_SRC"}; do [[ -f "$f" ]] || { echo "Fichier introuvable : $f" >&2; exit 1; }; done
command -v mysql >/dev/null || { echo "mysql (client) est introuvable : installez le client MySQL." >&2; exit 1; }
[[ -f "$CNF" ]] || { echo "Fichier d'identifiants introuvable : $CNF (voir SETUP.md §6.5)." >&2; exit 1; }
perms="$(stat -c '%a' "$CNF")"
[[ "$perms" =~ ^[0-7]00$ ]] || { echo "Droits trop larges sur $CNF ($perms) : faites chmod 600 $CNF" >&2; exit 1; }
[[ -f "$ENV_FILE" ]] || { echo "Fichier d'environnement introuvable : $ENV_FILE" >&2; exit 1; }

compose() { docker compose --env-file "$ENV_FILE" -f infra/docker-compose.prod.yml "$@"; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

plain() { # $1 = fichier source, $2 = nom du fichier clair à produire ; déchiffre si besoin
  if [[ "$1" == *.enc ]]; then
    [[ -s "$PASSPHRASE_FILE" ]] || { echo "Fichier chiffré : indiquez BACKUP_PASSPHRASE_FILE." >&2; exit 1; }
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$PASSPHRASE_FILE" -in "$1" -out "$WORK/$2"
  else
    cp "$1" "$WORK/$2"
  fi
  gzip -t "$WORK/$2" || { echo "Fichier corrompu ou mauvaise phrase secrète : $1" >&2; exit 1; }
}

plain "$DB_SRC" db.sql.gz
[[ -z "$MEDIA_SRC" ]] || plain "$MEDIA_SRC" media.tar.gz

echo "Ceci ÉCRASE la base $DB_NAME${MEDIA_SRC:+ et ajoute les photos du fichier au volume $MEDIA_VOLUME}."
if [[ "$ASSUME_YES" -ne 1 ]]; then
  read -r -p "Tapez « oui » pour continuer : " answer
  [[ "$answer" == "oui" ]] || { echo "Annulé."; exit 1; }
fi

echo "Arrêt de l'API…"
compose stop api >/dev/null
# Quoi qu'il arrive ensuite, on la relance : un site arrêté par un échec de restauration est pire qu'un site à l'ancienne version.
trap 'compose start api >/dev/null || true; rm -rf "$WORK"' EXIT

echo "Import de la base…"
gzip -dc "$WORK/db.sql.gz" | mysql --defaults-extra-file="$CNF" --default-character-set=utf8mb4 "$DB_NAME"

if [[ -n "$MEDIA_SRC" ]]; then
  echo "Import des photos…"
  # Le volume appartient à l'utilisateur « node » (1000) de l'image de l'API.
  docker run --rm -v "$MEDIA_VOLUME:/media" -v "$WORK/media.tar.gz:/in/media.tar.gz:ro" "$UTIL_IMAGE" \
    sh -c 'tar xzf /in/media.tar.gz -C /media && chown -R 1000:1000 /media'
fi

echo "Restauration terminée. Redémarrage de l'API…"

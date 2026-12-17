#!/usr/bin/env bash
# Sauvegarde manuelle de la base MySQL (installée sur le serveur) et des photos (volume Docker de l'API).
#
#   ./infra/backup/backup.sh              base + photos
#   ./infra/backup/backup.sh --no-media   base seulement
#
# À lancer sur le serveur, depuis n'importe quel dossier. Les fichiers sont écrits dans infra/backup/dumps/
# (lisibles par vous seul). Prérequis : le client MySQL (mysqldump) et un fichier d'identifiants, voir SETUP.md §6.5.
# Réglages par variables d'environnement, toutes facultatives :
#   MYSQL_BACKUP_CNF        fichier [client] user/password du compte de sauvegarde (défaut : /etc/fjkm/backup.cnf, droits 600)
#   DB_NAME                 base à sauvegarder                (défaut : fjkm)
#   BACKUP_DIR              dossier de destination            (défaut : infra/backup/dumps)
#   BACKUP_KEEP_DAYS        supprime les sauvegardes plus anciennes que N jours ; 0 = ne rien supprimer (défaut : 14)
#   BACKUP_PASSPHRASE_FILE  chemin d'un fichier contenant une phrase secrète : les fichiers sont alors chiffrés
#                           (AES-256) et portent l'extension .enc. Gardez cette phrase AILLEURS que sur le serveur.
# Sauvegardez ensuite le dossier de destination HORS du serveur (copie vers un autre ordinateur ou un stockage distant).
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

CNF="${MYSQL_BACKUP_CNF:-/etc/fjkm/backup.cnf}"
DB_NAME="${DB_NAME:-fjkm}"
DEST="${BACKUP_DIR:-infra/backup/dumps}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-}"
MEDIA_VOLUME="${MEDIA_VOLUME:-fjkm_api_media}"
UTIL_IMAGE="${UTIL_IMAGE:-alpine:3.25}"
WITH_MEDIA=1

for arg in "$@"; do
  case "$arg" in
    --no-media) WITH_MEDIA=0 ;;
    -h|--help) sed -n '2,17p' "$0"; exit 0 ;;
    *) echo "Option inconnue : $arg" >&2; exit 2 ;;
  esac
done

[[ "$KEEP_DAYS" =~ ^[0-9]+$ ]] || { echo "BACKUP_KEEP_DAYS doit être un nombre entier (reçu : $KEEP_DAYS)." >&2; exit 2; }
command -v mysqldump >/dev/null || { echo "mysqldump est introuvable : installez le client MySQL." >&2; exit 1; }
[[ -f "$CNF" ]] || { echo "Fichier d'identifiants introuvable : $CNF (voir SETUP.md §6.5)." >&2; exit 1; }
# Le mot de passe y est en clair : le fichier ne doit être lisible ni par le groupe ni par les autres.
perms="$(stat -c '%a' "$CNF")"
[[ "$perms" =~ ^[0-7]00$ ]] || { echo "Droits trop larges sur $CNF ($perms) : faites chmod 600 $CNF" >&2; exit 1; }
if [[ -n "$PASSPHRASE_FILE" ]]; then
  [[ -s "$PASSPHRASE_FILE" ]] || { echo "BACKUP_PASSPHRASE_FILE vide ou introuvable : $PASSPHRASE_FILE" >&2; exit 1; }
  command -v openssl >/dev/null || { echo "openssl est nécessaire pour le chiffrement." >&2; exit 1; }
fi

mkdir -p "$DEST"
chmod 700 "$DEST"
DEST="$(cd "$DEST" && pwd)"   # chemin absolu : relatif ou non, le montage Docker ci-dessous reste correct
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DB_FILE="$DEST/fjkm-db-$STAMP.sql.gz"
MEDIA_FILE="$DEST/fjkm-media-$STAMP.tar.gz"
PARTIAL=()
trap 'rm -f "${PARTIAL[@]}"' EXIT   # un échec ne laisse jamais de fichier incomplet sous le nom définitif

seal() { # $1 = fichier ; chiffre si une phrase secrète est donnée, affiche le résultat
  local file="$1"
  if [[ -n "$PASSPHRASE_FILE" ]]; then
    PARTIAL+=("$file.enc.partial")
    openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$PASSPHRASE_FILE" -in "$file" -out "$file.enc.partial"
    mv "$file.enc.partial" "$file.enc"
    rm -f "$file"
    file="$file.enc"
  fi
  printf '  %s  (%s)\n' "$file" "$(du -h "$file" | cut -f1)"
}

echo "Base de données $DB_NAME…"
PARTIAL+=("$DB_FILE.partial")
# --single-transaction : copie cohérente sans bloquer le site. Les identifiants viennent du fichier : ils n'apparaissent
# ni dans la ligne de commande ni dans la liste des processus (--defaults-extra-file doit être la première option).
mysqldump --defaults-extra-file="$CNF" \
  --single-transaction --routines --triggers --events --hex-blob --no-tablespaces --set-gtid-purged=OFF \
  --default-character-set=utf8mb4 "$DB_NAME" | gzip -9 > "$DB_FILE.partial"
# mysqldump termine toujours par cette ligne : son absence signale un dump tronqué.
gzip -t "$DB_FILE.partial"
gzip -dc "$DB_FILE.partial" | tail -n 3 | grep -q 'Dump completed' || { echo "Le dump est incomplet : abandon." >&2; exit 1; }
mv "$DB_FILE.partial" "$DB_FILE"
seal "$DB_FILE"

if [[ "$WITH_MEDIA" -eq 1 ]]; then
  echo "Photos (volume $MEDIA_VOLUME)…"
  docker volume inspect "$MEDIA_VOLUME" >/dev/null 2>&1 || { echo "Volume introuvable : $MEDIA_VOLUME" >&2; exit 1; }
  PARTIAL+=("$MEDIA_FILE.partial")
  # Volume monté en lecture seule ; le fichier est rendu à l'utilisateur qui lance le script.
  docker run --rm -v "$MEDIA_VOLUME:/media:ro" -v "$DEST:/out" -e "OWNER=$(id -u):$(id -g)" "$UTIL_IMAGE" \
    sh -c 'tar czf "/out/fjkm-media-'"$STAMP"'.tar.gz.partial" -C /media . && chown "$OWNER" "/out/fjkm-media-'"$STAMP"'.tar.gz.partial"'
  gzip -t "$MEDIA_FILE.partial"
  mv "$MEDIA_FILE.partial" "$MEDIA_FILE"
  seal "$MEDIA_FILE"
fi

if [[ "$KEEP_DAYS" -gt 0 ]]; then
  # Seules les sauvegardes de ce script (préfixe fjkm-) sont concernées.
  removed="$(find "$DEST" -maxdepth 1 -type f -name 'fjkm-*' -mtime "+$KEEP_DAYS" -print -delete | wc -l)"
  echo "Anciennes sauvegardes supprimées (plus de $KEEP_DAYS jours) : $removed"
fi
echo "Terminé. Pensez à copier $DEST hors du serveur."

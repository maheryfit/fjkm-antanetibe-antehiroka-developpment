#!/usr/bin/env bash
# Déploie une version sur le serveur. Lancé par .github/workflows/deploy.yml (via SSH) ou à la main :
#   /opt/fjkm/releases/<version>/infra/deploy/deploy.sh <version>
# La version est déjà déposée dans /opt/fjkm/releases/<version> : image de l'API (api-image.tar.gz), landing (web/),
# back office (admin/), modèles de configuration (config-examples/), release.env (noms d'hôtes).
#
# Ordre : verrou → configuration → sauvegarde de la base → image → migrations → bascule → santé → nettoyage.
# Un échec après la bascule remet la version précédente (code, image et lien du back office) ; les migrations, elles, ne
# reviennent pas en arrière : elles doivent rester compatibles avec la version précédente (SETUP.md §6.6).
set -Eeuo pipefail

VERSION="${1:?identifiant de version attendu (ex. un SHA de commit)}"
ROOT="${FJKM_ROOT:-/opt/fjkm}"
RELEASE="$ROOT/releases/$VERSION"
SHARED="$ROOT/shared"
KEEP="${KEEP_RELEASES:-5}"
HEALTH_WAIT="${HEALTH_WAIT_SECONDS:-120}"

log() { printf '[deploy %s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { log "ERREUR : $*"; exit 1; }

[ -d "$RELEASE" ] || die "version absente : $RELEASE"
[ -f "$RELEASE/release.env" ] || die "release.env manque dans la version"
# shellcheck disable=SC1091
. "$RELEASE/release.env"   # DOMAIN, WWW_HOST, ADMIN_HOST, MEDIA_HOST (publics)

# Un seul déploiement à la fois.
exec 9>"$ROOT/.deploy.lock"
flock -n 9 || die "un autre déploiement est en cours"

# ---------------------------------------------------------------------------------------------------------------------------
# 1. Configuration du serveur : créée au premier passage, jamais écrasée ensuite.
# ---------------------------------------------------------------------------------------------------------------------------
random_hex() { openssl rand -hex "$1"; }
random_b64() { openssl rand -base64 "$1" | tr -d '\n'; }
set_var() { # set_var <fichier> <clé> <valeur> : remplace la ligne `clé=…` (valeurs sans & ni |, ce qui est le cas ici)
  sed -i "s|^$2=.*|$2=$3|" "$1"
}

seed_config() {
  local seeded=0
  install -d -m 750 "$SHARED" "$SHARED/api" "$SHARED/web-cache"

  if [ ! -f "$SHARED/infra.env" ]; then
    cp "$RELEASE/config-examples/infra.env.production.example" "$SHARED/infra.env"
    set_var "$SHARED/infra.env" REDIS_PASSWORD "$(random_hex 24)"
    set_var "$SHARED/infra.env" API_CONFIG_DIR "$SHARED/api"
    chmod 600 "$SHARED/infra.env"; seeded=1
  fi
  local redis_password; redis_password="$(sed -n 's/^REDIS_PASSWORD=//p' "$SHARED/infra.env" | tail -n 1)"

  if [ ! -f "$SHARED/api/.env" ]; then
    local f="$SHARED/api/.env"
    cp "$RELEASE/config-examples/api.env.production.example" "$f"
    sed -i "s|www\.example\.org|$WWW_HOST|g; s|admin\.example\.org|$ADMIN_HOST|g; s|media\.example\.org|$MEDIA_HOST|g; s|example\.org|$DOMAIN|g" "$f"
    # Noms de la base et du compte (publics, venant de la CI). Le mot de passe reste CHANGE_ME : vous le saisissez vous-même ici.
    [ -z "${DB_NAME:-}" ] || set_var "$f" DB_NAME "$DB_NAME"
    [ -z "${DB_USER:-}" ] || set_var "$f" DB_USER "$DB_USER"
    set_var "$f" JWT_SECRETS "$(random_b64 48)"
    set_var "$f" CSRF_SECRET "$(random_b64 48)"
    set_var "$f" REVALIDATE_SECRET "$(random_b64 48)"
    set_var "$f" REDIS_URL "redis://:${redis_password}@127.0.0.1:6379"
    chmod 640 "$f"; seeded=1
  fi

  if [ ! -f "$SHARED/web.env" ]; then
    local secret; secret="$(sed -n 's/^REVALIDATE_SECRET=//p' "$SHARED/api/.env" | tail -n 1)"
    cat > "$SHARED/web.env" <<WEB
# Configuration serveur de la landing (secrets et réglages d'exécution). Les NEXT_PUBLIC_* viennent de la version déployée
# (web.public.env) : elles sont figées à la construction. Après modification : sudo systemctl restart fjkm-web
API_INTERNAL_URL=http://127.0.0.1:4000/api/v1
API_TIMEOUT_MS=5000
REVALIDATE_SECRET=$secret
ISR_REVALIDATE_SECONDS=300
LANGUAGES_REVALIDATE_SECONDS=300
WEB_PORT=3000
SENTRY_DSN=
WEB
    chmod 600 "$SHARED/web.env"; seeded=1
  fi
  return $seeded
}

# L'API tourne sous l'identifiant 1000 dans le conteneur : le dossier monté doit lui être lisible (groupe 1000, droits 750/640).
fix_api_config_access() {
  [ "$(stat -c %g "$SHARED/api/.env")" = "1000" ] && return 0
  sudo -n chgrp 1000 "$SHARED/api" "$SHARED/api/.env" || die "impossible de donner le groupe 1000 à $SHARED/api (sudoers : voir bootstrap-vps.sh)"
}

check_config_complete() {
  local missing
  missing="$(grep -HnE '=CHANGE_ME|:CHANGE_ME@' "$SHARED/infra.env" "$SHARED/api/.env" "$SHARED/web.env" 2>/dev/null | sed -E 's/=.*|:CHANGE_ME@.*//' || true)"
  if [ -n "$missing" ]; then
    log "Configuration incomplète : renseignez ces clés (valeurs jamais affichées) puis relancez le déploiement :"
    printf '  %s\n' $missing
    exit 3
  fi
}

log "configuration"
first_run=0; seed_config || first_run=1
fix_api_config_access
if [ "$first_run" = 1 ]; then
  log "Fichiers de configuration créés dans $SHARED (secrets générés ici, jamais dans Git)."
fi
check_config_complete
[ -f /etc/fjkm/mysql-ca.pem ] || die "/etc/fjkm/mysql-ca.pem manque (copie de /var/lib/mysql/ca.pem : voir bootstrap-vps.sh)"

# ---------------------------------------------------------------------------------------------------------------------------
# 2. Outils de la version (lien du back office, cache de la landing) et état précédent.
# ---------------------------------------------------------------------------------------------------------------------------
PREV_RELEASE="$(readlink -f "$ROOT/current" 2>/dev/null || true)"
PREV_VERSION="$(cat "$SHARED/.version" 2>/dev/null || true)"
SWITCHED=0

compose() { # compose <dossier-de-version> <version-d-image> <arguments…>
  local dir="$1" image="$2"; shift 2
  APP_VERSION="$image" docker compose --env-file "$SHARED/infra.env" -f "$dir/infra/docker-compose.prod.yml" "$@"
}

rollback() {
  log "RETOUR ARRIÈRE vers ${PREV_VERSION:-aucune version précédente}"
  if [ -n "$PREV_RELEASE" ] && [ -d "$PREV_RELEASE" ]; then
    ln -sfn "$PREV_RELEASE" "$ROOT/current.new" && mv -Tf "$ROOT/current.new" "$ROOT/current" || true
    if [ -n "$PREV_VERSION" ]; then compose "$PREV_RELEASE" "$PREV_VERSION" up -d --no-build --remove-orphans || true; fi
    sudo -n systemctl restart fjkm-web || true
  fi
}
on_error() {
  local line="$1"
  log "échec à la ligne $line"
  if [ "$SWITCHED" = 1 ]; then rollback; fi
  exit 1
}
trap 'on_error $LINENO' ERR

ln -sfn "$SHARED/web-cache" "$RELEASE/web/apps/web/.next/cache"

# ---------------------------------------------------------------------------------------------------------------------------
# 3. Sauvegarde de la base, image, migrations (avec l'ancienne version encore en ligne).
# ---------------------------------------------------------------------------------------------------------------------------
if [ -f /etc/fjkm/backup.cnf ]; then
  log "sauvegarde de la base avant migration"
  db_name="$(sed -n 's/^DB_NAME=//p' "$SHARED/api/.env" | tail -n 1 | tr -d '\r"'"'"' ')"
  BACKUP_DIR="$ROOT/backups" DB_NAME="${db_name:-fjkm}" "$RELEASE/infra/backup/backup.sh" --no-media
else
  log "ATTENTION : pas de /etc/fjkm/backup.cnf, aucune sauvegarde avant migration (SETUP.md §6.5)"
fi

log "chargement de l'image de l'API ($VERSION)"
gunzip -c "$RELEASE/api-image.tar.gz" | docker load >/dev/null
docker image inspect "fjkm-api:$VERSION" >/dev/null

log "migrations de la base"
compose "$RELEASE" "$VERSION" run --rm --no-deps api node dist/db/migrate-run.js

# Contenu historique : une seule fois PAR BASE (repère `seed.content.done` dans la table settings). Sur un nouveau serveur avec une
# base restaurée, le repère est déjà là et rien n'est rechargé ; sur une base vide, tout est chargé (référentiel, contenu, photos).
if [ -d "$RELEASE/seed-images" ]; then
  log "contenu historique (une seule fois par base)"
  compose "$RELEASE" "$VERSION" run --rm --no-deps -T -e SEED_CONTENT=true -e SEED_IMAGES_DIR=/seed-images \
    -v "$RELEASE/seed-images:/seed-images:ro" api node dist/db/seed/run.js --once
fi

# Premier administrateur : seulement si ADMIN_EMAIL est défini ET que la base n'a aucun compte. Le mot de passe est généré ici, passé
# par l'entrée standard (jamais en argument ni dans les journaux) et écrit dans un fichier à droits 600 : à lire, puis à changer.
if [ -n "${ADMIN_EMAIL:-}" ]; then
  admin_pw="$(openssl rand -base64 48 | tr -d '/+=\n' | cut -c1-32)"
  admin_out="$(printf '%s\n' "$admin_pw" | compose "$RELEASE" "$VERSION" run --rm --no-deps -T api node dist/cli/create-admin.js \
    --if-none --email "$ADMIN_EMAIL" --name "${ADMIN_NAME:-Administrateur}" 2>&1)" || { log "création de l'administrateur refusée : $admin_out"; exit 1; }
  case "$admin_out" in
    *"Administrateur créé"*)
      (umask 077; printf 'e-mail : %s\nmot de passe : %s\n' "$ADMIN_EMAIL" "$admin_pw" > "$SHARED/first-admin-login.txt")
      log "premier administrateur créé : identifiants dans $SHARED/first-admin-login.txt (à lire puis supprimer ; changez le mot de passe à la première connexion)" ;;
    *) log "administrateur : base déjà pourvue de comptes, rien à faire" ;;
  esac
  unset admin_pw
fi

# ---------------------------------------------------------------------------------------------------------------------------
# 4. Bascule : back office et landing (lien `current`), puis l'API.
# ---------------------------------------------------------------------------------------------------------------------------
log "bascule vers $VERSION"
SWITCHED=1
ln -sfn "$RELEASE" "$ROOT/current.new"
mv -Tf "$ROOT/current.new" "$ROOT/current"
echo "$VERSION" > "$SHARED/.version"

compose "$RELEASE" "$VERSION" up -d --no-build --remove-orphans
sudo -n systemctl restart fjkm-web
sudo -n nginx -t
sudo -n systemctl reload nginx

# ---------------------------------------------------------------------------------------------------------------------------
# 5. Santé : l'API (conteneur « healthy »), la landing et la route de santé de l'API par la boucle locale.
# ---------------------------------------------------------------------------------------------------------------------------
log "attente de la santé de l'API (${HEALTH_WAIT}s au plus)"
api_container="$(compose "$RELEASE" "$VERSION" ps -q api)"
deadline=$((SECONDS + HEALTH_WAIT))
until [ "$(docker inspect -f '{{.State.Health.Status}}' "$api_container" 2>/dev/null)" = "healthy" ]; do
  # Les journaux de l'API vont dans un fichier du serveur (droits 600), jamais dans la sortie SSH que GitHub enregistre.
  [ "$SECONDS" -lt "$deadline" ] || {
    (umask 077; docker logs --tail 80 "$api_container" > "$ROOT/deploy-failure.log" 2>&1) || true
    die "l'API n'est pas devenue saine : journaux dans $ROOT/deploy-failure.log (sur le serveur)"
  }
  sleep 3
done

api_port="$(sed -n 's/^API_PORT=//p' "$SHARED/api/.env" | tail -n 1 | tr -d '\r"'"'"' ')"; api_port="${api_port:-4000}"
web_port="$(sed -n 's/^WEB_PORT=//p' "$SHARED/web.env" | tail -n 1 | tr -d '\r"'"'"' ')"; web_port="${web_port:-3000}"
curl -fsS -m 10 "http://127.0.0.1:${api_port}/api/v1/health/ready" >/dev/null || die "health/ready de l'API en échec"
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -fsS -m 10 -o /dev/null "http://127.0.0.1:${web_port}/mg" && break
  [ "$i" -lt 10 ] || die "la landing ne répond pas sur 127.0.0.1:${web_port}"
  sleep 3
done
# Rien de privé ne doit écouter hors de la boucle locale (MySQL, Redis, API, landing) : sinon l'échec est signalé.
public_listen="$(ss -H -ltn 2>/dev/null | awk '{print $4}' | grep -E ":(3306|33060|6379|${api_port}|${web_port})$" | grep -vF -e '127.0.0.1:' -e '[::1]:' || true)"
[ -z "$public_listen" ] || die "service privé joignable hors de la boucle locale : $(echo "$public_listen" | tr '
' ' ')"
log "version $VERSION en ligne"

# ---------------------------------------------------------------------------------------------------------------------------
# 6. Nettoyage : on garde les $KEEP dernières versions (et leurs images) ; la version en ligne et la précédente ne sont jamais retirées.
# ---------------------------------------------------------------------------------------------------------------------------
trap - ERR
keep_list="$(ls -1t "$ROOT/releases" | head -n "$KEEP")"
for old in $(ls -1t "$ROOT/releases" | tail -n +"$((KEEP + 1))"); do
  [ "$old" = "$VERSION" ] && continue
  [ "$old" = "$PREV_VERSION" ] && continue
  log "retrait de l'ancienne version $old"
  rm -rf "${ROOT:?}/releases/${old:?}"
  docker rmi "fjkm-api:$old" >/dev/null 2>&1 || true
done
docker image prune -f >/dev/null 2>&1 || true
log "versions conservées : $(echo "$keep_list" | tr '\n' ' ')"

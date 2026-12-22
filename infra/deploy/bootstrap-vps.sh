#!/usr/bin/env bash
# Première installation du serveur (SETUP.md §6.6). À lancer UNE FOIS, en root, sur le VPS ; relançable sans danger.
#
#   scp -r infra/deploy <utilisateur>@<serveur>:~/fjkm-deploy
#   ssh -t <utilisateur>@<serveur> 'sudo DOMAIN=exemple.org LETSENCRYPT_EMAIL=moi@exemple.org bash ~/fjkm-deploy/bootstrap-vps.sh'
#
# Variables (toutes facultatives sauf DOMAIN) :
#   DOMAIN              domaine nu ; WWW_HOST, ADMIN_HOST, MEDIA_HOST valent www./admin./media.<DOMAIN> par défaut
#   DEPLOY_USER         compte qui déploie par SSH (défaut : l'utilisateur de sudo)
#   DEPLOY_PUBLIC_KEY   clé publique SSH de la CI, ajoutée à ~DEPLOY_USER/.ssh/authorized_keys
#   LETSENCRYPT_EMAIL   adresse des avis de renouvellement (sans elle : inscription sans adresse)
#   NODE_VERSION        version de Node pour la landing (défaut : celle de .nvmrc, 26.14.0)
#   WEB_PORT, API_PORT  ports locaux (3000, 4000)
#   SKIP_CERTBOT=1      ne pas demander de certificat (DNS pas encore prêt) : Nginx n'est alors pas configuré en HTTPS
#
# Ce script NE TOUCHE PAS à MySQL (installé et géré par vous) ni au site par défaut de Nginx.
set -Eeuo pipefail

log() { printf '\n[bootstrap] %s\n' "$*"; }
die() { printf '\n[bootstrap] ERREUR : %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "à lancer en root (sudo)"
: "${DOMAIN:?DOMAIN manque (ex. DOMAIN=exemple.org)}"
WWW_HOST="${WWW_HOST:-www.$DOMAIN}"
ADMIN_HOST="${ADMIN_HOST:-admin.$DOMAIN}"
MEDIA_HOST="${MEDIA_HOST:-media.$DOMAIN}"
DEPLOY_USER="${DEPLOY_USER:-${SUDO_USER:-}}"
[ -n "$DEPLOY_USER" ] || die "DEPLOY_USER manque (lancez avec sudo, ou DEPLOY_USER=<compte>)"
id "$DEPLOY_USER" >/dev/null 2>&1 || die "le compte $DEPLOY_USER n'existe pas"
NODE_VERSION="${NODE_VERSION:-26.14.0}"
WEB_PORT="${WEB_PORT:-3000}"
API_PORT="${API_PORT:-4000}"
ROOT=/opt/fjkm
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$HERE/nginx/fjkm.conf.template" ] && [ -f "$HERE/systemd/fjkm-web.service" ] || die "copiez tout le dossier infra/deploy (modèles Nginx et systemd) à côté du script"

# --- 1. Système et paquets ---------------------------------------------------------------------------------------------------
. /etc/os-release
case "${ID:-}" in debian | ubuntu) ;; *) die "système non pris en charge (${ID:-inconnu}) : Debian ou Ubuntu attendu" ;; esac

log "paquets (nginx, certbot, outils)"
export DEBIAN_FRONTEND=noninteractive
# Pas d'`apt-get update` ici : un dépôt tiers invalide (ex. clé de signature de MySQL expirée) le fait échouer et arrêterait le
# script. Les paquets ci-dessous viennent des dépôts de la distribution ; mettez l'index à jour vous-même avant si besoin.

apt install -y -qq libatomic1 nginx certbot python3-certbot-nginx curl ca-certificates gettext-base openssl xz-utils sudo rsync >/dev/null

docker compose version >/dev/null 2>&1 || die "le plugin « docker compose » manque : installez docker-compose-v2 (Ubuntu) ou docker-compose-plugin (dépôt Docker)"
systemctl enable --now docker >/dev/null 2>&1 || true

# --- 2. Node pour la landing (archive officielle, somme de contrôle vérifiée) --------------------------------------------------
case "$(uname -m)" in
  x86_64) NODE_ARCH=x64 ;;
  aarch64) NODE_ARCH=arm64 ;;
  *) die "architecture non prise en charge : $(uname -m)" ;;
esac
install -d -m 755 "$ROOT"
NODE_DIR="$ROOT/node-v$NODE_VERSION"
if [ ! -x "$NODE_DIR/bin/node" ]; then
  log "Node $NODE_VERSION"
  tmp="$(mktemp -d)"
  tarball="node-v$NODE_VERSION-linux-$NODE_ARCH.tar.xz"
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/$tarball" -o "$tmp/$tarball"
  curl -fsSL "https://nodejs.org/dist/v$NODE_VERSION/SHASUMS256.txt" -o "$tmp/SHASUMS256.txt"
  (cd "$tmp" && grep " $tarball\$" SHASUMS256.txt | sha256sum -c -) || die "somme de contrôle de Node invalide"
  install -d "$NODE_DIR"
  tar -xJf "$tmp/$tarball" -C "$NODE_DIR" --strip-components=1
fi
ln -sfn "$NODE_DIR" "$ROOT/node"

# --- 3. Comptes, dossiers, droits ----------------------------------------------------------------------------------------------
log "comptes et dossiers"
id fjkm >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin fjkm
usermod -aG docker "$DEPLOY_USER" # équivaut à root sur ce serveur : c'est le prix d'un déploiement sans mot de passe
install -d -m 755 -o "$DEPLOY_USER" "$ROOT" "$ROOT/releases"
install -d -m 750 -o "$DEPLOY_USER" "$ROOT/shared" "$ROOT/shared/api"
install -d -m 750 -o fjkm -g fjkm "$ROOT/shared/web-cache"
install -d -m 755 /var/www/certbot /etc/fjkm

if [ -n "${DEPLOY_PUBLIC_KEY:-}" ]; then
  home="$(getent passwd "$DEPLOY_USER" | cut -d: -f6)"
  install -d -m 700 -o "$DEPLOY_USER" "$home/.ssh"
  touch "$home/.ssh/authorized_keys"
  grep -qxF "$DEPLOY_PUBLIC_KEY" "$home/.ssh/authorized_keys" || echo "$DEPLOY_PUBLIC_KEY" >> "$home/.ssh/authorized_keys"
  chown "$DEPLOY_USER" "$home/.ssh/authorized_keys"
  chmod 600 "$home/.ssh/authorized_keys"
  log "clé publique de déploiement installée pour $DEPLOY_USER"
fi

# Les seules commandes root que le déploiement peut lancer, avec leurs arguments exacts.
SYSTEMCTL="$(command -v systemctl)"
NGINX="$(command -v nginx)"
CHGRP="$(command -v chgrp)"
SUDOERS_TMP="$(mktemp)"
cat > "$SUDOERS_TMP" <<SUDO
Cmnd_Alias FJKM_DEPLOY = $SYSTEMCTL restart fjkm-web, $SYSTEMCTL reload nginx, $NGINX -t, $CHGRP 1000 $ROOT/shared/api $ROOT/shared/api/.env
$DEPLOY_USER ALL=(root) NOPASSWD: FJKM_DEPLOY
SUDO
# Validé AVANT d'être installé : un fichier sudoers invalide bloquerait sudo sur tout le serveur.
visudo -cf "$SUDOERS_TMP" >/dev/null || die "sudoers invalide : rien n'a été installé"
install -m 440 "$SUDOERS_TMP" /etc/sudoers.d/fjkm-deploy

# --- 4. MySQL : le serveur est à vous ; on prépare seulement la confiance TLS de l'API ---------------------------------------
if [ -f /var/lib/mysql/ca.pem ]; then
  install -m 644 /var/lib/mysql/ca.pem /etc/fjkm/mysql-ca.pem
  log "autorité de certification de MySQL copiée vers /etc/fjkm/mysql-ca.pem"
else
  log "ATTENTION : /var/lib/mysql/ca.pem introuvable : copiez le certificat de MySQL vers /etc/fjkm/mysql-ca.pem (TLS obligatoire)"
fi

# MySQL doit rester privé : il ne doit écouter que sur la boucle locale. Le script ne modifie pas votre configuration MySQL, il
# vérifie et vous dit quoi corriger.
exposed="$(ss -H -ltn 2>/dev/null | awk '{print $4}' | grep -E ':(3306|33060)$' | grep -vF -e '127.0.0.1:' -e '[::1]:' || true)"
if [ -n "$exposed" ]; then
  log "ATTENTION : MySQL écoute sur une adresse publique ($(echo "$exposed" | tr '
' ' ')). Dans sa configuration (section [mysqld]) : bind-address = 127.0.0.1 et mysqlx-bind-address = 127.0.0.1, puis redémarrez MySQL."
else
  log "MySQL n'écoute que sur la boucle locale : privé"
fi

# --- 5. Service de la landing --------------------------------------------------------------------------------------------------
install -m 644 "$HERE/systemd/fjkm-web.service" /etc/systemd/system/fjkm-web.service
systemctl daemon-reload
systemctl enable fjkm-web >/dev/null 2>&1 # démarré par le premier déploiement

# --- 6. Nginx et certificat ----------------------------------------------------------------------------------------------------
# Organisation de Debian/Ubuntu, comme sur ce serveur : sites-available + lien dans sites-enabled. Le lien porte le préfixe « 00- » :
# notre fichier est lu AVANT « default », donc pour www et le domaine nu c'est lui qui répond. Le fichier « default » (et tout autre
# fichier Nginx existant) n'est jamais modifié. Nginx signale « conflicting server name » pour www : c'est attendu, le premier gagne.
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"
export DOMAIN WWW_HOST ADMIN_HOST MEDIA_HOST WEB_PORT API_PORT CERT_DIR ADMIN_ROOT="$ROOT/current/admin"
VARS='${DOMAIN} ${WWW_HOST} ${ADMIN_HOST} ${MEDIA_HOST} ${WEB_PORT} ${API_PORT} ${ADMIN_ROOT} ${CERT_DIR}'

if [ -d /etc/nginx/sites-available ] && [ -d /etc/nginx/sites-enabled ]; then
  SITE_FILE=/etc/nginx/sites-available/fjkm
  SITE_LINK=/etc/nginx/sites-enabled/00-fjkm
else
  SITE_FILE=/etc/nginx/conf.d/00-fjkm.conf
  SITE_LINK=
fi
activate_site() { if [ -n "$SITE_LINK" ]; then ln -sfn "$SITE_FILE" "$SITE_LINK"; fi; }

# Fichier d'une exécution précédente de ce script (conf.d/fjkm.conf) : mis de côté, jamais supprimé.
if [ -f /etc/nginx/conf.d/fjkm.conf ]; then
  mv /etc/nginx/conf.d/fjkm.conf /etc/nginx/conf.d/fjkm.conf.bootstrap-old
  log "ancien /etc/nginx/conf.d/fjkm.conf mis de côté (fjkm.conf.bootstrap-old, ignoré par Nginx)"
fi

# Réglages TLS de nos hôtes : ceux de Certbot quand ils existent (comme dans « default »), sinon un minimum sûr. Ils écartent TLS 1.0/1.1,
# que le nginx.conf d'Ubuntu autorise par défaut.
install -d /etc/nginx/snippets
if [ -f /etc/letsencrypt/options-ssl-nginx.conf ] && [ -f /etc/letsencrypt/ssl-dhparams.pem ]; then
  printf '%s\n' 'include /etc/letsencrypt/options-ssl-nginx.conf;' 'ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;' > /etc/nginx/snippets/fjkm-ssl.conf
else
  printf '%s\n' 'ssl_protocols TLSv1.2 TLSv1.3;' 'ssl_session_cache shared:fjkm_tls:10m;' 'ssl_session_timeout 1d;' 'ssl_session_tickets off;' > /etc/nginx/snippets/fjkm-ssl.conf
fi

# Le certificat existant (ex. obtenu pour www seulement) doit couvrir nos quatre noms.
cert_covers_all() {
  [ -f "$CERT_DIR/fullchain.pem" ] || return 1
  local sans h
  sans="$(openssl x509 -in "$CERT_DIR/fullchain.pem" -noout -ext subjectAltName 2>/dev/null | tr ',' '\n' | sed 's/^[[:space:]]*DNS://')"
  for h in "$DOMAIN" "$WWW_HOST" "$ADMIN_HOST" "$MEDIA_HOST"; do
    printf '%s\n' "$sans" | grep -qxF "$h" || return 1
  done
}

if ! cert_covers_all; then
  if [ "${SKIP_CERTBOT:-0}" = 1 ]; then
    if [ -f "$CERT_DIR/fullchain.pem" ]; then
      log "ATTENTION : le certificat existant ne couvre pas $ADMIN_HOST et $MEDIA_HOST (SKIP_CERTBOT=1) : leur HTTPS affichera une erreur de certificat. Relancez sans SKIP_CERTBOT quand leur DNS est prêt."
    else
      log "SKIP_CERTBOT=1 : pas de certificat, Nginx non configuré. Relancez ce script quand le DNS pointe vers ce serveur."
      exit 0
    fi
  else
    log "Nginx provisoire (HTTP, défi ACME) puis certificat Let's Encrypt étendu aux quatre noms"
    cat > "$SITE_FILE" <<ACME
server {
  listen 80;
  listen [::]:80;
  server_name $DOMAIN $WWW_HOST $ADMIN_HOST $MEDIA_HOST;
  location /.well-known/acme-challenge/ { root /var/www/certbot; }
  location / { return 404; }
}
ACME
    activate_site
    nginx -t && systemctl reload nginx
    mail_args=(--register-unsafely-without-email)
    [ -n "${LETSENCRYPT_EMAIL:-}" ] && mail_args=(--email "$LETSENCRYPT_EMAIL")
    # Plugin Nginx de Certbot. `certonly` : il obtient (ou étend, --expand) le certificat sans réécrire votre configuration Nginx ;
    # le fichier complet est écrit plus bas depuis notre modèle, qui gère déjà HTTPS et la redirection.
    if ! certbot certonly --nginx --cert-name "$DOMAIN" --expand \
      -d "$DOMAIN" -d "$WWW_HOST" -d "$ADMIN_HOST" -d "$MEDIA_HOST" \
      --non-interactive --agree-tos "${mail_args[@]}"; then
      if [ -f "$CERT_DIR/fullchain.pem" ]; then
        log "ATTENTION : certificat non étendu (DNS de $ADMIN_HOST / $MEDIA_HOST ? port 80 ?). Le certificat actuel est conservé ; $ADMIN_HOST et $MEDIA_HOST auront une erreur de certificat jusqu'à une nouvelle exécution."
      else
        die "certificat refusé : vérifiez que $DOMAIN, $WWW_HOST, $ADMIN_HOST et $MEDIA_HOST pointent (enregistrement A) vers ce serveur et que le port 80 est ouvert"
      fi
    fi
  fi
fi

log "configuration Nginx complète ($SITE_FILE)"
[ -f "$SITE_FILE" ] && cp -a "$SITE_FILE" "$SITE_FILE.prev"
envsubst "$VARS" < "$HERE/nginx/fjkm.conf.template" > "$SITE_FILE"
activate_site
if ! nginx -t; then
  # Jamais de configuration invalide laissée en place : on remet la précédente (ou on retire la nôtre) et on s'arrête.
  if [ -f "$SITE_FILE.prev" ]; then mv "$SITE_FILE.prev" "$SITE_FILE"; else rm -f "$SITE_FILE" "$SITE_LINK"; fi
  die "nginx -t a refusé la configuration : la précédente a été rétablie, Nginx n'a pas été rechargé"
fi
rm -f "$SITE_FILE.prev"
systemctl reload nginx

# Renouvellement automatique (timer de certbot) : Nginx relit le certificat après chaque renouvellement.
install -d /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/fjkm-nginx-reload.sh
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/fjkm-nginx-reload.sh

# --- 7. Résumé ------------------------------------------------------------------------------------------------------------------
if [ -L /etc/nginx/sites-enabled/default ]; then
  log "À FAIRE par vous : le site par défaut de Nginx est actif (page d'accueil de la distribution pour les hôtes inconnus). Pour le désactiver : sudo unlink /etc/nginx/sites-enabled/default && sudo systemctl reload nginx"
fi
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  # Ceinture et bretelles : même si un service se mettait à écouter ailleurs, ces ports restent fermés depuis Internet.
  for p in 3306 33060 6379 "$API_PORT" "$WEB_PORT"; do ufw deny "$p/tcp" >/dev/null; done
  log "pare-feu ufw : ports 80 et 443 ouverts ; MySQL, Redis, l'API ($API_PORT) et la landing ($WEB_PORT) fermés (loopback seulement)"
fi
cat <<DONE

[bootstrap] Terminé. Serveur prêt pour le déploiement continu.
  • compte de déploiement : $DEPLOY_USER (groupe docker ; sudo limité à 4 commandes, voir /etc/sudoers.d/fjkm-deploy)
  • landing : https://$WWW_HOST      back office : https://$ADMIN_HOST      médias : https://$MEDIA_HOST
  • configuration : $ROOT/shared (créée au premier déploiement ; éditez api/.env puis « docker compose … restart api »)
  • reconnectez-vous en SSH avant de déployer : l'appartenance au groupe docker n'est prise en compte qu'à la connexion suivante.
DONE

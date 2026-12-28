# SETUP — installation, configuration, déploiement

Documents liés : [README.md](./README.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [DEBUGGING.md](./DEBUGGING.md)

---

## 1. Prérequis

| Outil | Version | Vérification |
|---|---|---|
| Node.js | **26.x LTS** (`.nvmrc`) | `node -v` |
| npm | fourni avec Node (≥ 11) | `npm -v` |
| Docker + Compose | récent | `docker compose version` |
| MySQL | **9.7 LTS** (via Docker en local) | — |
| Git | ≥ 2.40 | — |

Repli si un outil n'est pas encore compatible avec **TypeScript 7** : fixer `typescript@6.0.x` dans le `package.json` racine (un seul endroit, les workspaces héritent) et le noter dans `DEBUGGING.md`. Ne jamais mélanger deux versions de TypeScript dans le monorepo.

## 2. Règle de configuration

> **Aucune valeur statique dans le code.** Toute URL, tout port, secret, durée, seuil, taille, nom de cookie, nom d'hôte, identifiant de service ou drapeau de fonctionnalité vient :
> 1. d'une **variable d'environnement** (`.env`), validée au démarrage ; ou
> 2. d'un **fichier de configuration versionné** (`config/defaults.ts`) pour les valeurs *métier non sensibles* (seuils de monitoring par défaut, tailles de page, noms de modules), lui-même surchargeable par variable.

| Application | Point d'entrée unique | Mécanisme |
|---|---|---|
| API | `apps/api/src/config/index.ts` | `node --env-file=.env` (natif Node 26) + Zod ; **aucune dépendance `dotenv`** |
| Landing | `apps/web/src/config/env.ts` | Next.js charge `.env.local` ; Zod sépare variables **serveur** et `NEXT_PUBLIC_*` |
| Back office | `apps/admin/src/config/env.ts` | Vite expose uniquement `VITE_*` ; Zod au démarrage de l'application |

**Garde-fous automatiques (ESLint, bloquants en CI)**
- `no-restricted-properties` : interdit `process.env` / `import.meta.env` en dehors de `config/`.
- `no-restricted-syntax` : interdit les littéraux `^https?://`, `localhost`, adresses IP, ports numériques, et les noms de cookies hors `config/` et des tests.
- Les secrets : `gitleaks` en pré-commit et en CI.
- Test d'amorçage : l'API **refuse de démarrer** si une variable requise manque, est invalide, ou vaut encore `CHANGE_ME` hors `APP_ENV=local`.

**Textes d'interface** : fichiers de messages ICU `packages/i18n/messages/<langue>/<espace>.json` (`mg`, `fr`, `en`), jamais dans les composants ni concaténés. **Codes de langue** : jamais écrits en dur dans la logique (`'fr'`, `'en'`) ; on lit la table `languages` (contenu) ou la liste `UI_LOCALES` (interface). `npm run i18n:check` (inclus dans `lint`) échoue si une clé manque dans une langue, si la syntaxe ICU est invalide ou si une clé n'est plus utilisée.

### Où mettre quoi ?
| Type de valeur | Emplacement |
|---|---|
| Secret, mot de passe, clé d'API | `.env` (jamais versionné) |
| URL/hôte/port/domaine | `.env` |
| Durée, limite, taille, seuil **d'exploitation** | `.env` (avec défaut dans `config/defaults.ts`) |
| Seuil **réglable par l'équipe** (lenteur, disponibilité min, jours SSL) | Table `settings` (modifiable dans l'interface) ; défaut dans `config/defaults.ts` |
| Liste fermée métier (modules, actions) | `packages/contracts` |
| Texte d'interface (boutons, titres fixes, erreurs, e-mails) | `packages/i18n/messages/<langue>/*.json` |
| Langues disponibles pour le **contenu** et leur visibilité publique | Table `languages` (modifiable dans « Fiteny ») |
| Glossaire de traduction | Tables `glossary_*` (modifiable dans « Fiteny ») |

---

## 3. Installation (développement)

```bash
git clone <url-du-dépôt> fjkm-antanetibe && cd fjkm-antanetibe
nvm install && nvm use                  # Node 26 depuis .nvmrc
npm install                             # installe tous les workspaces

# 1) Fichiers d'environnement
cp apps/api/.env.example    apps/api/.env
cp apps/web/.env.example    apps/web/.env.local
cp apps/admin/.env.example  apps/admin/.env
cp infra/.env.example       infra/.env
# Générer les secrets (voir §4.1) et les coller dans apps/api/.env

# 2) Base de données + courrier de test
docker compose --env-file infra/.env -f infra/docker-compose.dev.yml up -d
npm run db:migrate -w apps/api          # schéma + contenu historique (photos : db:seed)
SEED_CONTENT=true npm run db:seed -w apps/api   # + traductions fr/en à relire (état « machine », non publiques)

# 3) Premier administrateur (mot de passe saisi au terminal, jamais stocké en clair)
npm run user:create-admin -w apps/api -- --email you@example.org --name "Votre Nom"

# 4) Lancer
npm run dev                             # api + web + admin
```

Vérifications : `curl <API_PUBLIC_URL>/api/v1/health/ready` → `{"status":"ok"}` · ouvrir la landing · se connecter au back office · un courriel de test apparaît dans MailPit (`http://localhost:8025` en local). Pour envoyer de vrais courriels, remplacer les `SMTP_*` par le relais de Brevo (tableau du §4.1).

### 3.1 Docker Compose de développement (`infra/docker-compose.dev.yml`)

Deux façons de travailler, au choix :
- **Applications sur votre poste** (`npm run dev`, §3 ci-dessus) avec seulement MySQL, Redis et MailPit dans Docker : `docker compose --env-file infra/.env -f infra/docker-compose.dev.yml up -d mysql redis mailpit`.
- **Tout dans Docker** : `npm run docker:dev` lance MySQL, Redis, MailPit **et** les trois applications. `npm run docker:dev:down` arrête le tout (les volumes, donc la base, sont conservés).

| Service | Rôle | Joignable sur |
|---|---|---|
| `mysql` | Base de données (volume `mysql_data`) | `127.0.0.1:${DB_PORT}` |
| `redis` | Cache du tableau de bord (facultatif, sans volume : tout se reconstruit depuis MySQL) | `127.0.0.1:${REDIS_PORT}` |
| `mailpit` | Boîte mail de test | SMTP `${MAILPIT_SMTP_PORT}`, interface `${MAILPIT_UI_PORT}` |
| `setup` | Étape unique : `npm ci` (seulement si `package-lock.json` a changé) puis `npm run build:packages` | — |
| `api` · `web` · `admin` | Les trois applications, avec rechargement à chaud | 4000 · 3000 · 5173 (`API_PORT`, `WEB_PORT`, `ADMIN_PORT`) |

Il n'y a **pas de reverse proxy en développement** : chaque application se joint directement sur son port, et le back office relaie `/api` vers l'API (`DEV_API_PROXY_TARGET`), ce qui garde les cookies `SameSite=Strict` fonctionnels.
- Le code est **monté depuis votre poste** ; les dépendances vivent dans des volumes nommés (`node_modules`, `api_node_modules`…), séparées de celles de votre système.
- Les applications joignent leurs voisins **par leur nom** (`mysql`, `redis`, `mailpit`, `api`, `web`) : le compose le force pour `DB_HOST`, `REDIS_URL`, `SMTP_HOST`, `REVALIDATE_URL` et `API_INTERNAL_URL`. Le reste vient des fichiers `.env` habituels, qui doivent exister avant le premier lancement.
- Migrations, seed, premier administrateur : `docker compose --env-file infra/.env -f infra/docker-compose.dev.yml exec api npm run db:migrate -w apps/api` (et `db:seed`, `user:create-admin`).
- Sous Windows, clonez de préférence le dépôt **dans WSL 2** : les changements de fichiers y sont détectés bien plus vite (le compose active déjà le sondage `CHOKIDAR_USEPOLLING`/`WATCHPACK_POLLING`, qui reste plus lent).

### 3.2 Cookies et HTTPS en local
Le développement tourne en HTTP. Réglages dans `apps/api/.env` : `COOKIE_SECURE=false`, `COOKIE_ACCESS_NAME=fjkm_at`, `COOKIE_REFRESH_NAME=fjkm_rt`. Le back office appelle `/api/v1` en **même origine** grâce au proxy Vite (`DEV_API_PROXY_TARGET`), donc `SameSite=Strict` fonctionne. Pour tester les préfixes `__Host-` / `__Secure-` : un certificat local (`mkcert`) et `COOKIE_SECURE=true`.

---

## 4. Variables d'environnement

Chaque variable est documentée ici **et** dans `.env.example` (CI : un test vérifie que les deux listes sont identiques). `*` = obligatoire. Les valeurs de la colonne « Exemple » sont des valeurs de **développement**.

### 4.1 `apps/api/.env`

| Variable | Exemple | Description |
|---|---|---|
| `APP_ENV` * | `local` | `local` · `test` · `staging` · `production` |
| `NODE_ENV` * | `development` | `development` · `production` · `test` |
| `API_HOST` | `0.0.0.0` | Interface d'écoute |
| `API_PORT` * | `4000` | Port HTTP |
| `API_BASE_PATH` * | `/api/v1` | Préfixe de version |
| `API_PUBLIC_URL` * | `http://localhost:4000` | URL publique (liens d'e-mail, OpenAPI) |
| `TRUST_PROXY` | `0` | Nombre de proxies de confiance (`1` derrière Nginx/Caddy) |
| `LOG_LEVEL` | `info` | `trace` … `fatal` |
| `LOG_PRETTY` | `false` | `true` : sortie lisible (`pino-pretty`) en local ; **toujours `false` en production** |
| `DB_LOG_QUERIES` | `false` | `true` : journalise le SQL Drizzle (local uniquement ; refusé en production) |
| `API_DEBUG_PORT` | `9229` | Port de l'inspecteur Node (`npm run dev:debug`) ; local uniquement |
| `TZ` | `UTC` | Fuseau du processus (laisser UTC) |
| `DISPLAY_TIMEZONE` | `Indian/Antananarivo` | Fuseau d'affichage (exports, e-mails, mois du tableau de bord, fenêtre de synchronisation GA4) |
| `ADMIN_PUBLIC_URL` * | `http://localhost:5173` | Origine du back office (CSRF `Origin`, liens d'e-mail) |
| `WEB_PUBLIC_URL` * | `http://localhost:3000` | Origine de la landing |
| `ALLOWED_ORIGINS` * | `http://localhost:5173` | Origines autorisées pour les écritures (liste séparée par virgules) |
| `CORS_ORIGINS` | `http://localhost:5173` | Liste blanche CORS exacte (développement) : origines sans joker, chemin ni barre finale ; **vide en production** (refusé sinon) |
| `CORS_MAX_AGE_SECONDS` | `600` | Durée pendant laquelle le navigateur retient une réponse préliminaire |
| `ANALYTICS_TOP_COUNTRIES` · `ANALYTICS_TOP_BUTTONS` · `ANALYTICS_HEATMAP_PAGES` | `5` · `5` · `8` | Lignes montrées par l'anneau des pays (le reste va sous « Hafa »), la liste des boutons et la carte de chaleur des pages |
| `ANALYTICS_REPORT_PAGE_SIZE` · `ANALYTICS_REPORT_MAX_PAGES` | `10000` · `100` | Lignes par appel à la Data API de GA4 et garde-fou sur le nombre d'appels d'un même rapport |
| `ANALYTICS_ASSERTION_TTL_SECONDS` · `ANALYTICS_TOKEN_RENEW_MARGIN_SECONDS` | `3600` · `60` | Durée de l'assertion signée envoyée à Google (au plus 1 h) ; marge avant l'expiration du jeton pour en demander un nouveau |
| `ANALYTICS_INSERT_CHUNK` | `500` | Lignes écrites par requête SQL à la synchronisation |
| `ANALYTICS_CACHE_MAX_ENTRIES` | `200` | Plafond d'entrées du cache du tableau de bord (les mois et années demandés varient) ; la plus ancienne est évincée |
| `ANALYTICS_CACHE_SECONDS` | `3600` | Durée de mise en cache des chiffres du tableau de bord (1 h) ; une synchronisation manuelle n'interroge pas GA4 tant que la dernière date de moins que cela |
| `REDIS_URL` | *(vide en local)* | Cache Redis des chiffres du tableau de bord (`redis://hôte:6379`, `rediss://` pour TLS ; le mot de passe va dans l'adresse, jamais journalisée). Vide ⇒ cache en mémoire du processus. Redis en panne ⇒ les chiffres sont lus dans MySQL, sans erreur. À ne pas exposer hors du réseau interne |
| `REDIS_KEY_PREFIX` | `fjkm` | Préfixe des clés (plusieurs applications peuvent partager un serveur) |
| `REDIS_CONNECT_TIMEOUT_MS` | `2000` | Délai de connexion à Redis ; court, pour qu'une panne ne ralentisse pas le tableau de bord |
| `BODY_LIMIT_BYTES` | `1048576` | Taille max d'un corps JSON |
| `REQUEST_TIMEOUT_MS` | `30000` | Délai max d'une requête |
| `READY_TIMEOUT_MS` | `2000` | Délai max de la vérification de base par `/health/ready` |
| `APP_VERSION` · `APP_COMMIT` · `APP_BUILT_AT` | `dev` · `unknown` · | Renvoyés par `/version` ; injectés au build |
| `DB_HOST` * · `DB_PORT` * | `localhost` · `3306` | Connexion MySQL |
| `DB_NAME` * · `DB_USER` * · `DB_PASSWORD` * | | Compte **applicatif** (sans droit DDL) |
| `DB_MIGRATION_USER` · `DB_MIGRATION_PASSWORD` | | Compte de migration (CLI uniquement) |
| `DB_POOL_MAX` | `10` | Taille du pool |
| `DB_CONNECT_TIMEOUT_MS` | `10000` | |
| `DB_SSL` | `false` | `true` si la base est distante |
| `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` | `false` | `true` seulement avec `APP_ENV=local` ou `test` (MySQL local sans TLS) ; refusé en `staging` et `production`, qui exigent `DB_SSL=true` ou un compte déjà authentifié |
| `JWT_SECRETS` * | *(≥ 32 octets, séparés par virgules)* | Le premier signe ; tous vérifient. `openssl rand -base64 48` |
| `JWT_ISSUER` * · `JWT_AUDIENCE` * | `fjkm-api` · `fjkm-admin` | Revendications `iss` / `aud` |
| `ACCESS_TOKEN_TTL_SECONDS` | `600` | Durée du JWT d'accès |
| `SESSION_IDLE_MINUTES` · `SESSION_ABSOLUTE_HOURS` | `120` · `12` | Session sans « Tsarovy ahy » |
| `REMEMBER_DAYS` · `SESSION_IDLE_DAYS_REMEMBER` | `30` · `14` | Avec « Tsarovy ahy » |
| `REFRESH_REUSE_GRACE_SECONDS` | `10` | Fenêtre de tolérance de rejeu |
| `COOKIE_SECURE` * | `false` | **`true` obligatoire en production** |
| `COOKIE_ACCESS_NAME` · `COOKIE_REFRESH_NAME` | `fjkm_at` · `fjkm_rt` | En production : `__Host-fjkm_at` · `__Secure-fjkm_rt` |
| `COOKIE_REFRESH_PATH` | `/api/v1/auth` | |
| `COOKIE_SAMESITE` | `strict` | |
| `CSRF_SECRET` * | *(≥ 32 octets)* | Signature des jetons CSRF |
| `ARGON2_MEMORY_KIB` · `ARGON2_TIME_COST` · `ARGON2_PARALLELISM` | `19456` · `2` · `1` | À relever selon la machine |
| `PASSWORD_MIN_LENGTH` · `PASSWORD_BREACH_CHECK` | `12` · `false` | |
| `PASSWORD_HISTORY` | `5` | Nombre de mots de passe récents refusés (0 : pas d'historique) |
| `LOGIN_MAX_ATTEMPTS` · `LOGIN_LOCK_BASE_SECONDS` · `LOGIN_LOCK_MAX_SECONDS` · `LOGIN_ATTEMPT_RESET_MINUTES` | `5` · `30` · `900` · `30` | Verrouillage progressif |
| `RESET_TOKEN_TTL_MINUTES` · `INVITE_TOKEN_TTL_HOURS` | `30` · `72` | |
| `RATE_LIMIT_AUTH_MAX` · `RATE_LIMIT_AUTH_WINDOW_SECONDS` · `RATE_LIMIT_PRIVATE_MAX` · `RATE_LIMIT_PRIVATE_WINDOW_SECONDS` · `RATE_LIMIT_PUBLIC_MAX` · `RATE_LIMIT_PUBLIC_WINDOW_SECONDS` · `RATE_LIMIT_UPLOAD_MAX` · `RATE_LIMIT_UPLOAD_WINDOW_SECONDS` · `RATE_LIMIT_ACTIONS_MAX` · `RATE_LIMIT_ACTIONS_WINDOW_SECONDS` | `10`/`900` · `300`/`60` · `120`/`60` · `30`/`60` · `6`/`3600` | Maximum et fenêtre par groupe de routes ([API.md](./API.md) §1.3) |
| `SMTP_HOST` * · `SMTP_PORT` * · `SMTP_SECURE` · `SMTP_USER` · `SMTP_PASSWORD` | `localhost` · `1025` | Courrier transactionnel. Envoi réel par **Brevo** : `smtp-relay.brevo.com` · `587` · `false` (STARTTLS exigé dès qu'un identifiant est fourni) · identifiant SMTP · **clé SMTP** (pas la clé d'API), à mettre dans `.env` seulement ; `MAIL_FROM` doit être un expéditeur vérifié dans Brevo. Tests : MailPit ou faux serveur, jamais Brevo |
| `MAIL_FROM` * | `FJKM Antanetibe <no-reply@example.org>` | Expéditeur |
| `STORAGE_LOCAL_DIR` | `./var/media` | Dossier des médias, relatif à `apps/api` (ignoré par Git, à sauvegarder) |
| `STORAGE_PUBLIC_BASE_URL` * | `http://localhost:4000/api/v1/public/media` | URL publique des médias (route de l’API) |
| `UPLOAD_MAX_BYTES` · `UPLOAD_ALLOWED_MIME` | `8388608` · `image/jpeg,image/png,image/webp` | |
| `IMAGE_MAX_WIDTH` · `IMAGE_QUALITY` · `IMAGE_VARIANT_WIDTHS` | `2000` · `82` · `480,960,1600` | Ré-encodage en WebP |
| `IMAGE_MAX_PIXELS` | `40000000` | Au-delà, l’image est refusée avant décodage (bombes de décompression) |
| `GA4_PROPERTY_ID` | `123456789` | Vide ⇒ tableau de bord en états vides |
| `GA4_SERVICE_ACCOUNT_JSON_B64` | | Clé du compte de service (base64), avec `GA4_PROPERTY_ID` ; jamais journalisée ni renvoyée. Synchronisation à la main : `npm run analytics:sync -w apps/api` |
| `ANALYTICS_SYNC_CRON` | `15 2 * * *` | Seulement avec `JOBS_ENABLED=false` : heure à donner au cron de l'hôte |
| `JOBS_ENABLED` · `JOBS_TICK_SECONDS` · `JOBS_DAILY_HOUR_UTC` | `true` · `30` · `2` | L'API lance elle-même supervision, synchronisation GA4 et purge (historique dans `job_runs`) ; une journée manquée est rattrapée au démarrage |
| `ANALYTICS_BUTTON_EVENT_NAME` · `ANALYTICS_BUTTON_PARAM` | `button_click` · `button_name` | Doit correspondre à la landing |
| `ANALYTICS_TIMEOUT_MS` · `ANALYTICS_SYNC_WINDOW_DAYS` | `15000` · `7` | Délai d'un appel à GA4 ; nombre de jours relus à chaque synchronisation (GA4 corrige ses chiffres) |
| `GA4_API_BASE_URL` · `GA4_TOKEN_URL` | adresses de Google | Ne se surchargent que pour les tests |
| `MONITOR_ENABLED` | `true` | Vérifications lancées par l'API elle-même, toutes les `MONITOR_INTERVAL_SECONDS` (30 s au moins) |
| `MONITOR_INTERVAL_SECONDS` · `MONITOR_TIMEOUT_MS` | `300` · `10000` | |
| `SECURITY_ALERTS_ENABLED` | `true` | Alertes de sécurité (API-21) : e-mail aux destinataires des alertes de supervision quand un jeton de refresh est rejoué ou que les échecs de connexion explosent |
| `SECURITY_ALERTS_INTERVAL_SECONDS` | `60` | Fréquence de la vérification (10 s au moins) |
| `SECURITY_ALERTS_FAILURE_WINDOW_MINUTES` | `10` | Fenêtre glissante où les échecs de connexion sont comptés |
| `SECURITY_ALERTS_FAILURE_THRESHOLD` · `SECURITY_ALERTS_IP_FAILURE_THRESHOLD` | `20` · `10` | Échecs dans la fenêtre, sur tout le site · depuis une seule adresse IP, qui déclenchent l'alerte |
| `SECURITY_ALERTS_COOLDOWN_MINUTES` | `60` | Une même alerte (même compte ou même adresse) n'est pas renvoyée avant ce délai |
| `MONITOR_TARGET_WEB_URL` · `MONITOR_TARGET_API_URL` · `MONITOR_TARGET_CDN_URL` · `MONITOR_TARGET_DNS_HOST` | | Cibles seedées dans `monitor_checks` |
| `MONITOR_DEFAULT_SLOW_MS` · `MONITOR_DEFAULT_UPTIME_MIN` · `MONITOR_DEFAULT_SSL_DAYS` | `1000` · `99.5` · `14` | Valeurs initiales de `settings` |
| `MONITOR_RETENTION_DAYS` | `400` | |
| `LOG_RETENTION_DAYS_CONNECTION` · `LOG_RETENTION_DAYS_ERRORS` · `AUDIT_RETENTION_DAYS` · `SESSION_PURGE_DAYS` · `TOKEN_PURGE_DAYS` · `SOFT_DELETE_PURGE_DAYS` | `90` · `180` · `730` · `30` · `7` · `30` | [DATABASE.md](./DATABASE.md#6-rétention-tâche-purge) |
| `IDEMPOTENCY_TTL_HOURS` · `IDEMPOTENCY_LOCK_SECONDS` | `24` · `60` | Clé d'idempotence ([API.md §1.4](./API.md#14-idempotence-des-créations)) : durée pendant laquelle la réponse d'une création est rejouée, puis délai après lequel une création restée « en cours » (processus arrêté) est reprise |
| `EXPORT_MAX_ROWS` | `50000` | |
| `REVALIDATE_URL` * · `REVALIDATE_SECRET` * · `REVALIDATE_TIMEOUT_MS` | `http://localhost:3000/api/revalidate` · · `3000` | Webhook vers la landing (en-tête `X-Revalidate-Secret`) ; coupure au délai, l'échec est seulement journalisé |
| `SENTRY_DSN` | *(vide en local)* | Vide ⇒ Sentry inactif |
| `SENTRY_ENVIRONMENT` · `SENTRY_RELEASE` · `SENTRY_TRACES_SAMPLE_RATE` | `local` · `dev` · `0` | Les traces de l'API demandent le démarrage par `npm start` ou `npm run dev` (`--import ./instrument`) |
| `METRICS_ENABLED` · `METRICS_HOST` · `METRICS_PORT` · `METRICS_BEARER_TOKEN` | `true` · `127.0.0.1` · `9100` · | Prometheus sur `GET /metrics`, à ne pas exposer. Écoute sur la machine seule ; pour un Prometheus voisin (conteneur), `METRICS_HOST=0.0.0.0` **avec** un jeton (16 caractères au moins), sinon l'API refuse de démarrer |
| `PUBLIC_MAX_AGE_SECONDS` · `PUBLIC_STALE_SECONDS` | `60` · `300` | `Cache-Control: public, max-age, stale-while-revalidate` des routes `/public/*` |
| `API_DOCS_ENABLED` | `false` | Expose `GET /api/v1/openapi.json` (déduit des routes) ; refusé au démarrage en production. `npm run openapi` écrit le même document dans `apps/api/openapi.json` |
| `SEED_IMAGES_DIR` | `../../fjkm-antanetibe/public` | Photos du prototype lues par le seed du contenu (relatif à `apps/api`) |
| `SEED_CONTENT` · `SEED_DEMO` | `true` · `false` | `SEED_CONTENT` charge le contenu historique, le lieu principal (position d'exemple, non confirmée) et les textes fixes de la landing (`settings` `site.profile`, `site.narrative`, malgache seulement) ; `SEED_DEMO` interdit en production |
| `DEFAULT_LOCALE` * | `mg` | Langue **source** et langue par défaut (doit exister dans `languages` avec `is_source = 1` ; vérifié au démarrage ; ne se change pas une fois du contenu saisi) |
| `TRANSLATION_PROVIDER` | `none` | `none` (saisie manuelle) · `google-web` (point d'accès gratuit de Google Traduction, **non officiel**, sans clé : pour pilote et petit volume, il peut être limité ou cesser de répondre sans préavis) · `anthropic` · `google` · `deepl` · `nllb` (service HTTP auto-hébergé) — seuls les adaptateurs **livrés** sont acceptés ; choix après le pilote ([PRD.md](./PRD.md#83-traduction-assistée--ce-que-lon-sait-vérifié-le-3-décembre-2026)) |
| `TRANSLATION_API_KEY` | | **Secret** du fournisseur choisi (vide avec `none`) ; refusé s'il vaut `CHANGE_ME` hors local |
| `TRANSLATION_ENDPOINT` | `https://translate.googleapis.com` | Hôte du fournisseur (obligatoire pour `nllb`) ; seul hôte autorisé en sortie |
| `TRANSLATION_MIN_INTERVAL_MS` | `500` | Pause minimale entre deux requêtes au fournisseur (`google-web`) : un trafic espacé évite le refus par Google. Après un refus (429, 403), plus aucune requête pendant 15 minutes |
| `TRANSLATION_MODEL` | | Modèle ou variante du fournisseur (ex. modèle de LLM) |
| `TRANSLATION_TIMEOUT_MS` | `30000` | Délai par suggestion |
| `TRANSLATION_DAILY_CHAR_LIMIT` | `100000` | Plafond quotidien de caractères envoyés au fournisseur |
| `TRANSLATION_BATCH_MAX` | `50` | Fiches maximum par lot « suggérer les manquantes » |
| `RATE_LIMIT_TRANSLATE_MAX` · `RATE_LIMIT_TRANSLATE_WINDOW_SECONDS` | `20` · `60` | Limite par utilisateur sur les suggestions |
| `TRANSLATION_SERVE_OUTDATED` | `true` | Sert une traduction approuvée mais périmée (sinon traitée comme absente) |
| `TRANSLATION_LENGTH_TOLERANCE` | `0` | Longueur maximale d'une traduction : `0` = aucune limite ; sinon un facteur de 1 à 10 (`1.25` = 25 % de plus que la source), au-delà de quoi l'enregistrement est refusé (422) |
| `TRANSLATION_REQUIRE_SECOND_APPROVER` | `false` | Si `true`, l'approbateur doit être différent de l'auteur de la traduction |

### 4.2 `apps/web/.env.local`

| Variable | Portée | Exemple | Description |
|---|---|---|---|
| `API_INTERNAL_URL` * | serveur | `http://localhost:4000/api/v1` | Appels serveur → API |
| `API_TIMEOUT_MS` | serveur | `5000` | Délai de coupure d'un appel serveur → API (la page se sert de son dernier état ou du repli) |
| `REVALIDATE_SECRET` * | serveur | | Même valeur que côté API |
| `ISR_REVALIDATE_SECONDS` | serveur | `300` | Rafraîchissement de repli |
| `NEXT_PUBLIC_SITE_URL` * | public | `http://localhost:3000` | URL canonique (sitemap, Open Graph) |
| `NEXT_PUBLIC_API_MEDIA_HOST` | public | `localhost:4000` | Hôte des photos autorisé par la Content-Security-Policy (défaut : celui d'`API_INTERNAL_URL`) ; il doit être celui de `STORAGE_PUBLIC_BASE_URL` côté API |
| `NEXT_PUBLIC_GA4_MEASUREMENT_ID` | public | `G-XXXXXXXXXX` | Vide ⇒ aucun script, aucun bandeau, aucun hôte de Google dans la politique de contenu |
| `NEXT_PUBLIC_GTM_CONTAINER_ID` | public | `GTM-XXXXXXX` | Conteneur Google Tag Manager : chargé seulement après l'accord du bandeau (Consent Mode : tout refusé sauf la mesure). Quand il est renseigné, GA4 n'est **pas** chargé en direct (pas de double comptage) : la balise GA4 vit dans le conteneur. Vide ⇒ GA4 direct si `NEXT_PUBLIC_GA4_MEASUREMENT_ID` est renseigné |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | public | `mYUx…` | Jeton de la balise HTML de vérification de Google Search Console, posé en `<meta name="google-site-verification">` sur les pages ; vide ⇒ aucune balise. |
| `NEXT_PUBLIC_CONSENT_REQUIRED` | public | `true` | Bandeau de consentement ; `false` ⇒ la mesure part sans demander (déploiement privé seulement) |
| `NEXT_PUBLIC_CONSENT_COOKIE_NAME` · `NEXT_PUBLIC_CONSENT_COOKIE_DAYS` | public | `fjkm_consent` · `180` | Cookie qui mémorise le choix (« granted » ou « denied », rien de personnel) |
| `NEXT_PUBLIC_SCENE_IDLE_TIMEOUT_MS` | public | `3000` | Attente maximale (ms) de l'inactivité du navigateur, après le chargement de la page, avant de charger les scènes 3D et les animations de défilement (LP-16) |
| `NEXT_PUBLIC_ANALYTICS_BUTTON_EVENT_NAME` · `NEXT_PUBLIC_ANALYTICS_BUTTON_PARAM` | public | `button_click` · `button_name` | Doivent être égaux à `ANALYTICS_BUTTON_EVENT_NAME` et `ANALYTICS_BUTTON_PARAM` de l'API ; le paramètre est à déclarer comme dimension personnalisée dans GA4 |
| `NEXT_PUBLIC_MAPS_EMBED_API_KEY` | public | | Clé Maps Embed, **restreinte par référent** |
| `NEXT_PUBLIC_SENTRY_DSN` · `SENTRY_DSN` | public / serveur | | |
| `NEXT_PUBLIC_APP_ENV` · `NEXT_PUBLIC_RELEASE` | public | `local` · `dev` | |
| `NEXT_PUBLIC_DEFAULT_LOCALE` * | public | `mg` | Langue de repli et langue de `x-default` ; égale à `DEFAULT_LOCALE` de l'API |
| `NEXT_PUBLIC_LOCALE_DETECTION` | public | `true` | `true` : `/` choisit la langue par cookie puis `Accept-Language` ; `false` : toujours la langue par défaut |
| `NEXT_PUBLIC_LOCALE_COOKIE_NAME` · `NEXT_PUBLIC_LOCALE_COOKIE_DAYS` | public | `fjkm_locale` · `365` | Cookie de préférence de langue (`SameSite=Lax`, sans donnée personnelle) |
| `LANGUAGES_REVALIDATE_SECONDS` | serveur | `300` | Rafraîchissement de la liste des langues publiques (tag `languages`) |
| `SENTRY_ORG` · `SENTRY_PROJECT` · `SENTRY_AUTH_TOKEN` | **CI uniquement** | | Envoi des sourcemaps |
| `WEB_PORT` | serveur | `3000` | |

### 4.3 `apps/admin/.env`

| Variable | Exemple | Description |
|---|---|---|
| `VITE_API_BASE_PATH` * | `/api/v1` | Chemin relatif (même origine) |
| `VITE_APP_ENV` · `VITE_RELEASE` | `local` · `dev` | |
| `VITE_AUTH_CHANNEL_NAME` | `fjkm-auth` | Nom du `BroadcastChannel` |
| `VITE_AUTH_HEARTBEAT_SECONDS` | `60` | Pulsation anti-session-fantôme |
| `VITE_DEFAULT_LOCALE` * | `mg` | Langue d'interface par défaut (profil → navigateur → cette valeur) |
| `VITE_LOCALE_STORAGE` | `profile` | Choix de langue conservé dans le **profil serveur** (`uiLocale`) ; aucune donnée sensible hors du serveur |
| `VITE_QUERY_STALE_SECONDS` | `30` | `staleTime` TanStack Query |
| `VITE_ANALYTICS_STALE_SECONDS` | `3600` | Durée pendant laquelle le tableau de bord réutilise ses chiffres sans les redemander (1 h, comme le cache de l'API) |
| `VITE_ANALYTICS_OUTDATED_HOURS` | `36` | Âge de la dernière synchronisation au-delà duquel les données sont dites obsolètes |
| `VITE_ANALYTICS_STATUS_POLL_SECONDS` | `3` | Intervalle de relecture de l'état pendant qu'une synchronisation tourne |
| `VITE_ANALYTICS_YEARS_SHOWN` · `VITE_ANALYTICS_DEFAULT_YEARS` | `5` · `3` | Années proposées dans le filtre de l'histogramme et années cochées au départ |
| `VITE_TRANSLATION_BATCH_POLL_SECONDS` | `2` | Intervalle de relecture de l'avancement d'un lot « suggérer les manquantes » |
| `VITE_TRANSLATION_SUGGEST_ENABLED` | `false` | Affiche la suggestion automatique de traduction (bouton « Suggérer une traduction » d'une fiche et lot « Suggérer les manquantes »). Masquée par défaut tant que le fournisseur de traduction n'est pas choisi ; l'API reste inchangée (`TRANSLATION_PROVIDER=none` par défaut) |
| `VITE_MAPS_JS_API_KEY` | | Clé Maps JavaScript, restreinte par référent |
| `VITE_SENTRY_DSN` · `VITE_SENTRY_TRACES_SAMPLE_RATE` | | |
| `ADMIN_PORT` · `DEV_API_PROXY_TARGET` | `5173` · `http://localhost:4000` | Lus par `vite.config.ts` (développement) |

> `VITE_*` et `NEXT_PUBLIC_*` sont **publics** (visibles dans le navigateur) : jamais de secret.

### 4.4 `infra/.env`
`MYSQL_IMAGE_TAG`, `DB_ROOT_PASSWORD`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT`, `REDIS_IMAGE_TAG`, `REDIS_PORT`, `MAILPIT_SMTP_PORT`, `MAILPIT_UI_PORT`.

### 4.5 Matrice par environnement

| | local | test (CI) | staging | production |
|---|---|---|---|---|
| `COOKIE_SECURE` | false | false | true | **true** |
| Cookies préfixés | non | non | oui | **oui** |
| `API_DOCS_ENABLED` | true | true | true | **false** |
| `SEED_DEMO` | false | true | true | **false** |
| `SENTRY_TRACES_SAMPLE_RATE` | 0 | 0 | 0.2 | 0.1 |
| `TRANSLATION_PROVIDER` | `none` | `none` (fournisseur simulé dans les tests) | selon le pilote | selon le pilote |
| `TRANSLATION_API_KEY` | vide | vide | **secret** dédié | **secret** dédié |
| `TRANSLATION_DAILY_CHAR_LIMIT` | 10000 | 10000 | 100000 | 100000 |
| Base | Docker | Testcontainers | dédiée | dédiée + sauvegardes |

---

## 5. Scripts

| Workspace | Commande | Rôle |
|---|---|---|
| racine | `npm run dev` / `build` / `lint` / `typecheck` / `test` / `check` | Voir [README.md](./README.md#scripts-racine) |
| `apps/api` | `npm run dev` | `tsx watch` + `--env-file` |
| | `npm run build` / `npm start` | `tsc` → `dist/` ; `node --env-file=.env dist/server.js` |
| | `npm run db:generate` / `db:migrate` / `db:seed` / `db:check` | Drizzle Kit, migrations, seed, dérive de schéma |
| | `npm run user:create-admin` | Crée le premier administrateur |
| | `npm run language:publish -- --code <code>` | Rend une langue publique (refusée sans messages d'interface) ; trace l'action dans l'audit |
| | `npm run analytics:sync -w apps/api` | Relit GA4 (fenêtre de `ANALYTICS_SYNC_WINDOW_DAYS` jours) et réécrit `analytics_metrics` ; à lancer chaque nuit par le cron de l'hôte ; code de sortie non nul si GA4 refuse |
| | `npm run content:purge` | Applique toute la rétention ([DATABASE.md §6](./DATABASE.md#6-rétention-tâche-purge)) ; l'API la lance aussi chaque jour (`JOBS_DAILY_HOUR_UTC`) |
| | `npm run user:unlock -- --email <e-mail>` | Lève un verrouillage de connexion (tracé dans l'audit) |
| | `npm run dev:debug` | `dev` + `--inspect` sur `API_DEBUG_PORT` |
| | `npm run db:studio` | Drizzle Studio (**local uniquement**) |
| racine | `npm run docker:dev` · `npm run docker:dev:down` | Développement tout-Docker : démarre / arrête MySQL, Redis, MailPit et les trois applications (§3.1) |
| | `./infra/backup/backup.sh` · `./infra/backup/restore.sh <fichier>` | Production : sauvegarde manuelle de la base et des photos, et restauration (§6.5) |
| racine | `npm run test:security` | Sous-ensemble sécurité de [TESTING.md](./TESTING.md#7-sécurité) (Docker et navigateurs requis) |
| racine | `npm run test:e2e` | Parcours Playwright sur une pile jetable ; une première fois : `npx playwright install chromium firefox webkit` |
| racine | `npm run test:lighthouse` | Audit Lighthouse de la landing sur la même pile (Chromium de Playwright) ; budgets en alerte : LCP ≤ 2,5 s, CLS ≤ 0,1, accessibilité et SEO ≥ 95 (les pages en repli, `noindex`, ont un SEO plus bas) |
| | `npm run sessions:revoke-all` | Urgence : déconnecte tout le monde |
| | `npm run openapi` | Génère `openapi.json` à partir de `contracts` |
| | `npm run translations:report -- --locale fr` | Couverture et file de relecture d'une langue (lecture seule) |
| | `npm run translations:suggest-missing -- --locale fr --type person --limit 50` | Lot de suggestions `machine` (respecte plafonds, jamais d'approbation) |
| | `npm run test:unit` · `test:integration` | Vitest |
| `apps/web` | `npm run dev` · `build` · `start` | Next.js (Turbopack) |
| `apps/admin` | `npm run dev` · `build` · `preview` | Vite |
| `packages/contracts` | `npm run build` | ESM + déclarations |
| `packages/i18n` | `npm run i18n:check` · `npm run i18n:extract` | Parité des clés entre langues, syntaxe ICU, clés inutilisées ; extraction des clés utilisées |
| `packages/design-tokens` | `npm run build` · `npm run tokens:contrast` | Génère CSS + miroir TS ; **échoue** si un contraste passe sous le seuil ([DESIGN.md](./DESIGN.md#23-contrastes-wcag-21-aa--à-vérifier-par-script-au-build)) |

---

## 6. Déploiement

**Seul le backend (l'API) tourne dans Docker.** MySQL, Redis, le reverse proxy et les deux frontends (landing et back office) sont installés et gérés par vous sur le serveur ; ce dépôt fournit l'image de l'API, son compose, les exemples de configuration et les scripts de sauvegarde.

### 6.1 Topologie (VPS Linux unique)

```
Internet ──► reverse proxy (à vous, TLS)
              ├─ www.<domaine>    → landing, sur l'hôte (127.0.0.1:WEB_PORT)
              ├─ admin.<domaine>  → fichiers statiques du back office  +  /api/v1/* → API (127.0.0.1:API_PORT)   ← même origine
              └─ media.<domaine>  → /api/v1/public/* seulement (photos publiques)

Docker (réseau « host », écoute 127.0.0.1)   Sur l'hôte, à vous
  api  ── volume fjkm_api_media                MySQL 9.7 LTS · Redis (facultatif) · reverse proxy · landing · back office construit
```
L'image est basée sur **Alpine** (`node:26.14.0-alpine3.25`, la version de `.nvmrc`), s'exécute sans droits (`node`), système de fichiers en lecture seule, sans aucune capacité Linux. Le conteneur n'écoute que sur `127.0.0.1` : seul le reverse proxy du serveur l'atteint. Ce mode (réseau « host ») n'existe que sous Linux.

### 6.2 Ce que l'API attend du serveur
| Élément | Attendu |
|---|---|
| **MySQL** | 9.7 LTS (la version des tests), joignable sur `127.0.0.1:3306` ; jeu de caractères `utf8mb4`, collation `utf8mb4_0900_ai_ci`, fuseau `+00:00`. Une base et un compte applicatif (`DB_NAME`, `DB_USER`, `DB_PASSWORD`) ; un compte de migration facultatif (`DB_MIGRATION_USER`, droits de schéma). Épinglez le paquet (`apt-mark hold`) : une mise à jour de dépôt a déjà fait changer de version majeure sans prévenir. **TLS obligatoire** : en production l'API refuse de démarrer sans `DB_SSL=true` (et `DB_ALLOW_PUBLIC_KEY_RETRIEVAL` y est interdit). Elle doit faire confiance à l'autorité de certification de MySQL : `sudo install -d -m 755 /etc/fjkm && sudo cp /var/lib/mysql/ca.pem /etc/fjkm/mysql-ca.pem` (le certificat que MySQL génère lui-même suffit ; le compose le monte en lecture seule). Testé sur MySQL 9.7 : connexion en TLS 1.3 avec ce fichier, refusée sans lui. |
| **Redis** | Facultatif. Joignable sur `127.0.0.1`, avec mot de passe, dans `REDIS_URL` (`redis://:<mot de passe>@127.0.0.1:6379`) ; générez le mot de passe en hexadécimal (`openssl rand -hex 24`) : les `/`, `+` et `=` du base64 cassent l'adresse. Sans `REDIS_URL`, le cache est en mémoire du processus. |
| **Reverse proxy** | HTTPS ; un seul intermédiaire (`TRUST_PROXY=1`) ; `X-Forwarded-For` **remplacé** par l'adresse du client (jamais prolongé) et `X-Forwarded-Proto` transmis ; corps de requête d'au moins `UPLOAD_MAX_BYTES` (8 Mio) sur `/api/v1/` ; l'API et la landing posent leurs propres en-têtes de sécurité (ne pas les doubler). |
| **Back office** | Construit sur le serveur ou ailleurs (`npm run build -w apps/admin` avec `apps/admin/.env.production`) puis servi en fichiers statiques, avec `index.html` jamais mis en cache et `/api/v1/` relayé vers l'API (même origine : pas de CORS). Politique de contenu : [AUTHENTICATION & SECURITY §9.1](./AUTHENTICATION%20%26%20SECURITY.md). |
| **Landing** | Node 26, `npm run build -w apps/web` avec `apps/web/.env.production`, lancée par votre superviseur de processus. `API_INTERNAL_URL=http://127.0.0.1:4000/api/v1`. Les variables `NEXT_PUBLIC_*` et `VITE_*` sont **figées à la construction** : reconstruire après un changement. |
| **Revalidation** | L'API appelle la landing par son adresse publique (`REVALIDATE_URL=https://<www>/api/revalidate`) avec `REVALIDATE_SECRET`, identique des deux côtés. |
| **Courrier** | Relais SMTP de **Brevo** (`smtp-relay.brevo.com:587`) dans `SMTP_*` ; `MAIL_FROM` d'un domaine dont SPF et DKIM sont configurés chez Brevo. |

### 6.3 Premier déploiement et mises à jour
Toutes les commandes se lancent depuis la racine du dépôt ; `C="docker compose --env-file infra/.env.production -f infra/docker-compose.prod.yml"`.
1. **Configuration** (jamais dans Git, `chmod 600`) : `cp infra/.env.production.example infra/.env.production` et `cp apps/api/.env.production.example apps/api/.env.production`. Remplacez les `CHANGE_ME` (secrets : `openssl rand -base64 48`) et les domaines `example.org`. Les exemples `apps/web/.env.production.example` et `apps/admin/.env.production.example` servent à la construction de vos frontends.
2. **Construire l'image** : `$C build` (la version de l'image vient de `APP_VERSION`).
3. **Migrer** : `$C run --rm api node dist/db/migrate-run.js`.
4. **Premier administrateur** (mot de passe saisi au terminal) : `$C run --rm api node dist/cli/create-admin.js --email <adresse> --name "<Nom>"`.
5. **Contenu historique, une seule fois** : `$C run --rm -e SEED_CONTENT=true api node dist/db/seed/run.js`. `SEED_DEMO` reste `false`. Le seed lit les photos dans `SEED_IMAGES_DIR` : pour les importer, montez leur dossier (`-v /chemin/photos:/seed-images:ro -e SEED_IMAGES_DIR=/seed-images`).
6. **Démarrer** : `$C up -d`, puis `curl http://127.0.0.1:4000/api/v1/health/ready` (attendu : `{"status":"ok"}`), puis par le domaine. L'état du conteneur : `$C ps` (colonne santé).
7. **Frontends** : construisez et publiez la landing et le back office comme décrit en 6.2, puis ouvrez le site et le back office.
8. **Supervision** : branchez un moniteur indépendant du serveur sur `www` et sur `/api/v1/health/ready`, et testez un e-mail d'alerte.
9. **Sauvegardes** : configurez-les (6.5) et **testez une restauration** avant d'en avoir besoin.

**Mise à jour** : `./infra/backup/backup.sh` → `git pull` (ou `git checkout vX.Y.Z`) → changer `APP_VERSION` → `$C build` → `$C run --rm api node dist/db/migrate-run.js` → `$C up -d` → vérifier la santé. Retour arrière : relancer l'ancienne image (`APP_VERSION` précédente) ; si une migration a posé problème, restaurer la sauvegarde faite juste avant (6.5).

### 6.4 Intégration continue (`.github/workflows/ci.yml`, résumé)
```yaml
name: ci
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<sha-épinglé>
      - uses: actions/setup-node@<sha-épinglé>
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint && npm run typecheck && npm test
      - run: npm run build
      - run: npm audit --omit=dev --audit-level=high
      # image officielle épinglée (le paquet npm « gitleaks » appartient à un tiers) :
      - run: docker run --rm -v "$PWD:/repo:ro" ghcr.io/gitleaks/gitleaks:<tag>@sha256:<empreinte> git /repo --no-banner --redact
  integration:          # Testcontainers lance un MySQL jetable
    needs: check
    runs-on: ubuntu-latest
    steps: [ …, { run: "npm run test:integration -w apps/api" } ]
  e2e:
    needs: integration
    runs-on: ubuntu-latest
    steps: [ …, { run: "npx playwright install --with-deps chromium firefox webkit" }, { run: "npm run test:e2e" } ]
```
Les actions sont **épinglées par SHA** ; Renovate/Dependabot ouvrent les mises à jour. Next.js publie des versions de sécurité planifiées : les appliquer sous 48 h.

### 6.5 Sauvegarde et restauration (manuelles)
`infra/backup/backup.sh` sauvegarde la **base** (`mysqldump`, copie cohérente sans arrêter le site) et les **photos** (volume `fjkm_api_media`) dans `infra/backup/dumps/` ; `restore.sh` les remet en place. Les deux se lancent à la main.

**Une fois, sur le serveur** : installez le client MySQL (`mysqldump`, `mysql`), puis créez les deux fichiers d'identifiants (les mots de passe ne passent jamais par la ligne de commande) :
```bash
sudo install -d -m 700 /etc/fjkm
sudo sh -c 'umask 077; printf "[client]\nuser=fjkm_backup\npassword=<mot de passe>\n"  > /etc/fjkm/backup.cnf'
sudo sh -c 'umask 077; printf "[client]\nuser=<compte restauration>\npassword=<mot de passe>\n" > /etc/fjkm/restore.cnf'
```
```sql
-- compte de sauvegarde : lecture seule
CREATE USER 'fjkm_backup'@'localhost' IDENTIFIED BY '<mot de passe>';
GRANT SELECT, SHOW VIEW, TRIGGER, EVENT, LOCK TABLES ON fjkm.* TO 'fjkm_backup'@'localhost';
GRANT SHOW_ROUTINE ON *.* TO 'fjkm_backup'@'localhost';
```
Le compte de restauration doit pouvoir écrire dans la base (celui de migration, ou un compte dédié). Les scripts **refusent** un fichier d'identifiants lisible par d'autres que vous.

```bash
./infra/backup/backup.sh                 # base + photos        (--no-media : base seulement)
./infra/backup/restore.sh infra/backup/dumps/fjkm-db-<date>.sql.gz  infra/backup/dumps/fjkm-media-<date>.tar.gz
```
- Chaque sauvegarde porte la date UTC dans son nom ; les plus anciennes que `BACKUP_KEEP_DAYS` (14 par défaut ; `0` = ne rien supprimer) sont supprimées. Un échec ne laisse jamais de fichier incomplet.
- **Chiffrement** facultatif : `BACKUP_PASSPHRASE_FILE=/chemin/phrase.txt ./infra/backup/backup.sh` produit des fichiers `.enc` (AES-256). Gardez la phrase **ailleurs que sur le serveur** ; `restore.sh` la relit avec la même variable.
- `restore.sh` demande de taper « oui » (ou `--yes`), arrête l'API pendant l'import et la **relance toujours**, même si l'import échoue.
- Une sauvegarde qui reste sur le serveur ne protège pas d'une perte du serveur : **copiez `infra/backup/dumps/` ailleurs** (autre machine, stockage distant).

---

### 6.6 Déploiement continu sur le VPS (`.github/workflows/deploy.yml`)

**Principe.** Après une CI verte sur `main` (ou à la demande : onglet *Actions* > *deploy* > *Run workflow*), GitHub construit tout (image de l'API, landing Next.js « standalone », back office Vite), envoie la version par SSH dans `/opt/fjkm/releases/<sha>` et lance `infra/deploy/deploy.sh`. Le serveur de 2 Go ne compile rien.

```
Internet ──► Nginx (80/443, TLS Let's Encrypt)
              ├─ www.<domaine>    → landing (Node, systemd « fjkm-web », 127.0.0.1:3000)
              ├─ admin.<domaine>  → fichiers du back office  +  /api/v1/* → API   (/public et /health fermés)
              └─ media.<domaine>  → /api/v1/public/media/ seulement
Hôte                         Docker (réseau host, 127.0.0.1 seulement)
  MySQL 127.0.0.1:3306         api (image fjkm-api:<sha>, .env monté depuis /opt/fjkm/shared/api)   redis (mot de passe)
```
**Le backend et la base ne sont pas en ligne.** MySQL, l'API et Redis n'écoutent que sur `127.0.0.1` (MySQL : `bind-address = 127.0.0.1` ; `bootstrap-vps.sh` le vérifie, `deploy.sh` refuse de terminer si un service privé écoute ailleurs, et le workflow teste depuis Internet que 3306, 6379, 4000 et 3000 sont fermés) : aucun port ni hôte public ne leur est dédié, et le pare-feu ne doit ouvrir que 22, 80 et 443 (ufw : les autres ports sont refusés explicitement). Le navigateur n'atteint l'API que par le chemin `/api/v1/` du back office (même origine, indispensable à son code), dont `/public` et `/health` sont fermés ; la landing lui parle côté serveur par la boucle locale. La santé se lit sur `http://127.0.0.1:4000/api/v1/health/ready`.

**Ce que fait `deploy.sh`** (un seul à la fois, verrou) : crée la configuration manquante (secrets générés sur le serveur, jamais affichés), sauvegarde la base (`backup.sh --no-media`), charge l'image, **migre**, charge le contenu historique **une seule fois par base** (repère `seed.content.done` dans la table `settings`, option `--once` du seed ; photos livrées dans la version) et crée le **premier administrateur** si le secret `ADMIN_EMAIL` est défini et que la base n'a aucun compte (mot de passe généré sur le serveur, écrit dans `/opt/fjkm/shared/first-admin-login.txt`, droits 600 : à lire, supprimer et changer à la première connexion), bascule le lien `current`, redémarre l'API (`up -d --no-build`) et la landing, recharge Nginx, attend que l'API soit saine et que la landing réponde ; en cas d'échec après la bascule, il remet la version précédente (les migrations, elles, ne reviennent pas en arrière : elles doivent rester compatibles avec la version précédente). Il garde les 5 dernières versions.

**Mise en place (une fois).**
1. **DNS** : enregistrements A de `<domaine>`, `www`, `admin` et `media` vers l'adresse du VPS.
2. **Clé SSH dédiée** (sur votre poste, sans phrase secrète) : `ssh-keygen -t ed25519 -f fjkm-deploy -C fjkm-deploy`. La clé **publique** va sur le serveur (étape 3), la clé **privée** dans le secret `VPS_SSH_KEY`.
3. **Serveur** (Debian/Ubuntu) : copier `infra/deploy/` puis, en root, `sudo DOMAIN=<domaine> LETSENCRYPT_EMAIL=<adresse> DEPLOY_PUBLIC_KEY="$(cat fjkm-deploy.pub)" bash ~/fjkm-deploy/bootstrap-vps.sh` (installe Nginx, Certbot, Docker, Node ; crée le service, le certificat et un `sudo` limité à 4 commandes ; **ne touche pas à MySQL**). Reconnectez-vous ensuite en SSH. Puis désactivez la connexion SSH par mot de passe (`PasswordAuthentication no`) et ne gardez que la clé.
4. **MySQL** : base et compte applicatif (`DB_NAME`, `DB_USER`) avec TLS ; le certificat de MySQL est copié vers `/etc/fjkm/mysql-ca.pem` par le script. Pour la sauvegarde, `/etc/fjkm/backup.cnf` (§6.5).
5. **GitHub** : *Settings > Environments > production* (restreignez-le à la branche `main` — *Deployment branches* — et, en option, ajoutez « Required reviewers » pour valider chaque déploiement ; le workflow refuse déjà tout ce qui ne vient pas d'un push de ce dépôt sur `main`). Secrets : `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (sortie de `ssh-keyscan -t ed25519 <ip>`, à comparer avec l'empreinte donnée par votre hébergeur) ; facultatifs : `VPS_SSH_PORT`, `DB_NAME` et `DB_USER` (des **secrets**, pas des variables : ni lisibles dans les réglages ni affichés dans les journaux ; le mot de passe de la base se saisit uniquement dans `/opt/fjkm/shared/api/.env`, sur le serveur). Variable : `DEPLOY_DOMAIN` ; facultatives : `WWW_HOST`, `ADMIN_HOST`, `MEDIA_HOST`, `WEB_PUBLIC_ENV` et `ADMIN_PUBLIC_ENV` (lignes `NEXT_PUBLIC_…=` / `VITE_…=`, publiques : identifiant GTM, clé de carte, etc.).
6. **Premier déploiement** : lancez le workflow. Il s'arrête de lui-même (code 3) en listant les clés `CHANGE_ME` à renseigner dans `/opt/fjkm/shared/api/.env` (`DB_*`, `SMTP_*`…) ; remplissez-les, puis relancez. Le contenu historique et le premier administrateur sont créés automatiquement par ce même déploiement (secrets `ADMIN_EMAIL` et `ADMIN_NAME` de l'environnement `production`, jamais des variables : l'adresse d'une personne ne se lit pas dans les réglages) : sur un **nouveau serveur avec une base restaurée**, le repère de seed est déjà présent et le compte existe, donc rien n'est rechargé ni recréé.

**Modifier la configuration de l'API à votre guise.** Le fichier est `/opt/fjkm/shared/api/.env` (dossier monté en lecture seule dans le conteneur, lu à chaque démarrage). Après modification : `docker compose --env-file /opt/fjkm/shared/infra.env -f /opt/fjkm/current/infra/docker-compose.prod.yml restart api`. Les valeurs déjà présentes dans l'environnement du conteneur priment sur le fichier. Landing : `/opt/fjkm/shared/web.env` puis `sudo systemctl restart fjkm-web` ; les `NEXT_PUBLIC_*` sont figées à la construction (variable `WEB_PUBLIC_ENV`, puis nouveau déploiement).

**Retour arrière à la main** : `ln -sfn /opt/fjkm/releases/<ancienne> /opt/fjkm/current`, `APP_VERSION=<ancienne> docker compose … up -d --no-build`, `sudo systemctl restart fjkm-web`.

## 7. Premier jour : checklist développeur
- [ ] `npm run check` passe sur une copie propre.
- [ ] Les trois applications démarrent, la connexion fonctionne, un contenu se crée, se publie et apparaît sur la landing.
- [ ] Le test « multi-onglets » ([TESTING.md](./TESTING.md)) passe en local.
- [ ] `npm run i18n:check` passe ; la landing s'affiche sous `/mg`, `/fr` et `/en` (repli signalé tant que les traductions n'existent pas).
- [ ] Aucun fichier `.env` n'est suivi par Git (`git ls-files | grep -i '\.env$'` est vide).
- [ ] Lire [AGENTS.md](./AGENTS.md) et [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md).

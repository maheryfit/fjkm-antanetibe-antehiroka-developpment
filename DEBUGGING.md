# DEBUGGING

Documents liés : [SETUP.md](./SETUP.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [DATABASE.md](./DATABASE.md) · [TESTING.md](./TESTING.md)

Ce guide sert à **diagnostiquer vite**. Règle générale : on part toujours de l'identifiant de requête (`X-Request-Id`), qui relie navigateur → API → journaux → Sentry.

---

## 1. Méthode en 6 temps

1. **Reproduire** (ou récupérer le `requestId` d'un utilisateur : il figure dans le corps des erreurs `application/problem+json`, champ `requestId`).
2. **Localiser la couche** : navigateur (console/réseau) → reverse proxy → API → base de données → service externe (GA4, SMTP).
3. **Lire les journaux** de la couche, filtrés par `requestId`.
4. **Isoler** : un test d'intégration minimal qui échoue (voir [TESTING.md](./TESTING.md)).
5. **Corriger** la cause, pas le symptôme.
6. **Verrouiller** : le test reste dans la suite ; une ligne d'explication dans le message de commit.

---

## 2. Déboguer en local

### 2.1 API (`apps/api`)
```bash
npm run dev -w apps/api            # tsx watch + --env-file (voir SETUP.md)
npm run dev:debug -w apps/api      # idem + --inspect=0.0.0.0:${API_DEBUG_PORT}
```
`API_DEBUG_PORT` vient de `.env` (jamais écrit en dur dans les scripts : le script lit la variable ; voir [SETUP.md](./SETUP.md#41-appsapienv)).

**VS Code — `.vscode/launch.json`** (extrait ; les ports/URL viennent de l'environnement)
```jsonc
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "API : attacher",
      "type": "node",
      "request": "attach",
      "port": 9229,                    // doit égaler API_DEBUG_PORT de .env
      "restart": true,
      "sourceMaps": true,
      "skipFiles": ["<node_internals>/**", "**/node_modules/**"]
    },
    {
      "name": "API : lancer",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev", "-w", "apps/api"],
      "console": "integratedTerminal"
    },
    {
      "name": "Admin : Chrome",
      "type": "chrome",
      "request": "launch",
      "url": "${env:ADMIN_PUBLIC_URL}",
      "webRoot": "${workspaceFolder}/apps/admin/src"
    },
    {
      "name": "Landing : Next (serveur)",
      "type": "node-terminal",
      "request": "launch",
      "command": "NODE_OPTIONS='--inspect' npm run dev -w apps/web"
    },
    {
      "name": "Test courant (Vitest)",
      "type": "node",
      "request": "launch",
      "autoAttachChildProcesses": true,
      "program": "${workspaceFolder}/node_modules/vitest/vitest.mjs",
      "args": ["run", "${relativeFile}"],
      "console": "integratedTerminal"
    }
  ]
}
```
> Le port `9229` apparaît ici car VS Code ne lit pas `.env` : il doit simplement égaler `API_DEBUG_PORT`. C'est l'unique endroit toléré (fichier d'outillage, pas du code applicatif).

- **Source maps** : activées en dev (`tsx`) et en build (`sourceMap: true`) ; en production elles sont envoyées à Sentry, **pas** servies publiquement.
- **Points d'arrêt conditionnels** utiles : `req.id === '<requestId>'`, `err.code === 'AUTH_REFRESH_REUSED'`.

### 2.2 Landing (`apps/web`)
- Rendu serveur : attacher `--inspect` (voir ci-dessus) ; client : Chrome DevTools, onglet *Sources*.
- Voir ce que Next met en cache : `NEXT_PRIVATE_DEBUG_CACHE=1 npm run dev -w apps/web`.
- En local, le cache ISR n'est **pas** celui de la production : toujours vérifier avec `npm run build && npm run start -w apps/web`.
- Tags de revalidation d'une page : en-tête de réponse `x-nextjs-cache` (`HIT`, `MISS`, `STALE`) et `x-next-cache-tags`.

### 2.3 Back office (`apps/admin`)
- React DevTools + extension TanStack Query DevTools (activée seulement si `import.meta.env.DEV`).
- Onglet *Réseau* : filtrer `/api/v1` ; vérifier `Set-Cookie` (réponses d'auth) et la présence de `X-CSRF-Token` sur les écritures.
- Vérifier le canal multi-onglets : dans la console, `new BroadcastChannel('fjkm-auth').onmessage = e => console.log(e.data)` (le nom réel du canal vient de la configuration front).
- Inspecter **sans jamais voir de jeton** est normal : les cookies sont `HttpOnly`. Onglet *Application → Cookies* les montre (sans pouvoir les lire par script) ; c'est le contrôle visuel de [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md).

### 2.4 Base de données
```bash
docker compose --env-file infra/.env -f infra/docker-compose.dev.yml exec mysql mysql -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME"
```
- Journal des requêtes lentes (dev) : `SET GLOBAL slow_query_log = 1; SET GLOBAL long_query_time = 0.2;`
- Plan d'exécution : `EXPLAIN ANALYZE SELECT …;` — chercher `type: ALL` (balayage complet) sur les tables volumineuses (`connection_logs`, `monitor_results`, `audit_log`).
- Drizzle : `DB_LOG_QUERIES=true` active la journalisation SQL (variable lue par `config/`, jamais activée en production).
- Verrous / blocages : `SELECT * FROM performance_schema.data_lock_waits;` et `SHOW ENGINE INNODB STATUS\G`.
- Navigation visuelle : `npm run db:studio` (Drizzle Studio, **local uniquement**).

---

## 3. Journaux (pino) et traçabilité

| Élément | Détail |
|---|---|
| Format | JSON en production (une ligne = un événement) ; lisible (`pino-pretty`) en local si `LOG_PRETTY=true` |
| Niveau | `LOG_LEVEL` (`trace` … `fatal`) ; **le niveau `debug` ne doit jamais rester actif en production** |
| Champs standard | `time`, `level`, `msg`, `requestId`, `userId`, `sessionId`, `method`, `path`, `status`, `durationMs` |
| Masquage (`redact`) | `req.headers.cookie`, `req.headers.authorization`, `*.password`, `*.passwordHash`, `*.token`, `*.refreshToken`, `*.csrfToken` — **testé** (S11 de [TESTING.md](./TESTING.md)) |
| Corrélation | `X-Request-Id` entrant respecté s'il est valide, sinon généré ; renvoyé au client et transmis à Sentry (tag `request_id`) |

Requêtes utiles :
```bash
# Tout ce qui concerne une requête
docker compose logs api | jq 'select(.requestId=="<ID>")'

# Erreurs serveur des 15 dernières minutes
docker compose logs --since 15m api | jq 'select(.level>=50)'

# Requêtes lentes (> seuil du monitoring)
docker compose logs api | jq 'select(.durationMs>1000) | {path,durationMs,requestId}'
```

### Sentry
- Projets séparés : `api`, `web`, `admin` ; environnement = `APP_ENV` ; version = hash du commit (injecté au build).
- Recherche par `request_id`, `user.id` (jamais l'e-mail) ou `fingerprint`.
- Échantillonnage : `SENTRY_TRACES_SAMPLE_RATE`.
- Les erreurs 5xx créent aussi une ligne `error_logs` → page **Logs hadisoana** du back office (même empreinte ⇒ `occurrences + 1`).
- Si aucun événement n'arrive : vérifier `SENTRY_DSN` (API), `NEXT_PUBLIC_SENTRY_DSN` (landing) ou `VITE_SENTRY_DSN` (back office) non vide, et que le *tunnel*/pare-feu autorise l'hôte Sentry.

### Métriques (Prometheus)
`GET :${METRICS_PORT}/metrics` (réseau interne uniquement). Quelques séries : `http_request_duration_seconds`, `http_requests_total{status}`, `db_pool_in_use`, `auth_login_failures_total`, `job_last_success_timestamp{job}`, `monitor_check_up{check}`. Un `job_last_success_timestamp` qui n'avance plus = la tâche planifiée ne tourne plus.

---

## 4. Problèmes fréquents (symptôme → cause → remède)

### 4.1 Authentification et cookies
| Symptôme | Cause probable | Remède |
|---|---|---|
| Connexion « réussie » mais retour immédiat à l'écran de connexion (local) | `COOKIE_SECURE=true` en HTTP : le navigateur refuse le cookie `Secure` ; ou préfixe `__Host-` en HTTP | En local : `COOKIE_SECURE=false` et **noms sans préfixe** (voir [SETUP.md](./SETUP.md)). L'API refuse cette combinaison en production |
| Cookie non envoyé vers l'API | Admin et API sur des origines différentes en dev | Utiliser le **proxy de dev** Vite (`/api` → API) pour rester même origine ; ne pas contourner par CORS + `SameSite=None` |
| `403 CSRF` sur toutes les écritures après rechargement | Jeton CSRF gardé en mémoire : perdu au rechargement | Normal : le client le redemande via `GET /auth/me` au démarrage ; vérifier que cet appel précède la première écriture |
| `403 CSRF` seulement derrière le proxy | `Origin`/`Host` réécrits | Aligner `CORS_ORIGINS`/`ALLOWED_ORIGINS`/`ADMIN_PUBLIC_URL` avec l'origine réelle ; le proxy doit conserver `Origin` |
| Boucle `401 → refresh → 401` | Refresh tourné non pris en compte, ou horloge décalée | Vérifier un **seul** refresh en vol (Web Locks) ; synchroniser l'heure (NTP) : l'écart serveur ↔ base fausse `exp` |
| `401 AUTH_REFRESH_REUSED` répétés | Deux onglets ont refreshé en même temps hors du verrou, ou un cookie a été copié | Vérifier le verrou `navigator.locks` ; fenêtre de grâce `REFRESH_REUSE_GRACE_SECONDS` ; toute la famille est révoquée par conception → se reconnecter |
| Déconnexion non propagée aux autres onglets | `BroadcastChannel` indisponible (navigation privée anciennes versions, iframe) | Le filet (retour de focus, pulsation, `401 AUTH_SESSION_REVOKED`) doit couvrir ; vérifier les 3 chemins (E2b de [TESTING.md](./TESTING.md)) |
| Safari : session perdue | ITP/cookies tiers si domaines différents | Garder admin et API sur le **même domaine** ; `SameSite=Strict` + même site |
| `423 AUTH_ACCOUNT_LOCKED` | Verrouillage progressif | Attendre `Retry-After` ; en dev : `npm run user:unlock -w apps/api -- --email <email>` (script local, tracé dans l'audit) |
| E-mails (invitation, mot de passe oublié) jamais reçus | SMTP mal configuré / MailPit non lancé | `SMTP_*` ; en local ouvrir MailPit (`MAILPIT_UI_PORT`) ; avec Brevo, vérifier la clé SMTP, l’expéditeur vérifié (`MAIL_FROM`) et le journal d’envoi du compte ; regarder `job_runs` et journaux |

### 4.2 API
| Symptôme | Cause probable | Remède |
|---|---|---|
| `422` inattendu | Schéma Zod plus strict que le formulaire | Lire `errors[]` (chemin + code) ; aligner `packages/contracts` (source unique) |
| `412 CONFLICT_VERSION` à chaque enregistrement | Le front n'envoie pas la dernière `version`/`ETag` après un premier PATCH | Mettre à jour le cache TanStack Query avec la réponse du PATCH |
| `428` | En-tête `If-Match` absent | Le client HTTP doit l'ajouter sur PATCH/DELETE de ressources versionnées |
| `429` en développement | Limiteur de débit actif | Augmenter `RATE_LIMIT_AUTH_MAX` (et les limites voisines) **dans `.env` local** ; ne jamais désactiver en code |
| `500` sans détail | Erreur non typée | Chercher `requestId` dans pino / Sentry ; le détail n'est jamais renvoyé au client en production |
| Port déjà utilisé | Ancien processus | `lsof -i :$API_PORT` ; `kill` ; vérifier que `API_PORT` n'entre pas en conflit avec `METRICS_PORT` |
| Variables d'environnement « non définies » | `--env-file` absent (script lancé hors npm) | Toujours lancer via `npm run …` ; la validation Zod au démarrage donne la liste exacte des variables manquantes |
| Démarrage refusé : `CHANGE_ME` | Valeur d'exemple non remplacée | Générer un vrai secret : `openssl rand -base64 48` |
| `ER_NOT_SUPPORTED_AUTH_MODE` | Pilote/MySQL 9 sans `caching_sha2_password` | `mysql2` ≥ version indiquée dans SETUP ; pas de `mysql_native_password` (retiré de MySQL 9) |
| `ER_TRUNCATED_WRONG_VALUE` (dates) | Fuseau du processus ≠ UTC ou chaîne locale envoyée | `TZ=UTC` pour le processus ; envoyer des `Date` ISO ; conversion locale **uniquement** à l'affichage |
| Une publication ne se voit pas sur la landing | Le webhook de revalidation a échoué : l'API ne bloque jamais, elle journalise `revalidation en échec` ou `revalidation refusée` | Vérifier `REVALIDATE_URL`, `REVALIDATE_SECRET` (même valeur que la landing) et `REVALIDATE_TIMEOUT_MS` ; republier ou modifier la fiche pour renvoyer l'appel |
| Des photos restent sur le disque après suppression de fiches | La purge n'est pas planifiée (P5) | `npm run content:purge` (délai `SOFT_DELETE_PURGE_DAYS`) supprime lignes et fichiers ; dossier : `STORAGE_LOCAL_DIR` |
| Médias : `415`/`422` | Signature de fichier ≠ extension, SVG, image trop grande | Normal (voir [API.md](./API.md)) ; limites `UPLOAD_MAX_BYTES` et `IMAGE_MAX_WIDTH` |
| `Deadlock found` | Deux transactions en ordre inverse | Même ordre d'accès aux tables ; réessayer 1 fois (déjà géré par l'enveloppe transactionnelle) ; vérifier le test « dernier admin » |

### 4.3 Landing (Next.js)
| Symptôme | Cause probable | Remède |
|---|---|---|
| Contenu publié non visible | Revalidation non déclenchée | Vérifier l'appel webhook (journal API `revalidate`), `REVALIDATE_SECRET` identique des deux côtés, URL `REVALIDATE_URL` joignable depuis l'API ; en dernier recours `POST /api/revalidate` manuel avec la balise |
| Contenu supprimé encore visible | Cache CDN/proxy en amont | Purger ; vérifier `Cache-Control` de `/public/*` et `s-maxage` |
| Erreur d'hydratation | Rendu serveur ≠ client (dates, `Math.random`, `window`) | Formatage de dates avec fuseau fixe ; code navigateur dans `useEffect` ; `suppressHydrationWarning` seulement pour l'horloge affichée |
| Photos absentes, console `Content-Security-Policy … img-src` | L'hôte des photos n'est pas dans la politique | `NEXT_PUBLIC_API_MEDIA_HOST` = hôte de `STORAGE_PUBLIC_BASE_URL` |
| Un script ajouté ne s'exécute pas | CSP à nonce | Passer par Next (`next/script`) qui porte le nonce ; ne jamais ajouter `unsafe-inline` |
| Une scène 3D joue deux fois ou reste après avoir quitté la page | Mode strict React / double montage | Tout passe par `apps/web/src/motion/useScene.ts` (annulation et `dispose()`) ; ne pas monter une scène autrement |
| Aucune scène 3D | Mouvement réduit demandé, ou WebGL indisponible | Normal : le texte reste complet |
| Ancien lien `#taona-…` mène à l'accueil | L'entrée a changé (libellé ou début du texte) ou n'est plus publiée | Table `apps/web/src/legacy/table.ts` (`node apps/web/scripts/legacy-table.mjs`) ; la route `/api/legacy/{id}` cherche l'entrée dans la langue source |
| Build avec l'API arrêtée | Toléré : les pages sont rendues à la demande, aucun état vide n'est figé | Rien à faire ; démarrer l'API avant de servir |
| `429` pendant `next build` | La landing lit beaucoup de pages depuis une seule adresse | Relever `RATE_LIMIT_PUBLIC_MAX` pour l'hôte de la landing |
| Une page `/fr` ou `/en` est `noindex` avec un bandeau | Le contenu n'est pas traduit (l'accueil reste en malgache en v1) | Normal (LP-23) : traduire et approuver la fiche |
| Une langue publique manque dans le sélecteur | Pas de messages d'interface (`packages/i18n/messages/<code>`), ou liste encore en mémoire | `LANGUAGES_REVALIDATE_SECONDS` (attendre) ou revalider la balise `languages` |
| GA chargé sans consentement | Script inclus en dur | Chargement conditionnel par le gestionnaire de consentement (test E15) |

### 4.4 Back office (React)
| Symptôme | Cause probable | Remède |
|---|---|---|
| Page blanche après déploiement | Ancien `index.html` en cache pointant vers des *chunks* disparus | `Cache-Control: no-cache` sur `index.html` ; gestion de l'erreur `ChunkLoadError` → rechargement unique |
| Graphique Chart.js qui déborde / ne se redimensionne pas | Conteneur sans taille définie ; `maintainAspectRatio` | Conteneur à hauteur fixe + `responsive: true, maintainAspectRatio: false` ; `ResizeObserver` si masqué dans un onglet |
| `Canvas is already in use` | Graphique non détruit au démontage | `chart.destroy()` dans le nettoyage de l'effet |
| Données obsolètes après une écriture | Clés de requête non invalidées | `queryClient.invalidateQueries({ queryKey: [resource] })` après mutation |
| Menu montre un module interdit | Permissions non rechargées | Recharger `GET /auth/me` à chaque (re)connexion et sur `401/403` |
| Défilement horizontal en mobile | Tableau non converti en cartes | Voir composant *ResponsiveTable* de [DESIGN.md](./DESIGN.md) |
| Carte (lieux) : repère mal placé | Inversion lat/lng ou projection | Ordre `[lat, lng]` partout dans l'API ; conversion unique dans `features/places/geo` (testée) |

### 4.4c Tableau de bord et mesure d'audience
| Symptôme | Cause probable | Remède |
|---|---|---|
| Tout à zéro, « Google Analytics n'est pas configuré » | `GA4_PROPERTY_ID` / `GA4_SERVICE_ACCOUNT_JSON_B64` vides | Les renseigner (les deux ensemble) puis lancer `npm run analytics:sync -w apps/api` ou le bouton **Synchroniser** |
| Synchronisation en échec `GA4_AUTH` | Compte de service refusé : propriété non partagée avec son adresse (rôle Lecteur), API « Google Analytics Data » non activée, clé mal copiée | Ajouter l'adresse du compte de service à la propriété GA4 ; activer l'API ; régénérer la clé et la ré-encoder en base64 |
| `GA4_BAD_RESPONSE` ou 400 sur les clics | Le paramètre `button_name` n'est pas déclaré comme dimension personnalisée dans GA4 | GA4 → Administration → Définitions personnalisées → créer la dimension « événement » `button_name` (nom égal à `ANALYTICS_BUTTON_PARAM`) ; les clics n'apparaissent qu'après sa création |
| `GA4_QUOTA` | Trop de synchronisations | Attendre ; la nuit suffit (une par jour) |
| Le bouton « Synchroniser » répond « moins d'une heure » | Dernière réussite récente : GA4 n'est pas rappelé pendant `ANALYTICS_CACHE_SECONDS` | Normal ; la commande nocturne n'est jamais freinée |
| Chiffres en retard sur GA4 | Cache d'une heure et GA4 corrige ses chiffres pendant ~2 jours | La fenêtre relue est de `ANALYTICS_SYNC_WINDOW_DAYS` jours ; relancer la synchronisation |
| Bandeau de consentement absent | `NEXT_PUBLIC_GA4_MEASUREMENT_ID` vide (aucune mesure, aucun bandeau) | Renseigner l'identifiant `G-…` et reconstruire la landing (variable publique figée au build) |
| Violation CSP vers `googletagmanager.com` | Landing construite sans identifiant : les hôtes de Google ne sont pas ouverts | Même remède ; ne jamais élargir la CSP à la main |
| Le navigateur bloque l'API depuis un autre port en développement | Origine absente de `CORS_ORIGINS` | L'ajouter (exacte, sans barre finale) ; en production le CORS est fermé (admin de même origine) |

Nocturne : `15 2 * * * cd /srv/fjkm && npm run analytics:sync -w apps/api` (cron de l'hôte ; le planificateur interne arrive en P5.5).

### 4.4b Langues et traductions
| Symptôme | Cause probable | Remède |
|---|---|---|
| Le texte affiche une clé brute (`landing.hero.title`) | Clé absente dans la langue (ou dans le dossier de messages non chargé) | `npm run i18n:check` ; ajouter la clé dans **toutes** les langues ; vérifier le chargement du bon espace de noms (`common`/`landing`/`admin`) |
| `i18n:check` échoue sur la syntaxe | Accolade ICU non fermée, `plural` sans `other`, variable renommée dans une seule langue | Corriger le message ; les variables doivent être identiques dans toutes les langues |
| Une fiche en `/fr/…` s'affiche en malgache | **Repli normal** : pas de traduction **approuvée**, langue non publique, ou source non publiée | Back office : onglet de la langue → état ? `GET /public/<ressource>/<slug>?lang=fr` → `locale`/`fallback` ; approuver la traduction ; voir §6.5 |
| La traduction approuvée n'apparaît pas | Revalidation non déclenchée **pour cette langue** (balise `persons:fr`) ; ou traduction `is_outdated` avec `TRANSLATION_SERVE_OUTDATED=false` | Journal API `revalidate` : la balise contient-elle la langue ? Revérifier la traduction (« Périmée » ⇒ la relire et la ré-approuver) ; purge manuelle de la balise |
| Traduction « Périmée » alors que rien n'a changé | La source a été modifiée (même une correction d'espace ou de casse) ⇒ empreinte différente | Comparer l'avant/après dans l'éditeur ; si cosmétique, « Revérifier » ré-approuve sans nouvelle saisie |
| Un traducteur ne peut pas approuver | **Normal** : l'approbation exige `publish` | Demander à un éditeur ou un administrateur |
| `422 TRANSLATION_INCOMPLETE` à l'approbation | Un champ requis de la source n'est pas traduit (champ vide, élément de tableau manquant) | Le message liste les champs ; compléter ou, si le champ source est vide, vérifier la source |
| `422 UI_LOCALE_UNAVAILABLE` | Langue rendue publique ou choisie pour l'interface sans fichier de messages | Ajouter `packages/i18n/messages/<code>/` (et le déclarer dans `UI_LOCALES`), `npm run i18n:check`, redéployer |
| `404 LOCALE_NOT_ENABLED` sur `?lang=xx` | Langue inconnue ou **non publique** | Table `languages` : `public_enabled` ? Le sélecteur ne liste que les langues publiques |
| Bouton « Suggérer » absent | `TRANSLATION_PROVIDER=none`, ou l'utilisateur n'a pas `translate` | `GET /translations/provider` ; vérifier le rôle |
| `503 TRANSLATION_PROVIDER_UNAVAILABLE` | Fournisseur en panne, délai dépassé (`TRANSLATION_TIMEOUT_MS`), clé invalide, hôte non autorisé | Journal `lib/translation-provider` (jamais la clé) ; tester avec `curl` depuis le serveur ; la saisie manuelle reste possible |
| `429 TRANSLATION_QUOTA_EXCEEDED` | Plafond quotidien de caractères atteint | Attendre minuit (fuseau configuré) ou relever `TRANSLATION_DAILY_CHAR_LIMIT` (décision, coût) |
| Suggestion avec avertissements (terme du glossaire altéré, nombre modifié, trop long) | Le fournisseur a déformé le texte | **Ne pas approuver telle quelle** ; corriger à la main ; enrichir le glossaire ; si fréquent, remettre en cause le fournisseur (pilote, [TESTING.md](./TESTING.md#9b-pilote-de-qualité-de-la-traduction-évaluation-hors-ci)) |
| Google indexe la mauvaise langue / pages en double | `hreflang` incomplet, canonique erroné, pages en repli sans `noindex` | Vérifier `<link rel="alternate" hreflang>` (réciproques, `x-default`), canonique, `noindex` sur les replis, `sitemap.xml` |
| `/` redirige toujours vers la même langue | Cookie de langue persistant ou `Accept-Language` non lu | Supprimer le cookie (`NEXT_PUBLIC_LOCALE_COOKIE_NAME`) ; vérifier `NEXT_PUBLIC_LOCALE_DETECTION` ; test E17 |
| Mauvaise date / nombre dans une langue | Formatage manuel au lieu d'`Intl` | Utiliser `lib/format` ; fuseau `DISPLAY_TIMEZONE` |
| Texte tronqué ou débordant en français | Largeur fixe sur un libellé | Pseudo-localisation (×1,4) pour le reproduire ; supprimer la largeur fixe ([DESIGN.md](./DESIGN.md#211-langues--mise-en-page-logique-longueur-du-texte-et-direction)) |
| Caractère « □ » ou accents cassés | Police sans le glyphe, ou chaîne mal encodée | Vérifier le sous-ensemble de police (latin étendu) ; base en `utf8mb4` ; en-tête `Content-Type: …; charset=utf-8` |
| Ajout d'une langue : rien ne change sur la landing | Pas d'approbation, `public_enabled = 0`, cache de la liste des langues | Rendre la langue publique ; `LANGUAGES_REVALIDATE_SECONDS` (attendre ou revalider) |

### 4.5 Outillage / chaîne de build
| Symptôme | Remède |
|---|---|
| Incompatibilité avec **TypeScript 7** (plugin ESLint, Drizzle Kit, Vitest, `tsx`) — **repli actif : 6.0.3** (`typescript-eslint@8.74.0` exige `typescript <6.1.0`, vérifié le 3/12/2026) | Repli **TypeScript 6.0.x** : épingler `typescript` dans le `package.json` racine (`overrides`), relancer `npm ci`. Documenté comme risque dans [ARCHITECTURE.md](./ARCHITECTURE.md) |
| Image `mysql:9.7` introuvable | Repli `mysql:8.4` (LTS) en changeant `MYSQL_IMAGE_TAG` (`infra/.env`) ; vérifier les tests d'intégrité (collations, `CHECK`) |
| `drizzle-kit check` signale une dérive | Soit générer une migration (`npm run db:generate`), soit annuler la modification manuelle de la base ; **jamais** éditer une migration déjà appliquée |
| Node ≠ 26 | `nvm use` (fichier `.nvmrc`) ; le script `preinstall` vérifie `engines` |
| `npm ci` échoue (lockfile) | Ne pas mélanger npm/yarn/pnpm ; supprimer `node_modules`, relancer `npm ci` |
| `ESLint: no-restricted-syntax (process.env)` | Importer la valeur depuis `config/` ; ne pas ajouter d'exception |

---

## 5. Fuseaux horaires et dates

- Base et API : **UTC** (`DATETIME(3)`). Réponses : ISO 8601 avec `Z`.
- Affichage : `Indian/Antananarivo` (UTC+3, sans heure d'été) via `Intl.DateTimeFormat` ; le fuseau vient de la configuration (`DISPLAY_TIMEZONE`).
- Piège classique : « mois courant » du tableau de bord calculé en UTC → les connexions de 00:30 heure locale tombent dans le mois précédent. Les bornes de mois se calculent **en fuseau local** puis se convertissent en UTC (`lib/time`, testé).
- Tâches planifiées : `croner` avec fuseau explicite ; la synchronisation GA4 nocturne cible l'heure locale configurée.

---

## 6. Scénarios d'exploitation (runbooks courts)

### 6.1 « Le site public ne répond pas »
1. `GET /api/v1/health/live` puis `/health/ready` (de l'extérieur et depuis le serveur).
2. Reverse proxy : `docker compose ps`, journaux du proxy (502/504 ?).
3. `ready` en 503 ⇒ base : `docker compose ps mysql`, espace disque, connexions saturées (`SHOW PROCESSLIST`).
4. Landing seule en panne : relancer `web` ; l'API et le back office doivent rester utilisables.
5. Ouvrir/mettre à jour l'incident dans **Fanaraha-maso ny tranonkala** ; journaliser la cause.

### 6.2 « Personne ne peut se connecter »
1. Voir la dernière heure de `connection_logs` (`failure_reason`).
2. Beaucoup de `lockout` ⇒ attaque par force brute : vérifier l'IP, le limiteur, éventuellement bloquer en amont.
3. `AUTH_TOKEN_*` partout ⇒ secret JWT modifié ou horloge dérivée : comparer `JWT_SECRETS` entre instances ; NTP.
4. Erreurs base ⇒ voir 6.1.
5. En dernier recours (perte du dernier administrateur) : `npm run user:create-admin -w apps/api` sur le serveur (nécessite l'accès shell ; événement audité).

### 6.3 « L'API est lente »
1. Panneau latence du monitoring + `http_request_duration_seconds` : quelle route ?
2. Journal des requêtes lentes MySQL ; `EXPLAIN` de la requête ; index manquant ?
3. Table volumineuse non purgée ? Vérifier `job_runs` de `purge` ([DATABASE.md](./DATABASE.md#6-rétention-tâche-purge)).
4. Pool de connexions saturé (`db_pool_in_use`) ⇒ requête qui ne libère pas la connexion (transaction ouverte).
5. Service externe (GA4/SMTP) bloquant ⇒ doit être asynchrone avec délai d'attente (`REQUEST_TIMEOUT_MS` et délais dédiés).

### 6.4 « Un contenu publié n'apparaît pas sur la landing »
(Pour une **traduction**, voir 6.5.)
1. Statut `published` et non supprimé dans le back office ?
2. `GET /api/v1/public/<ressource>` : l'élément est-il présent ?
3. Si oui : problème de cache côté Next (voir §4.3). Si non : filtre de publication/tri.

### 6.5 « Une traduction n'apparaît pas sur la landing »
1. Back office, onglet de la langue : l'état est-il **Approuvé** (et non Brouillon, Machine, Périmée) ?
2. La langue est-elle **publique** (`languages.public_enabled`) et le contenu source **publié** ?
3. `GET /api/v1/public/<ressource>/<slug>?lang=<code>` : `locale` et `fallback` ? `fallback: true` ⇒ une des conditions ci-dessus manque.
4. Si l'API renvoie la bonne langue mais pas la page : cache Next — la balise de revalidation **avec la langue** (`<type>:<code>`) a-t-elle été appelée ? (journal `revalidate`).
5. Vérifier `TRANSLATION_SERVE_OUTDATED` si la traduction est « Périmée ».

### 6.6 « La traduction automatique est mauvaise ou indisponible »
1. `GET /translations/provider` : fournisseur actif, quota restant, dernière erreur.
2. Panne : la saisie manuelle fonctionne toujours (rien n'en dépend) ; informer les traducteurs, ne rien publier à la hâte.
3. Qualité en baisse : désactiver (`TRANSLATION_PROVIDER=none` puis redémarrer), enrichir le glossaire, refaire une mesure sur 30 passages ([TESTING.md](./TESTING.md#9b-pilote-de-qualité-de-la-traduction-évaluation-hors-ci)).
4. Soupçon de fuite de la clé : la révoquer chez le fournisseur, générer une nouvelle clé (`TRANSLATION_API_KEY`), redéployer ; vérifier les journaux.

### 6.7 Restauration
Procédure et test : [SETUP.md](./SETUP.md) (sauvegardes) et [TESTING.md](./TESTING.md#64-tests-de-restauration).

---

## 7. Check-list avant de demander de l'aide

- [ ] `requestId` ou heure précise (avec fuseau) de l'incident
- [ ] Environnement (`APP_ENV`), version déployée (hash du commit)
- [ ] Pour un problème de langue : le code de langue, l'URL exacte, l'état de la traduction, `locale`/`fallback` de la réponse
- [ ] Extrait de journal **sans secret** (vérifier le masquage)
- [ ] Étapes de reproduction minimales
- [ ] Ce qui a été essayé

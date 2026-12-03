# API — REST `/api/v1`

Documents liés : [ARCHITECTURE.md](./ARCHITECTURE.md) · [DATABASE.md](./DATABASE.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [TESTING.md](./TESTING.md)

> **Source de vérité** : les schémas Zod de `packages/contracts`. L'OpenAPI 3.1 est **générée** (`GET /api/v1/openapi.json`) ; en cas de divergence avec ce document, le code gagne et ce document est corrigé.
> Les chemins ci-dessous sont relatifs à la base `API_BASE_PATH` (= `/api/v1`, configurable) ; le préfixe de version n'est **jamais** écrit en dur dans le code des fronts : il vient de `VITE_API_BASE_PATH` / `API_INTERNAL_URL`.

---

## 1. Conventions

| Sujet | Règle |
|---|---|
| Base | `https://<domaine>/api/v1` (admin : même origine via proxy ; landing : `API_INTERNAL_URL` serveur → serveur) |
| Format | JSON UTF-8, `Content-Type: application/json` (sinon `415`). Exception : `multipart/form-data` pour `/media`. |
| Casse | champs JSON en `camelCase`, énumérations en `snake_case` ou `kebab-case` selon le domaine |
| Identifiants | ULID (chaîne de 26 caractères) ; les ressources publiques ont aussi un `slug` |
| Dates | ISO 8601 UTC avec millisecondes : `2026-12-03T06:42:41.000Z` |
| Auth | cookies `httpOnly` (jamais d'en-tête `Authorization` dans les fronts) ; détail dans [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) |
| CSRF | toute requête `POST/PUT/PATCH/DELETE` authentifiée envoie `X-CSRF-Token` (obtenu à la connexion / `GET /auth/me`) et un en-tête `Origin` autorisé |
| Corrélation | `X-Request-Id` accepté en entrée, **toujours** renvoyé ; repris dans les erreurs et les logs |
| Pagination | `?page=1&pageSize=20` (max `100`) → `meta` : `{ page, pageSize, total, totalPages }` |
| Tri | `?sort=-updatedAt,name` (préfixe `-` = décroissant ; champs autorisés listés par ressource) |
| Recherche / filtres | `?q=texte` (insensible à la casse et aux accents), `?status=draft\|published`, `?filter[group]=<id>` |
| Concurrence | chaque ressource éditable renvoie `ETag: "<version>"` ; `PATCH/PUT/DELETE` exigent `If-Match` (sinon `428`, version périmée → `412`) |
| Suppression | logique (`deleted_at`) ; `POST /…/{id}/restore` pendant `SOFT_DELETE_PURGE_DAYS` |
| Cache | public : `Cache-Control: public, max-age=60, stale-while-revalidate=300` + `ETag` ; privé : `no-store` |
| Limites | corps JSON ≤ `BODY_LIMIT_BYTES` ; téléversements ≤ `UPLOAD_MAX_BYTES` |
| Versionnage | ajouts rétro-compatibles dans `v1` ; rupture ⇒ `/api/v2` + en-têtes `Deprecation` et `Sunset` sur `v1` pendant ≥ 6 mois |

### 1.1 Enveloppe de succès

```jsonc
// objet
{ "data": { "id": "01JEXAMPLEXXXXXXXXXXXXXXXX", "name": "RAKOTOMANGA I" } }
// liste
{ "data": [ … ], "meta": { "page": 1, "pageSize": 20, "total": 26, "totalPages": 2 } }
```
`204 No Content` pour les suppressions et déconnexions.

### 1.2 Erreurs — RFC 9457 (`application/problem+json`)

```json
{
  "type": "https://<domaine>/problems/validation-error",
  "title": "Les données envoyées sont invalides.",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "detail": "2 champs sont invalides.",
  "requestId": "01JEXAMPLEREQUESTIDXXXXXX",
  "errors": [
    { "field": "name", "code": "required", "message": "Tsy maintsy fenoina ity saha ity." },
    { "field": "note", "code": "too_long", "message": "Ela loatra (max 300)." }
  ]
}
```
Les messages affichés à l'utilisateur sont **traduits côté front** à partir de `code` (le serveur ne renvoie pas de texte d'interface comme seule information).

| HTTP | `code` | Signification |
|---|---|---|
| 400 | `BAD_REQUEST` | Requête mal formée (JSON invalide) |
| 401 | `AUTH_REQUIRED` | Pas de session valide |
| 401 | `AUTH_INVALID_CREDENTIALS` | E-mail inconnu **ou** mot de passe faux (message identique) |
| 401 | `AUTH_TOKEN_EXPIRED` | Jeton d'accès expiré → le client tente `/auth/refresh` |
| 401 | `AUTH_SESSION_REVOKED` | Session révoquée (déconnexion dans un autre onglet/appareil, désactivation) → le client **ne** réessaie **pas**, retour à la connexion |
| 401 | `AUTH_REFRESH_REUSED` | Jeton de refresh rejoué : toute la famille de sessions est révoquée |
| 403 | `FORBIDDEN` | Authentifié mais permission manquante (`details.required: "olona:edit"`) |
| 403 | `AUTH_ACCOUNT_DISABLED` | Compte « Najanona » (révélé seulement après un mot de passe correct) |
| 403 | `AUTH_CSRF_INVALID` | Jeton CSRF absent/incorrect ou `Origin` refusé |
| 404 | `NOT_FOUND` | Ressource absente (ou non publiée côté public) |
| 409 | `CONFLICT_UNIQUE` | Doublon (e-mail, slug, numéro de jobily…) |
| 409 | `LAST_ADMIN_PROTECTED` | Opération qui supprimerait le dernier administrateur actif |
| 409 | `SELF_DELETE_FORBIDDEN` | Suppression de son propre compte |
| 409 | `ROLE_IN_USE` / `ROLE_LOCKED` | Rôle utilisé par des utilisateurs / rôle verrouillé |
| 412 | `CONFLICT_VERSION` | `If-Match` périmé : l'élément a changé |
| 413 | `PAYLOAD_TOO_LARGE` | Corps ou fichier trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Type de contenu/fichier non autorisé |
| 422 | `VALIDATION_ERROR` | Données invalides (liste `errors[]`) |
| 423 | `AUTH_ACCOUNT_LOCKED` | Compte verrouillé temporairement (`retryAfterSeconds`, en-tête `Retry-After`) |
| 428 | `PRECONDITION_REQUIRED` | `If-Match` manquant |
| 429 | `RATE_LIMITED` | Trop de requêtes (`Retry-After`) |
| 500 | `INTERNAL_ERROR` | Erreur serveur (détail jamais exposé ; voir `requestId`) |
| 503 | `NOT_READY` | Base indisponible (`/health/ready`) |

### 1.3 Limites de débit (valeurs par défaut, configurables)

| Groupe | Limite | Variables |
|---|---|---|
| `/auth/login`, `/auth/password/*` | 10 req / 15 min / IP | `RATE_LIMIT_AUTH_*` |
| Reste de l'API privée | 300 req / min / session | `RATE_LIMIT_PRIVATE_*` |
| `/public/*` | 120 req / min / IP | `RATE_LIMIT_PUBLIC_*` |
| `/media` (écriture) | 30 req / min / utilisateur | `RATE_LIMIT_UPLOAD_*` |
| `/analytics/sync`, `/monitoring/checks/*/run` | 6 req / heure / utilisateur | `RATE_LIMIT_ACTIONS_*` |

En-têtes : `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.

---

## 2. Permissions (RBAC)

Chaque route privée déclare `module:action` ; l'API vérifie la permission **à chaque requête** (jamais seulement l'interface). Modules et actions viennent de `packages/contracts` (voir la matrice dans [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md#6-autorisation-rbac)).

| Ressource REST | Module | Lecture | Création | Modification | Suppression | Publication |
|---|---|---|---|---|---|---|
| `/persons`, `/groups` | `olona` | view | create | edit | delete | publish |
| `/pastors` | `mpitandrina` | view | create | edit | delete | publish |
| `/timelines/town-church/entries` | `fiainana` | view | create | edit | delete | publish |
| `/timelines/building/entries` | `fiangonana` | view | create | edit | delete | publish |
| `/departments` | `sampana` | view | create | edit | delete | publish |
| `/jubilees` | `jobily` | view | create | edit | delete | publish |
| `/places` | `toerana` | view | **edit** ¹ | edit | **edit** ¹ | publish |
| `/media` | module du propriétaire | view | edit | edit | edit | — |
| `/users`, `/roles`, `/permissions` | `mpampiasa` | view | create | edit | delete | — |
| `/logs/*`, `/audit` | `logs` | view | — | edit ² | — | — |
| `/monitoring/*` | `monitor` | view | — | edit | — | — |
| `/analytics/*` | `dashboard` | view | — | — | — | — |

¹ La matrice du prototype ne propose pas `create`/`delete` pour `toerana` : ajouter ou retirer un lieu exige `edit`. ² Marquer une erreur comme résolue exige `logs:edit` (action à ajouter au catalogue si l'équipe le souhaite ; sinon réservé à `admin`). Restaurer un élément supprimé exige `delete` sur le module.

---

## 3. Authentification

| Méthode & chemin | Auth | Description |
|---|---|---|
| `POST /auth/login` | — | `{ email, password, remember }` → pose les cookies, renvoie `{ user, permissions, csrfToken, session }` |
| `POST /auth/refresh` | cookie refresh | Rotation du jeton de refresh + nouveau jeton d'accès ; renvoie un nouveau `csrfToken` |
| `POST /auth/logout` | session + CSRF | Révoque la session, efface les cookies → `204` |
| `POST /auth/logout-all` | session + CSRF | Révoque **toutes** les sessions de l'utilisateur → `204` |
| `GET /auth/me` | session | Utilisateur, rôle, permissions, `csrfToken` frais, dates d'expiration |
| `GET /auth/sessions` | session | Sessions actives (appareil, IP, dernière activité) |
| `DELETE /auth/sessions/{id}` | session + CSRF | Révoque une session précise |
| `POST /auth/password/forgot` | — | `{ email }` → toujours `202` (pas d'énumération de comptes) |
| `POST /auth/password/reset` | jeton e-mail | `{ token, password }` → révoque toutes les sessions |
| `POST /auth/password/change` | session + CSRF | `{ currentPassword, newPassword }` |
| `POST /auth/invitations/accept` | jeton e-mail | `{ token, password }` active le compte invité |

**Exemple — connexion**
```http
POST /api/v1/auth/login
Content-Type: application/json
Origin: https://admin.<domaine>

{ "email": "rasoa@<domaine>", "password": "••••••••••••", "remember": true }
```
```http
HTTP/1.1 200 OK
Set-Cookie: __Host-fjkm_at=<JWT>; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600
Set-Cookie: __Secure-fjkm_rt=<opaque>; Path=/api/v1/auth; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000
Cache-Control: no-store
X-Request-Id: 01JEXAMPLEREQUESTIDXXXXXX

{ "data": {
    "user": { "id": "…", "name": "Rasoa Hanitra", "email": "rasoa@<domaine>", "role": { "id": "…", "key": "editor", "name": "Mpanova" } },
    "permissions": { "olona": { "view": true, "create": true, "edit": true, "delete": false, "publish": true }, "…": {} },
    "csrfToken": "<jeton lié à la session>",
    "session": { "id": "…", "expiresAt": "2026-12-03T07:12:41.000Z", "absoluteExpiresAt": "2027-01-02T06:42:41.000Z" } } }
```
Aucun jeton n'est présent dans le corps : seul `csrfToken` (inutilisable sans les cookies) est lisible par JavaScript et reste **en mémoire**.

Échecs : `401 AUTH_INVALID_CREDENTIALS`, `403 AUTH_ACCOUNT_DISABLED`, `423 AUTH_ACCOUNT_LOCKED` (`retryAfterSeconds`), `429 RATE_LIMITED`.

---

## 4. Utilisateurs, rôles, permissions (`mpampiasa`)

| Méthode & chemin | Permission | Description |
|---|---|---|
| `GET /users` | view | Liste (`q`, `filter[role]`, `status=active\|disabled`, pagination) |
| `POST /users` | create | `{ name, email, roleId }` → crée et **envoie l'invitation** par e-mail |
| `GET /users/{id}` | view | Détail |
| `PATCH /users/{id}` | edit | `{ name?, email?, roleId?, status? }` — soumis aux gardes (dernier admin) |
| `DELETE /users/{id}` | delete | Suppression logique ; refuse son propre compte et le dernier admin |
| `POST /users/{id}/restore` | delete | Annule la suppression |
| `POST /users/{id}/invitation` | edit | Renvoie l'invitation |
| `POST /users/{id}/revoke-sessions` | edit | Déconnecte l'utilisateur partout |
| `GET /roles` | view | Rôles avec nombre d'utilisateurs |
| `POST /roles` | create | `{ name, description?, copyFromRoleId? }` |
| `PATCH /roles/{id}` | edit | `{ name?, description? }` (refusé si verrouillé) |
| `PUT /roles/{id}/permissions` | edit | `{ permissions: { "<module>": { "<action>": true } } }` — normalisé côté serveur (dépendance `view`) ; révoque les caches de droits |
| `DELETE /roles/{id}` | delete | `409 ROLE_IN_USE` ou `ROLE_LOCKED` selon le cas |
| `GET /permissions/catalog` | view | Modules (id, libellé, actions possibles) |

Champs et limites : `name` ≤ 80 (requis) · `email` ≤ 120, format valide, **unique** · `roleId` requis.

---

## 5. Contenu (CRUD)

Toutes ces ressources partagent le même schéma de routes, illustré avec `persons` :

| Méthode & chemin | Permission | Description |
|---|---|---|
| `GET /persons` | view | Liste filtrable : `q`, `status`, `filter[group]`, `sort`, pagination |
| `POST /persons` | create | Crée en `draft` par défaut |
| `GET /persons/{id}` | view | Détail + `photos[]` + `ETag` |
| `PATCH /persons/{id}` | edit | Mise à jour partielle (`If-Match`) |
| `DELETE /persons/{id}` | delete | Suppression logique (`If-Match`) → `204` |
| `POST /persons/{id}/restore` | delete | Restauration |
| `POST /persons/{id}/publish` | publish | `draft → published` ; déclenche la revalidation du site |
| `POST /persons/{id}/unpublish` | publish | `published → draft` ; déclenche la revalidation |

### 5.1 Ressources et champs

| Ressource | Champs (limites) | Tri autorisé |
|---|---|---|
| `persons` | `name` (≤80, requis), `roleLabel` (≤120), `groupId` (requis), `yearsLabel` (≤40), `note` (≤300) | `name`, `updatedAt` |
| `groups` | `slug`, `title` (≤160), `sortOrder` | `sortOrder` |
| `pastors` | `name` (≤80, requis), `yearsLabel` (≤40), `isCurrent` (un seul publié) | `startYear`, `name` |
| `timelines/{key}/entries` | `label` (≤30, requis), `categoryId` (requis pour `town-church`, étape optionnelle pour `building`), `text` (≤300, requis), `personIds[]`, `facts[]` | `sortYear`, `updatedAt` |
| `departments` | `code` (≤40, requis), `name` (≤80), `foundedYear` (1800–2100), `foundedText` (≤120), `info` (≤300), `verses[{text ≤300, ref ≤40}]`, `blocks[]` | `foundedYear`, `code` |
| `jubilees` | `n` (1–999, requis, unique), `title` (≤80, requis), `whenLabel` (≤20), `leadText` (≤300), `facts[]` (≤600 car. au total) | `n` |
| `places` | `name` (≤120, requis), `type` (`church\|parking\|meeting\|other`), `address`, `lat` [-90,90], `lng` [-180,180], `hours`, `notes`, `isMain`, `coordinatesConfirmed` | `name` |

`timelines/{key}` : `key ∈ { town-church, building }` ; `GET /timelines` liste les deux frises avec leurs catégories (`GET /timelines/{key}/categories`).

**Exemple — créer une personne**
```http
POST /api/v1/persons
X-CSRF-Token: <csrfToken>
Content-Type: application/json

{ "name": "RAKOTOMANGA I", "roleLabel": "Dadabe · maritrano", "groupId": "01J…", "yearsLabel": "1886 – 1964", "note": "Taona 1920 : …" }
```
```json
{ "data": { "id": "01J…", "slug": "rakotomanga-i-1886-1964", "name": "RAKOTOMANGA I", "status": "draft", "version": 1,
            "photos": [], "createdAt": "…", "updatedAt": "…", "createdBy": { "id": "…", "name": "Rasoa Hanitra" } } }
```

### 5.2 Médias

| Méthode & chemin | Permission | Description |
|---|---|---|
| `POST /media` | edit (module propriétaire) | `multipart/form-data` : `file`, `ownerType`, `ownerId`, `alt?`, `caption?` → `201` |
| `PATCH /media/{id}` | edit | `{ alt?, caption? }` |
| `PUT /media/order` | edit | `{ ownerType, ownerId, mediaIds: [...] }` |
| `DELETE /media/{id}` | edit | Supprime le fichier et ses variantes |

Réponse : `{ id, url, variants: [{ width, url }], width, height, alt, caption, sortOrder }`. Contrôles : types `image/jpeg|png|webp` (par signature), taille ≤ `UPLOAD_MAX_BYTES`, ré-encodage, suppression des métadonnées EXIF.

---

## 6. Tableau de bord (`dashboard:view`)

| Chemin | Paramètres | Réponse |
|---|---|---|
| `GET /analytics/overview` | `month=YYYY-MM` | `visitors {value, prev, series[6]}`, `actions {value, prev, perVisitor, series[6], top[]}`, `incidents {value, prev, series[6]}` |
| `GET /analytics/countries` | `month` | `[{ code, name, visits }]` (+ `Hafa`) |
| `GET /analytics/pages-heatmap` | `month` | `[{ pageId, name, days[7] }]` (lundi→dimanche ou dimanche→samedi selon `config`) |
| `GET /analytics/monthly` | `years=2024,2025,2026` | `{ years[], values: { "2026": [12 mois] } }` |
| `GET /analytics/buttons` | `month` | `[{ id, label, clicks }]` |
| `GET /analytics/status` | — | dernière synchronisation (`syncedAt`, `status`) |
| `POST /analytics/sync` | admin | `202` — lance la synchronisation GA4 (limitée) |

Les chiffres viennent de `analytics_metrics` (MySQL) ; la synchronisation GA4 est décrite dans [ARCHITECTURE.md](./ARCHITECTURE.md) (ADR-008).

---

## 7. Logs et audit (`logs`)

| Chemin | Description |
|---|---|
| `GET /logs/connections` | Filtres : `range=1\|7\|30\|0` (jours, 0 = tout), `event=login\|failed\|logout\|locked`, `q` (e-mail, IP, ville), pagination |
| `GET /logs/errors` | Filtres : `level`, `status=open\|resolved`, `source`, `q`, `range`, pagination ; chaque ligne porte `occurrences`, `stack` |
| `PATCH /logs/errors/{id}` | `{ resolved: true }` |
| `GET /logs/connections/export`, `GET /logs/errors/export` | CSV (`text/csv`), mêmes filtres, plafonné à `EXPORT_MAX_ROWS` |
| `GET /audit` | Filtres : `entity`, `entityId`, `userId`, `range` |

---

## 8. Supervision (`monitor`)

| Chemin | Permission | Description |
|---|---|---|
| `GET /monitoring/summary` | view | État global (`ok\|degraded\|down`), disponibilité 30 j, temps moyen, p95, jours de SSL restants |
| `GET /monitoring/response-times` | view | `range=24h\|7d\|30d` → points `{ ts, ms }` + seuil de lenteur |
| `GET /monitoring/days` | view | 30 jours `{ date, status, downMinutes, avgMs }` (bande d'état) |
| `GET /monitoring/checks` | view | Cibles et dernier résultat |
| `POST /monitoring/checks/{key}/run` | edit | Exécute une vérification immédiatement (limité) |
| `GET /monitoring/incidents` | view | Incidents (`range`, `status`) |
| `GET /monitoring/settings` | view | `{ thresholds: { slowMs, uptimeMin, sslDays }, alerts: { emails[], enabled } }` |
| `PUT /monitoring/settings` | edit | Mise à jour validée (`slowMs` 100–10 000, `uptimeMin` 90–100, `sslDays` 1–90, e-mails valides) |

---

## 9. API publique (landing) — `/public/*`

Lecture seule, **sans authentification**, ne renvoie que le contenu `published` non supprimé, avec des DTO réduits (jamais d'`updatedBy`, d'e-mails, de statuts internes). Appelée **par le serveur Next.js** (`API_INTERNAL_URL`), mise en cache avec des tags.

| Chemin | Réponse |
|---|---|
| `GET /public/site` | Nom, lieu, jubilé, années, versets (`settings['site.profile']`, lecture seule en v1) |
| `GET /public/timelines` | Frises avec catégories |
| `GET /public/timelines/{key}` | Entrées triées (+ personnes liées) |
| `GET /public/timelines/{key}/entries/{id}` | Détail d'une entrée, photos, précédent/suivant |
| `GET /public/persons` | Olona groupés par `person_groups` |
| `GET /public/persons/{slug}` | Détail d'une personne |
| `GET /public/pastors` | Mpitandrina (pasteur actuel en premier plan) |
| `GET /public/departments`, `GET /public/departments/{slug}` | Sampana |
| `GET /public/jubilees` | Jobily |
| `GET /public/places`, `GET /public/places/main` | Lieux ; lieu principal publié (coordonnées confirmées ou non) |
| `GET /public/sitemap` | Liste `{ path, lastModified }` pour `sitemap.xml` |

**Webhook de revalidation** (API → landing) : `POST {REVALIDATE_URL}` avec `Authorization: Bearer <REVALIDATE_SECRET>` et `{ "tags": ["persons", "timeline:town-church"] }`. Échec = journalisé (les pages se rafraîchissent à l'expiration ISR de toute façon).

---

## 10. Exploitation

| Chemin | Auth | Description |
|---|---|---|
| `GET /health/live` | — | `200` si le processus répond |
| `GET /health/ready` | — | `200` si la base répond, sinon `503` |
| `GET /version` | — | `{ version, commit, builtAt }` |
| `GET /openapi.json` | — | Spécification OpenAPI (désactivable en production : `API_DOCS_ENABLED`) |
| `GET /docs` | — | Interface Swagger UI (même drapeau) |
| `GET /metrics` | jeton / réseau interne | Prometheus, **sur le port `METRICS_PORT`**, jamais exposé par le reverse proxy public |

---

## 11. Qualité du contrat

- Chaque route possède un schéma Zod d'entrée **et** de sortie ; la sortie est validée en test (jamais de champ interne qui fuit).
- Les tests de contrat ([TESTING.md](./TESTING.md)) vérifient : code de statut, forme d'erreur RFC 9457, en-têtes de cache, absence de `set-cookie` sur le public, permission exigée par route (table §2 ↔ code).
- Le client typé des fronts est généré à partir de `contracts` (pas de types écrits à la main).

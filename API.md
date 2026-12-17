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
| Identifiants | Entier positif transporté comme **chaîne** (`"42"`), à traiter comme opaque ; les ressources publiques ont aussi un `slug` |
| Dates | ISO 8601 UTC avec millisecondes : `2026-12-03T06:42:41.000Z` |
| Auth | cookies `httpOnly` (jamais d'en-tête `Authorization` dans les fronts) ; détail dans [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) |
| CSRF | toute requête `POST/PUT/PATCH/DELETE` authentifiée envoie `X-CSRF-Token` (obtenu à la connexion / `GET /auth/me`) et un en-tête `Origin` autorisé |
| Corrélation | `X-Request-Id` accepté en entrée, **toujours** renvoyé ; repris dans les erreurs et les logs |
| Pagination | `?page=1&pageSize=20` (max `100`) → `meta` : `{ page, pageSize, total, totalPages }` |
| Tri | `?sort=-updatedAt,name` (préfixe `-` = décroissant ; champs autorisés listés par ressource) |
| Recherche / filtres | `?q=texte` (insensible à la casse et aux accents), `?status=draft\|published`, `?filter[group]=<id>` |
| Filtres par colonne (routes privées) | Texte « contient » : `filter[name]`, `filter[role]`, `filter[label]`, `filter[text]`, `filter[code]`, `filter[title]`, `filter[when]`, `filter[address]`, `filter[email]`, `filter[account]`, `filter[ip]`, `filter[device]`, `filter[path]`, `filter[message]` selon la liste · Valeur exacte : `filter[n]`, `filter[type]`, `filter[category]`, `filter[severity]`, `filter[check]` · Années : `filter[yearFrom]`, `filter[yearTo]` · Dates : `from`, `to` (`AAAA-MM-JJ`, bornes incluses, fuseau `DISPLAY_TIMEZONE`) pour la dernière connexion, les journaux et les incidents (avec `range=0` pour sortir de la période par défaut) |
| Concurrence | chaque ressource éditable renvoie `ETag: "<version>"` ; `PATCH/PUT/DELETE` exigent `If-Match` (sinon `428`, version périmée → `412`) |
| Suppression | logique (`deleted_at`) ; `POST /…/{id}/restore` pendant `SOFT_DELETE_PURGE_DAYS` |
| Cache | public : `Cache-Control: public, max-age=60, stale-while-revalidate=300` + `ETag` ; privé : `no-store` |
| Limites | corps JSON ≤ `BODY_LIMIT_BYTES` ; téléversements ≤ `UPLOAD_MAX_BYTES` |
| **Langues** | Contenu public : paramètre **`?lang=<code>`** (`mg` par défaut) — une URL par langue, donc cache sans `Vary`. L'API ne lit **pas** `Accept-Language` pour le contenu (c'est la landing qui l'interprète pour rediriger). Back office : le contenu est toujours lu/écrit dans une langue **explicite** (`/translations/…/{locale}`) ; la langue source (`mg`) est portée par les routes de contenu habituelles. `uiLocale` de l'utilisateur ne sert qu'aux e-mails et à l'interface. |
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
    { "field": "name", "code": "required", "message": "This field is required." },
    { "field": "note", "code": "too_long", "message": "Value is too long (max 300)." }
  ]
}
```
Les champs `title`, `detail` et `errors[].message` sont **en anglais** (diagnostic technique, jamais affichés tels quels) ; les messages destinés à l'utilisateur sont **produits côté front** dans sa langue (`mg`, `fr`, `en`, …) à partir de `code` et de `errors[].code` (clés `errors.<code>` des fichiers de langue ; paramètres ICU : `max`, `field`…). Le serveur ne renvoie jamais un texte d'interface comme seule information.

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
| 409 | `CATEGORY_IN_USE` | Catégorie de frise encore utilisée par des événements |
| 409 | `GROUP_IN_USE` | Groupe de personnes encore utilisé par des personnes |
| 412 | `CONFLICT_VERSION` | `If-Match` périmé : l'élément a changé |
| 413 | `PAYLOAD_TOO_LARGE` | Corps ou fichier trop volumineux |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Type de contenu/fichier non autorisé |
| 422 | `VALIDATION_ERROR` | Données invalides (liste `errors[]`) |
| 423 | `AUTH_ACCOUNT_LOCKED` | Compte verrouillé temporairement (`retryAfterSeconds`, en-tête `Retry-After`) |
| 428 | `PRECONDITION_REQUIRED` | `If-Match` manquant |
| 409 | `IDEMPOTENCY_IN_PROGRESS` | La même création (même `Idempotency-Key`) est encore en cours ; réessayer après `Retry-After` |
| 422 | `IDEMPOTENCY_KEY_REUSED` | `Idempotency-Key` déjà utilisée pour une autre requête (autre route, autres paramètres ou autre contenu) |
| 422 | `LOCALE_NOT_ENABLED` | Langue inconnue ou non publique (`/public/*`), ou non traduisible (`translation_enabled = 0`, traductions) |
| 422 | `LOCALE_IS_SOURCE` | Tentative de traduire vers la langue source |
| 422 | `TRANSLATION_INCOMPLETE` | Approbation refusée : champs source non vides sans traduction (`errors[]` = champs manquants) |
| 422 | `TRANSLATION_FIELD_UNKNOWN` | Clé hors du registre des champs traduisibles |
| 422 | `UI_LOCALE_UNAVAILABLE` | Activation publique refusée : pas de fichier d'interface pour cette langue |
| 409 | `LANGUAGE_IN_USE` / `LANGUAGE_IS_SOURCE` | Suppression d'une langue qui a des traductions / désactivation ou suppression de la langue source |
| 409 | `TRANSLATION_PROVIDER_DISABLED` | Suggestion demandée alors que `TRANSLATION_PROVIDER=none` |
| 429 | `TRANSLATION_QUOTA_EXCEEDED` | Plafond quotidien de caractères atteint (`TRANSLATION_DAILY_CHAR_LIMIT`) |
| 429 | `RATE_LIMITED` | Trop de requêtes (`Retry-After`) |
| 503 | `TRANSLATION_PROVIDER_UNAVAILABLE` | Le fournisseur de traduction ne répond pas (la saisie manuelle reste possible) |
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
| `/translations/**/suggest`, `/translations/batch-suggest` | 20 req / min / utilisateur (en plus du plafond quotidien de caractères) | `RATE_LIMIT_TRANSLATE_*`, `TRANSLATION_DAILY_CHAR_LIMIT` |

En-têtes : `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`.

---

### 1.4 Idempotence des créations

Une création (`POST` qui répond `201`) peut être rejouée sans risque de doublon : le client envoie un en-tête **`Idempotency-Key`** (16 à 64 caractères parmi lettres, chiffres, `-` et `_`, par exemple un UUID). Les routes concernées : fiches de contenu (personnes, pasteurs, départements, jubilés, lieux), groupes de personnes, catégories de frise, termes du glossaire, photos, rôles et utilisateurs (invitation).

| Cas | Réponse |
|---|---|
| Pas d'en-tête | La route se comporte comme avant (l'en-tête est **facultatif**). |
| Première requête avec la clé | La création est exécutée ; sa réponse (`201`, corps, `ETag`) est conservée. |
| Même clé, même requête | La **même réponse** est rejouée, avec l'en-tête `Idempotent-Replayed: true` ; rien n'est créé de nouveau (pas de second e-mail d'invitation, pas de second fichier). |
| Même clé, autre requête | `422` `IDEMPOTENCY_KEY_REUSED` : la clé identifie une intention, pas une personne. |
| Même clé pendant que la première s'exécute | `409` `IDEMPOTENCY_IN_PROGRESS` avec `Retry-After`. |
| Clé mal formée | `422` `VALIDATION_ERROR` sur le champ `Idempotency-Key` (jamais ignorée en silence). |

- **Même requête** = même méthode, même route, mêmes paramètres et même contenu (l'ordre des champs n'importe pas ; pour un fichier, son contenu compte).
- La clé est **propre à la personne connectée** : celle d'une autre ne peut être ni devinée ni rejouée. L'accès (session, CSRF, permission) est contrôlé **avant** la clé.
- Seul un **succès** est conservé : une erreur (validation, droits, conflit) libère la clé, et la correction peut être renvoyée avec la même.
- Une création restée « en cours » parce que le processus s'est arrêté bloque la clé `IDEMPOTENCY_LOCK_SECONDS` secondes, puis est reprise (la création est alors exécutée de nouveau).
- Les clés expirent après `IDEMPOTENCY_TTL_HOURS` heures ; la tâche `purge` les supprime.
- **Back office** : le client HTTP choisit une clé pour chaque création et la **conserve tant que le résultat est incertain** (réseau coupé, erreur serveur, création en cours) : un nouvel essai identique rejoue la création déjà faite. Un succès ou un refus clair efface la clé. Les mises à jour restent protégées par `If-Match`.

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
| `/translations/**` (écriture, suggestion) | module de la fiche | view | **translate** ³ | **translate** ³ | **translate** ³ | **publish** ³ (approuver) |
| `/languages`, `/glossary` | `fiteny` | view | edit | edit | edit | — |
| `/users`, `/roles`, `/permissions` | `mpampiasa` | view | create | edit | delete | — |
| `/logs/*`, `/audit` | `logs` | view | — | edit ² | — | — |
| `/monitoring/*` | `monitor` | view | — | edit | — | — |
| `/analytics/*` | `dashboard` | view | — | — | — | — |

¹ La matrice du prototype ne propose pas `create`/`delete` pour `toerana` : ajouter ou retirer un lieu exige `edit`. ² Marquer une erreur comme résolue exige `logs:edit`, accordé par défaut à `admin` seul. Restaurer un élément supprimé exige `delete` sur le module. ³ **Traduire** (créer, modifier, supprimer une traduction, demander une suggestion) exige `translate` sur le module de la fiche ; **approuver** exige `publish` ; **lire** les traductions exige `view`. Un traducteur ne peut ni modifier la source ni approuver. `pastors` n'a aucun champ traduisible, donc pas de `translate` sur `mpitandrina`.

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
| `POST /auth/password/change` | session + CSRF | `{ currentPassword, newPassword }` ; mot de passe actuel faux compté dans le verrou du compte (`423`) |
| `POST /auth/invitations/accept` | jeton e-mail | `{ token, password }` active le compte invité |
| `PATCH /auth/me/preferences` | session + CSRF | `{ uiLocale }` : langue de l'interface et des e-mails (`mg`, `fr`, `en`… parmi les langues d'interface disponibles) |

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
| `GET /permissions/catalog` | view | Modules (id, actions possibles) ; libellés côté interface |

Champs et limites : `name` ≤ 80 (requis) · `email` ≤ 120, format valide, **unique** · `roleId` requis · `uiLocale` (optionnel, parmi les langues d'interface disponibles ; l'invitation est envoyée dans cette langue, sinon la langue par défaut).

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

**Statut de traduction dans les réponses** : chaque ligne de liste et chaque détail d'une ressource traduisible porte `translations: { "fr": "approved", "en": "missing" }` (valeurs `missing | draft | machine | approved`, plus `outdated: true` si périmée) pour les langues où `translation_enabled = 1`. Filtre de liste : `?filter[translation]=fr:missing` (langue : état).

### 5.1 Ressources et champs

| Ressource | Champs (limites) | Tri autorisé |
|---|---|---|
| `persons` | `name` (≤80, requis), `roleLabel` (≤255), `groupId` (requis), `yearsLabel` (≤40), `note` (≤300) | `name`, `updatedAt` |
| `groups` | `slug`, `title` (≤160), `sortOrder` | `sortOrder` |
| `pastors` | `name` (≤80, requis), `yearsLabel` (≤40), `startYear`, `endYear` (1500–2100, fin ≥ début), `isCurrent` (un seul publié : `409` sur `isCurrent`) | `startYear`, `name` |
| `timelines/{key}/entries` | `label` (≤30, requis), `categoryId` (requis pour `town-church`, étape optionnelle pour `building`), `text` (≤2000, requis), `personIds[]` (ordre conservé, personnes existantes), `facts[]` (≤30 paragraphes de ≤1000, ≤4000 au total) ; `sortYear` est déduit du libellé | `sortYear`, `updatedAt` |
| `departments` | `code` (≤40, requis), `name` (≤80), `foundedYear` (1800–2100), `foundedText` (≤120), `info` (≤300), `verses[{text ≤600, ref? ≤40}]`, `blocks[{h, p?, kv?, ul?, after?}]` ; l'identifiant d'URL (`slug`) vient du `code` | `foundedYear`, `code` |
| `jubilees` | `n` (1–999, requis, unique), `title` (≤80, requis), `whenLabel` (≤20), `leadText` (≤300), `facts[]` (≤30 paragraphes de ≤1000, ≤4000 au total) | `n` |
| `places` | `name` (≤120, requis), `type` (`church\|parking\|meeting\|other`), `address`, `lat` [-90,90], `lng` [-180,180], `hours`, `notes`, `isMain`, `coordinatesConfirmed` | `name` |

Limites élevées par rapport aux premières spécifications (texte d'entrée 300 → 2000, versets 300 → 600, faits 600 → 4000, rôle 120 → 255) : le contenu historique existant les dépasse.

**Corbeille et photos** : `?deleted=true` liste les éléments supprimés (réservé au droit `delete` du module, `403` sinon ; restaurables avec `POST …/restore`, purgés après `SOFT_DELETE_PURGE_DAYS` par `npm run content:purge`) ; chaque détail et chaque ligne de liste portent `photos[]` (ordre d'affichage) ; l'identifiant d'URL d'une fiche est fixé à la création. Publier, dépublier, modifier ou supprimer une fiche publiée appelle la revalidation de la landing (`REVALIDATE_URL`) sans jamais retarder ni faire échouer la réponse.

**Référentiels** : `GET /groups` (droit `olona:view`) ; les groupes de personnes se modifient avec le droit `olona:edit` : `POST /groups` (`title` ≤ 160 ; l'adresse lisible `slug` est déduite, rendue unique et ne change plus), `PATCH /groups/{id}` (`title`, `sortOrder`) et `DELETE /groups/{id}` (`409 GROUP_IN_USE` tant qu'une personne y est rattachée, même supprimée ; ses traductions partent avec lui). `GET /timelines` (droit de lire l'une des deux frises ; renvoie `title`, `categoryLabel` et les catégories) et `GET /timelines/{key}/categories`. Le titre et les catégories d'une frise se modifient avec le droit `edit` du module de la frise (`fiainana` ou `fiangonana`) : `PATCH /timelines/{key}` (`title` ≤ 160, `categoryLabel` ≤ 40), `POST /timelines/{key}/categories` (`label` ≤ 80 ; l'adresse lisible `slug` est déduite et rendue unique), `PATCH /timelines/{key}/categories/{id}` (`label`, `sortOrder`) et `DELETE /timelines/{key}/categories/{id}` (`409 CATEGORY_IN_USE` tant qu'un événement l'utilise ; ses traductions sont supprimées avec elle). Chaque écriture est auditée, marque les traductions concernées « périmées » et revalide la frise sur la landing. Les deux frises elles-mêmes ne se créent ni ne se suppriment. Documentation : `GET /openapi.json` hors production si `API_DOCS_ENABLED`.

Ces champs sont ceux de la **langue source (malgache)**. Les champs traduisibles et ceux qui sont communs à toutes les langues sont listés dans [DATABASE.md](./DATABASE.md#33-langues-et-traductions) (registre `TRANSLATABLE_FIELDS`).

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
| `POST /media` | edit (module propriétaire ; pour une entrée de frise, celui de la frise) | `multipart/form-data` : `file`, `ownerType`, `ownerId`, `alt?`, `caption?` → `201`. Refus : `415` (type), `413` (taille), `422` (`file` : `invalid`, `too_large` ; `ownerId` inconnu ou supprimé) |
| `PATCH /media/{id}` | edit | `{ alt?, caption? }` |
| `PUT /media/order` | edit | `{ ownerType, ownerId, mediaIds: [...] }` |
| `DELETE /media/{id}` | edit | Supprime le fichier et ses variantes |
| `GET /public/media/{fichier}` | public | Envoie un fichier rangé par l’API (`<ULID>.webp`, variante `<ULID>-<largeur>.webp`) : cache d’un an, `404` pour tout autre nom |

Réponse : `{ id, url, variants: [{ width, url }], width, height, alt, caption, sortOrder }`. Contrôles : types `image/jpeg|png|webp` (par signature), taille ≤ `UPLOAD_MAX_BYTES`, ré-encodage, suppression des métadonnées EXIF.

### 5.3 Traductions

Une **traduction** = les champs traduisibles d'une fiche dans une langue non source. Même modèle pour toutes les ressources (`entityType` ∈ `person | person_group | timeline | timeline_category | timeline_entry | department | jubilee | place | media`).

| Méthode & chemin | Permission | Description |
|---|---|---|
| `GET /translations/{entityType}/{entityId}` | view | Source (malgache) + une entrée par langue : `{ locale, reviewStatus, origin, isOutdated, fields, mtWarnings, approvedBy, approvedAt, updatedAt }` ; langues absentes = `missing` |
| `PUT /translations/{entityType}/{entityId}/{locale}` | translate | Crée ou remplace `fields` (`If-Match` si existante). État → `draft`, origine → `human` ou `mixed` si on corrige une proposition machine. Refuse `LOCALE_IS_SOURCE`, clés hors registre, valeurs trop longues |
| `POST /translations/{entityType}/{entityId}/{locale}/suggest` | translate | Demande une proposition au fournisseur (`TRANSLATION_PROVIDER`). Corps : `{ fields?: string[], save?: boolean }`. Renvoie `{ fields, warnings[] }` ; avec `save: true`, l'enregistre en état `machine` (**jamais** approuvé). Ignore les champs interdits (versets). Voir ci-dessous |
| `POST /translations/{entityType}/{entityId}/{locale}/approve` | **publish** | `machine\|draft → approved` si complet, sinon `422 TRANSLATION_INCOMPLETE` ; renseigne `approvedBy/At` ; déclenche la revalidation de la landing pour cette langue |
| `POST /translations/{entityType}/{entityId}/{locale}/unapprove` | publish | `approved → draft` ; revalidation |
| `DELETE /translations/{entityType}/{entityId}/{locale}` | translate | Supprime la traduction (la fiche source n'est pas touchée) |
| `GET /translations` | view | File de travail : `locale` (requis), `status=missing\|draft\|machine\|approved`, `outdated=true`, `entityType`, `q`, pagination |
| `GET /translations/coverage` | view | `[{ locale, entityType, total, approved, machine, draft, missing, outdated }]` (fiches **publiées** seulement) |
| `POST /translations/batch-suggest` | translate | `202` — `{ locale, entityType?, limit?: n }` : propose, en arrière-plan, les traductions manquantes des fiches publiées en état `machine` (au plus `TRANSLATION_BATCH_MAX` fiches) ; s'arrête au premier refus du fournisseur ou du plafond quotidien ; relancer reprend aux fiches restantes. Un seul lot à la fois : un lot en cours est renvoyé tel quel. Rend `TranslationBatchStatus` |
| `GET /translations/batch-suggest` | `fiteny:view` | Avancement du dernier lot : `{ running, locale, total, done, skipped, failed, stoppedBecause, startedAt, finishedAt }` (en mémoire du processus API) |

**Précisions (implémentation)** : `GET /translations` et `/translations/coverage` demandent `fiteny:view` ; les routes par fiche vérifient le droit du module de la fiche (`olona`, `sampana`, `jobily`, `toerana`, `fiainana` ou `fiangonana` pour une frise) : `view`, `translate` pour saisir ou supprimer, `publish` pour approuver. `PUT` sans `If-Match` crée ; sur une traduction existante il l'exige (`428`), une version périmée donne `412`. Modifier la source met `isOutdated` à jour dans la même transaction (comparaison d'empreinte des seuls champs du registre) ; approuver ou retirer l'approbation revalide les étiquettes `<tag>` et `<tag>:<langue>`. Les légendes de photos (`media`) ne sont pas encore traitables par ces routes .

**Suggestion (implémentée)** : `TRANSLATION_PROVIDER=google-web` utilise le point d'accès gratuit de Google Traduction (`POST <TRANSLATION_ENDPOINT>/translate_a/single`), **non officiel et sans garantie** : requêtes une à une, espacées de `TRANSLATION_MIN_INTERVAL_MS`, sans proxy ; à un refus (429, 403) plus aucune requête pendant 15 minutes (`503 TRANSLATION_PROVIDER_UNAVAILABLE` + `Retry-After`). Les termes « ne pas traduire » du glossaire sont remplacés par des marqueurs avant l'envoi et rétablis au retour (le fournisseur ne voit jamais le nom propre) ; les versets ne partent jamais (`skipped`) ; seuls les champs textuels et les listes de paragraphes sont proposés (les blocs structurés sont ignorés pour l'instant). Les avertissements sont `GLOSSARY_TERM_ALTERED`, `NUMBERS_CHANGED`, `LENGTH_EXCEEDED` et `EMPTY_RESULT`. `save: true` enregistre à l'état `machine` (jamais public) et ne remplace ni une traduction humaine ni une traduction approuvée (`412`). Le plafond `TRANSLATION_DAILY_CHAR_LIMIT` (jour UTC) se lit dans le journal d'audit (`429 TRANSLATION_QUOTA_EXCEEDED`). `GET /translations/provider` (`fiteny:view`) renvoie `{ provider, enabled, dailyCharLimit, usedToday }`. Pour un volume plus important, prévoir l'API officielle derrière la même interface.

**Exemple — suggestion pour une personne, en français**
```http
POST /api/v1/translations/person/01J…/fr/suggest
X-CSRF-Token: <csrfToken>
Content-Type: application/json

{ "save": true }
```
```json
{ "data": {
    "locale": "fr", "reviewStatus": "machine", "origin": "machine", "isOutdated": false,
    "fields": { "roleLabel": "…", "note": "…" },
    "warnings": [ { "code": "GLOSSARY_TERM_ALTERED", "field": "note", "term": "Antanetibe Fitiavana" } ],
    "provider": { "name": "<TRANSLATION_PROVIDER>", "model": "<TRANSLATION_MODEL>" } } }
```

**Contrat de suggestion (côté serveur)**
- Le fournisseur reçoit : texte source, langue source et cible, **extrait du glossaire** pertinent (termes présents dans le texte), contexte minimal (type de fiche, champ), consigne de **conserver** noms propres, dates, nombres et mise en forme. Il ne reçoit **ni** données d'utilisateurs **ni** identifiants.
- Après réponse, le serveur **vérifie** : termes « ne pas traduire » intacts, nombres et années identiques, longueur dans la tolérance, absence de texte parasite ; chaque écart devient un `warning` (la proposition reste modifiable).
- Les champs marqués « traduction automatique interdite » (versets) sont **renvoyés vides** et listés dans `skipped[]`.
- Si `TRANSLATION_PROVIDER=none` → `409 TRANSLATION_PROVIDER_DISABLED` ; fournisseur injoignable ou délai dépassé (`TRANSLATION_TIMEOUT_MS`) → `503 TRANSLATION_PROVIDER_UNAVAILABLE` ; plafond atteint → `429 TRANSLATION_QUOTA_EXCEEDED`.
- Les traductions « Machine » ne sont **jamais** renvoyées par `/public/*`.

### 5.4 Langues et glossaire (`fiteny`)

| Méthode & chemin | Permission | Description |
|---|---|---|
| `GET /languages` | view (ou tout utilisateur connecté en lecture seule) | Langues : `{ code, nameNative, nameEn, direction, isSource, fallbackCode, translationEnabled, publicEnabled, uiAvailable }` ; `uiAvailable` = un fichier d'interface existe |
| `POST /languages` | edit | Ajoute une langue (`code` BCP 47, noms, `direction`, `fallbackCode?`) ; crée les lignes de glossaire à compléter ; **aucune migration** |
| `PATCH /languages/{code}` | edit | `translationEnabled`, `publicEnabled` (`422 UI_LOCALE_UNAVAILABLE` si pas de fichier d'interface), `fallbackCode`, `sortOrder`, noms. Interdit de désactiver la langue source (`409 LANGUAGE_IS_SOURCE`) |
| `DELETE /languages/{code}` | edit | Seulement si aucune traduction (`409 LANGUAGE_IN_USE`) ; jamais la source |
| `GET /glossary` | view | Termes : `{ id, term, doNotTranslate, notes, translations: { fr, en } }` ; filtres `q` (terme ou notes), `doNotTranslate` ; 1 000 termes au plus, triés par terme. Réalisé : un terme déjà pris donne `409 CONFLICT_UNIQUE` (champ `term`), un équivalent pour la langue source ou une langue inconnue `422` (champ `translations.<langue>`), un équivalent sur un terme « ne pas traduire » `422` ; `PATCH` remplace l'ensemble des équivalents (une valeur vide retire celui de la langue), et déclarer un terme « ne pas traduire » retire les siens ; chaque écriture est auditée |
| `POST /glossary`, `PATCH /glossary/{id}`, `DELETE /glossary/{id}` | edit | Gestion du glossaire (`term` ≤ 120 unique, `translations[locale]` ≤ 120 ; vide si `doNotTranslate`) |
| `GET /translations/provider` | view | `{ provider, model, enabled, dailyCharLimit, usedToday }` — jamais de clé |

---

## 6. Tableau de bord (`dashboard:view`)

| Chemin | Paramètres | Réponse |
|---|---|---|
| `GET /analytics/overview` | `month=YYYY-MM` | `visitors {value, prev, series[6]}`, `actions {value, prev, perVisitor, series[6], top[]}`, `incidents {value, prev, series[6]}`, `engagement {value, prev, series[6]}` (secondes moyennes par visiteur, `null` sans mesure) |
| `GET /analytics/countries` | `month` | `[{ code, name, visits }]` (+ `Hafa`) |
| `GET /analytics/pages-heatmap` | `month` | `[{ pageId, name, days[7] }]` (lundi→dimanche ou dimanche→samedi selon `config`) |
| `GET /analytics/pages-engagement` | `month` | `[{ pageId, name, seconds }]` : secondes d'engagement ÷ utilisateurs de la page sur le mois, la plus longue d'abord, `ANALYTICS_HEATMAP_PAGES` pages ; une page sans utilisateur est écartée |
| `GET /analytics/monthly` | `years=2024,2025,2026` | `{ years[], values: { "2026": [12 mois] } }` |
| `GET /analytics/buttons` | `month` | `[{ id, label, clicks }]` |
| `GET /analytics/status` | — | `{ configured, status: never|ok|failed|not_configured, syncedAt, attemptedAt?, error? }` (jamais mis en cache) |
| `POST /analytics/sync` | `dashboard:edit` (admin) | `202` + `{ status }` : `started` (lancée en arrière-plan, l'état se lit sur `/status`), `running`, `fresh` (+ `syncedAt` : la dernière réussite a moins de `ANALYTICS_CACHE_SECONDS`, GA4 n'est pas rappelé) ou `not_configured`. Limitée (`RATE_LIMIT_ACTIONS_*`) |
| `GET /translations/coverage` | `fiteny:view` | `[{ locale, entityType, total, approved, machine, draft, missing, outdated }]` — fiches publiées seulement ; les photos n'y figurent pas encore |

Les chiffres viennent de `analytics_metrics` (MySQL) ; la synchronisation GA4 est décrite dans [ARCHITECTURE.md](./ARCHITECTURE.md) (ADR-008).

**Précisions** : les mois se lisent dans le fuseau `DISPLAY_TIMEZONE` ; « visiteurs » d'un mois = somme des utilisateurs actifs journaliers (approximation des visiteurs uniques mensuels) ; `incidents` compte `monitor_incidents` (zéro avant P5) ; `countries` garde `ANALYTICS_TOP_COUNTRIES` pays, le reste et `(not set)` vont sous `code: "other"` (`name` : « Hafa », l'interface le traduit) ; `pages-heatmap` : lundi → dimanche, `ANALYTICS_HEATMAP_PAGES` pages ; les pages sont comptées sans préfixe de langue ni paramètres. Requête invalide : `422`.

**Cache** : chaque lecture est gardée `ANALYTICS_CACHE_SECONDS` (1 h), par endpoint et mois/années : dans **Redis** quand `REDIS_URL` est renseignée (clés `<préfixe>:analytics:<version>:<lecture>`, agrégats seulement), sinon en mémoire du processus avec au plus `ANALYTICS_CACHE_MAX_ENTRIES` entrées. Une synchronisation réussie incrémente la version (les anciennes entrées deviennent introuvables puis expirent) et réchauffe le mois courant et le précédent. Redis en panne : la lecture se fait dans MySQL, sans erreur côté tableau de bord. Le back office réutilise ses chiffres autant de temps (`VITE_ANALYTICS_STALE_SECONDS`). L'affichage du tableau de bord n'appelle jamais GA4.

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
| `PUT /monitoring/settings` | edit | Mise à jour validée (`slowMs` 100–10 000, `uptimeMin` 90–100, `sslDays` 1–90, e-mails valides) ; `If-Match` obligatoire avec la version rendue par la lecture (`ETag` et `meta.version`) |

**Précisions** : `status` vaut `null` tant qu'aucune vérification n'a eu lieu. La disponibilité compte les mesures non `down` sur 30 jours ; temps moyen et p95 ne portent que sur les cibles `http`. Une alerte part à l'ouverture d'un incident, une seule fois ; si aucun envoi ne réussit, elle est retentée à la vérification suivante. Les motifs sont rendus sous la forme `code` ou `code:valeur` (`timeout`, `unreachable`, `dns`, `status`, `slow`, `ssl`).

---

## 9. API publique (landing) — `/public/*`

Lecture seule, **sans authentification**, ne renvoie que le contenu `published` non supprimé, avec des DTO réduits (jamais d'`updatedBy`, d'e-mails, de statuts internes, ni d'état de traduction). Appelée **par le serveur Next.js** (`API_INTERNAL_URL`), mise en cache avec des tags.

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
| `GET /public/sitemap` | Liste `{ path, lastModified, languages: [codes avec traduction approuvée] }` pour `sitemap.xml` et les `hreflang` |
| `GET /public/languages` | Langues `public_enabled` : `{ code, nameNative, direction, isSource, fallbackCode }` pour le sélecteur de langue |

**Langue** : toutes les routes ci-dessus acceptent `?lang=<code>` (défaut : la langue source). Seul `?lang=` choisit la langue : ni `Accept-Language` ni cookie. Une valeur inconnue, non publique, mal formée ou répétée → `422 LOCALE_NOT_ENABLED` (la valeur n'est jamais renvoyée). Un paramètre inconnu → `422`. Le contenu est composé ainsi : fiche `published` + traduction `approved` (et non périmée si `TRANSLATION_SERVE_OUTDATED=false`) pour la langue demandée, sinon repli sur `fallbackCode` puis sur le malgache. La réponse l'indique :
```json
{ "data": { "slug": "rakotomanga-i-1886-1964", "name": "RAKOTOMANGA I",
            "roleLabel": "…", "note": "…", "locale": "fr", "fallback": false },
  "meta": { "requestedLocale": "fr", "locale": "fr", "fallback": false, "availableLocales": ["mg", "fr"] } }
```
Pour une **liste**, chaque élément porte son propre `locale` / `fallback` (un même écran peut mêler des fiches traduites et des fiches en repli, jamais deux langues **dans** une fiche). Une traduction qui ne couvre pas **tous** les champs remplis de la source est ignorée en entier (repli). `Content-Language` est renvoyé pour les détails. `availableLocales` alimente les `hreflang` et le sélecteur : pour un détail, la source et les langues où la fiche est servie en entier ; pour une liste, toutes les langues publiques. Les versets (`verses`) ne sont jamais traduits ; les mpitandrina (noms propres) n'ont pas de repli.

**Cache** : `Cache-Control: public, max-age=<PUBLIC_MAX_AGE_SECONDS>, stale-while-revalidate=<PUBLIC_STALE_SECONDS>`, `ETag` (réponse `304` à `If-None-Match`), aucun cookie. Limite `RATE_LIMIT_PUBLIC_*` par adresse : un `next build` qui lit beaucoup de pages depuis une seule adresse doit la relever. `GET /public/site` répond `404` tant que `npm run db:seed` (`SEED_CONTENT`) n'a pas chargé le profil.

**Webhook de revalidation** (API → landing) : `POST {REVALIDATE_URL}` avec `Authorization: Bearer <REVALIDATE_SECRET>` et `{ "tags": ["persons", "timeline:town-church", "persons:fr"] }`. Échec = journalisé (les pages se rafraîchissent à l'expiration ISR de toute façon).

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

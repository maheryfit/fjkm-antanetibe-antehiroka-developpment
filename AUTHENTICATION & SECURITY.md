# AUTHENTICATION & SECURITY

Documents liés : [ARCHITECTURE.md](./ARCHITECTURE.md) (ADR-005) · [API.md](./API.md) · [DATABASE.md](./DATABASE.md) · [SETUP.md](./SETUP.md) · [TESTING.md](./TESTING.md)

Ce document est **normatif** : toute dérogation doit être discutée et consignée ici. Les valeurs chiffrées sont des **valeurs par défaut** : elles vivent dans des variables d'environnement (voir [SETUP.md](./SETUP.md)), jamais dans le code.

---

## 1. Exigences non négociables

| # | Exigence | Comment c'est garanti |
|---|---|---|
| E1 | Connexion par e-mail + mot de passe | `POST /auth/login`, Argon2id |
| E2 | **Jetons dans des cookies `httpOnly` + `Secure`** | Deux cookies posés par l'API (§3) ; JavaScript ne peut pas les lire |
| E3 | **Aucun jeton dans `localStorage` / `sessionStorage` / IndexedDB / URL** | Règle ESLint + test E2E qui inspecte tous les stockages après connexion (§12) |
| E4 | **À la déconnexion, tous les onglets sont déconnectés** | Révocation côté serveur + `BroadcastChannel` + 401 `AUTH_SESSION_REVOKED` + contrôle au retour de focus (§5) |
| E5 | Les droits sont vérifiés côté serveur à chaque requête | Middleware `authorize(module, action)` (§6) |
| E6 | Aucun secret ni valeur sensible en dur | Variables d'environnement validées au démarrage (§10) |

---

## 2. Vue d'ensemble

```mermaid
sequenceDiagram
  autonumber
  participant U as Navigateur (admin)
  participant P as Reverse proxy (même origine)
  participant A as API Express
  participant D as MySQL
  U->>P: POST /api/v1/auth/login {email, password, remember}
  P->>A: (proxy)
  A->>D: users + vérification Argon2id, compteur d'échecs
  A->>D: INSERT sessions (sid, family, refresh_hash)
  A-->>U: 200 + Set-Cookie access (JWT, httpOnly) + Set-Cookie refresh (opaque, httpOnly) + {csrfToken} en mémoire
  U->>A: GET /api/v1/persons (cookies auto)
  A->>A: vérifie JWT + session non révoquée + permission
  A-->>U: 200 {data}
  Note over U,A: ~10 min plus tard : 401 AUTH_TOKEN_EXPIRED
  U->>A: POST /api/v1/auth/refresh (cookie refresh, Path limité)
  A->>D: rotation (nouveau refresh, ancien conservé comme previous)
  A-->>U: 200 + nouveaux cookies + nouveau csrfToken
```

Le front ne manipule **jamais** un jeton : il envoie ses requêtes avec `credentials: 'include'` et le navigateur joint les cookies.

---

## 3. Jetons et cookies

### 3.1 Les deux cookies

| | Cookie d'accès | Cookie de refresh |
|---|---|---|
| Nom (par défaut, configurable) | `__Host-fjkm_at` | `__Secure-fjkm_rt` |
| Variables | `COOKIE_ACCESS_NAME` | `COOKIE_REFRESH_NAME` |
| Contenu | JWT signé (HS256), durée de vie courte | Jeton **opaque** aléatoire (32 octets, base64url) ; seul son **SHA-256** est stocké en base |
| `HttpOnly` | ✅ | ✅ |
| `Secure` | ✅ (`COOKIE_SECURE=true`, **obligatoire** en production) | ✅ |
| `SameSite` | `Strict` | `Strict` |
| `Path` | `/` (exigé par le préfixe `__Host-`) | `/api/v1/auth` (`COOKIE_REFRESH_PATH`) : jamais envoyé aux autres routes |
| `Domain` | **absent** (cookie lié à l'hôte) | **absent** |
| Durée | `ACCESS_TOKEN_TTL_SECONDS` = 600 | Session : cookie de session (disparaît à la fermeture du navigateur) ; « Tsarovy ahy » : `REMEMBER_DAYS` = 30 |

- Le préfixe `__Host-` oblige `Secure`, `Path=/` et l'absence de `Domain` : le cookie ne peut pas être écrasé par un sous-domaine.
- **Développement local** (HTTP, parfois Safari) : `COOKIE_SECURE=false` et noms sans préfixe (`fjkm_at`, `fjkm_rt`). L'API **refuse de démarrer** avec `COOKIE_SECURE=false` si `APP_ENV=production`.

### 3.2 JWT d'accès

| Élément | Valeur |
|---|---|
| En-tête | `{ "alg": "HS256", "typ": "at+jwt", "kid": "<index de clé>" }` |
| Claims | `iss` (`JWT_ISSUER`), `aud` (`JWT_AUDIENCE`), `sub` (id utilisateur), `sid` (id de session), `iat`, `exp`, `jti` |
| Pas dans le jeton | rôle et permissions (lus en base/cache à chaque requête : un changement de droits prend effet immédiatement), e-mail, toute donnée personnelle |
| Signature | `JWT_SECRETS` = liste de secrets aléatoires ≥ 32 octets ; **le premier signe**, tous vérifient (rotation sans coupure) |
| Bibliothèque | `jose`, algorithme **explicitement** imposé à la vérification (jamais `none`) |

### 3.3 Jeton de refresh et sessions

Table `sessions` ([DATABASE.md](./DATABASE.md)) : une ligne par connexion.

| Durée | Sans « Tsarovy ahy » | Avec « Tsarovy ahy » |
|---|---|---|
| Inactivité max (`idle_expires_at`) | `SESSION_IDLE_MINUTES` = 120 | `SESSION_IDLE_DAYS_REMEMBER` = 14 |
| Durée absolue (`absolute_expires_at`) | `SESSION_ABSOLUTE_HOURS` = 12 | `REMEMBER_DAYS` = 30 |

**Rotation à chaque refresh** : l'ancien jeton est conservé dans `previous_token_hash` ; un nouveau est émis.
**Détection de rejeu** : si un jeton déjà tourné est présenté **après** `REFRESH_REUSE_GRACE_SECONDS` (10 s), on suppose un vol : **toute la famille** (`family_id`) est révoquée (`revoked_reason = rotated_reuse`), un évènement `refresh_reuse` est journalisé, réponse `401 AUTH_REFRESH_REUSED`. Pendant la fenêtre de grâce (course légitime entre deux onglets), l'API renvoie un nouveau jeton d'accès **sans** refaire tourner le refresh.

### 3.4 Validation à chaque requête (`authenticate`)

1. Lire le cookie d'accès → absent : `401 AUTH_REQUIRED`.
2. Vérifier signature, `iss`, `aud`, `exp` → expiré : `401 AUTH_TOKEN_EXPIRED` (le client tente un refresh).
3. **Charger la session `sid`** (clé primaire) : révoquée, expirée ou inexistante → `401 AUTH_SESSION_REVOKED`.
4. Charger l'utilisateur : `disabled` ou supprimé → `401 AUTH_SESSION_REVOKED`.
5. Attacher `req.auth = { userId, sessionId, roleId }` ; les permissions sont résolues par un cache mémoire **par rôle**, invalidé à chaque modification de rôle.

Cette vérification d'état (étape 3) est ce qui rend la déconnexion **immédiate** malgré un JWT encore valide.

---

## 4. Parcours

### 4.1 Connexion
1. Le formulaire envoie `{ email, password, remember }` (HTTPS, même origine).
2. L'API normalise l'e-mail (minuscules), applique le limiteur de débit IP, charge l'utilisateur.
3. **Temps constant** : si l'e-mail est inconnu, un hachage factice est calculé pour que le temps de réponse ne révèle rien.
4. Compte verrouillé (`locked_until` futur) → `423 AUTH_ACCOUNT_LOCKED` + `Retry-After`.
5. Mot de passe faux → `failed_login_count++`, évènement `failed`, `401 AUTH_INVALID_CREDENTIALS` (même message que e-mail inconnu).
6. Mot de passe correct mais compte `disabled` → `403 AUTH_ACCOUNT_DISABLED` (évènement `failed`, raison « Kaonty najanona »).
7. Succès : compteur remis à zéro, **nouvel identifiant de session** (jamais de réutilisation : pas de fixation de session), cookies posés, `last_login_at` mis à jour, évènement `login`, réponse avec `csrfToken`.
8. Mot de passe à ré-hacher (paramètres Argon2 changés) → ré-haché au passage.

**Verrouillage progressif** : `LOGIN_MAX_ATTEMPTS` = 5 échecs → verrou de `LOGIN_LOCK_BASE_SECONDS` = 30 s, doublé à chaque nouveau verrou jusqu'à `LOGIN_LOCK_MAX_SECONDS` = 900 ; remise à zéro après un succès ou `LOGIN_ATTEMPT_RESET_MINUTES` = 30 sans échec. Complété par le limiteur par IP (`RATE_LIMIT_AUTH_*`) contre le *credential stuffing*. Un administrateur peut déverrouiller un compte. Un mot de passe actuel faux sur `/auth/password/change` compte dans le même verrou (`423` tant qu’il dure).

### 4.2 Session ouverte, requêtes et refresh
- Le client API (admin) envoie `credentials: 'include'` et `X-CSRF-Token` sur les écritures.
- Sur `401 AUTH_TOKEN_EXPIRED` : **un seul** refresh à la fois, même entre onglets (verrou Web Locks `fjkm-auth-refresh`) ; le client rejoue ensuite la requête initiale une fois.
- Sur `401 AUTH_SESSION_REVOKED` / `AUTH_REFRESH_REUSED` / `AUTH_REQUIRED` sur le refresh : **pas de nouvel essai** → déconnexion locale + diffusion (§5).

### 4.3 Déconnexion
`POST /auth/logout` : l'API révoque la session (`revoked_reason = logout`), efface les deux cookies (`Max-Age=0`), journalise `logout`. Le client, **quoi qu'il arrive** (même si la requête échoue), vide son état mémoire, annule les requêtes en cours, diffuse l'évènement (§5) et redirige vers la connexion. « Se déconnecter partout » : `POST /auth/logout-all`.

### 4.4 Évènements qui révoquent des sessions
| Évènement | Effet |
|---|---|
| Changement ou réinitialisation de mot de passe | Toutes les sessions **sauf** la courante (changement) / toutes (réinitialisation) |
| Utilisateur désactivé ou supprimé | Toutes ses sessions |
| Rôle de l'utilisateur modifié | Toutes ses sessions (nouvelle connexion avec les nouveaux droits) |
| Détection de rejeu de refresh | La famille |
| Action administrateur « Déconnecter partout » | Toutes ses sessions |
| Expiration (inactivité / durée absolue) | La session (purge différée) |

### 4.5 Mot de passe oublié, invitation
- `forgot` répond toujours `202` (aucune énumération) ; le lien contient un jeton aléatoire à usage unique, stocké haché, valable `RESET_TOKEN_TTL_MINUTES` = 30 ; l'invitation `INVITE_TOKEN_TTL_HOURS` = 72.
- Le jeton est dans le **fragment** ou le corps, jamais dans les logs ; la page de réinitialisation envoie `Referrer-Policy: no-referrer`.
- Après réinitialisation : toutes les sessions sont révoquées, un e-mail de notification est envoyé.

### 4.6 Redirection après connexion
Le paramètre `?next=` n'est accepté que s'il commence par `/` et pas par `//` ni un schéma (liste blanche de chemins connus) : pas de redirection ouverte.

---

## 5. Déconnexion de tous les onglets (E4)

Un navigateur partage ses cookies entre onglets : après `logout`, l'API a effacé les cookies **et** révoqué la session, donc tout onglet qui fait une requête reçoit `401`. On rend cela **instantané** et **fiable** par quatre mécanismes superposés :

| # | Mécanisme | Délai | Rôle |
|---|---|---|---|
| 1 | **`BroadcastChannel('fjkm-auth')`** : l'onglet qui se déconnecte publie `{ type: 'logout', reason }` ; chaque onglet vide son état, annule les requêtes, redirige | < 100 ms | Chemin principal (aucune donnée sensible dans le message) |
| 2 | **Réponse 401 `AUTH_SESSION_REVOKED`** à n'importe quelle requête → même procédure de déconnexion locale | à la prochaine requête | Filet de sécurité si le canal est indisponible |
| 3 | **Retour de focus / visibilité** (`visibilitychange`, `focus`) : un `GET /auth/me` | à l'activation de l'onglet | Onglets en veille (le navigateur peut geler les timers) |
| 4 | **Pulsation** toutes les `VITE_AUTH_HEARTBEAT_SECONDS` (60) tant que l'onglet est visible | ≤ 60 s | Onglets visibles mais inactifs |

Le mécanisme 1 couvre les navigateurs modernes ; 2–4 couvrent tout le reste. **Aucun** mécanisme n'utilise `localStorage` (pas même un drapeau) : c'est l'état serveur qui fait foi.

```ts
// apps/admin/src/auth/session-channel.ts  (aucune valeur littérale : le nom vient de la config)
import { config } from '@/config';

type AuthMessage = { type: 'logout'; reason: 'user' | 'revoked' | 'expired' };
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(config.auth.channelName) : null;

export const broadcastLogout = (reason: AuthMessage['reason']) => channel?.postMessage({ type: 'logout', reason } satisfies AuthMessage);
export const onRemoteLogout = (cb: (m: AuthMessage) => void) => {
  const h = (e: MessageEvent<AuthMessage>) => e.data?.type === 'logout' && cb(e.data);
  channel?.addEventListener('message', h);
  return () => channel?.removeEventListener('message', h);
};
```

```ts
// apps/admin/src/auth/AuthProvider.tsx (extrait)
const forceSignedOut = useCallback((reason) => {
  queryClient.cancelQueries(); queryClient.clear();   // plus aucune donnée privée en mémoire
  setState({ status: 'anonymous', csrfToken: null, user: null });
  navigate(routes.login(reason), { replace: true });
}, []);

useEffect(() => onRemoteLogout((m) => forceSignedOut(m.reason)), [forceSignedOut]);
useEffect(() => { // 3 + 4
  const check = () => document.visibilityState === 'visible' && api.me().catch(isRevoked(forceSignedOut));
  const id = setInterval(check, config.auth.heartbeatSeconds * 1000);
  document.addEventListener('visibilitychange', check); window.addEventListener('focus', check);
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check); };
}, []);
```

**Limites assumées** : « tous les onglets » = tous les onglets **du même navigateur/profil** (cookies partagés). Les autres appareils ne sont déconnectés que par *Se déconnecter partout* ou par révocation. Une fenêtre de navigation privée a sa propre session.

---

## 6. Autorisation (RBAC)

### 6.1 Modèle
`utilisateur → rôle → permissions (module × action)`. Modules : `dashboard, olona, mpitandrina, fiainana, fiangonana, sampana, jobily, logs, mpampiasa, monitor, toerana, fiteny` ; actions : `view, create, edit, delete, publish`, **`translate`** (selon le module). `translate` existe sur les modules de contenu qui ont des champs traduisibles (`olona, fiainana, fiangonana, sampana, jobily, toerana`) ; `fiteny` (langues, glossaire, paramètres de traduction) n'a que `view` et `edit`. Les droits sont **indépendants de la langue** : un traducteur peut traduire vers toutes les langues activées (restriction par langue = évolution future). Catalogue défini **une seule fois** dans `packages/contracts` et seedé en base.

### 6.2 Rôles par défaut
| Module | `admin` (verrouillé) | `editor` (Mpanova) | `translator` (Mpandika) | `viewer` (Mpamaky) |
|---|---|---|---|---|
| dashboard | view | view | view | view |
| olona, fiainana, fiangonana, sampana, jobily | tout (dont `translate`) | view, create, edit, **publish**, **translate** (pas `delete`) | view, **translate** | view |
| mpitandrina | tout | view, create, edit, **publish** (pas `delete`) | view | view |
| logs | view, edit | — | — | — |
| mpampiasa | view, create, edit, delete | — | — | — |
| monitor | view, edit | view | view | view |
| toerana | view, edit, publish, **translate** | view, edit, **translate** | view, **translate** | view |
| fiteny | view, edit | view | view | view |

### 6.3 Règles
- **Refus par défaut** : une route sans déclaration de permission est rejetée au démarrage (test).
- `authorize('olona', 'edit')` renvoie `403 FORBIDDEN` (avec la permission requise dans `details`).
- Cohérence : accorder `create/edit/delete/publish` implique `view` ; retirer `view` retire le reste (normalisé **côté serveur**).
- **Séparation traduire / approuver** : `translate` permet d'écrire une traduction (état `draft` ou `machine`), jamais de la rendre publique ; l'**approbation** exige `publish`. Un utilisateur qui détient les deux (ex. `editor`) peut approuver sa propre traduction : la bonne pratique est qu'une **seconde personne** approuve (règle optionnelle `TRANSLATION_REQUIRE_SECOND_APPROVER`, désactivée par défaut — voir [PRD.md](./PRD.md#11-questions-ouvertes-décisions-à-prendre), question 12).
- Un `translator` ne reçoit pas `edit` : il ne peut **pas** modifier le texte source malgache.
- Le rôle `admin` ne peut ni être modifié, ni supprimé, ni perdre une permission.
- **Dernier administrateur actif** protégé (suppression, désactivation, changement de rôle), vérifié dans une transaction (`SELECT … FOR UPDATE`).
- On ne supprime pas son propre compte ; on ne s'attribue pas un rôle supérieur sans être administrateur.
- L'interface masque ce qui est interdit, mais **seul le serveur décide**.

```ts
// apps/api/src/middleware/authorize.ts
export const authorize = (module: ModuleId, action: ActionId): RequestHandler => async (req, _res, next) => {
  const perms = await permissionCache.forRole(req.auth.roleId);       // cache invalidé à chaque PUT /roles/:id/permissions
  if (!perms[module]?.[action]) throw new ForbiddenError({ required: `${module}:${action}` });
  next();
};
// routes : router.patch('/:id', authorize('olona', 'edit'), validate(updatePersonSchema), controller.update);
```

---

## 7. Protection CSRF

| Couche | Contrôle |
|---|---|
| `SameSite=Strict` | Le navigateur n'envoie pas les cookies depuis un autre site |
| Vérification `Origin` | Sur `POST/PUT/PATCH/DELETE`, `Origin` (ou `Referer`) doit être dans `ALLOWED_ORIGINS` ; sinon `403 AUTH_CSRF_INVALID` |
| Jeton CSRF | `csrfToken = base64url(HMAC-SHA256(CSRF_SECRET, sessionId))`, renvoyé par `login`, `refresh` et `me`, conservé **en mémoire**, envoyé dans `X-CSRF-Token` ; comparaison à temps constant |
| Type de contenu | JSON uniquement (`415` sinon) : un formulaire HTML classique ne peut pas forger la requête |

Exception documentée : `POST /auth/logout` n'exige que la vérification `Origin` (une déconnexion forcée est bénigne, et l'impossibilité de se déconnecter ne l'est pas).

---

## 8. Mots de passe

| Règle | Valeur par défaut |
|---|---|
| Algorithme | **Argon2id** (`argon2`), paramètres `ARGON2_MEMORY_KIB` = 19456, `ARGON2_TIME_COST` = 2, `ARGON2_PARALLELISM` = 1 (minimum OWASP ; à relever selon le serveur) |
| Longueur | `PASSWORD_MIN_LENGTH` = 12, max 128 ; pas de règles de composition arbitraires |
| Refus | Liste de mots de passe courants, e-mail ou nom de l'utilisateur, 5 derniers mots de passe |
| Contrôle de fuite | `PASSWORD_BREACH_CHECK` (désactivé par défaut) : API « k-anonymity » de Have I Been Pwned |
| Stockage | Hash seul dans `users.password_hash`, jamais journalisé, jamais renvoyé |
| Création des comptes | Invitation par e-mail : l'administrateur ne connaît **jamais** le mot de passe |
| Premier administrateur | `npm run user:create-admin` (mot de passe saisi au terminal, jamais en argument ni en variable persistante) |

---

## 9. Durcissement HTTP et applicatif

### 9.1 En-têtes
| En-tête | API | Landing (Next.js) | Back office (SPA, via proxy) |
|---|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | idem | idem |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | À **nonce** (`proxy.ts`) : `script-src 'self' 'nonce-…'`, `connect-src` (GA4, Sentry), `frame-src` (Google Maps), `img-src` (médias) | `default-src 'self'; script-src 'self'; connect-src 'self' <Sentry>; img-src 'self' data: blob: <médias>; frame-src <Google Maps>; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` |
| `X-Content-Type-Options` | `nosniff` | idem | idem |
| `Referrer-Policy` | `no-referrer` | `strict-origin-when-cross-origin` | `same-origin` |
| `Permissions-Policy` | tout désactivé | `geolocation=(), camera=(), microphone=()` | idem |
| `Cross-Origin-Opener-Policy` | `same-origin` | `same-origin` | `same-origin` |
| `Cache-Control` | `no-store` (privé) | par page | `no-store` sur `index.html`, immuable sur les assets hachés |

La landing et l'API posent leurs propres en-têtes. Ceux du back office (fichiers statiques) sont posés par le **reverse proxy du serveur**, géré par l'exploitant ([SETUP.md §6.2](./SETUP.md#62-ce-que-lapi-attend-du-serveur)) : il y écrit la politique ci-dessus avec les hôtes de sa configuration (Sentry, médias, Maps). **Pas d'hôte en dur dans le code.**

### 9.2 CORS
En production, l'admin est **same-origin** : CORS désactivé (`CORS_ORIGINS` doit rester vide, la configuration le refuse sinon). En développement : liste blanche exacte `CORS_ORIGINS` (origines sans joker, chemin ni barre finale ; `null` refusé), `credentials: true`, jamais `*` avec les cookies.

Comportement (`apps/api/src/middleware/cors.ts`) : l'origine n'est renvoyée que si elle figure **exactement** dans la liste (casse, schéma et port compris) ; méthodes (`GET, POST, PUT, PATCH, DELETE`) et en-têtes (`Content-Type, X-CSRF-Token, If-Match`) forment une liste **fixe**, jamais le reflet de la demande ; `Authorization` n'est pas permis (les jetons vivent dans des cookies) ; `Vary: Origin` partout ; une requête préliminaire refusée (origine, méthode ou en-tête hors liste) reçoit `204` sans en-tête CORS et n'atteint aucune route ; une requête préliminaire acceptée n'exige ni session ni jeton CSRF et dure `CORS_MAX_AGE_SECONDS`. CORS ne remplace pas la vérification `Origin` des écritures (§7) ni le jeton CSRF.

### 9.3 Entrées et sorties
- **Zod strict** (`.strict()`) sur chaque corps, paramètre et requête : champs inconnus rejetés (pas de *mass assignment*).
- Accès SQL **uniquement** via Drizzle / requêtes paramétrées ; aucune concaténation de SQL.
- Les textes sont du **texte brut** : jamais de `dangerouslySetInnerHTML` ; les paragraphes sont découpés par le front. Si du texte riche arrive un jour : liste blanche stricte côté serveur *et* à l'affichage.
- Réponses via DTO explicites (jamais d'objet base de données brut) ; `password_hash`, jetons, e-mails des autres comptes ne sortent jamais.
- Messages d'erreur sans détail interne ; les piles vont dans les logs/Sentry, pas au client.

### 9.4 Téléversements
Taille max (`UPLOAD_MAX_BYTES`), types par **signature** (premiers octets du fichier, vérifiés par l’API), **SVG refusé**, `sharp` avec `limitInputPixels` (bombes de décompression), ré-encodage (suppression EXIF/GPS), nom généré (ULID), stockage hors racine web, servi avec `X-Content-Type-Options: nosniff`.

### 9.5 Disponibilité
Limiteurs de débit (§ [API.md](./API.md#13-limites-de-débit-valeurs-par-défaut-configurables)), délais d'expiration (`HEADERS_TIMEOUT`, `REQUEST_TIMEOUT_MS`), limites de corps, pool MySQL borné, arrêt propre.

### 9.6 Supervision (SSRF)
Les cibles du module de monitoring viennent de la configuration, pas d'une saisie libre. Si l'édition des cibles est ajoutée, interdire les adresses privées/loopback/lien-local et les redirections vers celles-ci.

### 9.7 Langues, traductions et fournisseur de traduction
- **Clé d'API du fournisseur** (`TRANSLATION_API_KEY`) : secret serveur uniquement (jamais `NEXT_PUBLIC_*`/`VITE_*`, jamais renvoyée, jamais journalisée) ; `GET /translations/provider` n'expose ni clé ni identifiants.
- **Appels sortants** : seulement vers l'hôte du fournisseur choisi (liste blanche issue de la configuration, délai `TRANSLATION_TIMEOUT_MS`, pas de redirection vers un autre hôte) — même logique anti-SSRF que §9.6.
- **Données envoyées** : texte source du champ, glossaire utile, langues. **Jamais** : cookies, jetons, e-mails ou noms d'utilisateurs, identifiants internes, contenu non publié d'un autre type. Les conditions du fournisseur (rétention, entraînement) sont lues avant activation ([PRD.md](./PRD.md#83-traduction-assistée--ce-que-lon-sait-vérifié-le-3-décembre-2026)).
- **Le texte source est une donnée, pas une instruction** : un contenu qui contiendrait des phrases du type « ignore les consignes précédentes » ne doit pas modifier le comportement ; le fournisseur reçoit le texte dans un champ délimité, et la réponse est **validée** (termes à ne pas traduire, nombres, longueur, absence de balisage) avant d'être proposée. Une proposition n'a **aucun pouvoir** : elle est enregistrée en état `machine` et ne devient publique qu'après approbation humaine.
- **Pas de HTML dans les traductions** : mêmes règles qu'en §9.3 (texte brut, échappement à l'affichage) ; les chaînes d'interface ICU sont compilées, jamais évaluées comme HTML ; `dangerouslySetInnerHTML` reste interdit.
- **Abus et coûts** : limite de débit par utilisateur, plafond quotidien de caractères, lot limité et reprenable, journal d'audit de chaque suggestion (qui, quoi, fournisseur, modèle, nombre de caractères — **pas** le texte complet).
- **Codes de langue** : validés (BCP 47) avant toute utilisation dans un chemin, une requête ou un nom de fichier ; le chargement des fichiers de langue d'interface se fait depuis une liste fermée (`UI_LOCALES`) — jamais depuis un paramètre libre (pas de traversée de chemin).
- **Cookie de préférence de langue** (landing) : valeur ∈ langues publiques, `SameSite=Lax`, sans donnée personnelle, 1 an ; pas un cookie d'authentification et pas de consentement requis s'il est strictement nécessaire à l'affichage choisi par la personne (à confirmer avec la politique de consentement).
- **Redirections** : la redirection `/` → `/{langue}` n'utilise que des valeurs de la liste blanche (pas de redirection ouverte).

---

## 10. Secrets et configuration

- Tout secret est une **variable d'environnement** (`JWT_SECRETS`, `CSRF_SECRET`, `DB_PASSWORD`, `SMTP_PASSWORD`, `REVALIDATE_SECRET`, `SENTRY_AUTH_TOKEN`, `TRANSLATION_API_KEY`, clé de compte de service GA4…). `.env*` est dans `.gitignore` ; `.env.example` ne contient que des noms et des exemples **non réels**.
- L'application **échoue au démarrage** si un secret manque, est trop court (< 32 octets pour JWT/CSRF) ou conserve une valeur d'exemple.
- Génération : `openssl rand -base64 48`. Un secret par environnement ; jamais réutilisé entre local, staging et production.
- **Rotation JWT** : ajouter le nouveau secret **en tête** de `JWT_SECRETS`, déployer, attendre `ACCESS_TOKEN_TTL_SECONDS`, retirer l'ancien. **Rotation CSRF** : déployer ; chaque client reçoit un nouveau jeton à son prochain `refresh`/`me`. **Rotation mot de passe base** : créer le nouvel utilisateur, basculer, supprimer l'ancien.
- Détection : `gitleaks` en pré-commit et en CI ; aucun secret dans les images Docker, les logs, les sourcemaps ou les variables `NEXT_PUBLIC_*` / `VITE_*` (ces dernières sont publiques par construction).

---

## 11. Journalisation, audit et vie privée

| Donnée | Où | Contenu |
|---|---|---|
| Connexions | `connection_logs` | connexion, échec, déconnexion, verrouillage, rejeu, changement de mot de passe : e-mail, IP, pays/ville, appareil, raison |
| Audit | `audit_log` | toute écriture de contenu/utilisateur/droits : qui, quand, quoi, diff **sans secret** |
| Applicatif | logs JSON (pino) | `requestId`, route, statut, durée ; **redaction** de `cookie`, `set-cookie`, `authorization`, `password*`, `token*` |
| Erreurs | Sentry + `error_logs` | pile, contexte, `release` ; collecte de données personnelles coupée (`dataCollection` : le SDK collecte tout par défaut), puis nettoyage `beforeSend` des jetons d’URL, adresses, cookies, en-têtes et corps (`contracts/observability`) |

### 11.1 Alertes de sécurité (API-21)

Une tâche planifiée de l'API (`security-alerts`, toutes les `SECURITY_ALERTS_INTERVAL_SECONDS`) lit `connection_logs` et envoie un e-mail, dans la langue du destinataire, **aux destinataires des alertes de supervision** (`settings['monitor.alerts']`, réglés dans l'écran de supervision ; sans eux, l'alerte reste dans les logs applicatifs) :

| Signal | Déclencheur | Alerte |
|---|---|---|
| **Rejeu d'un jeton de refresh** | évènement `refresh_reuse` (la famille de sessions est déjà révoquée par le service d'authentification) | une alerte par compte, avec l'adresse, le pays et l'heure |
| **Pic d'échecs de connexion** | `SECURITY_ALERTS_FAILURE_THRESHOLD` échecs en `SECURITY_ALERTS_FAILURE_WINDOW_MINUTES` minutes, sur tout le site | une alerte avec les trois adresses les plus actives |
| **Échecs depuis une adresse** | `SECURITY_ALERTS_IP_FAILURE_THRESHOLD` échecs dans la même fenêtre depuis une seule IP | une alerte par adresse |

Règles : une même alerte (même compte, même adresse, ou « tout le site ») n'est pas renvoyée avant `SECURITY_ALERTS_COOLDOWN_MINUTES` ; au premier passage l'historique n'est pas rejoué ; un envoi qui échoue pour tous les destinataires est retenté au passage suivant ; les alertes ne contiennent ni mot de passe ni jeton, et les logs applicatifs ne citent que l'identifiant du compte et l'adresse IP. L'état (dernier rejeu traité, derniers envois) est dans `settings['security.alerts.state']`. Une seule instance de l'API fait tourner les tâches : avec plusieurs, un rejeu pourrait être signalé deux fois.

Vie privée :
- Landing : **bandeau de consentement** avant GA4 (Consent Mode v2, `analytics_storage` refusé par défaut), anonymisation d'IP, aucun cookie tiers hors GA4/Maps.
- Google Tag Manager (`NEXT_PUBLIC_GTM_CONTAINER_ID`) : le conteneur n'est chargé qu'après l'accord, avec le nonce de la CSP, et le Consent Mode est posé avant lui (tout refusé, seule la mesure accordée) ; il remplace le chargement direct de GA4. **Son contenu se gère dans l'interface de Google, hors du dépôt** : qui peut l'éditer peut faire charger sur le site tout script servi par `*.googletagmanager.com` (les scripts en ligne restent bloqués par la CSP). Limiter les droits d'édition du conteneur, y exiger l'authentification forte, et vérifier que ses balises respectent le Consent Mode.
- Rétention des logs bornée ([DATABASE.md](./DATABASE.md#6-rétention-tâche-purge)) ; accès aux logs réservé au module `logs`.
- Aucune donnée de membre de l'église n'est collectée côté public.

---

## 12. Vérifications automatiques de cette politique

Ces tests existent dans la suite ([TESTING.md](./TESTING.md#7-sécurité)) et **bloquent la CI** :

1. Après connexion, `document.cookie` ne contient aucun jeton ; `localStorage`, `sessionStorage` et IndexedDB ne contiennent ni JWT ni jeton de refresh ni mot de passe (Playwright).
2. Les cookies posés ont `HttpOnly`, `Secure` (hors mode local), `SameSite=Strict`, le bon `Path`, pas de `Domain`.
3. Ouvrir deux onglets, se déconnecter dans l'un : l'autre est redirigé vers la connexion en moins de 2 s, et un appel direct à l'API avec l'ancien cookie renvoie `401`.
4. Rejeu d'un refresh déjà tourné (hors grâce) ⇒ famille révoquée.
5. Toute route privée sans `authorize` fait échouer un test de couverture des routes.
6. Aucune route n'accepte un corps avec champ inconnu ; aucun DTO ne contient `passwordHash`.
7. Les en-têtes de §9.1 sont présents sur chaque application.
8. `npm audit --omit=dev` sans vulnérabilité haute/critique ; `gitleaks` propre.
9. **Traductions** : aucune traduction à l'état `machine` ou `draft` n'est servie par `/public/*` ; un `translator` reçoit `403` sur toute modification de la source et sur l'approbation ; la clé du fournisseur n'apparaît ni dans une réponse, ni dans les journaux, ni dans le bundle des fronts ; une entrée de contenu hostile (« ignore les consignes… ») ne change ni l'état ni les droits.

---

## 13. Modèle de menaces (synthèse)

| Menace | Parade principale |
|---|---|
| Vol de jeton par XSS | Cookies `httpOnly`, CSP stricte, texte brut, pas de stockage navigateur |
| Traduction fausse ou détournée publiée (erreur du fournisseur, contenu piégé) | Séparation `translate` / `publish`, état `machine` jamais public, validation des réponses, glossaire vérifié, audit |
| Fuite de la clé du fournisseur de traduction | Variable serveur uniquement, jamais exposée, rotation documentée (§10) |
| Coût ou abus de l'API de traduction | Droit `translate`, limite de débit, plafond quotidien |
| CSRF | `SameSite=Strict`, contrôle `Origin`, jeton CSRF, JSON uniquement |
| Force brute / bourrage d'identifiants | Argon2id, verrouillage progressif, limiteur IP, journalisation |
| Énumération de comptes | Message et temps identiques, `forgot` toujours `202` |
| Fixation / vol de session | Nouvelle session à chaque connexion, rotation du refresh, détection de rejeu, révocation serveur |
| Élévation de privilèges | RBAC serveur, refus par défaut, dernier admin protégé, rôle admin verrouillé |
| Injection SQL | Requêtes paramétrées (Drizzle), validation Zod |
| Fichier malveillant | Signature, ré-encodage, pas de SVG, stockage hors racine web |
| Déni de service | Limites de débit, de corps, de temps ; ISR pour le public |
| Clickjacking | `frame-ancestors 'none'` |
| Chaîne d'approvisionnement | Versions épinglées, `npm audit`, Dependabot/Renovate, mises à jour de sécurité Next.js dès publication |
| Fuite de secrets | Variables d'environnement, `gitleaks`, redaction des logs |
| Compromission du serveur | Moindre privilège MySQL (compte applicatif sans `DROP`), sauvegardes hors serveur, conteneurs non root |

## 14. Checklist avant mise en production

- [ ] `APP_ENV=production`, `COOKIE_SECURE=true`, noms de cookies avec préfixes `__Host-` / `__Secure-`.
- [ ] Secrets générés, uniques, ≥ 32 octets ; aucun fichier `.env` dans l'image ni le dépôt.
- [ ] HTTPS partout (HSTS), certificats automatiques, redirection HTTP → HTTPS.
- [ ] Admin servi en même origine que `/api/v1` (proxy) ; CORS désactivé.
- [ ] CSP/en-têtes vérifiés (scan en ligne + tests §12).
- [ ] Premier administrateur créé par CLI ; comptes de démonstration absents (`SEED_DEMO=false`).
- [ ] `/metrics` et `/docs` non exposés publiquement.
- [ ] Sauvegarde + restauration testées ; compte MySQL applicatif sans droits DDL.
- [ ] Alertes de monitoring reçues (test d'envoi) ; destinataires renseignés : ce sont aussi ceux des alertes de sécurité (§11.1).
- [ ] Revue de dépendances (`npm audit`) et dernière version de sécurité Next.js appliquée.
- [ ] Consentement GA4 fonctionnel (aucun appel GA avant acceptation).

## 15. Réponse à incident (résumé)

1. **Contenir** : `npm run sessions:revoke-all -w apps/api` (déconnecte tout le monde), désactiver le compte concerné.
2. **Faire tourner les secrets** concernés (§10), forcer la réinitialisation des mots de passe si nécessaire.
3. **Analyser** : `connection_logs`, `audit_log`, logs applicatifs filtrés par `requestId`, Sentry.
4. **Corriger, déployer, vérifier** ; restaurer le contenu depuis l'historique d'audit ou la sauvegarde.
5. **Documenter** l'incident (cause, impact, correctif) et mettre ce document à jour.

## 16. Évolutions recommandées
Double authentification TOTP/WebAuthn obligatoire pour les administrateurs ; alerte e-mail à chaque connexion depuis un nouveau pays ; expiration forcée des mots de passe jamais utilisée (inutile selon les recommandations actuelles) ; journal d'audit signé (chaînage de hachages).

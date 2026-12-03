# TESTING

Documents liés : [PRD.md](./PRD.md) (exigences RF-1 à RF-8) · [API.md](./API.md) · [DATABASE.md](./DATABASE.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [SETUP.md](./SETUP.md)

> **« Tests d'intégrité »** — cette stratégie couvre les deux sens usuels : les **tests d'intégration** (plusieurs couches réelles ensemble : HTTP + services + MySQL) et les **tests d'intégrité des données** (contraintes, clés étrangères, invariants métier, migrations, sauvegardes). Les deux sont obligatoires et décrits séparément ci-dessous.

---

## 1. Stratégie

```
            ▲   E2E (Playwright)         peu, lents, parcours critiques + multi-onglets + a11y
           ╱ ╲  Intégrité des données    MySQL réel : contraintes, invariants, migrations, restauration
          ╱   ╲ Intégration API          Supertest + MySQL jetable (Testcontainers) : routes, droits, cookies
         ╱     ╲ Composants front        Testing Library + MSW : formulaires, matrice de droits, login
        ╱_______╲ Unitaires              Vitest : fonctions pures, services avec dépôts simulés
```

| Niveau | Outil | Cible | Vitesse | Quand |
|---|---|---|---|---|
| Unitaire | Vitest 5 | Fonctions pures, services (dépôts doublés), utilitaires, transformations de données | < 1 s/fichier | À chaque sauvegarde (watch), pré-commit (fichiers modifiés), CI |
| Composant | Vitest + Testing Library 16 + MSW 3 | Composants React, hooks, garde de routes | rapide | CI |
| Intégration API | Vitest + Supertest 7 + Testcontainers (MySQL 9.7) | App Express complète sans réseau | ~minutes | CI, avant fusion |
| Intégrité des données | Vitest + MySQL réel | Schéma, contraintes, invariants, migrations | ~minutes | CI |
| E2E | Playwright 1.65 (+ axe) | Navigateur réel, API réelle, base jetable | lent | CI (branche principale + PR), nuit |
| Sécurité | Vitest/Playwright + `npm audit` + gitleaks | Politique de [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) | — | CI, bloquant |
| Performance | Lighthouse CI + budgets | LCP, CLS, poids JS | — | CI (landing) |

### Principes
1. **Tester le comportement, pas l'implémentation** : on appelle l'API publique du module, on lit le résultat.
2. **Une base MySQL réelle** pour tout ce qui touche à des requêtes ou à des contraintes : pas de SQLite ni de mocks de requêtes (le comportement des colonnes générées, `CHECK`, collations diffère).
3. **Tests indépendants et déterministes** : horloge injectée, ULID/aléatoire injectés, base nettoyée entre tests (transaction annulée ou `TRUNCATE`), aucun test ne dépend d'un autre.
4. **Aucune valeur en dur** dans les tests non plus pour ce qui touche à la configuration : `tests/helpers/config.ts` construit une configuration de test.
5. **Un bug = un test** qui échoue avant le correctif.
6. Tout code de sécurité (auth, droits, CSRF, validation) est couvert **avant** d'être fusionné.

### Cibles de couverture (bloquantes en CI)
| Zone | Lignes | Branches |
|---|---|---|
| `apps/api/src/modules/*/service.ts`, `lib/`, `middleware/` | ≥ 90 % | ≥ 85 % |
| `apps/api` global | ≥ 80 % | ≥ 75 % |
| `apps/admin` (`auth/`, `lib/`, `features/access`) | ≥ 85 % | ≥ 80 % |
| `apps/admin` global, `apps/web` | ≥ 70 % | ≥ 65 % |

La couverture n'est pas un but : un module sensible à 100 % de lignes sans assertion utile échoue en revue.

---

## 2. Organisation

```
apps/api/tests/
├── unit/              # *.test.ts à côté de la logique visée ou ici
├── integration/       # api/*.test.ts  (Supertest)
├── integrity/         # db/*.test.ts   (contraintes, invariants, migrations)
├── fixtures/          # factories (userFactory, personFactory…), seeds de test
└── helpers/           # config de test, conteneur MySQL, client HTTP authentifié, horloge
apps/admin/src/**/*.test.tsx     # composants et hooks
apps/web/src/**/*.test.tsx       # composants, métadonnées, sitemap
e2e/                              # Playwright : specs + pages objets
```
Nommage : `<sujet>.test.ts` · `describe('<module>')` · `it('<comportement attendu en français>')`.

### Commandes
| Commande | Effet |
|---|---|
| `npm test` | Unitaires + composants (tous les workspaces) |
| `npm run test:integration -w apps/api` | Intégration + intégrité (démarre MySQL via Testcontainers) |
| `npm run test:e2e` | Playwright (démarre api + web + admin sur une base jetable) |
| `npm run test:coverage` | Rapport de couverture et seuils |
| `npm run test:security` | Sous-ensemble sécurité (§7) |

`vitest.config.ts` (API) : environnement `node`, `setupFiles: ['tests/helpers/setup.ts']`, projets `unit` / `integration` (timeout long, exécution séquentielle par fichier), seuils de couverture lus de la configuration de test.

---

## 3. Tests unitaires

### 3.1 API — ce qui doit être couvert

| Module | Cas à tester |
|---|---|
| `config/env` | Variable manquante ⇒ erreur claire ; valeur `CHANGE_ME` refusée hors local ; `COOKIE_SECURE=false` refusé en production ; secret < 32 octets refusé ; listes CSV correctement découpées ; valeurs numériques bornées |
| `lib/crypto` | Hash Argon2id vérifie/échoue ; ré-hachage si paramètres changés ; SHA-256 des jetons ; jeton aléatoire de 32 octets ; **comparaison à temps constant** ; CSRF = HMAC(session) stable et lié à la session |
| `modules/auth/tokens` | JWT : claims attendus, rejet `alg: none`, rejet mauvais `iss/aud`, expiration, vérification avec **rotation de clés** (ancien secret accepté, nouveau signe) |
| `modules/auth/cookies` | Options : `httpOnly`, `secure` selon config, `sameSite`, `path` du refresh, absence de `domain`, `maxAge` seulement avec « remember » |
| `modules/auth/service` | Verrouillage progressif (5 échecs → 30 s → 60 s … plafond), remise à zéro après succès/délai, compte désactivé après mot de passe correct, hachage factice pour e-mail inconnu, rotation du refresh, fenêtre de grâce, rejeu ⇒ famille révoquée |
| `modules/auth/password-policy` | Longueur min/max, mots courants, e-mail/nom, historique |
| `middleware/authorize` | Permission présente/absente, module inconnu, cache invalidé après changement de rôle |
| `modules/roles/normalize` | Cocher `edit` coche `view` ; décocher `view` décoche tout ; module à actions limitées (`dashboard`, `logs`) ; `admin` inchangé |
| `modules/users/service` | Dernier admin (suppression, désactivation, changement de rôle) ; auto-suppression refusée ; e-mail dupliqué (insensible à la casse) ; invitation créée |
| `modules/*/schema` (Zod) | Limites de champs ([API.md](./API.md#51-ressources-et-champs)) ; champs inconnus rejetés ; trim ; coordonnées hors bornes ; `foundedYear` 1800–2100 ; `n` 1–999 |
| `lib/pagination` | Valeurs par défaut, plafond 100, tri autorisé seulement |
| `modules/timelines/sort-year` | Extraction de l'année de `label` (« 1790–1800 », « 1873 », libellé sans année) |
| `modules/logs/fingerprint` | Même erreur ⇒ même empreinte (ids, nombres et chemins normalisés) ; erreurs différentes ⇒ empreintes différentes |
| `modules/monitoring/status` | Seuils → `ok/degraded/down` ; calcul de disponibilité sur 30 jours ; p95 ; ouverture/fermeture d'incident ; **dé-duplication** des alertes ; SSL < `sslDays` |
| `modules/analytics/sync` | Transformation GA4 → lignes `analytics_metrics` ; idempotence (même entrée ⇒ mêmes upserts) ; pays inconnu → `XX`/« Hafa » |
| `lib/storage` | Nom généré, refus de traversée de chemin (`../`), extension forcée |
| `lib/time` | UTC ↔ `Indian/Antananarivo` ; bornes de mois |

**Exemple (service, dépôt doublé)**
```ts
describe('UsersService.remove', () => {
  it("refuse de supprimer le dernier administrateur actif", async () => {
    const repo = fakeUsersRepo([admin({ id: 'a1' })]);
    const svc = new UsersService(repo, clock, audit);
    await expect(svc.remove('a1', { actorId: 'x' })).rejects.toMatchObject({ code: 'LAST_ADMIN_PROTECTED' });
  });
  it("refuse l'auto-suppression", async () => {
    const svc = new UsersService(fakeUsersRepo([admin({ id: 'a1' }), admin({ id: 'a2' })]), clock, audit);
    await expect(svc.remove('a1', { actorId: 'a1' })).rejects.toMatchObject({ code: 'SELF_DELETE_FORBIDDEN' });
  });
});
```

### 3.2 Back office — fonctions et hooks
| Sujet | Cas |
|---|---|
| `api/client` | Ajoute `credentials: 'include'` et `X-CSRF-Token` sur les écritures ; sur `AUTH_TOKEN_EXPIRED` : **un seul** refresh pour N requêtes simultanées puis rejeu ; sur `AUTH_SESSION_REVOKED` : pas de refresh, déconnexion ; erreurs RFC 9457 → erreurs typées |
| `auth/session-channel` | Message `logout` reçu ⇒ état vidé, requêtes annulées, redirection ; aucun accès à `localStorage` |
| `auth/canDo` | Matrice de droits → booléens ; module absent ⇒ faux |
| `lib/format` | Dates en malgache et fuseau `Indian/Antananarivo` ; nombres (`fr-FR`) |
| `features/dashboard/transform` | Heatmap : ordre des lignes, cellules vides ; histogramme : **filtre d'années** (couleur stable par année) ; delta mensuel (positif/négatif/stable) |
| `features/monitoring/transform` | Bande 30 jours (états + glyphes), courbe 24 h/7 j/30 j, seuil de lenteur |
| `features/places/geo` | Conversion pixel ↔ lat/lng, bornes, déplacement au clavier (pas de déplacement) |

### 3.3 Landing
Génération des métadonnées (titre, description, Open Graph, canonique), `sitemap.ts` (toutes les routes publiées), `robots.ts`, parseur de routes (anciens liens `#taona-…` → redirections), découpage de paragraphes, absence de script GA sans consentement.

---

## 4. Tests de composants (Testing Library + MSW)

| Composant | Scénarios |
|---|---|
| **Login** | Champs vides ⇒ messages par champ ; format d'e-mail ; bascule afficher/masquer le mot de passe (`aria-pressed`) ; alerte Caps Lock ; erreur générique 401 ; 423 ⇒ compte à rebours et bouton désactivé puis réactivé ; compte désactivé ; « Tsarovy ahy » envoyé ; focus sur le premier champ en erreur ; `?next=` hors liste blanche ignoré |
| **MatrixOfRights** | Dépendance `view` ↔ autres actions ; rôle `admin` en lecture seule ; création/renommage/suppression d'un rôle ; suppression refusée si utilisé |
| **ResourceTable** | Tri, recherche, filtre, pagination ; mode cartes en mobile ; états vide/chargement/erreur ; suppression + **annulation** (toast) |
| **ResourceForm (Sheet)** | Validation en ligne, compteurs de caractères, `If-Match` envoyé, conflit 412 ⇒ message « quelqu'un a modifié cet élément », fermeture au clavier (Échap), focus piégé et restitué |
| **GuardedRoute** | Anonyme ⇒ login avec `next` ; sans permission ⇒ page 403 ; menu masque les entrées interdites |
| **Charts** | Chaque graphique a une alternative **tableau** (bascule) ; mouvement réduit désactive les animations ; pas d'exception après navigation (démontage propre) |
| **MonitoringPage** | Bandeau global selon l'état ; changement de période ; exécution manuelle d'une vérification ; formulaire de seuils (bornes) |
| **PlacesEditor** | Validation lat/lng, un seul lieu principal, copie du lien/iframe/JSON |

MSW simule l'API (handlers partagés, types issus de `contracts`) ; un test échoue si une requête n'est pas déclarée.

---

## 5. Tests d'intégration API (Supertest + MySQL jetable)

Chaque fichier démarre `createApp(testConfig)` (pas de port réel) contre une base MySQL **9.7** fraîche (Testcontainers, migrations appliquées une fois, nettoyage entre tests).

### 5.1 Authentification et sessions
| Scénario | Attendu |
|---|---|
| Connexion valide | `200`, **deux** `Set-Cookie` : `HttpOnly`, `Secure` (selon config), `SameSite=Strict`, chemins corrects, aucun `Domain` ; corps sans jeton, avec `csrfToken` ; `connection_logs` = `login` ; `last_login_at` mis à jour |
| E-mail inconnu vs mot de passe faux | Même statut, même corps, **temps comparables** |
| 5 échecs | 6ᵉ tentative ⇒ `423` + `Retry-After` ; une tentative correcte pendant le verrou est refusée ; après expiration ⇒ succès |
| Compte désactivé | Mot de passe correct ⇒ `403 AUTH_ACCOUNT_DISABLED` ; faux ⇒ `401` |
| Route privée sans cookie | `401 AUTH_REQUIRED` |
| JWT expiré (horloge avancée) | `401 AUTH_TOKEN_EXPIRED` ; `refresh` ⇒ `200`, nouveaux cookies, ancien refresh invalide |
| **Déconnexion** | `204`, cookies effacés ; **la requête suivante avec l'ancien cookie d'accès (encore non expiré) renvoie `401 AUTH_SESSION_REVOKED`** ; la session est `revoked_at` ≠ null |
| Rejeu d'un refresh tourné | Hors grâce ⇒ `401 AUTH_REFRESH_REUSED` et **toute la famille** révoquée ; dans la grâce ⇒ `200` sans nouvelle rotation |
| Changement de mot de passe | Autres sessions révoquées, courante conservée ; réinitialisation ⇒ toutes révoquées |
| Désactivation / changement de rôle / suppression d'un utilisateur | Ses sessions sont révoquées immédiatement |
| CSRF | Écriture sans `X-CSRF-Token` ⇒ `403` ; jeton d'une autre session ⇒ `403` ; `Origin` non autorisé ⇒ `403` ; `Content-Type` non JSON ⇒ `415` |
| Limiteur de débit | `RATE_LIMIT_AUTH_MAX + 1` ⇒ `429` + `Retry-After` |
| `forgot` | Toujours `202`, même pour un e-mail inconnu ; un seul e-mail envoyé (MailPit/transport mémoire) pour un compte existant ; jeton à usage unique et expiré refusé |
| Invitation | Création d'utilisateur ⇒ e-mail ; acceptation ⇒ compte actif, mot de passe conforme à la politique |

### 5.2 Autorisation
- **Test généré** : on parcourt la table des routes (`router.stack` + métadonnées) et pour **chaque route privée × chaque rôle par défaut**, on vérifie `200/201/204` si la permission existe, `403` sinon ; une route sans `authorize` fait échouer le test.
- Modifier la matrice d'un rôle (`PUT /roles/:id/permissions`) change l'accès **à la requête suivante** (cache invalidé).
- `viewer` : `403` sur toute écriture, `logs`, `mpampiasa`.
- `editor` : peut créer/éditer/publier, `403` sur `DELETE`.

### 5.3 Contenu (pour chaque ressource : persons, pastors, entries, departments, jubilees, places)
| Scénario | Attendu |
|---|---|
| Créer (valide) | `201`, `status: draft`, `version: 1`, `createdBy`, ligne d'audit |
| Valider les limites | `422` avec `errors[]` par champ (longueurs, requis, bornes) |
| Lister | Pagination, tri autorisé seulement (sinon `400`), recherche insensible aux accents (`rakotomanga` trouve `RAKOTOMANGA`), filtres |
| Modifier | `If-Match` obligatoire (`428`), périmé ⇒ `412 CONFLICT_VERSION`, succès ⇒ `version + 1` |
| Doublon | `409 CONFLICT_UNIQUE` (slug, n de jobily, e-mail) |
| Supprimer | `204`, disparaît des listes, **absent du public**, restaurable ; après `SOFT_DELETE_PURGE_DAYS`, purge définitive |
| Publier / dépublier | Passe en `published` ; **le webhook de revalidation est appelé** avec les bonnes tags (serveur factice) ; échec du webhook ⇒ la publication réussit quand même et l'échec est journalisé |
| Frises | Entrée avec personne liée ; suppression de la personne retire le lien ; catégorie requise pour `town-church` |
| Pasteurs | Un seul `isCurrent` publié (le second ⇒ `409`) |
| Lieux | Un seul principal publié ; coordonnées hors bornes ⇒ `422` ; création/suppression exigent `toerana:edit` |
| Médias | Upload valide (JPEG/PNG/WebP) ⇒ variantes générées, EXIF supprimé ; SVG, exécutable renommé en `.jpg`, fichier trop gros, image « bombe » ⇒ `415/413/422` ; ordre ; suppression retire les fichiers |

### 5.4 Utilisateurs et rôles
Création + invitation ; e-mail en double (casse différente) ; changement de rôle révoque les sessions ; **dernier administrateur** (suppression, désactivation, rétrogradation) ⇒ `409 LAST_ADMIN_PROTECTED` ; auto-suppression ⇒ `409` ; rôle `admin` non modifiable ; rôle utilisé non supprimable ; normalisation des permissions côté serveur.

### 5.5 Public
Ne renvoie **que** `published` non supprimé ; DTO sans champs internes (test de « fuite » : aucun `email`, `status`, `createdBy`, `version`, `passwordHash`) ; aucun `Set-Cookie` ; `Cache-Control` + `ETag` (`304` sur `If-None-Match`) ; `404` pour un brouillon ; tri chronologique des frises ; `GET /public/places/main` ; `GET /public/sitemap`.

### 5.6 Tableau de bord, logs, monitoring
- Analytics : agrégats corrects à partir de lignes `analytics_metrics` fixées ; mois sans donnée ⇒ zéros ; `sync` : limite de débit, idempotence, GA4 simulé (serveur MSW) ; sans configuration GA4 ⇒ états vides, pas d'erreur 500.
- Logs : filtres (`range`, `event`, `level`, `q`), pagination, export CSV (échappement, plafond), résolution d'une erreur ; chaque erreur 5xx provoquée crée/incrémente une ligne `error_logs` (même empreinte ⇒ `occurrences + 1`).
- Monitoring : serveur HTTP factice (OK / lent / 500 / timeout) ⇒ statuts et incidents corrects ; ouverture et fermeture d'incident ; **une seule alerte** par incident ; `PUT /monitoring/settings` borné ; `run` limité en débit.

### 5.7 Transversal
Forme d'erreur RFC 9457 sur toutes les erreurs ; `X-Request-Id` renvoyé et présent dans les logs ; en-têtes de sécurité ; arrêt propre ; `GET /health/ready` ⇒ `503` base coupée ; `openapi.json` valide et couvre toutes les routes.

---

## 6. Tests d'intégrité des données (MySQL réel)

### 6.1 Contraintes de base
| Test | Attendu |
|---|---|
| E-mail actif unique | Deux comptes de même e-mail (casse différente) ⇒ erreur d'unicité ; **après suppression logique** du premier, le même e-mail est de nouveau utilisable |
| Un seul pasteur « ankehitriny » publié | Deux publiés avec `is_current` ⇒ violation `uq_pastors_one_current` ; un brouillon ou supprimé ne compte pas |
| Un seul lieu principal publié | idem `uq_places_one_main` |
| Slugs uniques parmi les actifs | Doublon refusé ; réutilisable après suppression logique |
| `CHECK` | Latitude/longitude hors bornes, `end_year < start_year`, `n` hors 1–999, `founded_year` hors 1800–2100 ⇒ rejet |
| Énumérations | Valeur inconnue de `status`/`event`/`level` ⇒ rejet (mode SQL strict) |
| FK `RESTRICT` | Supprimer un rôle/groupe référencé ⇒ rejet |
| FK `CASCADE` | Supprimer un utilisateur supprime ses sessions et jetons ; supprimer une personne supprime les liens frise ↔ personne ; supprimer une frise supprime ses catégories |
| FK `SET NULL` | Supprimer un utilisateur conserve les lignes d'audit/de logs avec `user_id = NULL` |
| `UNIQUE (refresh_token_hash)` | Deux sessions avec le même hash ⇒ rejet |
| Collation | Recherche `rakotomanga` = `RAKOTOMANGA` = `Rakótomanga` ; caractères malgaches et typographiques (`’`, `«`, `»`, accents) stockés et relus **à l'identique** (aller-retour `utf8mb4`) |
| Dates | Aller-retour **UTC** inchangé quel que soit `TZ` du processus ; `DATETIME(3)` conserve les millisecondes |

### 6.2 Invariants métier (concurrence incluse)
| Test | Attendu |
|---|---|
| Dernier administrateur | Deux administrateurs ; deux requêtes **simultanées** qui désactivent chacune l'autre ⇒ **exactement une** réussit (transaction + `FOR UPDATE`) ; il reste un admin actif |
| Permissions | Après n'importe quelle suite d'opérations sur les rôles, le rôle `admin` possède **toutes** les permissions du catalogue |
| Cohérence `view` | Aucun rôle n'a une action d'écriture sans `view` sur le même module |
| Versions | Deux `PATCH` concurrents avec la même `version` ⇒ un seul réussit |
| Transactions | Échec au milieu d'une création avec médias/liens ⇒ rollback complet (aucune ligne orpheline) |
| Médias orphelins | Après suppression définitive d'un propriétaire, la purge supprime les lignes `media` **et** les fichiers |
| Suppression logique | Un élément supprimé n'apparaît ni dans les listes, ni dans le public, ni dans les recherches, mais reste restaurable ; l'audit conserve l'historique |

### 6.3 Migrations et seed
| Test | Attendu |
|---|---|
| Migrations sur base vide | Toutes appliquées sans erreur, dans l'ordre |
| Dérive de schéma | `drizzle-kit check` : le schéma TypeScript = le schéma réel |
| Migration depuis la version précédente | Charger un dump « N-1 », migrer, exécuter les tests d'intégration |
| Seed idempotent | Deux exécutions ⇒ mêmes comptes de lignes (permissions = catalogue ; **26 olona, 10 mpitandrina, 27 + 22 entrées de frise, 12 sampana, 7 jobily** avec `SEED_CONTENT`) ; aucun doublon |
| Référentiel | Rôles `admin/editor/viewer` présents avec leur matrice, 2 frises + catégories, vérifications de monitoring, paramètres par défaut |
| Contenu historique | Aucune entrée sans texte requis ; liens frise ↔ personnes valides ; tout est `published` |
| Plans de requêtes | `EXPLAIN` des requêtes de liste sur tables volumineuses (`connection_logs`, `monitor_results`, `audit_log`) : pas de balayage complet sur les jeux de 100 000 lignes générés |

### 6.4 Tests de restauration
Trimestriel (et automatisé en nuit sur la CI avec un jeu de données de test) : sauvegarde → base vide → restauration → `CHECK TABLE` → comptage par table identique → connexion d'un administrateur → lecture publique cohérente → médias présents. Résultat consigné dans `docs/restore-log.md`.

---

## 7. Sécurité

Ces tests encodent la politique de [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md#12-vérifications-automatiques-de-cette-politique) et **bloquent la CI** :

| # | Test | Outil |
|---|---|---|
| S1 | Après connexion : `document.cookie` sans jeton ; `localStorage`, `sessionStorage`, IndexedDB sans JWT / refresh / mot de passe | Playwright |
| S2 | Attributs des cookies (HttpOnly, Secure hors local, SameSite=Strict, Path, pas de Domain) | Supertest + Playwright |
| S3 | **Déconnexion multi-onglets** (voir §8, scénario E2) | Playwright |
| S4 | Rejeu de refresh ⇒ famille révoquée | Supertest |
| S5 | Toute route privée déclare une permission (test de couverture des routes) | Vitest |
| S6 | Champs inconnus rejetés ; aucun DTO ne contient `passwordHash`, jeton, e-mails tiers | Supertest |
| S7 | En-têtes de sécurité et CSP sur API, landing, admin | Supertest / Playwright |
| S8 | Pas de redirection ouverte (`?next=//evil.example`) | Playwright |
| S9 | Injection : chaînes `' OR 1=1 --`, `<script>` dans chaque champ texte ⇒ stockées comme texte, rendues échappées (jamais exécutées) | Supertest + Playwright |
| S10 | Upload : SVG, double extension, bombe de décompression, nom de fichier avec `../` | Supertest |
| S11 | Journaux : aucun cookie, mot de passe ni jeton dans les logs (capture de pino) | Vitest |
| S12 | `npm audit --omit=dev` (haut/critique) ; `gitleaks` ; vérification que `.env*` n'est pas suivi | CI |
| S13 | `/metrics` et `/docs` absents côté public en configuration de production | Supertest |

---

## 8. Tests E2E (Playwright)

Environnement : API + landing + back office réels, base MySQL jetable (Testcontainers ou service CI), SMTP simulé (MailPit), serveur GA4/Sentry simulé. Navigateurs : Chromium, Firefox, WebKit ; viewports 1280×800 et 390×844. Pattern **Page Object** ; données créées par l'API (pas par l'interface) quand ce n'est pas l'objet du test.

| ID | Parcours | Critères d'acceptation couverts |
|---|---|---|
| **E1** | Connexion valide, lien profond `#/logs`, rechargement conserve la session, « Tsarovy ahy » ⇒ cookie persistant | RF-1 (1,4,7) |
| **E2** | **Deux onglets du même contexte connectés ; déconnexion dans l'onglet A ⇒ l'onglet B est redirigé vers la connexion en < 2 s ; un `fetch` manuel depuis B avec les anciens cookies ⇒ 401 ; l'historique « précédent » ne ré-affiche aucune donnée privée** | RF-1 (6), E4 |
| E2b | Variante « canal indisponible » : `BroadcastChannel` neutralisé ⇒ B est déconnecté au plus tard à la prochaine pulsation / au retour de focus / à la première requête | E4 (filet) |
| E3 | Échecs répétés ⇒ verrouillage avec compte à rebours ; un compte désactivé est refusé | RF-1 (1,3) |
| **E4** | Inspection des stockages après connexion (S1) | E3 |
| E5 | Éditeur : crée une personne (brouillon) → ajoute une photo → publie → **la landing affiche la personne en < 60 s** → dépublie → disparaît | RF-3, RF-4 |
| E6 | Suppression avec **annulation** (toast) ; suppression sans annulation puis restauration via l'API | RF-3 (4) |
| E7 | Concurrence : deux éditeurs modifient le même élément ⇒ le second voit « quelqu'un a modifié cet élément » | RF-3 (5) |
| E8 | Viewer : menu réduit, accès direct à `#/mpampiasa` ⇒ page 403, API ⇒ 403 | RF-2 (1,2) |
| E9 | Admin : crée un rôle, coche une écriture ⇒ « view » se coche ; assigne à un utilisateur ; l'utilisateur est déconnecté puis retrouve ses nouveaux droits | RF-2 (5), §4.4 |
| E10 | Dernier administrateur et auto-suppression refusés avec message | RF-2 (3,4) |
| E11 | Tableau de bord : changement de mois, filtre d'années (couleurs stables), bascule graphique/tableau, chiffres identiques au jeu de données seedé | RF-5 |
| E12 | Monitoring : période 24 h/7 j/30 j, exécution d'une vérification, seuil trop strict ⇒ bandeau « dégradé » | RF-6 |
| E13 | Lieux : un seul principal publié ; la landing affiche le lien d'itinéraire du lieu principal | RF-7 |
| E14 | Logs : une connexion échouée apparaît dans « Logs fidirana » ; une erreur provoquée apparaît dans « Logs hadisoana » | RF-8 |
| E15 | Landing : navigation des frises, pages de détail, olona/mpitandrina/sampana/jobily, carte ; `prefers-reduced-motion` ; aucun appel GA avant consentement ; GA après acceptation | PRD §5.1, §7 |
| E16 | Mobile (390 px) : aucune barre de défilement horizontale ; tableaux en cartes ; menu latéral | PRD §7 |

**Accessibilité** : `@axe-core/playwright` sur chaque page clé (aucune violation `serious`/`critical`) + parcours clavier complet de la connexion et d'un formulaire (focus visible, ordre logique, piège de focus des dialogues, Échap).

**Performance (landing)** : Lighthouse CI en mode mobile simulé 4G — LCP ≤ 2,5 s, CLS ≤ 0,1, accessibilité ≥ 95, SEO ≥ 95 ; budget de JS initial vérifié.

---

## 9. Données et environnements de test

- **Fabriques** (`tests/fixtures`) : `userFactory`, `roleFactory`, `personFactory`… avec valeurs réalistes en malgache et cas limites (300 caractères, accents, apostrophes typographiques).
- **Horloge** injectée (`clock.now()`), **identifiants** et **hasards** injectables ; tests de durée sans `sleep`.
- **Configuration de test** (`tests/helpers/config.ts`) : durées courtes (ex. TTL d'accès 2 s, verrou 1 s) fournies par cette configuration, jamais écrites dans les tests.
- **Mots de passe de test** générés par fabrique ; jamais réutilisés d'un environnement réel ; aucun secret dans le dépôt.
- **Parallélisme** : fichiers d'intégration séquentiels sur une base partagée, ou une base par worker (`CREATE DATABASE test_<worker>`).

## 10. Intégration continue

Voir [SETUP.md](./SETUP.md#64-intégration-continue-githubworkflowsciyml-résumé). Ordre : `lint` → `typecheck` → unitaires/composants → `build` → intégration + intégrité → E2E → audit/gitleaks. Une PR ne fusionne que si **tout** est vert ; un test instable est corrigé ou mis en quarantaine **avec un ticket** (jamais ignoré silencieusement). Nuit : E2E complet 3 navigateurs, restauration automatisée, `npm audit` complet.

## 11. Traçabilité exigences → tests

| Exigence ([PRD.md](./PRD.md#6-exigences-fonctionnelles-clés-et-critères-dacceptation)) | Tests |
|---|---|
| RF-1 Authentification | §3.1 (auth), §4 (Login), §5.1, S1–S4, E1–E4 |
| RF-2 Droits | §3.1 (authorize, normalize, users), §4 (Matrix, GuardedRoute), §5.2, §5.4, §6.2, E8–E10 |
| RF-3 Contenu | §3.1 (schémas), §4 (Table, Form), §5.3, §6.1–6.2, E5–E7 |
| RF-4 Photos | §3.1 (storage), §5.3 (Médias), S10, E5 |
| RF-5 Tableau de bord | §3.2, §4 (Charts), §5.6, E11 |
| RF-6 Monitoring | §3.1 (status), §4, §5.6, E12 |
| RF-7 Lieux | §3.2 (geo), §4, §5.3, §6.1, E13 |
| RF-8 Journaux | §3.1 (fingerprint), §5.6, E14 |
| Exigences non fonctionnelles | Lighthouse CI, axe, E15–E16, §6.4 (restauration) |

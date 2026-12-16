# ARCHITECTURE

Documents liés : [PRD.md](./PRD.md) · [DATABASE.md](./DATABASE.md) · [API.md](./API.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [SETUP.md](./SETUP.md)

---

## 1. Vue d'ensemble

Trois applications TypeScript dans un **monorepo npm workspaces**, une base MySQL, quelques services externes. Les deux fronts ne parlent qu'à l'API ; seul l'API parle à la base.

```mermaid
flowchart LR
  V[Visiteur] -->|HTTPS| WEB[apps/web<br/>Next.js 16 · SSR/ISR]
  T[Équipe de l'église] -->|HTTPS| ADM[apps/admin<br/>React 19 SPA]
  WEB -->|"GET /api/v1/public/* (serveur → serveur)"| API
  ADM -->|"/api/v1/* même origine · cookies httpOnly"| API[apps/api<br/>Express 5 · Node 26]
  API --> DB[(MySQL 9.7 LTS)]
  API --> FS[(Stockage médias<br/>disque de l’API)]
  API -->|Data API| GA[Google Analytics 4]
  API -->|SMTP| MAIL[E-mail transactionnel]
  API -->|"POST /revalidate (secret)"| WEB
  WEB -. erreurs/perfs .-> SEN[Sentry]
  ADM -. erreurs/perfs .-> SEN
  API -. erreurs/perfs .-> SEN
  API -->|":9100/metrics (interne)"| PROM[Prometheus / Grafana]
  V -. gtag après consentement .-> GA
```

### Principes
1. **L'API est la seule source de vérité** (contenu, droits, sessions). Les fronts n'ont aucune donnée en dur.
2. **Contrat unique** : `packages/contracts` (schémas Zod → types TS + OpenAPI). Un changement d'API casse la compilation des fronts avant de casser la production.
3. **Lecture publique rapide, écriture protégée** : la landing est rendue côté serveur avec ISR ; l'écriture exige cookies + CSRF + permission.
4. **Zéro valeur en dur** : configuration par variables d'environnement validées au démarrage (voir [SETUP.md](./SETUP.md)).
5. **Dégradation gracieuse** : si l'API tombe, la landing sert la dernière version rendue.
6. **Observabilité intégrée dès le jour 1** : logs structurés, erreurs, métriques, vérifications synthétiques.

---

## 2. Versions de référence

Vérifiées le **3 décembre 2026** (`npm view <paquet> version`, pages de versions officielles). À revérifier à l'initialisation du dépôt ; épingler les versions exactes dans `package-lock.json`.

| Composant | Version | Remarque |
|---|---|---|
| Node.js | **26.x LTS** (« Lithium ») | Fichier `.nvmrc` + champ `engines`. Node 24 reste LTS en repli. |
| TypeScript | **7.0.2** | `strict` activé. Repli documenté : 6.0.x si un outil n'est pas encore compatible (voir [DEBUGGING.md](./DEBUGGING.md)). |
| Express | **5.3.0** | Les erreurs de handlers `async` sont propagées automatiquement. |
| Next.js | **16.5.0** | App Router, Turbopack, `proxy.ts` (ex-`middleware.ts`). Suivre les versions de sécurité mensuelles. |
| React / React DOM | **19.3.1** | Même version dans `web` et `admin`. |
| Vite (admin) | **8.4.1** + `@vitejs/plugin-react` 6.3.1 | |
| React Router (admin) | **8.5.3** | Mode « bibliothèque » (SPA). |
| MySQL | **9.7 LTS** (9.7.4) | Dernier LTS (5 ans de support premier). L'Innovation 26.x n'est pas recommandée en production. 8.4 LTS reste supporté. |
| mysql2 / Drizzle ORM | 3.26.1 / **0.45.4** (+ drizzle-kit 0.31.11) | Drizzle est < 1.0 : version **exacte** épinglée. |
| Zod | **4.6.7** | |
| Auth | `argon2` 0.45.2 · `jose` 6.2.19 | |
| Sécurité HTTP | `helmet` 8.3.0 · `cors` 2.8.6 · `cookie-parser` 1.4.7 · `express-rate-limit` 8.7.5 | |
| Logs / métriques | `pino` 10.4.0 · `pino-http` 11.0.0 · `prom-client` 15.1.3 | |
| Monitoring erreurs | `@sentry/node` · `@sentry/nextjs` · `@sentry/react` **11.23.0** | |
| Données front (admin) | `@tanstack/react-query` 5.108.4 · `chart.js` 4.6.2 · `chartjs-chart-matrix` 3.1.0 | |
| Planification | Planificateur interne (`apps/api/src/jobs`, historique `job_runs`, verrou MySQL) | Pas de dépendance ; `croner` envisagé si des expressions cron deviennent nécessaires |
| Médias | `sharp` 0.35.6 (formulaires lus par Node, signature vérifiée par l’API) | |
| E-mail | `nodemailer` 10.6.3 | |
| Noms de fichiers, corrélation des requêtes | `ulid` 3.0.2 | Les clés des tables sont attribuées par MySQL |
| Documentation API | `@asteasolutions/zod-to-openapi` 9.1.0 · `swagger-ui-express` 5.0.1 | |
| Tests | `vitest` 5.1.2 · `supertest` 7.3.2 · `testcontainers` + `@testcontainers/mysql` 12.2.2 · `@playwright/test` 1.65.2 · `@testing-library/react` 16.3.3 · `msw` 3.0.8 · `@axe-core/playwright` 4.14.1 | |
| Qualité | `eslint` 10.16.0 · `typescript-eslint` 8.74.0 · `prettier` 3.10.1 · `husky` 9.1.7 · `lint-staged` 17.6.3 · `@commitlint/cli` 21.3.0 | |
| Landing (scènes) | `gsap` 3.15.1 · `three` 0.187.0 | Repris du prototype, chargés à la demande. |
| Internationalisation | `next-intl` **4.16.3** (landing) · `use-intl` **4.15.1** (back office, même format de messages ICU ; version tirée par `next-intl`) | Voir ADR-011. |
| Adaptateurs de traduction (optionnels, **un seul installé** après le pilote) | `@anthropic-ai/sdk` 1.16.0 · `@google-cloud/translate` 10.3.0 · `deepl-node` 2.0.0 | Chargés uniquement si `TRANSLATION_PROVIDER` les désigne ; ajout de dépendance soumis à validation ([AGENTS.md](./AGENTS.md)). |

---

## 3. Structure du dépôt

```
fjkm-antanetibe/
├── apps/
│   ├── api/                 # Express 5 + TypeScript (backend)
│   ├── web/                 # Next.js 16 (landing publique)
│   └── admin/               # React 19 + Vite 8 (back office)
├── packages/
│   ├── contracts/           # Schémas Zod, types, constantes de domaine (modules, actions, rôles), registre des champs traduisibles, générateur OpenAPI
│   ├── i18n/                # Textes d'interface : messages/{mg,fr,en}/{common,landing,admin}.json (ICU), UI_LOCALES, outils de vérification des clés
│   ├── config/              # tsconfig.base.json, eslint.config.base.js, prettier
│   ├── design-tokens/       # jetons CSS + miroir TypeScript (voir DESIGN.md)
│   └── ui/                  # composants React du back office
├── infra/
│   ├── docker-compose.dev.yml   # développement tout-Docker : MySQL, Redis, MailPit + api, web, admin (pas de reverse proxy)
│   ├── docker-compose.prod.yml  # production : l'API seulement (MySQL, Redis, reverse proxy et frontends sont gérés sur le serveur)
│   ├── Dockerfile  Dockerfile.dev   # image de l'API (Alpine) · image Node commune du développement
│   └── backup/              # sauvegarde / restauration manuelles (base + photos)
├── .github/workflows/       # CI (lint, typecheck, tests, build, audit)
├── .nvmrc  package.json  tsconfig.json
├── README.md  PRD.md  …     # documents (voir README)
```

### 3.1 `apps/api`
```
apps/api/
├── src/
│   ├── server.ts                 # point d'entrée : charge la config, démarre HTTP + tâches
│   ├── app.ts                    # fabrique Express (testable sans réseau)
│   ├── config/
│   │   ├── env.ts                # lecture + validation Zod de process.env (échec immédiat si invalide)
│   │   ├── index.ts              # objet `config` typé, immuable — SEUL accès à l'environnement
│   │   └── monitor-checks.ts     # définition des cibles de supervision (URLs issues de `config`)
│   ├── db/
│   │   ├── client.ts             # pool mysql2 + Drizzle
│   │   ├── schema/               # tables Drizzle (une par fichier)
│   │   ├── migrations/           # SQL généré par drizzle-kit (versionné)
│   │   └── seed/                 # import du contenu historique, rôles, permissions
│   ├── modules/                  # un dossier par domaine métier
│   │   ├── auth/                 # routes, controller, service, repository, schémas
│   │   ├── users/  roles/  permissions/
│   │   ├── persons/  pastors/  timelines/  departments/  jubilees/  groups/
│   │   ├── media/  places/
│   │   ├── languages/  translations/  glossary/   # langues, flux de traduction (états, approbation, péremption), glossaire
│   │   ├── logs/  audit/
│   │   ├── monitoring/           # checks, résultats, incidents, alertes
│   │   ├── analytics/            # client GA4, synchronisation, agrégats
│   │   ├── public/               # lecture publique (DTO réduits, cache HTTP)
│   │   └── health/
│   ├── middleware/               # request-id, logger, security, cors, csrf, authenticate, authorize, rate-limit, validate, error-handler
│   ├── lib/                      # crypto, ids (ULID), time, mailer, storage, sentry, metrics, pagination
│   │   └── translation-provider/ # interface `TranslationProvider` + adaptateurs (none, llm, mt, nllb) ; contrôles post-traduction
│   ├── jobs/                     # tâches croner : sync GA4, vérifications, purge, alertes, lot de suggestions de traduction
│   └── cli/                      # create-admin, rotate-secrets-check, purge
├── tests/                        # unit/ integration/ integrity/ fixtures/ (voir TESTING.md)
├── drizzle.config.ts  vitest.config.ts  tsconfig.json  .env.example
```

**Architecture en couches (par module)** — le sens des dépendances ne va que vers le bas :

```
routes  →  controller  →  service  →  repository  →  db (Drizzle)
 (HTTP)    (parse/DTO)    (règles)    (SQL typé)
```
- *routes* : chemin, méthode, `authorize(module, action)`, `validate(schema)`.
- *controller* : traduit HTTP ↔ service, jamais de SQL ni de règle métier.
- *service* : règles métier (dernier admin, publication, verrouillage de compte), transactions, audit.
- *repository* : requêtes ; aucun accès hors de cette couche.

### 3.2 `apps/web` (Next.js)
```
apps/web/
├── src/
│   ├── app/                      # App Router
│   │   ├── [locale]/             # segment de langue : /mg, /fr, /en (valeurs issues de GET /public/languages, liste blanche)
│   │   │   ├── layout.tsx        # <html lang dir>, polices, métadonnées + hreflang, consentement, Sentry, NextIntlClientProvider
│   │   │   ├── page.tsx          # accueil (frises, verset)
│   │   │   ├── fiainana/ fanorenana/ olona/ mpitandrina/ sampana/[slug]/ jobily/ toerana/
│   │   │   ├── taona/[id]/page.tsx   # détail d'une entrée de frise
│   │   │   └── not-found.tsx  error.tsx
│   │   ├── api/revalidate/route.ts   # reçoit le webhook de l'API (secret partagé) ; tags avec langue
│   │   ├── sitemap.ts  robots.ts  # sitemap avec alternates par langue
│   ├── components/               # design system (voir DESIGN.md) ; scènes 3D en `dynamic(..., { ssr:false })`
│   ├── lib/                      # client API serveur (fetch + tags de cache), analytics, consentement
│   ├── config/env.ts             # validation Zod des variables (publiques et serveur)
│   ├── i18n/                     # routing (langues, langue par défaut), request config, détection (cookie → Accept-Language → mg)
│   └── components/LanguageSwitcher.tsx
├── instrumentation.ts  instrumentation-client.ts  sentry.*.config.ts
├── proxy.ts                      # en-têtes de sécurité / CSP à nonce
├── next.config.ts  .env.example
```
Données : composants serveur qui appellent `API_INTERNAL_URL` ; chaque requête porte des **tags de cache** (`timeline:town-church`, `persons`…) ; le webhook `/api/revalidate` invalide les tags concernés lors d'une publication.

### 3.3 `apps/admin` (React SPA)
```
apps/admin/
├── src/
│   ├── main.tsx  App.tsx  router.tsx
│   ├── config/env.ts  defaults.ts    # seule porte d'entrée de la configuration
│   ├── api/                          # client fetch typé (credentials: 'include', X-CSRF-Token, refresh single-flight)
│   ├── auth/                         # AuthProvider, useAuth, canDo(), BroadcastChannel, heartbeat, garde de routes
│   ├── features/
│   │   ├── dashboard/  resources/  access/  logs/  monitoring/  places/  login/
│   │   ├── translations/             # onglets de langue, vue côte à côte, file « à relire », couverture
│   │   ├── languages/                # Fiteny : langues, glossaire
│   ├── components/                   # design system (Button, Field, Table, Sheet, Dialog, Toast, Chart…)
│   ├── styles/                       # tokens.css (voir DESIGN.md), base.css, modules CSS
│   ├── i18n/                         # IntlProvider (use-intl), choix de langue (profil → navigateur → mg), chargement des messages
│   └── lib/                          # formatage dates (Indian/Antananarivo), a11y, charts (Chart.js)
├── index.html  vite.config.ts  .env.example
```

---

## 4. Décisions d'architecture (ADR)

### ADR-001 — Monorepo npm workspaces avec contrat partagé
**Statut** : Accepté · **Date** : 3 déc. 2026

**Contexte.** Trois applications TypeScript partagent types, constantes de droits (modules, actions) et schémas de validation. Équipe réduite (1–3 personnes).

| Option | Complexité | Cohérence des types | Outillage |
|---|---|---|---|
| **A. Monorepo npm workspaces + `packages/contracts`** | Faible | Excellente (un seul schéma) | npm uniquement |
| B. Trois dépôts + paquet npm publié | Moyenne | Bonne mais versionnage à gérer | Registry privé |
| C. Monorepo Nx/Turborepo | Moyenne | Excellente | Outil de plus à apprendre |

**Décision** : A. **Compromis** : pas de cache de build distribué (inutile à cette taille). **Conséquences** : un `npm run check` valide tout ; si le build devient lent, Turborepo s'ajoute sans changer la structure. **Actions** : [ ] créer les workspaces ; [ ] `contracts` compilé en ESM + types ; [ ] CI sur `npm run check`.

### ADR-002 — API REST Express 5 + Zod, découpage par modules et couches
**Contexte.** Besoin d'un backend Node/TypeScript simple, lisible par des contributeurs non spécialistes, avec validation stricte.

| Option | Maturité | Courbe | Remarque |
|---|---|---|---|
| **A. Express 5** | Très élevée | Faible | Demandé par le projet ; async natif depuis v5 |
| B. Fastify | Élevée | Faible | Plus rapide, mais hors cahier des charges |
| C. NestJS | Élevée | Forte | Trop de cérémonie pour ce périmètre |

**Décision** : A, avec **Zod** comme unique source de validation et de génération OpenAPI ; couches routes → controller → service → repository. **Conséquences** : discipline d'équipe nécessaire (Express ne l'impose pas) ; la règle « pas de SQL hors repository » est vérifiée en revue et par une règle ESLint `no-restricted-imports`. **Actions** : [ ] gabarit de module ; [ ] règle ESLint ; [ ] `app.ts` exporté pour Supertest.

### ADR-003 — Landing en Next.js (SSR + ISR) plutôt que SPA

> **2026-12-08** : la CSP à nonce ([AUTHENTICATION & SECURITY §9.1](./AUTHENTICATION%20%26%20SECURITY.md)), prioritaire, impose de rendre chaque page **à la requête** : un HTML figé ne porterait pas le nonce. Le cache et la revalidation par étiquettes s'appliquent désormais aux **lectures de l'API**, plus au HTML.
**Contexte.** Le prototype est une SPA Vite. Le public a besoin de SEO (recherche d'un nom, d'une date), de partage (Open Graph) et de rapidité sur réseau lent.

| Option | SEO/partage | Perf mobile | Coût |
|---|---|---|---|
| **A. Next.js App Router, rendu serveur + ISR** | Excellent | Excellent (HTML pré-rendu) | Migration du prototype |
| B. Garder la SPA Vite | Faible (contenu injecté en JS) | Moyen | Aucun |
| C. Génération 100 % statique | Excellent | Excellent | Publication = rebuild complet |

**Décision** : A. Les pages sont rendues côté serveur avec **tags de cache** ; l'API déclenche une **revalidation à la demande** à la publication (`REVALIDATE_URL`). Les scènes GSAP/Three (hero, prière, colombe, jubilé, frise) restent des composants clients chargés à la demande, désactivés si `prefers-reduced-motion`. **Conséquences** : un serveur Node de plus à exploiter ; hydratation à surveiller ; mises à jour de sécurité Next.js à appliquer rapidement. **Actions** : [ ] porter le routage hash (`#taona-<id>`) vers des routes réelles avec redirections ; [ ] sitemap dynamique ; [ ] budgets de performance en CI.

### ADR-004 — Back office en React + Vite (SPA), pas en Next.js
**Contexte.** Interface privée, derrière login, sans besoin de SEO, très interactive (tableaux, graphiques, formulaires).

**Décision** : SPA React 19 + Vite 8, React Router en mode bibliothèque, TanStack Query pour l'état serveur, Chart.js pour les graphiques. **Alternatives écartées** : Next.js (rendu serveur inutile derrière login, surface d'attaque et d'exploitation accrue) ; Tailwind/shadcn (le design system du prototype repose déjà sur des tokens CSS, voir [DESIGN.md](./DESIGN.md)). **Conséquences** : bundle statique servi par le reverse proxy ; la sécurité repose sur l'API (jamais sur le masquage d'UI). **Actions** : [ ] garde de routes basée sur `canDo()` ; [ ] découpage par route (`lazy`) ; [ ] Chart.js chargé seulement pour tableau de bord et monitoring.

### ADR-005 — Authentification par cookies httpOnly, même origine via reverse proxy
**Contexte.** Exigence : jetons dans des cookies `httpOnly` + `Secure`, **aucun jeton dans `localStorage`**, déconnexion simultanée de tous les onglets. Détail complet : [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md).

| Option | Sécurité XSS | CSRF | Complexité |
|---|---|---|---|
| **A. JWT d'accès court + jeton de refresh opaque rotatif, deux cookies httpOnly, session validée côté serveur** | Jetons invisibles de JS | Maîtrisé (SameSite=Strict + Origin + jeton CSRF en mémoire) | Moyenne |
| B. Session serveur classique (identifiant opaque unique) | Idem | Idem | Faible, mais état à chaque requête |
| C. JWT dans `localStorage` | **Exposé au XSS** | Aucun | Faible — **refusé** |

**Décision** : A, servi **sur la même origine** que le back office (`https://admin.<domaine>/api/v1` proxifié vers l'API) : pas de CORS en production, `SameSite=Strict` fonctionnel, préfixes `__Host-`/`__Secure-`. Déconnexion multi-onglets via `BroadcastChannel` + invalidation côté serveur + 401 `AUTH_SESSION_REVOKED`. **Conséquences** : le reverse proxy fait partie de l'architecture ; le développement local utilise le proxy Vite. **Actions** : [ ] table `sessions` ; [ ] middleware `authenticate` ; [ ] client API admin avec refresh *single-flight* (Web Locks).

### ADR-006 — MySQL 9.7 LTS avec Drizzle ORM et migrations versionnées
**Contexte.** Base relationnelle demandée ; contenu fortement relationnel (frises ↔ personnes, droits), volumétrie faible (milliers de lignes).

| Option | Typage | Migrations | Risque |
|---|---|---|---|
| **A. Drizzle ORM + drizzle-kit** | Excellent, SQL explicite | SQL versionné | Version < 1.0 → épingler |
| B. Prisma | Excellent | Fiables | Moteur supplémentaire, abstraction plus lourde |
| C. Knex / SQL brut | Moyen | Manuelles | Plus de code à maintenir |

**Décision** : A, pool `mysql2`, **UTC** partout, `utf8mb4`, `InnoDB`, clés `INT UNSIGNED AUTO_INCREMENT`. Détail : [DATABASE.md](./DATABASE.md). **Conséquences** : les migrations sont du SQL relu en PR ; pas de modification manuelle de la base en production. **Actions** : [ ] schéma initial ; [ ] seed idempotent ; [ ] job de sauvegarde.

### ADR-007 — Monitoring : Sentry + Prometheus + logs JSON + vérifications synthétiques
**Contexte.** Exigence : monitoring par paquets côté backend **et** frontend ; le back office doit aussi afficher la santé du site.

| Couche | Outil | Rôle |
|---|---|---|
| Erreurs & traces (api/web/admin) | **Sentry SDK** (`@sentry/node`, `@sentry/nextjs`, `@sentry/react`) via `SENTRY_DSN` | Exceptions, performance, release, sourcemaps. Compatible GlitchTip auto-hébergé. |
| Logs | **pino** + `pino-http` | JSON, `requestId`, redaction des secrets/cookies |
| Métriques API | **prom-client** sur port interne `METRICS_PORT` | Métriques par défaut du paquet (boucle d'événements, mémoire, processus) ; aucune mesure maison |
| Web Vitals | Landing : `useReportWebVitals` (module embarqué par Next) → GA4 après accord ; back office : Sentry Browser Tracing | LCP, INP, CLS réels |
| Disponibilité du site | Module `monitoring` (croner + `fetch` + `tls`) → tables `monitor_*` | Alimente la page « Fanaraha-maso ny tranonkala » et les alertes |

**Décision** : combiner ces outils. **Conséquences** : le DSN, les taux d'échantillonnage et les seuils sont en configuration ; sans DSN, le SDK est inactif (développement). Les vérifications synthétiques ne remplacent pas une surveillance **externe** : prévoir un moniteur indépendant (UptimeRobot, Better Stack…) qui surveille l'API elle-même. **Actions** : [ ] initialiser Sentry en premier import ; [ ] dashboard Grafana de base ; [ ] alertes e-mail.

### ADR-008 — Analytics : GA4 comme source, agrégats mis en cache dans MySQL
**Contexte.** Le tableau de bord affiche visiteurs, pays, heatmap pages × jours, histogramme mensuel et clics. La Data API de GA4 a des quotas et de la latence.

**Décision** : la landing envoie ses évènements à GA4 (gtag, après consentement, évènement `button_click` avec `button_name`) ; une tâche planifiée de l'API **synchronise chaque nuit** (et à la demande, limitée) les agrégats vers `analytics_metrics` ; le tableau de bord lit **uniquement MySQL**. **Conséquences** : données J-1 (pas de temps réel) ; l'API détient une clé de compte de service (variable d'environnement). **Alternative écartée** : appeler GA4 à chaque ouverture du tableau (lent, quotas). **Actions** : [ ] client Data API ; [ ] job idempotent (upsert par date/métrique/dimension) ; [ ] mode « sans GA4 » avec états vides.

### ADR-009 — Médias : stockage abstrait, ré-encodage serveur
**Décision** : fichiers sur le disque de l’API (`apps/api/var/media`, pas de stockage objet), hors du dossier web et envoyés par la route `GET /api/v1/public/media/{fichier}`, noms générés (ULID), types vérifiés par signature (premiers octets), ré-encodage `sharp` (suppression EXIF, WebP + variantes responsives), taille max par configuration. **Conséquences** : sauvegarde des médias au même titre que la base ; CDN optionnel plus tard.

### ADR-010 — Déploiement : conteneurs sur un VPS derrière un reverse proxy
**Décision** : en production, **seul le backend (l'API) tourne dans Docker** (Compose, image Alpine, réseau « host » sur `127.0.0.1`, volume des photos) ; MySQL, Redis, le reverse proxy (TLS) et les deux frontends sont installés et gérés par l'exploitant sur le serveur ; sauvegardes manuelles, à copier hors du serveur. En développement, MySQL, Redis et les trois applications tournent dans Docker, sans reverse proxy. **Conséquences** : une seule instance d'API (limiteurs de débit en mémoire acceptables) ; passage à plusieurs instances ⇒ stockage partagé pour rate limiting et planificateur (verrou MySQL `GET_LOCK`) déjà prévu pour les jobs.

### ADR-011 — Multilinguisme : source malgache, traductions en lignes, textes d'interface en fichiers ICU

**Statut** : proposé (v1.1 du PRD) · **Décideurs** : responsable technique, référent contenu · **Date** : 3 décembre 2026

**Contexte** : le contenu est écrit en malgache ; le site et le back office doivent exister en malgache, français et anglais, avec d'autres langues possibles plus tard. Une traduction automatique peut aider mais ne doit jamais être publiée sans relecture humaine ([PRD.md](./PRD.md#83-traduction-assistée--ce-que-lon-sait-vérifié-le-3-décembre-2026)).

**Décision** :
1. **Deux familles de textes, deux mécanismes.**
   - *Textes d'interface* (boutons, titres fixes, messages d'erreur, e-mails) : fichiers `packages/i18n/messages/<langue>/<espace>.json` en **ICU MessageFormat**, versionnés, chargés par `next-intl` (landing) et `use-intl` (back office). Une langue d'interface = un jeu de fichiers livré avec une version.
   - *Contenu éditorial* (olona, frises, sampana, jobily, lieux, légendes) : **en base**. Le malgache reste dans les tables existantes ; les autres langues sont des lignes de `content_translations` (une par fiche × langue, champs dans un JSON validé par le registre de `contracts`). Les langues sont des lignes de `languages`.
2. **Source unique** : le malgache. Pas de traduction vers le malgache ; chaque traduction mémorise l'**empreinte** de la source et devient « périmée » quand la source change.
3. **Cycle de vie** : `Manque → Brouillon / Machine → Approuvé`, avec séparation des droits `translate` (écrire) et `publish` (approuver). Seul « Approuvé » est servi.
4. **Repli explicite** : langue demandée → `fallback_code` → malgache, **signalé** (`fallback: true`, bandeau, `noindex`, canonique vers la source). Jamais deux langues dans une même fiche.
5. **Fournisseur de traduction interchangeable** : interface `TranslationProvider` (`suggest(source, from, to, glossary)`), adaptateurs `none | llm | mt | nllb`, sélection par configuration, clé côté serveur ; contrôles **après** traduction (glossaire, nombres, longueur). Le choix de l'adaptateur par défaut est tranché par un **pilote** de 30 passages avant la phase 3.
6. **URL par langue** : `/{langue}/…` sur la landing (`next-intl`, routage par segment), `?lang=` sur l'API publique (cache sans `Vary`) ; balises `hreflang` + `x-default` ; sitemap avec alternatives ; revalidation ISR par balise **avec langue** (`persons:fr`).
7. **Ouverture à d'autres langues** : ajouter une langue de **contenu** = une ligne + des traductions ; la rendre **publique** exige un fichier d'interface (contrôle serveur et test CI de parité des clés).

**Options considérées**
| Option | Complexité | Extensibilité | Intégrité | Verdict |
|---|---|---|---|---|
| **A. Table générique `content_translations` (JSON) + `languages`** | Moyenne | **Très bonne** (langue = ligne, type = registre) | Contraintes d'unicité et de FK sur la langue ; validation des champs en service (Zod) | **Retenue** |
| B. Une table de traduction par entité, colonnes typées | Élevée (≈ 9 tables, 9 jeux de routes) | Bonne (nouvelle entité = migration) | Meilleure (longueurs et `FULLTEXT` par langue) | Écartée : coût élevé pour un volume faible ; promotion possible plus tard si une recherche plein texte publique par langue devient nécessaire |
| C. Colonnes par langue dans les tables existantes (`name_fr`, `name_en`) | Faible au départ | **Mauvaise** (chaque langue = migration + code) | Correcte | Écartée : contredit l'objectif d'ajouter une langue sans développement |
| D. Traduction à la volée au rendu par un LLM | Moyenne | Bonne | **Aucune relecture** | Écartée : viole l'exigence de relecture humaine |

**Conséquences**
- *Plus simple* : ajouter une langue, ajouter un champ traduisible (registre), un seul écran de traduction pour tous les contenus, tableau de couverture par une seule requête.
- *Plus difficile* : pas de recherche plein texte SQL sur le JSON des traductions (la recherche d'administration porte sur la source ; une recherche publique par langue est hors v1) ; l'intégrité polymorphe (`entity_id`) repose sur le service, la purge et un test d'intégrité ; les limites de longueur ne sont plus des colonnes (tolérance appliquée par Zod).
- *À revoir* : recherche publique multilingue (promotion vers colonnes typées ou index dédié), restriction des droits par langue, langues écrites de droite à gauche (jetons CSS logiques déjà prévus), approbation par une seconde personne obligatoire.

**Actions** : [ ] pilote de traduction (30 passages, 2 fournisseurs) · [ ] `packages/i18n` + test de parité des clés · [ ] tables `languages`, `content_translations`, `glossary_*` + registre dans `contracts` · [ ] modules `languages/`, `translations/`, `glossary/` · [ ] segment `[locale]` + `hreflang` + sitemap · [ ] onglets de langue dans le back office · [ ] modèles d'e-mails par langue.

---

## 5. Flux principaux

### 5.1 Lecture publique
```mermaid
sequenceDiagram
  participant B as Navigateur
  participant W as Next.js
  participant A as API
  B->>W: GET /olona
  alt page en cache valide
    W-->>B: HTML (cache ISR)
  else expirée / invalidée
    W->>A: GET /api/v1/public/persons (tags)
    A-->>W: JSON (published only, Cache-Control)
    W-->>B: HTML rendu
  end
```

### 5.2 Publication → mise à jour du site
```mermaid
sequenceDiagram
  participant E as Éditeur (admin)
  participant A as API
  participant D as MySQL
  participant W as Next.js
  E->>A: POST /api/v1/persons/{id}/publish (cookie + CSRF)
  A->>D: status=published, audit_log
  A->>W: POST /api/revalidate {tags} (REVALIDATE_SECRET)
  W-->>A: 200
  A-->>E: 200 {data}
```

### 5.3 Synchronisation analytics
`croner` (nuit) → verrou MySQL → GA4 Data API (visiteurs/pays/pages/évènements par jour) → upsert `analytics_metrics` → le tableau de bord interroge `/api/v1/analytics/*`.

### 5.4 Supervision
`croner` (intervalle configuré) → pour chaque `monitor_checks` : `fetch` avec délai max, mesure du temps, statut `ok | degraded | down` selon seuils → `monitor_results` ; ouverture/fermeture d'`incidents` ; envoi d'alerte si seuil de `settings` franchi ; contrôle d'expiration SSL par `tls.connect`.

### 5.5 Lecture publique localisée
```mermaid
sequenceDiagram
  participant B as Navigateur
  participant W as Next.js (/[locale])
  participant A as API
  B->>W: GET / (cookie de langue ? Accept-Language ?)
  W-->>B: 307 /fr
  B->>W: GET /fr/olona
  W->>A: GET /api/v1/public/persons?lang=fr (tag persons:fr)
  A->>A: fiche published + traduction approved ? sinon repli (fallbackCode → mg)
  A-->>W: JSON { locale, fallback } par fiche
  W-->>B: HTML lang="fr" (+ bandeau et noindex si repli, hreflang, canonique)
```

### 5.6 Traduire, relire, approuver
```mermaid
sequenceDiagram
  participant T as Traducteur
  participant A as API
  participant P as Fournisseur (optionnel)
  participant R as Éditeur (publish)
  participant W as Next.js
  T->>A: POST /translations/person/{id}/fr/suggest
  A->>P: texte + glossaire (clé serveur)
  P-->>A: proposition
  A->>A: contrôles (glossaire, nombres, longueur) → warnings
  A-->>T: fields + warnings (état machine)
  T->>A: PUT /translations/person/{id}/fr (corrigé → draft/mixed)
  R->>A: POST …/fr/approve (complétude vérifiée)
  A->>W: POST /api/revalidate { tags: ["persons:fr"] }
  Note over A: modification ultérieure de la source ⇒ is_outdated = 1 (même transaction)
```

---

## 6. Configuration

- **Une seule porte d'entrée** par application : `config/env.ts` valide `process.env` (ou `import.meta.env`) avec Zod **au démarrage** ; l'application refuse de démarrer si une variable manque ou est invalide.
- Le reste du code importe l'objet `config`, **jamais** `process.env` (règle ESLint `no-restricted-properties`).
- Pas d'URL, port, durée, seuil, nom de cookie, nom de domaine ou secret littéral dans le code (règle ESLint sur les littéraux `https?://`, exceptions : tests et fichiers de configuration).
- Valeurs par défaut métier (seuils de monitoring, tailles de pages) : **fichier de configuration versionné** (`config/defaults.ts`) surchargeable par variable.
- **Langues** : la langue source (`mg`) et la liste des langues sont des **données** (`languages`) ; les valeurs de configuration sont `DEFAULT_LOCALE`, le fournisseur de traduction et ses plafonds ([SETUP.md](./SETUP.md)). Aucun code de langue n'est écrit en dur dans la logique (ni `'fr'`, ni `'en'`) : on lit `languages` ou `UI_LOCALES`.
- Détail et liste complète : [SETUP.md](./SETUP.md).

## 7. Gestion des erreurs et des journaux

- Un **middleware d'erreur unique** transforme toute exception en réponse `application/problem+json` (RFC 9457) avec `code`, `requestId` ; les erreurs 5xx sont envoyées à Sentry et écrites dans `error_logs` (regroupées par empreinte).
- Les erreurs front (landing/admin) sont capturées par Sentry ; l'admin n'expose jamais de trace à l'utilisateur.
- Un `X-Request-Id` est généré (ou repris) à l'entrée, propagé dans les logs, les réponses et les tags Sentry.
- Redaction : `authorization`, `cookie`, `set-cookie`, `password*`, `token*` ne sont jamais journalisés.

## 8. Performance et cache

| Couche | Stratégie |
|---|---|
| Landing | ISR + tags **par langue** (`persons:fr`), `next/image`, polices auto-hébergées (`next/font`), scènes 3D différées ; seuls les messages de la langue courante sont chargés |
| API publique | `Cache-Control: public, max-age=…, stale-while-revalidate`, `ETag`, compression ; **une URL par langue** (`?lang=`), pas de `Vary: Accept-Language` |
| API privée | `Cache-Control: no-store` |
| MySQL | Index décrits dans [DATABASE.md](./DATABASE.md), pool borné, requêtes paginées |
| Analytics | Agrégats pré-calculés, aucune requête GA4 à l'ouverture du tableau ; lectures gardées dans **Redis** (`REDIS_URL`, cache-aside devant MySQL, version incrémentée à la synchronisation, réchauffage du mois courant et du précédent, repli sur MySQL si Redis tombe) ou, sans Redis, en mémoire du processus |
| Admin | Code-splitting par route, Chart.js à la demande, TanStack Query (`staleTime` configurable) |

## 9. Fiabilité et sauvegarde

- Arrêt propre (`SIGTERM`) : cesser d'accepter, terminer les requêtes, fermer le pool.
- Migrations appliquées **avant** le démarrage de la nouvelle version ; migrations rétro-compatibles (expand/contract).
- Sauvegarde quotidienne `mysqldump --single-transaction` + médias, chiffrées, copiées hors serveur ; restauration testée (voir [TESTING.md](./TESTING.md#64-tests-de-restauration)).
- Health : `GET /api/v1/health/live` (processus) et `/ready` (base joignable).

## 10. Risques d'architecture

| Risque | Impact | Parade |
|---|---|---|
| Écosystème très récent (TS 7, Node 26, Vite 8, Next 16) | Incompatibilités d'outils | CI complète, versions épinglées, repli documenté |
| Drizzle < 1.0 | Changements cassants | Version exacte, tests d'intégrité de schéma |
| Cookies `Secure` en développement local (Safari) | Connexion impossible en local | Variables `COOKIE_*` adaptées au mode local ([SETUP.md](./SETUP.md)) |
| Source unique GA4 | Indisponibilité des chiffres | Cache MySQL + états vides explicites |
| Traduction automatique de mauvaise qualité sur le malgache | Texte faux publié | État « Machine » jamais public, relecture, glossaire, pilote avant choix du fournisseur, `none` possible |
| Clés de messages manquantes dans une langue | Texte vide ou clé affichée | Test CI de parité des clés, repli de message vers `mg`, langue publique refusée sans fichier d'interface |
| Instance unique | Panne = indisponibilité | Landing en ISR, sauvegardes, supervision externe, runbooks ([DEBUGGING.md](./DEBUGGING.md)) |

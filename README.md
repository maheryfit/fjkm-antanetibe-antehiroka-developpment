# FJKM Antanetibe Fitiavana — Site web & back office

Site de l'église FJKM Antanetibe Fitiavana (Antehiroka, Antananarivo) : une vitrine publique qui raconte 150 ans d'histoire (1873–2023) et un back office pour que l'équipe de l'église maintienne ce contenu elle-même.

> **Statut** : en cours de développement à partir de deux prototypes (`fjkm-antanetibe/`, `fjkm-backoffice/`). Livrés : API et base MySQL, authentification par cookies httpOnly, back office du contenu, landing publique en trois langues. Le détail par fonctionnalité est dans [FEATURE.md](./FEATURE.md).
> Langues : contenu source en **malgache** ; site public et back office en **malgache, français et anglais** (traductions relues par des humains avant publication ; d'autres langues pourront s'ajouter sans refonte) ; code et identifiants en **anglais**, documentation en **français**.

## Les trois applications

| Application | Dossier | Rôle | Stack |
|---|---|---|---|
| **API** | `apps/api` | Source unique de vérité : contenu, utilisateurs, droits, logs, monitoring, analytics | Node.js 26 LTS · Express 5 · TypeScript 7 · MySQL 9.7 LTS |
| **Landing page** | `apps/web` | Site public, SEO, rendu serveur + ISR | Next.js 16 · React 19 · TypeScript 7 |
| **Back office** | `apps/admin` | Gestion du contenu, des utilisateurs, du monitoring | React 19 · Vite 8 · TypeScript 7 |

Un paquet partagé `packages/contracts` contient les schémas Zod et les types de l'API (une seule définition pour le serveur et les deux fronts). Un paquet `packages/i18n` contient les messages d'interface (ICU) par langue.

```
Visiteur ──► apps/web (Next.js) ──► /api/v1/public/*  ┐
Équipe   ──► apps/admin (React) ──► /api/v1/*  (cookies httpOnly) ├─► apps/api (Express) ──► MySQL 9.7
                                                       ┘                    └─► GA4 · SMTP · stockage médias · Sentry
```

## Démarrage rapide

```bash
nvm use                      # Node 26 (fichier .nvmrc)
npm install                  # workspaces : api, web, admin, contracts
cp apps/api/.env.example   apps/api/.env      # puis éditer (voir SETUP.md)
cp apps/web/.env.example   apps/web/.env.local
cp apps/admin/.env.example apps/admin/.env
cp infra/.env.example      infra/.env
docker compose --env-file infra/.env -f infra/docker-compose.dev.yml up -d
npm run db:migrate -w apps/api                 # schéma + contenu historique
SEED_CONTENT=true npm run db:seed -w apps/api  # référentiel et photos (idempotent)
npm run language:publish -w apps/api -- --code fr   # facultatif : rend une langue publique
npm run user:create-admin -w apps/api -- --email <adresse> --name "<nom>"   # premier administrateur
npm run dev                                   # api + web + admin en parallèle
```

| Service | URL locale (valeurs configurables dans les `.env`) |
|---|---|
| API | `http://localhost:4000/api/v1` · docs `…/api/v1/docs` |
| Landing | `http://localhost:3000` |
| Back office | `http://localhost:5173` (proxy `/api/v1` → API) |

Guide complet : [SETUP.md](./SETUP.md).

## Index des documents

| Document | Contenu |
|---|---|
| [PRD.md](./PRD.md) | Vision, utilisateurs, périmètre, exigences, critères d'acceptation, **langues et traduction assistée (§8)** |
| [FEATURE.md](./FEATURE.md) | Catalogue des fonctionnalités (ID, priorité, statut prototype/à construire) |
| [PLAN.md](./PLAN.md) | Phases, lots de travail, jalons, risques |
| [DESIGN.md](./DESIGN.md) | Design system : tokens, composants, accessibilité, patterns |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Architecture, décisions (ADR), structure du code, monitoring |
| [DATABASE.md](./DATABASE.md) | Schéma MySQL (dont langues et traductions), contraintes, index, migrations, rétention |
| [API.md](./API.md) | Contrat REST `/api/v1`, conventions, endpoints, droits |
| [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) | Login, cookies httpOnly, déconnexion multi-onglets, RBAC, durcissement |
| [SETUP.md](./SETUP.md) | Installation, variables d'environnement, déploiement |
| [TESTING.md](./TESTING.md) | Tests unitaires, tests d'intégration et d'intégrité, E2E |
| [DEBUGGING.md](./DEBUGGING.md) | Déboguer chaque application, runbooks d'incident |
| [AGENTS.md](./AGENTS.md) | Consignes pour les agents de code (et les nouveaux développeurs) |

## Scripts racine

| Commande | Effet |
|---|---|
| `npm run dev` | Lance API, landing et back office |
| `npm run build` | Compile les trois applications (ordre : contracts → api → web/admin) |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` sur tous les workspaces |
| `npm test` | Tests unitaires (Vitest) de tous les workspaces |
| `npm run test:integration -w apps/api` | Tests d'intégration + intégrité (MySQL jetable via Testcontainers) |
| `npm run test:e2e` | Playwright (API + front réels) |
| `npm run i18n:check` | Messages d'interface : mêmes clés dans toutes les langues, syntaxe ICU, clés inutilisées (inclus dans `lint`) |
| `npm run check` | `lint` + `typecheck` + `test` : ce qui doit passer avant toute PR |

## Règles d'or

1. **Aucune valeur en dur** (URL, port, secret, durée, seuil, nom de cookie…) : tout vient d'un `.env` validé au démarrage ou d'un fichier de configuration versionné. Voir [SETUP.md](./SETUP.md#2-règle-de-configuration).
2. **Aucun jeton dans `localStorage`/`sessionStorage`.** Les jetons vivent dans des cookies `httpOnly` + `Secure`. Voir [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md).
3. **Toute route de l'API est sous `/api/v1`** et déclare la permission qu'elle exige.
4. **Interface en malgache, français et anglais**, textes dans les fichiers de messages (`packages/i18n`), jamais dans la logique ; **aucun code de langue en dur** (ajouter une langue = une ligne dans `languages`).
5. **Aucune traduction non relue n'est publique** : la traduction automatique n'est qu'une suggestion, approuvée par un humain ([PRD.md](./PRD.md#8-données-et-contenu)).

## Licence et contacts

À définir par l'église (propriétaire du contenu et des photos). Contact technique : *à renseigner*.

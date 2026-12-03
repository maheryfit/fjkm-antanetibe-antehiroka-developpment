# PLAN — Plan de réalisation

Documents liés : [PRD.md](./PRD.md) · [FEATURE.md](./FEATURE.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [TESTING.md](./TESTING.md) · [SETUP.md](./SETUP.md)

## Hypothèses du plan

| Hypothèse | Valeur |
|---|---|
| Équipe | **1 à 2 développeurs** (full-stack TypeScript), 1 référent contenu côté église, 1 relecteur malgache pour l'interface, **1 relecteur bilingue (malgache + français et/ou anglais)** pour valider vocabulaire, pilote et traductions (voir PRD q. 11–12) |
| Durée | **≈ 16 semaines** avec 2 développeurs ; **≈ 22 semaines** avec 1 seul (les phases P2/P3 et P5/P6 ne se chevauchent plus). *La v1.1 du PRD (multilingue mg / fr / en) ajoute ≈ 2 semaines : socle i18n en P0, tables et écrans de traduction en P2, landing localisée en P3.* |
| Date de début | **À fixer** (le plan est exprimé en semaines relatives S1…S16) |
| Point de départ | Deux prototypes front-end fonctionnels (landing, back office) servent de **spécification visuelle et de parcours** ; ils sont refaits sur la vraie API |
| Marge | Chaque phase inclut ses tests ; **15 %** de marge globale est répartie dans P6 et P7 |
| Hors plan | Rédaction de contenu supplémentaire, **relecture et approbation de toutes les traductions fr / en (travail humain, à planifier côté église ; le plan livre l'outillage, pas les traductions)**, achat du nom de domaine, choix de l'hébergeur (voir décisions §6) |

Les estimations sont des **ordres de grandeur** : elles servent à séquencer et à repérer les dépendances, pas à engager un contrat. Elles se recalent à la fin de chaque phase.

---

## Vue d'ensemble

```
Semaine  S1  S2  S3  S4  S5  S6  S7  S8  S9  S10 S11 S12 S13 S14 S15 S16
P0 Fondations (+ socle i18n)  ████ ████
P1 Auth/RBAC/Users                 ████ ████
P2 Contenu/Médias/Audit + traductions     ████ ████ ████
   Pilote de traduction                         ░░░░ ░░░░
P3 API publique + Landing localisée                  ████ ████ ████
P4 GA4 + Tableau de bord                                            ████
P5 Logs, Monitoring, Lieux                                               ████ ████
P6 Durcissement, E2E, a11y, sécurité                                               ████ ████
P7 Déploiement, UAT, lancement                                                               ████
Jalons               J1        J2             J3             J4        J5     J6        J7
```

| Jalon | Fin de | Contenu démontrable |
|---|---|---|
| **J1** | P0 (S2) | `npm run dev` lance tout ; CI verte ; base migrée et seedée (dont `languages` mg/fr/en) ; `/health/ready` OK ; jetons de design publiés ; `i18n:check` en CI |
| **J2** | P1 (S4) | Connexion complète ; déconnexion multi-onglets ; gestion des utilisateurs et rôles ; tests de sécurité S1–S4 verts |
| **J3** | P2 (S7) | CRUD des 6 ressources + photos + audit dans le back office réel ; conflits et annulation ; **onglets de langue, états, approbation, glossaire, gestion des langues** ; décision du fournisseur de traduction (pilote) |
| **J4** | P3 (S10) | **La landing affiche le contenu réel** de la base **en mg, fr et en** (repli signalé) ; publier ou approuver → visible < 60 s ; SEO multilingue (`hreflang`) |
| **J5** | P4 (S11) | Tableau de bord alimenté par GA4 (données réelles ou bac à sable) |
| **J6** | P5 (S13) | Logs, supervision avec alertes, lieux ; **fonctionnalités complètes (feature-complete)** |
| **J7** | P7 (S16) | Mise en production, formation réalisée, sauvegarde/restauration démontrée |

---

## Phases et lots de travail

Chaque lot cite les identifiants de [FEATURE.md](./FEATURE.md). **Sortie** = ce qui doit exister pour fermer la phase.

### P0 — Fondations et socle i18n (S1–S2)
**Objectif** : tout le monde peut cloner, lancer, tester et déployer un « squelette » vide mais complet.

| Lot | Contenu | Réf. |
|---|---|---|
| P0.1 | Monorepo npm workspaces (`apps/api`, `apps/web`, `apps/admin`, `packages/contracts`, `packages/config`, `packages/design-tokens`, `packages/ui`, `infra/`) ; TypeScript, ESLint, Prettier, Stylelint, EditorConfig, hooks de commit | API-19 |
| P0.2 | **Vérification des chaînes d'outils** : TypeScript 7.0.x avec Vite 8, Next 16, Drizzle Kit, Vitest, tsx, ESLint ; **repli TypeScript 6.0.x** décidé ici si un outil échoue | Risque R1 |
| P0.3 | Configuration : `.env.example` complets, validation Zod au démarrage, `config/defaults.ts`, règles ESLint (`process.env`, littéraux) | API-02 |
| P0.4 | Docker Compose de développement : MySQL **9.7** (repli 8.4 si l'étiquette d'image manque), MailPit | Risque R2 |
| P0.5 | Drizzle : schéma complet de [DATABASE.md](./DATABASE.md), première migration, `drizzle-kit check`, seed référentiel (rôles, permissions, paramètres) | API-03 |
| P0.6 | Socle API : app Express 5, enveloppe, erreurs RFC 9457, `X-Request-Id`, pino + redaction, `/health/*`, arrêt propre | API-01, API-14 |
| P0.7 | Squelettes `web` (Next 16) et `admin` (Vite + React Router) ; proxy de dev même origine | — |
| P0.8 | **Jetons de design** (§9 de [DESIGN.md](./DESIGN.md)) + premiers composants (Button, Field, Card) | BO-82, BO-83 |
| P0.9 | CI : lint → types → tests → build ; gitleaks ; `npm audit` | API-19 |
| P0.10 | Test d'intégration de bout en bout minimal (Testcontainers MySQL + Supertest sur `/health/ready`) | [TESTING.md](./TESTING.md) §5 |
| P0.11 | **Socle i18n** : `packages/i18n` (messages ICU `mg`/`fr`/`en`, `UI_LOCALES`), `next-intl` + `use-intl` branchés, `i18n:check` (parité, ICU, clés inutilisées) en CI, tables `languages`/`content_translations`/`glossary_*` + registre `TRANSLATABLE_FIELDS`, seed des langues | BO-83, API-23 |
| P0.12 | Lancer **dès S1** : recrutement du relecteur bilingue, accord de principe de l'église sur l'envoi du texte à un tiers (pilote), lecture des conditions des fournisseurs | PRD q. 9, 11 |
**Sortie** : J1.

### P1 — Authentification, droits, utilisateurs (S3–S4)
| Lot | Contenu | Réf. |
|---|---|---|
| P1.1 | Hachage Argon2id, jetons, cookies (`__Host-fjkm_at`, `__Secure-fjkm_rt`), sessions, rotation + détection de rejeu (grâce 10 s) | API-04 |
| P1.2 | Verrouillage progressif, journal de connexion, CSRF (HMAC + Origin) | API-04, BO-01 |
| P1.3 | RBAC : catalogue de permissions, middleware `authorize`, **test de couverture des routes** | API-05 |
| P1.4 | Limitation de débit | API-06 |
| P1.5 | Utilisateurs, rôles, matrice de droits, dernier administrateur, invitation, mot de passe oublié (SMTP) | BO-30 à BO-36, BO-06 |
| P1.6 | Back office : page de connexion, client HTTP (refresh unique via Web Locks), garde de routes, déconnexion **multi-onglets**, menu filtré | BO-01 à BO-05 |
| P1.8 | Rôle « Mpandika » (`translator`), action `translate`, module `fiteny` dans le catalogue et la matrice ; modèles d'e-mails (invitation, réinitialisation) en `mg`/`fr`/`en` selon `uiLocale` ; `PATCH /auth/me/preferences` | BO-102, API-28 |
| P1.7 | Tests : unitaires auth, intégration §5.1/5.2/5.4, sécurité S1–S4, E2E E1–E4, E8–E10 | [TESTING.md](./TESTING.md) |
**Sortie** : J2. **Porte de décision G2** (§6) : revue de sécurité interne de l'authentification **avant** de bâtir dessus.

### P2 — Contenu, médias, audit, traductions (S5–S7)
| Lot | Contenu | Réf. |
|---|---|---|
| P2.1 | Modèle générique de ressource (service + dépôt + schéma) ; pagination, tri autorisé, recherche sans accents, `ETag`/`If-Match`, soft delete, statuts | API-07 |
| P2.2 | Les 6 ressources : olona, mpitandrina, fiainana, fiangonana, sampana, jobily (+ invariants : un seul « ankehitriny », n unique) | BO-10 à BO-15 |
| P2.3 | Médias : envoi, `file-type`, `sharp`, variantes, EXIF, ordre, suppression, nettoyage | BO-16, API-08 |
| P2.4 | Audit des écritures | BO-54 |
| P2.5 | OpenAPI généré depuis `contracts` ; client typé pour `admin` | API-16 |
| P2.6 | Back office : composants *ResponsiveTable*, *Sheet*, *Toast/Undo*, formulaires, conflits, corbeille | BO-17 à BO-20 |
| P2.7 | Seed du contenu historique (26/10/27/22/12/7) | API-03 |
| P2.8 | Tests : §5.3, §6.1–6.3, E5–E7 | — |
| P2.9 | **Traductions** : modules `languages`, `translations`, `glossary` ; états, empreinte de la source et péremption, complétude à l'approbation, repli, couverture ; audit | API-24, BO-93, BO-94, BO-103 |
| P2.10 | **Back office multilingue** : onglets de langue, vue côte à côte, pastilles d'état, file « à relire », glossaire (Rakibolana), gestion des langues (Fiteny), interface mg/fr/en et choix de langue du profil | BO-90 à BO-92, BO-95, BO-99 à BO-101 |
| P2.11 | **Pilote de traduction** (S6–S7) : 30 passages × ≥ 2 fournisseurs, notation par le relecteur bilingue, décision écrite (adaptateur retenu ou `none`) | API-27, PRD §8.3 |
| P2.12 | Tests : états de traduction, séparation `translate`/`publish`, intégrité (§6.4 de [TESTING.md](./TESTING.md)) | — |
**Sortie** : J3. **Porte G2b** : décision du fournisseur de traduction (§6).

### P3 — API publique et landing localisée (S8–S10)
| Lot | Contenu | Réf. |
|---|---|---|
| P3.1 | `/public/*` (DTO sans champs internes, cache + `ETag`, sitemap) **avec `?lang=`, repli par fiche, `availableLocales`, `GET /public/languages`** | API-09, API-25 |
| P3.2 | Webhook de revalidation + balises ISR **par langue** ; test « publier ou approuver → visible < 60 s » | API-10, API-29, LP-13, LP-26 |
| P3.3 | Landing : accueil, frises, détails, olona, mpitandrina, sampana, jobily, lieu | LP-01 à LP-10 |
| P3.4 | Redirections des anciens liens (`#taona-…` → `/{langue}/…`), SEO, pages d'erreur | LP-11, LP-12, LP-17 |
| P3.7 | **Landing localisée** : segment `[locale]`, redirection `/` (cookie → `Accept-Language` → `mg`), sélecteur de langue, repli signalé (bandeau, `noindex`, canonique), `hreflang`, sitemap avec alternatives, messages et formats `fr`/`en` | LP-21 à LP-25, LP-27 |
| P3.8 | **Traduction assistée** (si le pilote conclut à un fournisseur) : adaptateur, contrôles post-traduction, plafonds, bouton « Suggérer », lot de suggestions ; sinon `none` | API-26, BO-97, BO-98 |
| P3.9 | **Démarrer la traduction du contenu** avec les relecteurs (premières fiches fr/en approuvées) afin que la landing ne soit pas vide en `fr`/`en` au jalon J4 | PRD O7 |
| P3.5 | Animations GSAP/Three portées, **avec** mouvement réduit | LP-01 |
| P3.6 | Tests : §5.5, E15 et E17–E20 (multilingue), Lighthouse CI (première mesure) | — |
**Sortie** : J4. **Porte G3** : le référent contenu valide que le site reflète fidèlement l'histoire (relecture du texte).

### P4 — GA4 et tableau de bord (S11)
| Lot | Contenu | Réf. |
|---|---|---|
| P4.1 | Compte de service GA4, propriété de données, **événement « clic bouton »** défini avec la landing | LP-14 |
| P4.2 | Synchronisation nocturne + manuelle → `analytics_metrics` ; idempotence ; fraîcheur | BO-45, API-11 |
| P4.3 | Endpoints d'agrégats ; tableau de bord Chart.js (scorecards, pays, heatmap, histogramme + filtre d'années) | BO-40 à BO-47 |
| P4.4 | Consentement + chargement conditionnel de GA | LP-14 |
| P4.6 | **Couverture des traductions** (page + carte du tableau de bord) ; part des visites par langue (dimension GA4 de langue ou chemin) | BO-96 |
| P4.5 | Tests : §5.6 (analytics), E11 | — |
**Sortie** : J5. *Dépendance externe* : accès à la propriété GA4 (voir risque R4).

### P5 — Logs, supervision, lieux (S12–S13)
| Lot | Contenu | Réf. |
|---|---|---|
| P5.1 | Journaux de connexion et d'erreurs (empreinte), export CSV, rétention (tâche `purge`) | BO-50 à BO-53, API-12 |
| P5.2 | Supervision : vérifications, bande 30 j, latence, SSL, incidents, seuils, alertes e-mail dédupliquées | BO-60 à BO-68, API-13 |
| P5.3 | Lieux : CRUD, lieu principal unique, carte de contrôle, liens/iframe/JSON | BO-70 à BO-75 |
| P5.4 | Sentry (api, web, admin), métriques Prometheus, `web-vitals` | API-14, BO-84, LP-18 |
| P5.5 | Planificateur : `job_runs`, verrous, purge médias | API-15 |
| P5.6 | Tests : §5.6, E12–E14 | — |
**Sortie** : J6 (**feature-complete**).

### P6 — Durcissement (S14–S15)
| Lot | Contenu | Réf. |
|---|---|---|
| P6.1 | **Accessibilité** : audit axe, parcours clavier, passage avec lecteur d'écran, correction | LP-15, BO-81 |
| P6.2 | **Sécurité** : en-têtes/CSP, test d'intrusion interne guidé par la check-list de [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md), rotation de secrets répétée à blanc, alertes | API-17, API-21 |
| P6.3 | **Performance** : budgets, Lighthouse CI, index MySQL (`EXPLAIN` sur gros volumes), cache | LP-16 |
| P6.4 | **E2E complets** 3 navigateurs + mobile ; stabilisation des tests instables | E1–E16 |
| P6.5 | **Validation CVD** de la palette de données ; variante texturée | DESIGN §2.9 |
| P6.8 | **Audit multilingue** : relecture linguistique des interfaces `fr`/`en`, a11y de `lang`/`dir`, test avec une langue fictive (ajout sans code), pseudo-localisation pour trouver les débordements | RF-12 |
| P6.6 | Historique d'un élément, visualisation de l'audit | BO-21, BO-55 |
| P6.7 | Charge : scénario de lecture publique (k6/autocannon) et de connexions simultanées | PRD §7 |
**Sortie** : aucun défaut bloquant ouvert ; couverture ≥ seuils ; audit npm sans vulnérabilité haute/critique.

### P7 — Déploiement, recette, lancement (S16)
| Lot | Contenu | Réf. |
|---|---|---|
| P7.1 | Environnements `staging` puis `production` ; reverse proxy HTTPS ; variables par environnement ; secrets hors dépôt | API-20 |
| P7.2 | Sauvegardes chiffrées + **test de restauration** consigné | API-18 |
| P7.3 | Recette (UAT) avec l'équipe de l'église : scénarios par rôle | PRD §12 |
| P7.4 | Formation (2 sessions) + guide d'utilisation court en malgache, **incluant le flux de traduction et de relecture** | — |
| P7.5 | Migration des contenus, bascule DNS, vérification post-déploiement | — |
| P7.6 | Surveillance renforcée pendant 2 semaines (« hypercare ») | — |
**Sortie** : J7.

---

## Chemin critique et parallélisation

```
P0 → P1 → P2 → P3 → (P4 ‖ P5) → P6 → P7
```
- **Séquentiel obligatoire** : P0 → P1 → P2 (les droits et le modèle générique précèdent tout).
- **Parallélisable à 2 développeurs** : dès P2, un développeur sur l'API de contenu, l'autre sur l'UI du back office ; en P3, API publique ‖ landing ; P4 ‖ P5.
- **Longue traîne externe** : accès GA4, SMTP, nom de domaine, coordonnées GPS, **relecteur bilingue et accord pour le pilote de traduction** (à lancer **dès P0**).
- **Chemin du contenu multilingue** : socle i18n (P0) → tables et écrans de traduction (P2) → pilote (P2) → landing localisée (P3) → relecture continue ; la **disponibilité des relecteurs**, pas la technique, détermine la date à laquelle `fr`/`en` sont publiques.

---

## Définition de terminé

Une fonctionnalité est « terminée » quand **toutes** ces cases sont vraies :

- [ ] Critères d'acceptation du PRD vérifiés par des **tests automatisés** ([TESTING.md](./TESTING.md))
- [ ] Types et schémas dans `packages/contracts` ; OpenAPI à jour
- [ ] Droits `module:action` posés **et testés** (200 / 403)
- [ ] Aucune valeur en dur : tout par `.env` ou `config/` (lint vert)
- [ ] Aucune valeur visuelle en dur : jetons uniquement (stylelint vert)
- [ ] Accessibilité : axe sans violation grave, clavier vérifié, états `loading`/`empty`/`error` présents
- [ ] Textes dans les fichiers de langue **`mg`, `fr` et `en`** (aucune clé manquante : `i18n:check` vert) ; contenu éditorial traduisible déclaré dans le registre ; aucun code de langue en dur
- [ ] Journalisation, audit et erreurs conformes (pas de secret dans les logs)
- [ ] Documentation mise à jour (au moins [FEATURE.md](./FEATURE.md) et le document concerné)
- [ ] Revue de code approuvée ; CI verte ; couverture non dégradée
- [ ] Démontrée sur `staging`

## Définition de « prêt à démarrer »
Une tâche est prête quand elle référence un identifiant de [FEATURE.md](./FEATURE.md), a des critères d'acceptation, et que ses dépendances sont terminées.

---

## Registre des risques

| # | Risque | Probabilité | Impact | Mitigation | Responsable |
|---|---|---|---|---|---|
| R1 | Outils incompatibles avec **TypeScript 7** (ESLint, Drizzle Kit, Vitest, Next, Vite) | Moyenne | Moyen | Vérification en P0.2 ; **repli 6.0.x** (une ligne dans le `package.json` racine) | Dev lead |
| R2 | Étiquette Docker `mysql:9.7` indisponible ou fonctionnalité instable | Moyenne | Moyen | Vérifier en P0.4 ; repli **8.4 LTS** ; tests d'intégrité identiques | Dev lead |
| R3 | Faille d'authentification (cœur du modèle de sécurité) | Faible | **Élevé** | Tests S1–S4 dès P1 ; revue à G2 ; check-list avant production | Dev lead |
| R4 | Accès GA4 tardif ou chiffres non conformes (< 2 % d'écart) | Moyenne | Moyen | Demander l'accès en P0 ; mode « bac à sable » ; indicateur de fraîcheur ; export de contrôle | Référent église |
| R5 | Texte historique incomplet ou à valider | Élevée | Moyen | Relecture à G3 ; le contenu est **publiable par lots** | Référent contenu |
| R6 | Coordonnées GPS réelles non confirmées | Élevée | Faible | Avertissement visible tant que non confirmées ; saisie par un admin | Référent église |
| R7 | SMTP non fourni (invitations, alertes inopérantes) | Moyenne | Moyen | Choisir un fournisseur en P0 ; MailPit en dev ; création manuelle d'un admin en secours | Dev lead |
| R8 | Hébergement non décidé / ressources insuffisantes | Moyenne | Élevé | Décision G1 avant P1 ; topologie minimale documentée dans [SETUP.md](./SETUP.md) | Sponsor |
| R9 | Accessibilité découverte tard | Moyenne | Moyen | Contrôles axe dès P1 en CI ; audit complet en P6 | Dev lead |
| R10 | Animations lourdes (Three) dégradent mobile | Moyenne | Moyen | Budget de performance dès P3 ; version simplifiée sur appareils modestes | Dev front |
| R11 | Dérive du périmètre (2FA, multilingue, recherche…) | Moyenne | Moyen | Liste « hors v1 » dans [FEATURE.md](./FEATURE.md) ; tout ajout passe par un arbitrage | Sponsor |
| R12 | Un seul développeur disponible | Moyenne | Moyen | Durée portée à ≈ 20 semaines ; priorité aux **M** ; reporter les **S** | Sponsor |
| R13 | Perte de l'unique administrateur | Faible | Élevé | Protection du dernier admin ; commande `admin:create` documentée ([DEBUGGING.md](./DEBUGGING.md) §6.2) | Dev lead |
| R15 | Aucun relecteur bilingue disponible ou relecture trop lente | Moyenne | Moyen | Recrutement dès P0 ; `fr`/`en` restent « non publics » tant que la couverture n'est pas suffisante ; le site est complet en malgache | Référent contenu |
| R16 | Traduction automatique insuffisante pour le malgache | Moyenne | Faible | Pilote avant choix ; `none` possible ; l'outillage de saisie manuelle est livré dans tous les cas | Dev lead |
| R17 | Conditions du fournisseur de traduction incompatibles (rétention, usage non commercial) | Faible | Moyen | Lecture des conditions en P0 ; adaptateur interchangeable ; modèle auto-hébergé en dernier recours | Dev lead |
| R18 | Effort de traduction sous-estimé (≈ 94 fiches + catégories + légendes par langue) | Moyenne | Moyen | Suggestions + relecture, publication **progressive** par type ; indicateur de couverture | Référent contenu |
| R14 | Dépendance npm compromise | Faible | Élevé | `npm ci`, lockfile, audit en CI, mises à jour revues, pas de scripts d'installation inconnus | Dev lead |

---

## Portes de décision

| Porte | Quand | Décision attendue | Qui |
|---|---|---|---|
| **G0** | Avant S1 | Valider le périmètre v1 (liste **M**), l'équipe et la date de début | Sponsor |
| **G1** | Fin S1 | Hébergement, nom de domaine, fournisseur SMTP, hébergement de Sentry (cloud ou auto-hébergé) | Sponsor + Dev lead |
| **G2** | Fin P1 | Revue de sécurité de l'authentification ; feu vert pour bâtir le contenu | Dev lead + relecteur |
| **G2b** | Fin S7 (P2) | **Fournisseur de traduction** : adaptateur retenu d'après le pilote, ou `none` ; accord de l'église sur l'envoi de texte à un tiers ; relecteur bilingue confirmé | Sponsor + Référent contenu |
| **G3** | Fin P3 | Contenu et rendu de la landing validés par l'église | Référent contenu |
| **G4** | Fin P5 | *Feature-complete* ; liste finale des correctifs ; **gel du périmètre** ; **décision d'ouvrir publiquement `fr` et `en`** selon la couverture approuvée (seuil proposé : ≥ 50 % des fiches publiées, 100 % de l'accueil et des pages de navigation) | Sponsor |
| **G5** | Fin P6 | Prêt pour la production (check-list sécurité + a11y + perf + restauration) | Dev lead + Sponsor |
| **G6** | Fin P7 | Mise en ligne | Sponsor |

Questions ouvertes du [PRD.md](./PRD.md#11-questions-ouvertes-décisions-à-prendre) à fermer **avant** la porte indiquée : coordonnées GPS (G3), domaine et hébergement (G1), SMTP (G1), Sentry (G1), langues (tranché en v1.1), périmètre post-v1 (G0), modération (G0 — exclue par défaut), 2FA (G0 — exclue par défaut), fournisseur de traduction (G2b), relecteurs (G1), langue d'accueil par défaut (G3), versions bibliques (G3), textes fixes éditables (G0 — non en v1), langues suivantes (G0).

---

## Cadence de travail

- **Itérations d'une semaine** ; démonstration en fin de chaque phase ; rétrospective courte.
- **Branches courtes** (`feat/<id>-…`) ; une PR = une fonctionnalité ou un lot ; **Conventional Commits** ; fusion seulement si la CI est verte.
- **Revue de code obligatoire** ; PR de sécurité (auth, droits, CSRF, upload) revues par deux personnes ou par un second passage dédié.
- **Tableau de suivi** : colonnes À faire / En cours / En revue / Terminé ; chaque carte porte son identifiant `LP-/BO-/API-`.
- **Rapport hebdomadaire** : avancement par phase, risques mis à jour, décisions attendues.

## Indicateurs de pilotage

| Indicateur | Cible |
|---|---|
| Fonctionnalités **M** terminées / prévues | 100 % à G5 |
| Couverture de tests | ≥ seuils de [TESTING.md](./TESTING.md#1-stratégie) |
| Défauts bloquants ouverts | 0 à G5 |
| Temps de CI (hors E2E) | ≤ 10 min |
| Écart de planning par phase | ≤ ± 20 % ; au-delà, replanification à la porte suivante |

## Après la v1 (non planifié)
Authentification à deux facteurs · **langues supplémentaires** (l'architecture est prête) · droits par langue · approbation par une seconde personne obligatoire · recherche publique multilingue · import/export CSV · page de statut publique · thème sombre · API v2. Candidats classés dans [FEATURE.md](./FEATURE.md) (priorités **C** et **W**).

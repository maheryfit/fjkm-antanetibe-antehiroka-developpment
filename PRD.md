# PRD — Site web et back office FJKM Antanetibe Fitiavana

| | |
|---|---|
| **Version** | 1.0 (brouillon pour développement) |
| **Date** | 3 décembre 2026 |
| **Propriétaire produit** | L'équipe de l'église (administrateur : *à nommer*) |
| **Documents liés** | [FEATURE.md](./FEATURE.md) · [DESIGN.md](./DESIGN.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [PLAN.md](./PLAN.md) |

---

## 1. Contexte et problème

La FJKM Antanetibe Fitiavana (Antehiroka, Antananarivo) a célébré son **jobily faha 150 taona (1873–2023)**. Son histoire — le village, la foi, les pasteurs, les bâtisseurs, les départements (sampana), les jubilés — est écrite dans un livre de 86 pages, *Tantaran'ny fiangonana nandritra ny 150 taona*. Ce savoir est peu accessible aux paroissiens, aux familles dispersées (Madagascar, France, Amérique du Nord, Suisse) et aux chercheurs.

Deux prototypes ont validé la direction (identité visuelle, narration en frises chronologiques, interface d'administration). Il manque l'essentiel pour la production :

- le contenu est figé dans le code ou dans le navigateur d'une seule personne (`localStorage`) ;
- aucun compte, aucun droit, aucune trace de qui a modifié quoi ;
- aucune mesure d'audience ni de santé du site ;
- aucune fiabilité d'hébergement connue (disponibilité, certificat, incidents).

## 2. Vision

> Un site qui rend l'histoire de l'église **vivante et durable**, et une équipe qui peut la **maintenir sans développeur**.

## 3. Objectifs et non-objectifs

### Objectifs
| # | Objectif | Mesure de succès |
|---|---|---|
| O1 | Rendre l'histoire accessible à tous, y compris sur mobile et réseau lent | LCP ≤ 2,5 s sur 4G ; score Lighthouse a11y ≥ 95 |
| O2 | Permettre à l'équipe de gérer le contenu en autonomie | Un éditeur formé publie une entrée sans aide en < 5 min |
| O3 | Garantir que seules les personnes autorisées modifient le contenu | 0 accès non authentifié aux routes d'écriture ; journal d'audit complet |
| O4 | Connaître l'audience et l'usage | Tableau de bord alimenté par GA4 (visiteurs, pays, pages, clics) |
| O5 | Détecter les pannes avant les visiteurs | Disponibilité ≥ 99,5 % ; alerte e-mail < 5 min après une panne |
| O6 | Préserver le contenu | Sauvegarde quotidienne de la base et des médias, restauration testée |

### Non-objectifs (v1)
Dons en ligne, base de membres, agenda d'événements, diffusion en direct, forum/commentaires publics, application mobile native, multilingue complet (le français/anglais est prévu techniquement, pas livré). Ces sujets sont listés en §11 comme décisions à prendre.

## 4. Utilisateurs

### 4.1 Public (landing page)
| Persona | Besoin | Contexte |
|---|---|---|
| **Mpino local** — paroissien d'Antehiroka | Retrouver l'histoire de sa famille et de l'église, savoir où et quand venir | Smartphone Android, 4G instable, malgache |
| **Mpino de la diaspora** | Se reconnecter à ses racines, partager | France / Canada / États-Unis / Suisse, ordinateur ou mobile |
| **Chercheur / descendant** | Dates fiables, noms, photos, sources | Lit en détail, cherche une personne précise |
| **Visiteur de passage** | Localiser l'église, horaires | Mobile, itinéraire Google Maps |

### 4.2 Équipe (back office) — rôles par défaut
| Rôle | Intitulé UI | Droits par défaut |
|---|---|---|
| `admin` | Administratera | Tout, y compris utilisateurs et rôles. Rôle **verrouillé** (non modifiable). |
| `editor` | Mpanova | Créer, modifier, **publier** le contenu ; modifier les lieux ; voir tableau de bord et monitoring. **Ne supprime pas.** |
| `viewer` | Mpamaky | Lecture seule du contenu et du tableau de bord. Ni logs, ni utilisateurs. |

Les rôles sont **éditables** (matrice module × action) : un administrateur peut créer des rôles personnalisés.

## 5. Périmètre fonctionnel

Détail et identifiants dans [FEATURE.md](./FEATURE.md).

### 5.1 Landing page (`apps/web`)
Accueil narratif avec scène d'ouverture, frises « Ny fiainan'ny tanàna sy ny fiangonana » et « Ny fiangonana (fanorenana) », pages de détail par entrée, olona, mpitandrina, sampana (liste + détail), jobily, toerana sy fotoana (carte, horaires, lien d'itinéraire), verset d'envoi. SEO complet, accessibilité, mouvement réduit respecté.

### 5.2 Back office (`apps/admin`)
- **Connexion** sécurisée (cookies httpOnly), déconnexion synchronisée entre onglets.
- **Tabilao** : 3 scorecards (visiteurs, performance des actions = clics sur boutons, incidents), camembert par pays, heatmap pages × jours, histogramme mensuel par année avec filtre d'années.
- **CRUD** : olona, mpitandrina, fiainana, fiangonana, sampana, jobily (+ photos, brouillon/publié, suppression avec annulation).
- **Mpampiasa sy zo** : utilisateurs et matrice de droits.
- **Logs** : connexions et erreurs.
- **Fanaraha-maso ny tranonkala** : disponibilité, temps de réponse, SSL, incidents, seuils d'alerte.
- **Toerana (Google Maps)** : lieux, coordonnées, carte, lien/iframe/JSON.

### 5.3 API (`apps/api`)
REST JSON sous `/api/v1`, documentée par OpenAPI. Routes **publiques** en lecture seule pour la landing, routes **privées** pour le back office. Tâches planifiées : synchronisation GA4, vérifications de monitoring, purge des logs.

## 6. Exigences fonctionnelles clés et critères d'acceptation

### RF-1 — Authentification
- *En tant qu'*équipe, *je veux* me connecter avec e-mail + mot de passe.
- **Critères** : (1) 5 échecs → verrouillage temporaire avec compte à rebours ; (2) message d'erreur identique pour e-mail inconnu et mot de passe faux ; (3) compte désactivé (« Najanona ») refusé avec message explicite *après* mot de passe correct ; (4) « Tsarovy ahy » prolonge la session jusqu'à 30 jours ; (5) aucun jeton visible en JavaScript ni stocké dans le navigateur ; (6) **se déconnecter dans un onglet déconnecte tous les onglets du navigateur** en moins de 2 secondes ; (7) lien direct (`#logs`) respecté après connexion.

### RF-2 — Droits
- **Critères** : (1) chaque route d'écriture exige une permission `module:action` ; (2) un utilisateur sans droit ne voit pas l'entrée de menu **et** reçoit 403 côté API ; (3) impossible de supprimer, désactiver ou rétrograder le dernier administrateur actif ; (4) impossible de supprimer son propre compte ; (5) cocher une action d'écriture coche « voir » ; décocher « voir » décoche tout.

### RF-3 — Gestion du contenu
- **Critères** : (1) créer / modifier / supprimer / lister avec recherche, tri, filtre, pagination ; (2) validation côté serveur identique aux règles affichées (longueurs max, champs requis) ; (3) statut brouillon/publié — seul le publié apparaît sur le site ; (4) suppression = *soft delete* avec **annulation** pendant la session et restauration possible 30 jours ; (5) modification concurrente détectée (message « quelqu'un a modifié cet élément ») ; (6) publier met à jour le site public en < 60 s (revalidation ISR) ; (7) chaque écriture est tracée dans le journal d'audit.

### RF-4 — Photos
- **Critères** : formats JPEG/PNG/WebP, taille max configurable, redimensionnement et ré-encodage côté serveur, texte alternatif et légende, ordre modifiable, jamais dans les frises d'accueil (uniquement sur la page de détail).

### RF-5 — Tableau de bord
- **Critères** : chiffres alignés sur GA4 (écart ≤ 2 %), mois sélectionnable, comparaison au mois précédent, filtre d'années sur l'histogramme (couleur stable par année), alternative tableau pour chaque graphique, chargement < 1,5 s grâce au cache local des agrégats.

### RF-6 — Monitoring
- **Critères** : vérifications HTTP périodiques des cibles configurées, calcul de disponibilité sur 30 jours, temps de réponse (24 h / 7 j / 30 j), expiration du certificat SSL, alerte e-mail quand un seuil est franchi (lenteur, disponibilité, SSL), bandeau d'état global sur la page.

### RF-7 — Lieux
- **Critères** : au plus un lieu **principal publié** ; latitude [-90, 90], longitude [-180, 180] ; coordonnées d'exemple signalées tant que non confirmées ; lien Google Maps, iframe et JSON copiables ; la landing affiche le lieu principal publié.

### RF-8 — Journaux
- **Critères** : chaque connexion, échec, déconnexion, verrouillage est journalisé ; erreurs groupées par empreinte avec compteur ; export CSV ; rétention configurable.

## 7. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| **Performance** | Landing : LCP ≤ 2,5 s (4G), CLS ≤ 0,1, JS initial ≤ 200 kB gzip hors scènes 3D chargées à la demande. API : p95 ≤ 300 ms en lecture publique (cache HTTP + ISR). |
| **Disponibilité** | ≥ 99,5 % mensuel ; dégradation gracieuse : la landing reste servie (ISR) si l'API est indisponible. |
| **Sécurité** | Voir [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) : cookies httpOnly/Secure, CSRF, rate limiting, RBAC, audit, secrets hors code. |
| **Accessibilité** | WCAG 2.2 AA : contraste, navigation clavier, focus visible, `prefers-reduced-motion`, alternative texte/tableau aux graphiques, états jamais portés par la couleur seule. |
| **Compatibilité** | Navigateurs : 2 dernières versions de Chrome, Edge, Firefox, Safari ; Android 9+ ; iOS 16+. Responsive 360 px → 1920 px. |
| **Localisation** | Interface malgache ; dates formatées en malgache ; fuseau d'affichage `Indian/Antananarivo` (UTC+3), stockage en UTC. |
| **Observabilité** | Logs JSON corrélés (`requestId`), erreurs et performances dans Sentry (ou compatible), métriques Prometheus côté API. |
| **Données** | Sauvegarde quotidienne chiffrée, rétention 30 jours, test de restauration trimestriel. |
| **Maintenabilité** | TypeScript strict, ≥ 80 % de couverture sur la logique métier, aucune valeur en dur, documentation à jour avec le code. |
| **Vie privée** | Bandeau de consentement avant GA4 (Consent Mode), anonymisation d'IP, journaux de connexion limités à 90 jours, aucune donnée de membre collectée côté public. |

## 8. Données et contenu

Vocabulaire du domaine (identifiants techniques → intitulés d'interface) :

| Technique (API/DB) | Malgache (UI) | Description |
|---|---|---|
| `persons` | **Olona** | Personnes citées dans l'histoire, regroupées (`groups`) |
| `pastors` | **Mpitandrina** | Pasteurs successifs, dont le pasteur actuel |
| `timelines/town-church` | **Ny fiainan'ny tanàna sy ny fiangonana** | Frise : village, foi, vie paroissiale (catégories `tanàna`, `finoana`, `fiainam-piangonana`, `mpitandrina`) |
| `timelines/building` | **Ny fiangonana (fanorenana)** | Frise de la construction par étapes |
| `departments` | **Sampana** | Départements/associations (SA, etc.) avec versets et blocs de texte |
| `jubilees` | **Jobily** | Fêtes d'anniversaire (100e, 150e…) |
| `places` | **Toerana** | Église, parking, lieux de rencontre |
| `users`, `roles` | **Mpampiasa, Andraikitra** | Équipe et droits |

**Source du contenu initial** : le livre de 86 pages. Les textes sont abrégés, jamais réécrits ; un champ vide signifie « à compléter ». Un script d'import (`db:seed`) charge les données historiques issues du prototype.

## 9. Indicateurs de succès (3 mois après lancement)

| KPI | Cible |
|---|---|
| Visiteurs uniques mensuels | Référence posée le 1er mois, puis +10 % / trimestre |
| Actions par visiteur (clics sur boutons suivis) | ≥ 0,8 |
| Pages d'histoire consultées par visite | ≥ 2,5 |
| Contenu mis à jour par l'équipe | ≥ 1 publication / mois sans développeur |
| Disponibilité | ≥ 99,5 % |
| Incidents critiques non résolus > 24 h | 0 |

## 10. Hypothèses, dépendances, risques

| Type | Élément | Mitigation |
|---|---|---|
| Hypothèse | L'église fournit un nom de domaine, un hébergement (VPS) et une adresse d'envoi d'e-mails | À confirmer avant la phase 0 |
| Dépendance | Propriété GA4 + compte de service pour la Data API | Créer tôt ; le tableau de bord fonctionne en données vides |
| Dépendance | Droits de reproduction des photos anciennes | Collecter l'accord avant publication |
| Risque | Dépendance au seul auteur du prototype | Documentation (ce dossier), tests, code relu |
| Risque | Toolchain très récente (TypeScript 7, Node 26, Vite 8) | Versions épinglées, CI, plan de repli documenté dans [SETUP.md](./SETUP.md) |
| Risque | Coordonnées de l'église non confirmées (valeur d'exemple = centre d'Antehiroka) | Bloquant avant mise en ligne de la carte |
| Risque | Faible bande passante | Images responsives WebP/AVIF, scènes 3D différées, ISR |

## 11. Questions ouvertes (décisions à prendre)

1. Position GPS exacte de l'église et horaires officiels des cultes.
2. Nom de domaine et sous-domaines (`www`, `admin`) ; hébergeur.
3. Fournisseur d'e-mails transactionnels (invitations, réinitialisation, alertes).
4. Sentry hébergé, auto-hébergé ou alternative compatible (GlitchTip) ?
5. Faut-il une version française/anglaise pour la diaspora ?
6. Périmètre post-v1 : agenda, dons, galerie, recherche plein texte ?
7. Politique de modération et de relecture (un éditeur peut-il publier seul ?).
8. Double authentification obligatoire pour les administrateurs ? (recommandé, non incluse dans le planning de base)

## 12. Livraison

Phases et jalons : [PLAN.md](./PLAN.md). Définition de « terminé » : toutes les exigences RF-1 à RF-8 vérifiées par tests automatisés ([TESTING.md](./TESTING.md)), audit sécurité passé, sauvegarde/restauration démontrée, formation de l'équipe réalisée.

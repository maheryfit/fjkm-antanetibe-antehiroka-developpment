# PRD — Site web et back office FJKM Antanetibe Fitiavana

| | |
|---|---|
| **Version** | 1.1 (brouillon pour développement) — ajout du multilinguisme mg / fr / en |
| **Date** | 3 décembre 2026 |
| **Propriétaire produit** | L'équipe de l'église (administrateur : *à nommer*) |
| **Langues du produit** | **Malagasy (`mg`, langue source)**, **français (`fr`)**, **anglais (`en`)** ; autres langues prévues par conception (§8.2, RF-12) |
| **Documents liés** | [FEATURE.md](./FEATURE.md) · [DESIGN.md](./DESIGN.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [PLAN.md](./PLAN.md) |

---

## 1. Contexte et problème

La FJKM Antanetibe Fitiavana (Antehiroka, Antananarivo) a célébré son **jobily faha 150 taona (1873–2023)**. Son histoire — le village, la foi, les pasteurs, les bâtisseurs, les départements (sampana), les jubilés — est écrite dans un livre de 86 pages, *Tantaran'ny fiangonana nandritra ny 150 taona*. Ce savoir est peu accessible aux paroissiens, aux familles dispersées (Madagascar, France, Amérique du Nord, Suisse) et aux chercheurs. Le livre et les prototypes sont **uniquement en malgache** : une partie de la diaspora et des chercheurs lit mieux le français ou l'anglais, et ne peut aujourd'hui ni lire l'histoire de l'église ni la partager.

Deux prototypes ont validé la direction (identité visuelle, narration en frises chronologiques, interface d'administration). Il manque l'essentiel pour la production :

- le contenu est figé dans le code ou dans le navigateur d'une seule personne (`localStorage`) ;
- aucun compte, aucun droit, aucune trace de qui a modifié quoi ;
- aucune mesure d'audience ni de santé du site ;
- aucune fiabilité d'hébergement connue (disponibilité, certificat, incidents) ;
- aucune version française ou anglaise, et aucun moyen d'en produire et d'en vérifier une de façon organisée.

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
| O7 | Rendre le site lisible en **malgache, français et anglais**, avec une traduction **relue par un humain** avant publication | ≥ 80 % des fiches publiées disponibles en `fr` et `en` (statut « approuvé ») 90 jours après lancement *(cible à confirmer)* ; 0 traduction automatique non relue visible du public |
| O8 | Pouvoir ajouter une langue **sans refonte** | Ajout d'une langue de contenu sans migration de base ni modification de code (RF-12) |

### Non-objectifs (v1)
Dons en ligne, base de membres, agenda d'événements, diffusion en direct, forum/commentaires publics, application mobile native, Ces sujets sont listés en §11 comme décisions à prendre.

**Non-objectifs liés aux langues (v1)** : publier une traduction automatique **sans relecture humaine** ; rédiger du contenu **directement** en français ou en anglais comme source (la source est toujours le malgache ; une traduction fr/en → mg n'est pas prévue) ; traduire les **noms propres** (personnes, lieux-dits) ; versions localisées des **slugs d'URL** (un slug unique par fiche) ; traduction des textes éditoriaux fixes de la landing **depuis le back office** (ils vivent dans des fichiers de langue livrés avec le code) ; langues autres que `mg`, `fr`, `en` (prévues par conception, non livrées) ; sous-titrage ou audio.

## 4. Utilisateurs

### 4.1 Public (landing page)
| Persona | Besoin | Contexte |
|---|---|---|
| **Mpino local** — paroissien d'Antehiroka | Retrouver l'histoire de sa famille et de l'église, savoir où et quand venir | Smartphone Android, 4G instable, malgache |
| **Mpino de la diaspora** | Se reconnecter à ses racines, partager, **lire en français ou en anglais** | France / Canada / États-Unis / Suisse, ordinateur ou mobile |
| **Chercheur / descendant** | Dates fiables, noms, photos, sources ; **version dans sa langue, avec signalement clair quand une page n'est pas encore traduite** | Lit en détail, cherche une personne précise |
| **Visiteur de passage** | Localiser l'église, horaires | Mobile, itinéraire Google Maps |

### 4.2 Équipe (back office) — rôles par défaut
| Rôle | Intitulé UI | Droits par défaut |
|---|---|---|
| `admin` | Administratera | Tout, y compris utilisateurs et rôles. Rôle **verrouillé** (non modifiable). |
| `editor` | Mpanova | Créer, modifier, **publier** le contenu ; modifier les lieux ; voir tableau de bord et monitoring. **Ne supprime pas.** |
| `viewer` | Mpamaky | Lecture seule du contenu et du tableau de bord. Ni logs, ni utilisateurs. |
| `translator` | Mpandika | Voit le contenu ; **traduit** vers les langues non sources (action `translate`), utilise la suggestion automatique ; **ne modifie pas** le texte source malgache et **n'approuve pas** (l'approbation exige `publish`). |

Les rôles sont **éditables** (matrice module × action) : un administrateur peut créer des rôles personnalisés. `editor` reçoit aussi `translate` : un éditeur qui lit le français peut traduire **et** approuver (il détient `publish`) ; la bonne pratique recommandée est qu'une **seconde personne** approuve une traduction relue (§11, question 12).

## 5. Périmètre fonctionnel

Détail et identifiants dans [FEATURE.md](./FEATURE.md).

### 5.1 Landing page (`apps/web`)
Disponible en **mg / fr / en** (`/mg`, `/fr`, `/en`), sélecteur de langue, repli signalé vers le malgache quand une traduction manque. Accueil narratif avec scène d'ouverture, frises « Ny fiainan'ny tanàna sy ny fiangonana » et « Ny fiangonana (fanorenana) », pages de détail par entrée, olona, mpitandrina, sampana (liste + détail), jobily, toerana sy fotoana (carte, horaires, lien d'itinéraire), verset d'envoi. SEO complet, accessibilité, mouvement réduit respecté.

### 5.2 Back office (`apps/admin`)
- **Connexion** sécurisée (cookies httpOnly), déconnexion synchronisée entre onglets.
- **Tabilao** : 3 scorecards (visiteurs, performance des actions = clics sur boutons, incidents), camembert par pays, heatmap pages × jours, histogramme mensuel par année avec filtre d'années.
- **CRUD** : olona, mpitandrina, fiainana, fiangonana, sampana, jobily (+ photos, brouillon/publié, suppression avec annulation).
- **Mpampiasa sy zo** : utilisateurs et matrice de droits.
- **Logs** : connexions et erreurs.
- **Fanaraha-maso ny tranonkala** : disponibilité, temps de réponse, SSL, incidents, seuils d'alerte.
- **Toerana (Google Maps)** : lieux, coordonnées, carte, lien/iframe/JSON.
- **Traductions** : onglet par langue sur chaque fiche (source malgache en regard), états Manque / Brouillon / Machine / Approuvé / Périmé, suggestion automatique optionnelle, file « à relire », couverture par langue.
- **Fiteny (langues)** : liste des langues, activation publique, langue de repli, **glossaire** (noms et termes à ne pas traduire, équivalents par langue).
- **Interface** du back office en malgache (défaut), français et anglais, choix mémorisé par utilisateur ; e-mails dans la langue du destinataire.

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

### RF-9 — Site public multilingue (mg, fr, en)
- *En tant que* visiteur, *je veux* lire le site dans ma langue et savoir quand une page n'existe pas dans cette langue.
- **Critères** : (1) la landing est servie sous `/mg`, `/fr` et `/en` ; `/` redirige selon le choix mémorisé (cookie de préférence), puis `Accept-Language`, sinon `mg` ; (2) un **sélecteur de langue** présent sur toutes les pages conserve la page courante, indique la langue active (`aria-current`) et chaque option porte son attribut `lang` ; (3) `<html lang>` est correct et tout fragment dans une autre langue est balisé ; (4) **seule une traduction « approuvée »** est servie ; sinon la page s'affiche dans la langue de repli (malgache) avec un bandeau « pas encore disponible en {langue} », est marquée `noindex` et a pour canonique la version malgache ; (5) SEO : balises `hreflang` réciproques + `x-default`, sitemap avec alternatives de langue, titres, descriptions et Open Graph traduits, `og:locale` ; (6) dates, nombres et mois formatés selon la langue ; **aucune clé de texte d'interface manquante** dans une langue activée (test bloquant en CI) ; (7) l'ajout des langues ne dégrade pas les budgets de performance du §7 ; (8) approuver ou dépublier une traduction met le site à jour en < 60 s (revalidation ISR par langue) ; (9) le **back office** est disponible en `mg` (défaut), `fr` et `en`, choix mémorisé dans le profil, et les e-mails (invitation, réinitialisation, alertes) sont envoyés dans la langue du destinataire.

### RF-10 — Traduction du contenu (back office)
- *En tant que* traducteur ou éditeur, *je veux* traduire une fiche vers une autre langue, la faire relire, puis la publier, sans toucher au texte malgache.
- **Critères** : (1) chaque fiche (olona, fiainana, fiangonana, sampana, jobily, toerana, textes alternatifs et légendes des photos) offre un onglet par langue activée, avec un état : **Manque**, **Brouillon**, **Machine** (à relire), **Approuvé**, **Périmé** ; (2) le malgache est la **source** : modifier un champ source marque les traductions concernées « Périmé » (comparaison d'empreinte), **sans les supprimer** ; une traduction périmée reste servie tant qu'elle n'est pas refusée (réglage) ; (3) **traduire** exige `translate`, **approuver** exige `publish` ; un traducteur ne peut pas modifier la source ; (4) **approuver** est refusé tant qu'un champ non vide de la source n'a pas de traduction non vide ; (5) les données **indépendantes de la langue** (noms propres, dates, numéros de jobily, coordonnées, liens) sont partagées, jamais dupliquées ni traduites ; (6) l'écran affiche source et traduction **côte à côte**, avec les limites de longueur de la source (tolérance configurable) et un compteur de caractères ; (7) une liste « à relire » (filtre par langue, type, état) et un indicateur de **couverture** par langue et par type de contenu ; (8) détection de modification concurrente (`If-Match`) comme en RF-3 ; (9) chaque action sur une traduction est tracée dans le journal d'audit (qui, quand, origine humaine ou machine) ; (10) supprimer, restaurer ou purger un contenu applique la même action à ses traductions.

### RF-11 — Traduction assistée (optionnelle)
- *En tant que* traducteur, *je veux* une proposition de traduction pour gagner du temps, que je corrige avant de la soumettre.
- **Critères** : (1) « Suggérer une traduction » (droit `translate`) renvoie une proposition enregistrée avec l'état **Machine** — **jamais** « Approuvé » ; (2) le fournisseur est choisi **par configuration** (`none`, LLM par API, service de traduction automatique, modèle auto-hébergé) ; avec `none`, tout fonctionne en saisie manuelle ; (3) le **glossaire** est transmis au fournisseur et **vérifié après coup** : si un terme « ne pas traduire » (noms propres, *FJKM*, *Antanetibe Fitiavana*…) a été modifié, la suggestion est marquée en alerte ; (4) **versets bibliques et citations** ne sont jamais traduits automatiquement (saisie manuelle depuis une version biblique autorisée) ; (5) **aucune** traduction « Machine » n'est visible du public (test automatisé) ; (6) limite de débit et **plafond quotidien** de caractères configurables ; une panne du fournisseur n'empêche jamais la saisie manuelle ; la clé d'API reste **côté serveur** ; (7) chaque suggestion enregistre fournisseur, modèle et date ; (8) un lot « suggérer les traductions manquantes » existe pour une langue et un type de contenu, avec plafond et reprise.

### RF-12 — Ajouter une langue sans développement
- *En tant qu'*administrateur, *je veux* ouvrir une nouvelle langue au contenu sans demander une évolution du code.
- **Critères** : (1) depuis **Fiteny**, ajout d'une langue (code BCP 47, nom natif, sens d'écriture, langue de repli) **sans migration de base ni déploiement** pour le contenu ; (2) une langue peut être **traduisible mais non publique** ; l'activer sur le site exige que le fichier de textes d'interface existe pour cette langue — le système refuse sinon ; (3) les langues écrites de droite à gauche sont supportées par construction (propriétés CSS logiques, attribut `dir`) ; (4) désactiver une langue ne supprime aucune traduction ; (5) la langue source (`mg`) ne peut être ni désactivée ni supprimée.

## 7. Exigences non fonctionnelles

| Domaine | Exigence |
|---|---|
| **Performance** | Landing : LCP ≤ 2,5 s (4G), CLS ≤ 0,1, JS initial ≤ 200 kB gzip hors scènes 3D chargées à la demande. API : p95 ≤ 300 ms en lecture publique (cache HTTP + ISR). |
| **Disponibilité** | ≥ 99,5 % mensuel ; dégradation gracieuse : la landing reste servie (ISR) si l'API est indisponible. |
| **Sécurité** | Voir [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) : cookies httpOnly/Secure, CSRF, rate limiting, RBAC, audit, secrets hors code. |
| **Accessibilité** | WCAG 2.2 AA (y compris `lang` correct sur la page et les fragments, sélecteur de langue accessible au clavier) : contraste, navigation clavier, focus visible, `prefers-reduced-motion`, alternative texte/tableau aux graphiques, états jamais portés par la couleur seule. |
| **Compatibilité** | Navigateurs : 2 dernières versions de Chrome, Edge, Firefox, Safari ; Android 9+ ; iOS 16+. Responsive 360 px → 1920 px. |
| **Localisation** | Langues v1 : `mg` (source, défaut), `fr`, `en`. Textes d'interface en **ICU MessageFormat** (pluriels, genres, variables), jamais concaténés ; dates, nombres et listes via `Intl` ; fuseau d'affichage `Indian/Antananarivo` (UTC+3), stockage en UTC ; encodage UTF-8 (`utf8mb4`) ; polices couvrant le latin étendu (accents français, apostrophes typographiques malgaches) ; CSS en propriétés **logiques** (prêt pour la droite-à-gauche) ; contenu traduit servi par `?lang=` (URL distincte = cache sans `Vary`). |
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
| `languages`, `glossary_terms` | **Fiteny, Rakibolana** | Langues et glossaire de traduction |

### 8.1 Vocabulaire dans les trois langues

Le malgache est la référence. Les équivalents français et anglais sont des **propositions à faire valider** par le relecteur (question 11) avant d'être figés dans les fichiers de langue.

| Malgache (référence) | Français | English |
|---|---|---|
| Olona | Personnes | People |
| Mpitandrina | Pasteurs | Pastors |
| Ny fiainan'ny tanàna sy ny fiangonana | La vie de la ville et de l'église | Life of the town and the church |
| Ny fiangonana (fanorenana) | L'église (construction) | The church (building) |
| Sampana | Départements | Departments |
| Jobily | Jubilés | Jubilees |
| Toerana | Lieux | Places |
| Mpampiasa · Andraikitra | Utilisateurs · Rôles | Users · Roles |
| Tabilao fanaraha-maso | Tableau de bord | Dashboard |
| Mpanova · Mpamaky · Mpandika · Administratera | Éditeur · Lecteur · Traducteur · Administrateur | Editor · Reader · Translator · Administrator |
| FJKM Antanetibe Fitiavana | **ne se traduit pas** | **ne se traduit pas** |

### 8.2 Contenu multilingue

| Principe | Règle |
|---|---|
| **Langue source** | Le **malgache** est la langue d'origine de tout le contenu. Il reste stocké dans les tables existantes ; chaque fiche a donc toujours une version complète en `mg`. |
| **Traductions** | Une table unique de traductions (une ligne par fiche × langue) porte uniquement les **champs textuels traduisibles**, l'état de relecture, l'origine (humaine / machine), l'empreinte de la source au moment de la traduction et l'approbation. Détail : [DATABASE.md](./DATABASE.md#33-langues-et-traductions). |
| **Langues** | Une table `languages` (code BCP 47, nom, sens d'écriture, langue de repli, visibilité publique). **Ajouter une langue = ajouter une ligne**, pas une migration. |
| **Champs traduisibles** | Rôle/qualité et note d'une personne ; titre des groupes ; libellés et textes des frises et de leurs catégories ; nom, titre, texte de fondation, informations, blocs et versets des sampana ; titre, libellé de date, accroche et faits des jobily ; nom, adresse, horaires et notes des lieux ; texte alternatif et légende des photos. |
| **Champs communs** | Noms propres, années et libellés de période numériques, numéros, coordonnées, statuts, liens : **partagés** entre langues. Les pasteurs n'ont aucun champ textuel traduisible (nom et période). |
| **Repli** | Langue demandée → langue de repli de cette langue → malgache. Le repli est **signalé** (bandeau, `noindex`, canonique vers la version source). |
| **Publication** | Une fiche doit être `published` **et** la traduction `approved` pour apparaître dans une langue ; la fiche source publiée reste visible en malgache. |
| **Versets bibliques** | Jamais traduits automatiquement ; saisis depuis une version biblique dont la licence permet la reproduction (question 13). |
| **Textes fixes de la landing et de l'interface** | Fichiers de langue versionnés dans le dépôt (`packages/i18n/messages/mg/`, `fr/`, `en/`), traduits et relus avant une version ; ajout d'une langue d'interface = livraison d'un nouveau fichier. |
| **Slugs d'URL** | Un seul slug par fiche (dérivé du malgache), partagé par toutes les langues. |

### 8.3 Traduction assistée : ce que l'on sait (vérifié le 3 décembre 2026)

| Option | Prend en charge le malgache ? | Remarques |
|---|---|---|
| Google Cloud Translation (modèle NMT) | **Oui** (`mg`) | Service payant ; glossaires disponibles ; le texte est envoyé à un tiers |
| Microsoft Translator | **Oui** (`mg`) | Service payant |
| DeepL | Le malgache figure dans ses langues prises en charge (modèle « nouvelle génération ») | Glossaire et réglage de ton **non** pris en charge pour ces langues : les noms propres exigent un contrôle |
| NLLB-200 (Meta, modèle ouvert) | **Oui** (malgache des hauts plateaux, `plt_Latn`) | Poids ouverts, **usage non commercial** à vérifier avant tout usage ; à héberger soi-même |
| LLM via API (Claude, GPT, Gemini, …) | Capables d'écrire en malgache, qualité **variable** | Aucun banc d'essai public spécifique au malgache retrouvé ; des études 2023–2024 montrent que les LLM restent en retrait des systèmes dédiés sur beaucoup de langues peu dotées, surtout **vers** la langue peu dotée |

**Conclusions** :
1. **Oui, on peut générer des brouillons** de traduction, par service dédié ou par LLM ; aucun n'est présenté comme fiable sans relecture pour le malgache.
2. Le sens **malgache → français/anglais** (langues bien dotées en cible) est le plus favorable ; le sens inverse est le plus faible et **hors périmètre** (le malgache n'est jamais une cible de traduction automatique en v1).
3. Les risques propres à ce contenu : **noms propres et dates historiques**, vocabulaire d'église et de l'époque, tournures malgaches anciennes → glossaire + relecture humaine obligatoires.
4. **Décision** : traduction **assistée, jamais autonome** — brouillon machine → relecture humaine → approbation. L'architecture est **indépendante du fournisseur** (`TRANSLATION_PROVIDER`) et fonctionne avec `none`.
5. **Choix du fournisseur par un pilote** avant la phase 3 ([PLAN.md](./PLAN.md)) : 30 passages réels (10 courts, 10 narratifs, 10 riches en noms et dates), 2 fournisseurs au minimum, notés par un relecteur malgache bilingue sur l'adéquation et la fluidité (1 à 5) avec mesure du temps de correction. **Seuils proposés** : adéquation moyenne ≥ 4/5 ; aucune erreur sur noms/dates qui échappe au glossaire ; correction plus rapide qu'une traduction à partir de zéro. Sans fournisseur satisfaisant, `none` : traduction manuelle uniquement, le reste du produit est inchangé.
6. Le volume est faible (le contenu abrégé d'un livre de 86 pages, deux langues) : le coût n'est pas un critère de choix ; la **confidentialité** et la **rétention des données** par le fournisseur le sont (le contenu est public, mais les conditions d'utilisation doivent être lues).

Sources : [Google Cloud — langues prises en charge](https://docs.cloud.google.com/translate/docs/languages) · [Microsoft Translator — langues](https://learn.microsoft.com/en-us/azure/ai-services/translator/language-support) · [DeepL — langues prises en charge](https://support.deepl.com/hc/en-us/articles/360019925219-Languages-supported-by-DeepL) · [NLLB-200 (Nature, 2024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC11208141) · [ChatGPT MT : compétitif pour les langues bien (mais pas peu) dotées](https://arxiv.org/pdf/2309.07423) · [From LLM to NMT : traduction pour langues peu dotées avec Claude](https://arxiv.org/pdf/2404.13813).

**Source du contenu initial** : le livre de 86 pages. Les textes sont abrégés, jamais réécrits ; un champ vide signifie « à compléter ». Un script d'import (`db:seed`) charge les données historiques issues du prototype, **en malgache uniquement** ; les versions `fr` et `en` sont produites ensuite par le flux de traduction (§8.2) — aucune traduction n'est livrée « pré-approuvée ».

## 9. Indicateurs de succès (3 mois après lancement)

| KPI | Cible |
|---|---|
| Visiteurs uniques mensuels | Référence posée le 1er mois, puis +10 % / trimestre |
| Actions par visiteur (clics sur boutons suivis) | ≥ 0,8 |
| Pages d'histoire consultées par visite | ≥ 2,5 |
| Contenu mis à jour par l'équipe | ≥ 1 publication / mois sans développeur |
| Disponibilité | ≥ 99,5 % |
| Incidents critiques non résolus > 24 h | 0 |
| Couverture des traductions **approuvées** (fr, en) | ≥ 80 % des fiches publiées *(cible à confirmer)* |
| Part des visites hors malgache (dimension de langue GA4 / chemin `/fr`, `/en`) | Référence posée le 1er mois |
| Traductions « Machine » visibles du public | 0 |
| Délai médian entre une modification de la source et la mise à jour de sa traduction | ≤ 30 jours |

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
| Risque | Erreurs de traduction (noms, dates, sens) publiées | Relecture humaine obligatoire, glossaire vérifié après coup, état « Machine » jamais public, pilote avant choix du fournisseur |
| Risque | Aucun relecteur bilingue disponible | Question 12 ; sans relecteur, le français/anglais reste « Manque » et le site reste complet en malgache |
| Risque | Traductions périmées après correction de la source | Empreinte de la source, état « Périmé », indicateur de couverture |
| Risque | Droits de reproduction des versets bibliques dans une version moderne | Versions du domaine public ou licence écrite (question 13) |
| Risque | Licence ou conditions du fournisseur de traduction (usage non commercial, rétention des données) | Lire les conditions avant le pilote ; architecture sans verrouillage ; `none` toujours possible |
| Risque | Coût ou abus de l'API de traduction | Plafond quotidien, limite de débit, clé côté serveur, droit `translate` requis |
| Risque | Dérive du référentiel de langues (code invalide, langue publique sans textes d'interface) | Validation BCP 47, refus d'activation sans fichier d'interface, test d'intégrité |

## 11. Questions ouvertes (décisions à prendre)

1. Position GPS exacte de l'église et horaires officiels des cultes.
2. Nom de domaine et sous-domaines (`www`, `admin`) ; hébergeur.
3. Fournisseur d'e-mails transactionnels (invitations, réinitialisation, alertes).
4. Sentry hébergé, auto-hébergé ou alternative compatible (GlitchTip) ?
5. ~~Faut-il une version française/anglaise pour la diaspora ?~~ **Tranché (v1.1)** : oui, `mg` + `fr` + `en`, architecture ouverte à d'autres langues (RF-9 à RF-12).
6. Périmètre post-v1 : agenda, dons, galerie, recherche plein texte ?
7. Politique de modération et de relecture (un éditeur peut-il publier seul ?).
8. Double authentification obligatoire pour les administrateurs ? (recommandé, non incluse dans le planning de base)
9. **Fournisseur de traduction** : résultat du pilote (§8.3) ; accord de l'église sur l'envoi du contenu à un tiers.
10. **Langue d'accueil par défaut** pour un nouveau visiteur : suivre `Accept-Language` (proposé) ou toujours `mg` ?
11. **Relecteur(s)** des équivalents français/anglais du vocabulaire (§8.1) et des textes d'interface.
12. **Qui relit et approuve** les traductions ? (proposé : un traducteur propose, un éditeur différent approuve ; à confirmer)
13. **Version biblique** par langue pour les versets (domaine public ou licence) : malgache, français, anglais.
14. Les **textes fixes de la landing** (accueil, verset d'envoi, pied de page) doivent-ils être modifiables depuis le back office plutôt que par une livraison ? (non en v1)
15. **Langues suivantes** à prévoir et ordre de priorité (pour valider les choix de conception).

## 12. Livraison

Phases et jalons : [PLAN.md](./PLAN.md). Définition de « terminé » : toutes les exigences RF-1 à RF-12 vérifiées par tests automatisés ([TESTING.md](./TESTING.md)), audit sécurité passé, sauvegarde/restauration démontrée, formation de l'équipe réalisée.

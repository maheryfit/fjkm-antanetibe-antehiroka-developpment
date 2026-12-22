# FEATURE — Catalogue des fonctionnalités

Documents liés : [PRD.md](./PRD.md) (exigences RF-1 à RF-12) · [API.md](./API.md) · [DATABASE.md](./DATABASE.md) · [DESIGN.md](./DESIGN.md) · [PLAN.md](./PLAN.md) · [TESTING.md](./TESTING.md)

Ce catalogue est la **liste de référence** de ce qui doit être construit. Chaque fonctionnalité a un identifiant stable utilisable dans les tickets, les commits et les tests.

## Légende

**Identifiants** : `LP-xx` landing · `BO-xx` back office · `API-xx` API et transverse.

**Priorité (MoSCoW)** : **M** obligatoire pour la v1 · **S** souhaitable (v1 si le temps le permet) · **C** possible plus tard · **W** exclu de la v1.

**Statut** :
| Code | Sens |
|---|---|
| ✅ Proto | Existe dans le prototype front-end (données de démonstration en `localStorage`) ; **à refaire** sur la vraie API |
| ✅ Fait | Livré sur l’API réelle avec ses tests ; la relecture de sécurité d’un jalon peut encore le faire rouvrir |
| 🔨 À faire | À construire |
| ⛔ Hors v1 | Décidé exclu |

**Phase** : renvoie à [PLAN.md](./PLAN.md) (P0 à P7).

> « ✅ Proto » ne veut **pas** dire « terminé » : le prototype valide le parcours et l'apparence ; la fonctionnalité n'est terminée qu'avec l'API réelle, la base, les droits, les tests et l'accessibilité (définition de « terminé » dans [PLAN.md](./PLAN.md#définition-de-terminé)).

---

## Landing

Application `apps/web` (Next.js, rendu serveur + ISR). Données lues sur `/api/v1/public/*` ; **uniquement** le contenu `published` non supprimé.

| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| LP-01 | Scène d'ouverture (accueil) | Scène narrative d'entrée (GSAP + Three), contenu lisible **sans** animation, mouvement réduit respecté | M | ✅ Fait | P3 | PRD §5.1 |
| LP-02 | Frise « Ny fiainan'ny tanàna sy ny fiangonana » (fiainana) | Chronologie par catégories ; triée par année ; pas de photos dans la frise | M | ✅ Fait | P3 | `timelines`, `timeline_entries` |
| LP-03 | Frise « Ny fiangonana (fanorenana) » (fiangonana) | Chronologie du bâtiment | M | ✅ Fait | P3 | idem |
| LP-04 | Page de détail d'une entrée de frise | Texte complet, personnes liées, **photos** (ici seulement), précédent/suivant | M | ✅ Fait | P3 | RF-4 |
| LP-05 | Olona (liste + détail) | Personnes de l'histoire de l'église ; liens vers les entrées de frise | M | ✅ Fait | P3 | `persons` |
| LP-06 | Mpitandrina (liste + détail) | Pasteurs, dont **un seul** « ankehitriny » | M | ✅ Proto | P3 | `pastors` |
| LP-07 | Sampana (liste + détail) | Départements de l'église | M | ✅ Fait | P3 | `departments` |
| LP-08 | Jobily | Jubilés (n = 1 à 999), ordre par numéro | M | ✅ Fait | P3 | `jubilees` |
| LP-09 | Toerana sy fotoana | Lieu principal publié : adresse, horaires, carte, lien d'itinéraire Google Maps | M | ✅ Fait | P3 | RF-7, `places` |
| LP-10 | Verset d'envoi / pied de page | Verset, contacts, liens | S | ✅ Proto | P3 | — |
| LP-11 | Navigation et ancres | Menu, défilement vers les sections, **redirections des anciens liens `#taona-…`** vers les nouvelles URL | M | ✅ Fait | P3 | DEBUGGING §4.3 |
| LP-12 | SEO complet | Titres/descriptions par page, Open Graph, URL canoniques, `sitemap.xml` (via `/public/sitemap`), `robots.txt`, données structurées (organisation, lieu de culte) | M | ✅ Fait | P3 | PRD §7 |
| LP-13 | Revalidation à la demande | Publication/dépublication/suppression ⇒ webhook ⇒ pages mises à jour **< 60 s** | M | ✅ Fait | P3 | RF-3 (6), ADR ISR |
| LP-14 | Consentement et mesure d'audience | Bandeau de consentement ; GA4 chargé **seulement après accord** ; événements « clic bouton » pour la performance des actions | M | ✅ Fait (P4) | P4 | RF-5, E15 |
| LP-15 | Accessibilité et mouvement réduit | WCAG 2.2 AA, clavier, `prefers-reduced-motion`, `lang="mg"` | M | ✅ Fait (passe automatisée ; lecteur d'écran à faire à la main) | P6 | DESIGN §6 |
| LP-16 | Performance | LCP ≤ 2,5 s, CLS ≤ 0,1 ; images optimisées (`next/image`) ; polices auto-hébergées ; budget JS | M | ✅ Fait (mesures locales ; Lighthouse pas encore en CI) | P6 | PRD §7 |
| LP-17 | Pages d'erreur | 404 et 500 en malgache, utiles (liens vers l'accueil et les sections) | M | ✅ Fait | P3 | — |
| LP-18 | Mesure des performances réelles (RUM) | Web Vitals de Next envoyés à GA4 après accord ; Sentry (front) | S | ✅ Fait | P5 | ADR monitoring |
| LP-19 | Langues supplémentaires (au-delà de mg / fr / en) | Contenu et interface dans d'autres langues ; **l'architecture est prête** (ajout d'une langue = une ligne + un fichier d'interface), les contenus ne sont pas livrés | C | ⛔ Hors v1 | — | RF-12, PRD §11 (q. 15) |
| LP-20 | Recherche dans le site | Recherche plein texte publique (mono- puis multilingue) | C | ⛔ Hors v1 | — | ARCH ADR-011 |
| LP-21 | Routage par langue | `/mg`, `/fr`, `/en` (segment `[locale]`, liste issue de `GET /public/languages`) ; `/` redirige : cookie de préférence → `Accept-Language` → `mg` | M | ✅ Fait | P3 | RF-9 (1) |
| LP-22 | Sélecteur de langue | Sur toutes les pages, conserve la page courante, `aria-current`, `lang` sur chaque option, clavier | M | ✅ Fait | P3 | RF-9 (2), DESIGN §3.21 |
| LP-23 | Repli signalé | Traduction absente ⇒ contenu malgache + bandeau « pas encore disponible en {langue} » + `noindex` + canonique vers la source | M | ✅ Fait | P3 | RF-9 (4) |
| LP-24 | SEO multilingue | `hreflang` réciproques + `x-default`, sitemap avec alternatives, titres/descriptions/Open Graph traduits, `og:locale` | M | ✅ Fait | P3 | RF-9 (5) |
| LP-25 | Textes d'interface complets dans chaque langue | Messages ICU `mg`/`fr`/`en`, dates et nombres via `Intl`, parité des clés vérifiée en CI | M | ✅ Fait | P3 | RF-9 (6) |
| LP-26 | Revalidation par langue | Approuver/dépublier une traduction ⇒ pages de cette langue à jour en < 60 s (tags `persons:fr`…) | M | ✅ Fait (étiquettes `<tag>:<langue>`, testé) | P3 | RF-9 (8) |
| LP-27 | Cookie de préférence de langue | `SameSite=Lax`, durée configurable, sans donnée personnelle | S | ✅ Fait | P3 | AUTH §9.7 |

---

## Back office

Application `apps/admin` (React + Vite, SPA). Interface en **malgache**. Toutes les actions passent par `/api/v1` avec les droits `module:action`.

### Accès et session
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-01 | Connexion | E-mail + mot de passe, afficher/masquer, alerte Caps Lock, erreur générique, compte à rebours de verrouillage | M | ✅ Fait | P1 | RF-1 |
| BO-02 | « Tsarovy ahy » | Session prolongée jusqu'à 30 jours (cookie persistant) | M | ✅ Fait | P1 | RF-1 (4) |
| BO-03 | Déconnexion **multi-onglets** | Hivoaka dans un onglet ⇒ tous les onglets déconnectés < 2 s (BroadcastChannel + 401 `AUTH_SESSION_REVOKED` + focus + pulsation) | M | ✅ Fait | P1 | RF-1 (6), AUTH §6 |
| BO-04 | Session et rafraîchissement | Jeton d'accès court, refresh tourné, un seul refresh simultané (Web Locks), aucun jeton dans le stockage | M | ✅ Fait | P1 | RF-1 (5) |
| BO-05 | Lien profond après connexion | `?next=` limité à une liste blanche de routes | M | ✅ Fait | P1 | RF-1 (7) |
| BO-06 | Mot de passe oublié / invitation | Lien à usage unique par e-mail (SMTP) ; politique de mot de passe | M | ✅ Fait | P1 | AUTH §7 |
| BO-07 | Profil et changement de mot de passe | Nom, mot de passe ; les autres sessions sont révoquées | S | ✅ Fait (page « Mon profil » : compte en lecture seule et changement de mot de passe ; le nom n'est pas modifiable par la personne) | P1 | AUTH §7 |
| BO-08 | Authentification à deux facteurs | TOTP | C | ⛔ Hors v1 | — | PRD §11 (question 8) |

### Gestion du contenu
Même modèle pour chaque ressource : **liste** (recherche insensible aux accents, tri, filtre, pagination) + **tiroir** de création/édition + **statut** brouillon/publié + **suppression avec annulation** + **détection de conflit** (`If-Match`) + trace d'audit.

| ID | Ressource (module) | Particularités | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-10 | Olona (`olona`) | Groupes (`person_groups`), dates, texte, **photos** | M | ✅ Fait | P2 | RF-3, RF-4 |
| BO-11 | Mpitandrina (`mpitandrina`) | Période, un seul « ankehitriny » publié | M | ✅ Fait | P2 | RF-3 |
| BO-12 | Fiainana (`fiainana`) | Entrées de la frise de la ville-église ; catégorie ; personnes liées ; année extraite du libellé pour le tri | M | ✅ Fait | P2 | RF-3 |
| BO-13 | Fiangonana (`fiangonana`) | Entrées de la frise du bâtiment | M | ✅ Fait | P2 | RF-3 |
| BO-14 | Sampana (`sampana`) | Nom, description, responsables, photo | M | ✅ Fait | P2 | RF-3 |
| BO-15 | Jobily (`jobily`) | n entier 1–999, **unique** parmi les actifs | M | ✅ Fait | P2 | RF-3 |
| BO-16 | Photos | Envoi JPEG/PNG/WebP ; ré-encodage `sharp` ; EXIF supprimé ; texte alternatif + légende ; ordre modifiable ; pas de SVG | M | ✅ Fait | P2 | RF-4, API §5.2 |
| BO-17 | Suppression avec annulation | Toast 8 s avec « Hanafoana » ; restauration possible 30 jours (`SOFT_DELETE_PURGE_DAYS`) | M | ✅ Fait | P2 | RF-3 (4) |
| BO-18 | Conflit de modification | Message « quelqu'un a modifié cet élément » (HTTP 412) | M | ✅ Fait | P2 | RF-3 (5) |
| BO-19 | Publication | Bouton Hamoaka / Hanala ; déclenche la revalidation de la landing | M | ✅ Proto | P2 | RF-3 (3,6) |
| BO-20 | Corbeille et restauration | Liste des éléments supprimés, restauration | S | ✅ Fait | P2 | DATABASE §6 |
| BO-21 | Historique des modifications d'un élément | Vue de l'audit filtrée par élément | S | ✅ Fait (bloc repliable sous chaque fiche de contenu, avec `logs:view`) | P6 | `audit_log` |
| BO-22 | Import/export CSV du contenu | — | C | ⛔ Hors v1 | — | — |
| BO-23 | Modération de commentaires | Pas de commentaires publics en v1 | W | ⛔ Hors v1 | — | PRD §11 (question 7) |

### Utilisateurs et droits (« Mpampiasa sy zo »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-30 | Liste des utilisateurs | Recherche, filtre rôle/statut, dernière connexion | M | ✅ Fait | P1 | RF-2 |
| BO-31 | Créer / modifier / désactiver (« Najanona ») / supprimer | Invitation par e-mail ; désactivation = sessions révoquées | M | ✅ Fait | P1 | RF-2 |
| BO-32 | Protection du dernier administrateur | Suppression, désactivation, rétrogradation refusées ; auto-suppression refusée | M | ✅ Fait | P1 | RF-2 (3,4) |
| BO-33 | Rôles et **matrice de droits** | Modules × actions (`view, create, edit, delete, publish`) ; dépendances automatiques ; rôle `admin` verrouillé ; rôles personnalisés | M | ✅ Fait | P1 | RF-2 (5) |
| BO-34 | Rôles par défaut | `admin` (tout), `editor` (« Mpanova » : crée/modifie/publie, ne supprime pas), `viewer` (« Mpamaky » : lecture, ni utilisateurs ni logs) | M | ✅ Fait | P1 | PRD §4.2 |
| BO-35 | Menu et routes filtrés par droits | Entrée masquée **et** 403 côté API ; page 403 explicite | M | ✅ Fait | P1 | RF-2 (2) |
| BO-36 | Application immédiate des changements de rôle | Sessions révoquées ⇒ nouveaux droits à la reconnexion | M | ✅ Fait | P1 | AUTH §4 |

### Tableau de bord (« Tabilao fanaraha-maso »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-40 | Scorecards | Visiteurs, **performance des actions** (clics sur boutons), incidents ; comparaison au mois précédent | M | ✅ Fait (P4) | P4 | RF-5 |
| BO-41 | Répartition par pays | Camembert/anneau ; « Hafa » regroupe le reste ; légende ; tableau alternatif | M | ✅ Fait (P4) | P4 | RF-5 |
| BO-42 | Heatmap pages × jours | Échelle d'une teinte ; alternative tableau | M | ✅ Fait (P4) | P4 | RF-5 |
| BO-43 | Histogramme mensuel par année | **Filtre d'années** (couleur stable par année) | M | ✅ Fait (P4) | P4 | RF-5, DESIGN §3.10 |
| BO-44 | Sélecteur de mois | Mois courant par défaut (fuseau `Indian/Antananarivo`) | M | ✅ Fait (P4) | P4 | DEBUGGING §5 |
| BO-45 | Synchronisation GA4 | Tâche nocturne + bouton « Synchroniser » (limité en débit) ; écart ≤ 2 % ; **indicateur de fraîcheur** | M | ✅ Fait (P4) · GA4 réel à vérifier | P4 | ADR-008 |
| BO-46 | États vide / erreur / donnée obsolète | Messages d'action ; pas de 500 si GA4 non configuré | M | ✅ Fait (P4) · GA4 réel à vérifier | P4 | TESTING §5.6 |
| BO-47 | Graphiques en Chart.js sur jetons | Couleurs lues des jetons `--chart-*` ; pas de SVG construit à la main | M | ✅ Fait (P4) | P4 | DESIGN §2.9 |
| BO-48 | Temps moyen d'un visiteur | Carte : temps d'engagement GA4 par visiteur (minutes et secondes), variation par rapport au mois précédent ; « pas de donnée » (jamais zéro) sans mesure ; ne compte que les visiteurs ayant accepté la mesure | M | ✅ Fait | P4 | RF-5 |
| BO-49 | Temps moyen par page | Barres horizontales Chart.js + alternative tableau ; pages sans utilisateur écartées ; la carte de chaleur ne change pas | M | ✅ Fait | P4 | RF-5 |

### Journaux (« Logs »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-50 | Logs fidirana (connexions) | Connexion, échec, déconnexion, verrouillage, refresh rejoué ; filtres période/événement/recherche | M | ✅ Fait | P5 | RF-8 |
| BO-51 | Logs hadisoana (erreurs) | Erreurs groupées par **empreinte** avec compteur d'occurrences ; état « résolu » | M | ✅ Fait | P5 | RF-8 |
| BO-52 | Export CSV | Plafonné, échappé | M | ✅ Fait | P5 | RF-8 |
| BO-53 | Rétention configurable | Purge par tâche planifiée quotidienne et commande `content:purge` | M | ✅ Fait | P5 | DATABASE §6 |
| BO-54 | Journal d'audit des écritures | Qui a fait quoi, quand, sur quoi (valeurs sensibles masquées) | M | ✅ Fait | P2 | RF-3 (7) |
| BO-55 | Visualisation de l'audit | Page/filtre dédiés | S | ✅ Fait (onglet « Audit » des journaux : période et entité ; ni export ni filtre par auteur) | P6 | — |

> Note de droits : l'action `logs:edit` (marquer une erreur « résolue ») n'existe pas dans le prototype, où `logs` n'a que `view`. Décision proposée : ajouter `edit` au module `logs` (voir la note de bas de page de [API.md](./API.md)).

### Supervision (« Fanaraha-maso ny tranonkala »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-60 | Vérifications HTTP périodiques | Cibles configurables (landing, API, back office) ; minuterie de l'API (`MONITOR_INTERVAL_SECONDS`) + `fetch` | M | ✅ Fait | P5 | RF-6 |
| BO-61 | Disponibilité sur 30 jours | Bande de 30 jours (couleur + glyphe) | M | ✅ Fait | P5 | RF-6 |
| BO-62 | Temps de réponse | Courbe 24 h / 7 j / 30 j ; p95 ; seuil de lenteur | M | ✅ Fait | P5 | RF-6 |
| BO-63 | Certificat SSL | Jours restants ; alerte sous le seuil | M | ✅ Fait | P5 | RF-6 |
| BO-64 | Incidents | Ouverture/fermeture automatiques ; durée | M | ✅ Fait | P5 | RF-6 |
| BO-65 | Seuils d'alerte | Paramétrables, bornés | M | ✅ Fait | P5 | RF-6 |
| BO-66 | Alertes e-mail | **Une seule** alerte par incident ; destinataires configurables | M | ✅ Fait | P5 | RF-6 |
| BO-67 | Bandeau d'état global | Tsara / Miadana / Tsy mandeha | M | ✅ Fait | P5 | RF-6 |
| BO-68 | Exécution manuelle d'une vérification | Limitée en débit | S | ✅ Fait | P5 | API §8 |
| BO-69 | Page de statut publique | — | C | ⛔ Hors v1 | — | — |

### Lieux (« Toerana (Google Maps) »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-70 | CRUD des lieux | Nom, adresse, horaires, lat/lng validés ; statut publié | M | ✅ Fait | P5 | RF-7 |
| BO-71 | Lieu principal | **Un seul** publié ; changer de principal bascule l'ancien | M | ✅ Fait | P5 | RF-7 (1) |
| BO-72 | Carte de contrôle | Repère déplaçable + saisie lat/lng (alternative clavier) | M | ✅ Fait | P5 | DESIGN §3.18 |
| BO-73 | Liens et intégration | Lien Google Maps, `<iframe>` et JSON **copiables** | M | ✅ Fait | P5 | RF-7 (4) |
| BO-74 | Coordonnées d'exemple signalées | Avertissement tant que les vraies coordonnées de l'église ne sont pas confirmées | M | ✅ Fait | P5 | PRD §11 (question 1) |
| BO-75 | Droits spécifiques | Création/suppression = `toerana:edit` ; publication = `toerana:publish` | M | ✅ Fait | P5 | modules.js |

### Langues et traductions (« Fiteny »)
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-91 | États de traduction | Manque / Brouillon / Machine (à relire) / Approuvé / Périmé — icône + texte | M | ✅ Fait (écran Traductions) | P2 | RF-10 (1) |
| BO-92 | Vue côte à côte | Source malgache et traduction, limites de longueur (tolérance), compteurs, champs communs en lecture seule | M | ✅ Fait (textes et listes de paragraphes ; blocs structurés à faire) | P2 | RF-10 (5,6) |
| BO-93 | Péremption automatique | Empreinte de la source ; modifier la source marque les traductions « Périmé » dans la même transaction | M | ✅ Fait (fiches du contenu ; groupes et frises à faire) | P2 | RF-10 (2) |
| BO-94 | Approbation | Contrôle de complétude, séparation `translate` / `publish`, revalidation de la landing | M | ✅ Fait | P2 | RF-10 (3,4) |
| BO-95 | File « à relire » | Filtres langue, type, état, périmées ; accès direct à la fiche | M | ✅ Fait | P2 | RF-10 (7) |
| BO-96 | Couverture des traductions | % approuvé par langue et par type de contenu (page dédiée + carte du tableau de bord) | M | ✅ Fait (P4) | P4 | RF-10 (7), KPI PRD §9 |
| BO-97 | Suggestion automatique | Bouton « Suggérer une traduction » (fournisseur configurable ou `none`), états `machine`, avertissements de glossaire | S | ✅ Fait (fournisseur `google-web` ; interface masquée par défaut : `VITE_TRANSLATION_SUGGEST_ENABLED=false`, en attendant le choix du fournisseur) | P3 | RF-11 |
| BO-98 | Lot de suggestions | « Suggérer les manquantes » pour une langue et un type, plafond et reprise (`job_runs`) | S | ✅ Fait (avancement en mémoire de l'API, sans `job_runs` ; interface masquée par défaut : `VITE_TRANSLATION_SUGGEST_ENABLED=false`, en attendant le choix du fournisseur) | P3 | RF-11 (8) |
| BO-99 | Glossaire (Rakibolana) | Termes « ne pas traduire » et équivalents par langue ; contrôle après traduction | M | ✅ Fait (page, API ; les noms propres protègent la traduction automatique ; les équivalents imposés ne sont pas appliqués) | P2 | RF-11 (3) |
| BO-100 | Gestion des langues | Ajouter une langue, activer/désactiver, rendre publique (refusé sans fichier d'interface), langue de repli, ordre | M | ✅ Fait (périmètre réduit : ouvrir et fermer une langue au public et à la traduction, repli ; l'ajout d'une langue et l'ordre ne sont pas dans l'écran — hors périmètre) | P2 | RF-12 |
| BO-101 | Interface du back office en mg / fr / en | Choix mémorisé dans le profil (`uiLocale`) ; messages d'erreur traduits à partir de `code` | M | ✅ Fait (langue choisie dans le menu, mémorisée dans le profil) | P2 | RF-9 (9) |
| BO-102 | Rôle « Mpandika » (traducteur) et action `translate` | Rôle par défaut ; matrice de droits étendue (module `fiteny`, action `translate`) | M | ✅ Fait | P1 | RF-10 (3), AUTH §6 |
| BO-104 | Approbation par une seconde personne obligatoire | Réglage `TRANSLATION_REQUIRE_SECOND_APPROVER` | C | ⛔ Hors v1 (réglage prévu, désactivé) | — | PRD q. 12 |
| BO-105 | Droits par langue | Un traducteur limité à certaines langues | C | ⛔ Hors v1 | — | AUTH §6 |
| BO-106 | Textes fixes de la landing éditables dans le back office | Pages éditoriales modifiables sans livraison | C | ⛔ Hors v1 | — | PRD q. 14 |
| BO-107 | Interface en langues écrites de droite à gauche | Prévu par construction (CSS logique) ; non livré | C | ⛔ Hors v1 | — | DESIGN §2.11 |

### Transversal back office
| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| BO-80 | Mise en page responsive | Tableaux → cartes en mobile (390 px), menu en tiroir, aucun défilement horizontal | M | ✅ Proto | P6 | PRD §7 |
| BO-81 | Accessibilité | WCAG 2.2 AA ; clavier ; focus ; `aria-live` ; axe en CI | M | ✅ Fait (passe automatisée ; lecteur d'écran à faire à la main) | P6 | DESIGN §6 |
| BO-82 | Système de design et jetons | `packages/design-tokens` + `packages/ui` | M | ✅ Fait (`packages/design-tokens`, `packages/ui`) | P0 | DESIGN |
| BO-83 | Textes dans des fichiers de langue | `packages/i18n` (`mg`, `fr`, `en`, ICU), aucune chaîne en dur, `i18n:check` (parité des clés) en CI | M | ✅ Fait (`packages/i18n`, `i18n:check` en CI) | P0 | DESIGN §5, ADR-011 |
| BO-84 | Suivi des erreurs front | `@sentry/react` (performances par son intégration de navigation) ; `requestId` affiché dans les pannes du serveur | M | ✅ Fait | P5 | ARCH ADR-007 |
| BO-85 | Thème sombre | — | C | ⛔ Hors v1 | — | DESIGN §2.10 |

---

## API et transverse

Application `apps/api` + `packages/contracts` + `infra/`.

| ID | Fonctionnalité | Détail | Prio | Statut | Phase | Réf. |
|---|---|---|---|---|---|---|
| API-01 | Socle Express 5 + TypeScript | Structure en couches (route → service → dépôt), validation Zod, enveloppe `{data, meta}`, erreurs RFC 9457, `X-Request-Id` | M | ✅ Fait | P0 | API §1 |
| API-02 | Configuration par `.env` + Zod | Aucune valeur en dur ; refus des valeurs `CHANGE_ME` ; règles ESLint | M | ✅ Fait | P0 | SETUP §2 |
| API-03 | Base MySQL + Drizzle + migrations + seed | Schéma de [DATABASE.md](./DATABASE.md) ; seed de référence + contenu historique (`SEED_CONTENT`) | M | ✅ Fait | P0 | DATABASE |
| API-04 | Authentification par cookies | Deux cookies httpOnly, JWT court, refresh opaque tourné, CSRF, verrouillage progressif, Argon2id | M | ✅ Fait | P1 | AUTH |
| API-05 | Autorisation RBAC `module:action` | Middleware `authorize` sur **toute** route privée (test de couverture) | M | ✅ Fait | P1 | API §2 |
| API-06 | Limitation de débit | Paliers par route (auth plus stricts) | M | ✅ Fait (paliers par route, `RATE_LIMIT_*`) | P1 | API §1.3 |
| API-07 | CRUD générique des ressources de contenu | Pagination, tri autorisé, recherche, `ETag`/`If-Match`, soft delete, audit | M | ✅ Fait | P2 | API §5 |
| API-08 | Médias | `sharp`, `file-type`, variantes, nettoyage des orphelins | M | ✅ Fait | P2 | API §5.2 |
| API-09 | API publique `/public/*` | Lecture seule, DTO sans champs internes, `Cache-Control` + `ETag`, aucun cookie | M | ✅ Fait | P3 | API §9 |
| API-10 | Webhook de revalidation | Appelé à la publication ; échec journalisé sans bloquer | M | ✅ Fait | P3 | ARCH |
| API-11 | Synchronisation GA4 | `analytics_metrics` ; idempotente ; limitée en débit | M | ✅ Fait (P4) | P4 | ADR-008 |
| API-12 | Journaux et audit | `connection_logs`, `error_logs` (empreinte), `audit_log`, export CSV | M | ✅ Fait | P5 | API §7 |
| API-13 | Supervision | Module de vérifications synthétiques, incidents, alertes e-mail | M | ✅ Fait | P5 | API §8 |
| API-14 | Observabilité | pino + redaction, Sentry, `prom-client` sur port interne, `/health/live` et `/health/ready` | M | ✅ Fait | P0/P5 | DEBUGGING §3 |
| API-15 | Tâches planifiées | `job_runs` ; purge (rétention), sync GA4, vérifications, nettoyage médias ; verrou pour éviter l'exécution double | M | ✅ Fait | P4/P5 | DATABASE §6 |
| API-16 | Documentation OpenAPI | Générée depuis `packages/contracts` ; exposée hors production seulement | M | ✅ Fait | P2 | API §11 |
| API-17 | En-têtes de sécurité et CSP | API, landing, back office | M | ✅ Fait (API et landing ; le back office reçoit sa politique du reverse proxy, voir AUTH §9.1) | P6 | AUTH §9 |
| API-18 | Sauvegardes et restauration | Dump quotidien chiffré, rétention, test de restauration trimestriel | M | ✅ Fait (`infra/backup/backup.sh` et `restore.sh`, manuels, testés sur MySQL 9.7 ; à copier hors du serveur) | P7 | SETUP, TESTING §6.4 |
| API-19 | Intégration continue | lint, types, tests, build, E2E, audit des dépendances, gitleaks | M | ✅ Fait (`.github/workflows/ci.yml`) | P0 | SETUP §6.4 |
| API-20 | Déploiement | Conteneurs, reverse proxy HTTPS (même origine pour l'API et le back office), variables par environnement | M | 🔨 Déploiement continu écrit (`deploy.yml`, `infra/deploy/*` : Nginx, systemd, bootstrap, retour arrière ; SETUP §6.6), API non publiée ; gabarit Nginx et compose validés (`nginx -t`, `compose config`) ; reste à lancer sur le VPS (clé SSH, secrets GitHub, DNS) et à construire l'image (réseau npm indisponible lors de l'essai) | P7 | SETUP |
| API-21 | Alertes de sécurité | Détection de rejeu de refresh, pics d'échecs de connexion | S | ✅ Fait (e-mail aux destinataires de la supervision) | P6 | AUTH §14 |
| API-22 | API publique versionnée `/api/v2` | — | W | ⛔ Hors v1 | — | — |
| API-23 | Langues, traductions, glossaire en base | Tables `languages`, `content_translations`, `glossary_*`, registre `TRANSLATABLE_FIELDS` dans `contracts` ; seed `mg` (source), `fr`, `en` | M | ✅ Fait (tables `languages`, `content_translations`, `glossary_*`) | P0 | DATABASE §3.3 |
| API-24 | Modules `languages`, `translations`, `glossary` | Routes de [API.md](./API.md#53-traductions) : états, approbation, péremption, couverture, repli | M | ✅ Fait (langues, traductions, glossaire, suggestion et lot) | P2 | API §5.3–5.4 |
| API-25 | Lecture publique localisée | `?lang=`, repli par fiche, `meta.availableLocales`, `GET /public/languages`, sitemap avec langues | M | ✅ Fait | P3 | API §9 |
| API-26 | Abstraction `TranslationProvider` | Interface + adaptateur `none` (v1) ; adaptateur(s) retenus après pilote ; contrôles post-traduction ; plafonds et limites de débit | S | ✅ Fait (interface, adaptateur `google-web`, glossaire protégé, contrôles, plafond, lot ; adaptateur officiel hors périmètre) | P3 | ADR-011, AUTH §9.7 |
| API-28 | E-mails par langue | Modèles d'invitation, réinitialisation et alertes en `mg`/`fr`/`en`, selon `uiLocale` du destinataire | M | ✅ Fait (invitation, réinitialisation, mot de passe changé et alerte de supervision en mg/fr/en, selon `uiLocale` ; testé modèle par modèle et par les routes) | P1 | RF-9 (9) |
| API-30 | Cache Redis des chiffres analytics | Cache-aside devant MySQL (`REDIS_URL`), version incrémentée à la synchronisation, réchauffage, repli sur MySQL si Redis tombe ; sans `REDIS_URL`, cache en mémoire | M | ✅ Fait | P4 | ADR-008 |
| API-29 | Revalidation avec langue | Tags `persons:fr`… dans le webhook ; la landing invalide la bonne langue | M | ✅ Fait (étiquettes `<tag>:<langue>`, testé) | P3 | API §9 |
| API-31 | Idempotence des créations | En-tête `Idempotency-Key` sur toutes les créations (rejeu de la réponse, refus d'une clé réutilisée, reprise après arrêt) ; le back office envoie une clé et la garde tant que le résultat est incertain | S | ✅ Fait (table `idempotency_keys`, testé sur MySQL) | P6 | backend_agent §5 |

---

## Traçabilité exigences → fonctionnalités

| Exigence | Fonctionnalités |
|---|---|
| RF-1 Authentification | BO-01 à BO-06, API-04, API-06 |
| RF-2 Droits | BO-30 à BO-36, API-05 |
| RF-3 Contenu | BO-10 à BO-20, BO-54, LP-13, API-07, API-10 |
| RF-4 Photos | BO-16, LP-04, API-08 |
| RF-5 Tableau de bord | BO-40 à BO-47, LP-14, API-11 |
| RF-6 Monitoring | BO-60 à BO-68, API-13, API-15 |
| RF-7 Lieux | BO-70 à BO-75, LP-09 |
| RF-8 Journaux | BO-50 à BO-55, API-12 |
| RF-9 Site public multilingue | LP-21 à LP-27, LP-25, BO-101, API-25, API-28, API-29 |
| RF-10 Traduction du contenu | BO-91 à BO-96, BO-99, BO-102, API-23, API-24 |
| RF-11 Traduction assistée | BO-97, BO-98, BO-99, API-26 |
| RF-12 Ajouter une langue | BO-100, API-23, LP-19 |

## Volumétrie de contenu initial (seed historique)

| Ressource | Quantité |
|---|---|
| Olona | 26 |
| Mpitandrina | 10 |
| Entrées « fiainana » | 27 |
| Entrées « fiangonana » | 22 |
| Sampana | 12 |
| Jobily | 7 |
Tout le contenu importé est publié ; il est chargé par `npm run db:seed` avec `SEED_CONTENT=true` (idempotent). Il est chargé **en malgache uniquement** : aucune traduction `fr`/`en` n'est livrée « pré-approuvée » ; elles naissent du flux de traduction ([PRD.md](./PRD.md#82-contenu-multilingue)).

**Volume à traduire** (par langue) : les 26 + 27 + 22 + 12 + 7 fiches, plus catégories, groupes, légendes de photos et lieux ; les 10 mpitandrina n'ont aucun champ traduisible.

## Comptage

| Portée | M | S | C / W (hors v1) | Total |
|---|---|---|---|---|
| Landing | 22 | 3 | 2 | 27 |
| Back office | 65 | 7 | 9 | 81 |
| API | 25 | 3 | 1 | 29 |

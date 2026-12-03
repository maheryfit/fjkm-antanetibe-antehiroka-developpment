# DESIGN — Système de design FJKM Antanetibe Fitiavana

Documents liés : [PRD.md](./PRD.md) · [FEATURE.md](./FEATURE.md) · [TESTING.md](./TESTING.md) (accessibilité) · [DEBUGGING.md](./DEBUGGING.md)

> Ce document est le **contrat visuel** entre les prototypes (`fjkm-antanetibe`, `fjkm-backoffice`) et le code de production (`apps/web`, `apps/admin`). Il est organisé selon la méthode *design system* : **audit de l'existant → jetons → composants → patterns → accessibilité → migration**.
> Règle d'or : **aucune valeur visuelle en dur dans un composant** (couleur, espacement, rayon, ombre, durée). Tout passe par un jeton.

Langue de l'interface : **malgache** ; code en anglais ; docs en français.

---

## 1. Audit de l'existant (prototype back office)

Mesures faites sur `fjkm-backoffice/src/styles.css`.

| Catégorie | Constat | Gravité |
|---|---|---|
| Couleurs en dur | **81** occurrences hexadécimales (**31** valeurs distinctes ; `#fff` ×36) | Haute |
| Transparences | **23** valeurs `rgba(...)` distinctes | Moyenne |
| Rayons | **8+** valeurs de `border-radius` différentes | Moyenne |
| Variables CSS | 118 usages de `var(--…)` : base de jetons **déjà présente** mais incomplète | — |
| Nommage | Jetons courts (`--bg`, `--ink`, `--line`) : sémantique floue, pas de niveaux | Moyenne |
| États | Focus visible présent sur la plupart des contrôles ; états `loading`/`error` non uniformes | Moyenne |
| Données | Palette des graphiques définie dans le JS (Chart.js), pas dans les jetons | Haute |
| Densité | Tableau → cartes en mobile implémenté ; seuils de rupture non nommés | Faible |

### Score estimé : **58 / 100**
| Dimension | Score | Commentaire |
|---|---|---|
| Couverture des jetons | 12/25 | Variables partielles, 81 hex restants |
| Cohérence des composants | 16/25 | Mêmes motifs répétés, classes proches mais distinctes |
| États et variantes | 14/25 | Hover/focus OK, états `loading`/`disabled`/`error` partiels |
| Documentation | 16/25 | Ce document comble l'essentiel |

### Actions prioritaires
1. **Jetons sémantiques** : remplacer les 31 hex et 23 `rgba` par des jetons (§2, table de migration §9).
2. **Rayons** : réduire à 4 valeurs (`xs`, `sm`, `md`, `pill`).
3. **Palette de données** : exposer les 6 couleurs de séries + « Hafa » en jetons lus par Chart.js (`getComputedStyle`).
4. **États uniformes** : chaque contrôle documente default / hover / focus / active / disabled / loading / error.
5. **Linter de style** : refuser tout hex/rgba/px de rayon hors fichier de jetons (§9.3).

---

## 2. Jetons (design tokens)

Source unique : `packages/design-tokens/` (CSS custom properties + miroir TypeScript généré). Trois niveaux :

1. **Primitifs** — valeurs brutes (`--palette-brown-600`).
2. **Sémantiques** — rôle (`--color-action`, `--color-surface`). **Les composants n'utilisent que ceux-ci.**
3. **Composant** — exceptions locales (`--button-height`).

### 2.1 Couleurs primitives (issues des prototypes)
| Jeton primitif | Valeur | Origine |
|---|---|---|
| `--palette-brown-700` | `#4E3421` | brand-d |
| `--palette-brown-600` | `#6B4A2F` | brand |
| `--palette-teal-700` | `#245549` | teal-d |
| `--palette-teal-600` | `#2F6B5E` | teal |
| `--palette-teal-500` | `#18917A` | teal-b (série n°1 des graphiques) |
| `--palette-sand-50` | `#FAF7F0` | bg |
| `--palette-sand-100` | `#F0EBE0` | stone |
| `--palette-sand-300` | `#E0D8C6` | line |
| `--palette-sand-600` | `#8A8374` | ajouté : bordure de champ à 3:1 |
| `--palette-ink-900` | `#2C2A24` | ink |
| `--palette-ink-600` | `#5C574B` | muted |
| `--palette-white` | `#FFFFFF` | surface |
| `--palette-green-700` | `#1E6B52` | good |
| `--palette-red-700` | `#A3321F` | bad |
| `--palette-amber-700` | `#8A5A00` | warn |

### 2.2 Couleurs sémantiques
| Jeton | Valeur (clair) | Usage |
|---|---|---|
| `--color-background` | sand-50 | Fond de page (remplace `--bg`) |
| `--color-surface` | white | Cartes, champs, tiroirs (remplace `#fff`) |
| `--color-surface-muted` | sand-100 | Fonds secondaires, lignes zébrées, `stone` |
| `--color-border` | sand-300 | Séparateurs, bordures (remplace `--line`) |
| `--color-border-control` | sand-600 | Bordures de champ et de contrôle (≥ 3:1 ; `--color-border` reste décoratif) |
| `--color-text` | ink-900 | Texte principal (remplace `--ink`) |
| `--color-text-muted` | ink-600 | Texte secondaire (remplace `--muted`) |
| `--color-brand` | brown-600 | Identité, titres, logo |
| `--color-brand-strong` | brown-700 | Survol/appui des éléments de marque |
| `--color-action` | teal-600 | Bouton principal, liens, focus |
| `--color-action-strong` | teal-700 | Survol/appui de l'action |
| `--color-action-accent` | teal-500 | Accent graphique (non texte sur clair) |
| `--color-success` / `-text` | green-700 | Statut « tsara », publié |
| `--color-danger` / `-text` | red-700 | Erreur, suppression, « tsy mandeha » |
| `--color-warning` / `-text` | amber-700 | Attention, « miadana » |
| `--color-focus-ring` | teal-500 | Anneau de focus (2 px + décalage 2 px) |
| `--color-overlay` | `rgb(44 42 36 / 0.45)` | Fond des tiroirs/dialogues |
| `--color-on-action` | white | Texte sur fond action/brand |

**Fonds de statut** (teintes dérivées, 12 % d'opacité du jeton de statut, calculées en CSS avec `color-mix`) : `--color-success-bg`, `--color-danger-bg`, `--color-warning-bg`. Cela remplace les **23 `rgba`** épars.

### 2.3 Contrastes (WCAG 2.2 AA — à vérifier par script au build)
| Paire | Ratio cible |
|---|---|
| `--color-text` sur `--color-background` / `--color-surface` | ≥ 7:1 |
| `--color-text-muted` sur `--color-background` | ≥ 4.5:1 |
| `--color-on-action` sur `--color-action` | ≥ 4.5:1 |
| `--color-*-text` sur son `*-bg` | ≥ 4.5:1 |
| Composants graphiques / bordures de champ | ≥ 3:1 |
`npm run tokens:contrast` échoue la CI si une paire passe sous le seuil.

### 2.4 Typographie
| Rôle | Police | Poids | Usage |
|---|---|---|---|
| Titres | **Lora** (serif) | 600 | Titres de page, valeurs-clés |
| Texte et interface | **Open Sans** | 400 / 600 | Tout le reste |
| Chiffres de tableau | Open Sans `font-variant-numeric: tabular-nums` | 600 | Colonnes numériques, KPI |

Échelle (base 16 px, rapport ≈ 1,2 ; valeurs en `rem`) :
| Jeton | Taille | Interligne | Usage |
|---|---|---|---|
| `--text-xs` | 0.75 | 1.4 | Légendes, compteurs de caractères |
| `--text-sm` | 0.875 | 1.5 | Libellés, cellules, texte secondaire |
| `--text-md` | 1 | 1.6 | Texte courant (corps, saisie) |
| `--text-lg` | 1.25 | 1.4 | Titres de carte |
| `--text-xl` | 1.5 | 1.3 | Titre de page |
| `--text-2xl` | 2 | 1.2 | Valeur de scorecard |
| `--text-hero` | clamp(2.25, 5vw, 3.75) | 1.1 | Landing uniquement |

Règles : longueur de ligne ≤ 70 caractères pour le texte long ; Lora donne un interligne plus généreux (1,7) pour les récits historiques ; pas de tout-majuscules pour les libellés (lisibilité du malgache, du français et de l'anglais) ; polices **auto-hébergées** (`font-display: swap`, sous-ensemble latin + latin étendu — couvre `mg`, `fr` et `en`, y compris les accents et « œ »), jamais depuis un CDN tiers. **Langue ajoutée = vérifier la couverture des glyphes** de Lora et Open Sans avant d'activer la langue (sinon ajouter un sous-ensemble ou une police de repli, déclaré par langue dans `languages`/jetons) ; l'écriture, la hauteur de ligne et l'interlettrage ne sont jamais codés pour une seule langue.

### 2.5 Espacement
Grille de 4 px. Jetons : `--space-1` 4 · `-2` 8 · `-3` 12 · `-4` 16 · `-5` 24 · `-6` 32 · `-7` 48 · `-8` 96 (sections de landing).
Back office : padding de carte `--space-5`, espace entre champs `--space-4`, marge de page `--space-6` (desktop) / `--space-4` (mobile).

### 2.6 Rayons, bordures, ombres
| Jeton | Valeur | Usage |
|---|---|---|
| `--radius-xs` | 4 px | Badges, puces, cases à cocher |
| `--radius-sm` | 8 px | Champs, boutons, lignes |
| `--radius-md` | 16 px | Cartes, tiroirs, dialogues |
| `--radius-pill` | 999 px | Étiquettes de statut, bascules |
| `--border-width` | 1 px | Partout (2 px pour focus et sélection) |

Ombres (élévation) : `--shadow-0` aucune · `--shadow-1` `0 1px 2px rgb(44 42 36 / .08)` (cartes) · `--shadow-2` `0 8px 24px rgb(44 42 36 / .14)` (menus, popovers) · `--shadow-3` `0 16px 48px rgb(44 42 36 / .20)` (tiroirs, dialogues).

### 2.7 Mouvement
| Jeton | Valeur | Usage |
|---|---|---|
| `--duration-fast` | 120 ms | Survol, focus |
| `--duration-base` | 200 ms | Ouvertures, bascules |
| `--duration-slow` | 360 ms | Tiroirs, graphiques à l'entrée |
| `--ease-standard` | `cubic-bezier(.2,0,0,1)` | Par défaut |
| `--ease-emphasized` | `cubic-bezier(.3,0,0,1.2)` | Apparition de toasts (léger dépassement) |

`@media (prefers-reduced-motion: reduce)` : toutes les durées passent à ~0 ms, les animations de graphiques et GSAP sont **désactivées** (la landing doit rester complète sans mouvement). Animation ≠ information : rien n'est transmis par le seul mouvement.

### 2.8 Points de rupture et disposition
| Jeton | Largeur | Comportement |
|---|---|---|
| `--bp-sm` | 640 px | Tableaux → cartes ; menu latéral en tiroir |
| `--bp-md` | 960 px | Grilles à 2 colonnes |
| `--bp-lg` | 1280 px | Grilles à 3–4 colonnes ; largeur de contenu max 1200 px |
Approche **mobile d'abord**. Cibles tactiles ≥ 44 × 44 px.

### 2.9 Palette des données (Chart.js)
Ordre **fixe, jamais cyclé** ; la couleur suit l'**entité** (une année garde sa couleur quel que soit le filtre).

| Rang | Jeton | Valeur |
|---|---|---|
| 1 | `--chart-1` | `#18917A` |
| 2 | `--chart-2` | `#B4682B` |
| 3 | `--chart-3` | `#3B7FC4` |
| 4 | `--chart-4` | `#D29A1E` |
| 5 | `--chart-5` | `#7A5BC7` |
| 6 | `--chart-6` | `#C4503A` |
| — | `--chart-other` | `#9A9486` (« Hafa ») |

Règles :
- Une 7ᵉ série n'est **jamais** une couleur nouvelle : repli en « Hafa », petits multiples ou encodage composite.
- Un seul axe ; pas de double axe ; zéro de base pour les barres.
- Séquentiel = une teinte (`--chart-1`) du clair au foncé ; divergent = deux teintes + milieu gris neutre.
- Les couleurs de **statut** ne servent jamais de « série n°4 ».
- Chaque graphique : **légende** si ≥ 2 séries, **étiquettes directes** sélectives, **bascule vers un tableau** équivalent, grille et axes discrets, marques fines, 2 px d'écart entre segments.
- Les jetons sont lus au montage : `getComputedStyle(root).getPropertyValue('--chart-1')` (pas de hex dans le JS).
- Hors CVD : vérification Delta E avec le validateur de palette (script du skill *dataviz*) ; une variante **texturée** (hachures 45°/135°) est disponible pour daltonisme/impression.

> Les hex de la palette de données et de la marque proviennent des prototypes ; la validation CVD formelle de la palette est une **tâche de la phase P6** ([PLAN.md](./PLAN.md)).

### 2.10 Thème sombre
**Hors périmètre v1** (les jetons sémantiques le permettront sans toucher aux composants : une seconde table de valeurs sous `[data-theme="dark"]`). La palette de données devra alors être revalidée sur le fond sombre.

---

### 2.11 Langues : mise en page logique, longueur du texte et direction
- **Propriétés CSS logiques** partout (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`) ; interdit : `left`/`right` pour la mise en page (Stylelint `liberty/use-logical-spec`). Les icônes directionnelles (flèches, chevrons) se retournent selon `dir`.
- **`dir` et `lang`** : posés sur `<html>` par la route `[locale]` / le fournisseur d'i18n, à partir de `languages.direction` ; fragment dans une autre langue ⇒ `lang` local (ex. un nom de lieu en malgache dans une page anglaise).
- **Longueur** : le français est ≈ 15–25 % plus long que l'anglais, le malgache souvent plus long que le français pour les libellés d'action. Aucun composant ne fixe une largeur en `px` sur un texte ; les boutons, onglets, pastilles et en-têtes de tableau **s'adaptent ou passent à la ligne** ; `text-overflow: ellipsis` interdit sur un libellé d'action. Vérifié par **pseudo-localisation** (texte ×1,4 avec accents) en test visuel et en P6.
- **Pluriels, dates, nombres** : toujours via ICU/`Intl` (jamais de concaténation) ; fuseau `Indian/Antananarivo` quelle que soit la langue.
- **Tri et recherche** : `Intl.Collator` de la langue d'interface pour l'ordre d'affichage ; recherche insensible aux accents.
- **Pas de texte dans les images** (logos, bannières, graphiques) : sinon non traduisible ; le texte des graphiques Chart.js vient des fichiers de messages.
- **Langue d'une langue** : le nom d'une langue s'affiche toujours dans **sa propre langue** (`name_native`) dans le sélecteur — « Malagasy » ne doit pas apparaître dans une interface en anglais comme seul libellé.

## 3. Composants

Format : description · variantes · états · accessibilité · à éviter. Tous les composants vivent dans `packages/ui` (React) ; la landing en réutilise les jetons mais pas forcément les composants.

États communs à tout contrôle : **default · hover · focus-visible · active · disabled · loading · error**. L'anneau de focus (`--color-focus-ring`, 2 px + 2 px de décalage) ne doit **jamais** être supprimé.

### 3.1 Button
| Propriété | Type | Défaut | Description |
|---|---|---|---|
| `variant` | `primary \| secondary \| ghost \| danger` | `primary` | Importance |
| `size` | `sm \| md` | `md` | Hauteur 36 / 44 px |
| `loading` | boolean | false | Spinner, `aria-busy`, clic ignoré |
| `iconLeft/Right` | node | — | Icône décorative (`aria-hidden`) |
| `disabled` | boolean | false | Utiliser `aria-disabled` si l'infobulle doit rester accessible |

| Variante | Utiliser pour |
|---|---|
| primary (fond `--color-action`) | **Une seule** action principale par vue (Tahirizo, Tehirizina) |
| secondary (bordure) | Actions secondaires (Foana, Hanampy sary) |
| ghost | Actions discrètes en barre d'outils |
| danger (`--color-danger`) | Suppression, après confirmation |

- Libellé = **verbe précis** (« Tehirizo », « Fafao ») ; la même action garde le **même mot** partout, y compris dans le toast de confirmation.
- `loading` conserve la largeur (pas de saut de mise en page).
- Clavier : Entrée/Espace. Icône seule ⇒ `aria-label` obligatoire.

### 3.2 Field (Input, Textarea, Select)
Structure : libellé visible **au-dessus** (jamais seulement un *placeholder*) · aide optionnelle · message d'erreur · compteur de caractères (`aria-live="polite"`, annonce par paliers).
- Champ lié à son libellé (`for`/`id`), aide et erreur via `aria-describedby`, `aria-invalid="true"` en erreur.
- Erreur : texte `--color-danger-text` + icône (pas la couleur seule) ; validation à la sortie du champ puis à la frappe.
- Limites de longueur issues de [API.md](./API.md) (source `packages/contracts`) ; `maxlength` + compteur à 80 %.
- `Select` natif par défaut (accessible, mobile) ; version personnalisée uniquement pour la recherche dans de longues listes (rôle `combobox`).
- Mot de passe : bouton afficher/masquer (`aria-pressed`), alerte Caps Lock (`aria-live`), `autocomplete="current-password"` / `new-password`.

### 3.3 SearchField
`role="search"`, champ + bouton Effacer ; recherche déclenchée après 250 ms de pause ; insensible aux accents ; `aria-live` annonce le nombre de résultats.

### 3.4 Badge / StatusPill
| Variante | Couleur | Mot malgache | Icône |
|---|---|---|---|
| `published` | success | Navoaka | coche |
| `draft` | muted | Rakitra | crayon |
| `ok` | success | Tsara | cercle plein |
| `degraded` | warning | Miadana | triangle |
| `down` | danger | Tsy mandeha | croix |
Statuts de **traduction** (même composant, variantes supplémentaires — voir §3.22) :
| Variante | Couleur | Libellé (mg / fr / en) | Icône |
|---|---|---|---|
| `missing` | muted | Tsy voadika / Manquante / Missing | cercle vide |
| `draft` | muted | Rakitra / Brouillon / Draft | crayon |
| `machine` | warning | Navadika ho azy / Machine / Machine | engrenage |
| `approved` | success | Nankatoavina / Approuvée / Approved | coche |
| `outdated` | warning | Efa lany andro / Périmée / Outdated | horloge |
Toujours **icône + texte** (jamais la couleur seule). Rayon `--radius-pill`.

### 3.5 Card et Scorecard
- `Card` : surface, `--radius-md`, `--shadow-1`, `--space-5`. Pas de carte dans une carte.
- `Scorecard` (KPI) : étiquette, valeur en Lora `--text-2xl`, variation (flèche + texte `+12 %`/`−3 %`/`stable`, jamais la couleur seule), sous-texte de période. Le delta est calculé côté client à partir du mois précédent.
- Une carte KPI cliquable est un **lien/bouton** unique (toute la surface), avec focus visible.

### 3.6 ResponsiveTable (Table → cartes)
- ≥ `--bp-sm` : tableau (`<table>`, en-têtes `<th scope>`), tri par bouton dans l'en-tête avec `aria-sort`, recherche et filtres au-dessus, pagination en bas.
- < `--bp-sm` : chaque ligne devient une **carte** (libellé : valeur) ; aucun défilement horizontal.
- États : chargement (squelettes), vide (message + action « Hanampy »), erreur (message + « Avereno »).
- Actions de ligne : menu « ⋯ » (`aria-haspopup="menu"`), au clavier flèches/Échap.
- Colonnes numériques alignées à droite, `tabular-nums`.

### 3.7 Sheet (tiroir de formulaire) et Dialog
- `Sheet` : panneau latéral (droite, 480 px max ; plein écran en mobile) pour créer/modifier. `role="dialog"`, `aria-modal`, titre `aria-labelledby`.
- Focus déplacé au premier champ, **piégé** dans le tiroir, **restitué** au déclencheur à la fermeture ; Échap ferme (confirmation si modifications non enregistrées).
- Le défilement de la page est verrouillé derrière ; fond `--color-overlay`.
- `Dialog` de confirmation : titre explicite (« Hamafa an’i Rakoto ? »), conséquence en une phrase, bouton danger + bouton Annuler (focus initial sur **Annuler** pour les actions destructrices).

### 3.8 Toast et Undo
- Région `aria-live="polite"` (`assertive` pour les erreurs bloquantes) ; ne vole jamais le focus.
- Succès : 5 s ; **suppression : toast « Voafafa — Hanafoana » 8 s avec action d'annulation** (suppression logique côté API, voir RF-3).
- Pause du minuteur au survol et au focus ; fermeture manuelle ; maximum 3 empilés.
- Le verbe du toast = le verbe du bouton (« Navoaka » après « Alefaso »).

### 3.9 Tabs et SegmentedControl
`role="tablist"`, flèches gauche/droite, `aria-selected`. Le segmenté (période 24 h / 7 j / 30 j, mois) utilise `radiogroup` quand c'est un choix exclusif de filtre.

### 3.10 YearFilter (popover de filtre d'années)
Cases à cocher (`role="group"`), « Tous / Aucun », **couleur stable par année** (jeton `--chart-n` attribué à l'année, pas au rang). Ouverture au clavier, Échap ferme et rend le focus. Le nombre d'années actives est annoncé.

### 3.11 ChartCard
Titre, description courte (ce que le graphique montre), contrôles (période, filtres), canevas Chart.js, **bouton « Tableau »** qui affiche les mêmes données en `<table>`, légende, note de source/dernière synchronisation.
- Canevas : `role="img"` + `aria-label` résumant la tendance ; tableau équivalent accessible.
- Info-bulle : survol **et** focus clavier sur les marques ; cible de survol plus grande que la marque.
- États : chargement, vide (« Tsy mbola misy angona »), erreur, **donnée obsolète** (badge avec l'heure de la dernière synchro GA4).
- Redimensionnement : conteneur de hauteur définie, `responsive: true`, `maintainAspectRatio: false`, destruction au démontage.

### 3.12 Heatmap et StatusStrip
- Heatmap (jours × heures) : échelle séquentielle **d'une teinte** ; chaque cellule porte sa valeur dans une alternative texte/tableau.
- Bande de 30 jours (monitoring) : un segment par jour ; état par **couleur + glyphe** (✓ / ! / ✕), jamais la couleur seule ; info-bulle date + disponibilité.

### 3.13 Banner (bandeau)
`info | success | warning | danger` ; icône + texte ; `role="status"` (ou `alert` pour une panne) ; fermable seulement quand c'est sans conséquence. Utilisé pour l'état global du monitoring et la session expirée.

### 3.14 Pagination
`nav aria-label`, page courante `aria-current="page"`, boutons précédent/suivant explicites, sélecteur de taille de page (10/25/50/100).

### 3.15 Sidebar et AppShell
- Menu latéral (≥ `--bp-md`) ou tiroir (mobile, bouton `aria-expanded`). Entrées **filtrées par permissions** (jamais affichées grisées pour un droit absent).
- Lien « Hizara » courant = `aria-current="page"`. Lien d'évitement « Hiroso amin'ny votoaty » (aller au contenu) en tout premier.
- Bas de menu : utilisateur (nom, rôle) + bouton **Hivoaka** (déconnexion).

### 3.16 LoginLayout
Deux colonnes ≥ `--bp-md` (marque à gauche, formulaire à droite), une colonne en mobile. Champs e-mail / mot de passe / « Tsarovy ahy », erreur générique (jamais « e-mail inconnu »), compte à rebours de verrouillage (`aria-live`, bouton désactivé puis réactivé), pas de lien d'inscription. Voir [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md).

### 3.17 PermissionMatrix
Tableau modules × actions (`view, create, edit, delete, publish`…) avec cases à cocher ; dépendances automatiques (écriture ⇒ `view`) ; cases non applicables **absentes** (pas désactivées sans explication) ; ligne du rôle `admin` en lecture seule avec explication. Accessible : chaque case a un nom complet « Mpitandrina — Hamafa ».

### 3.18 MapEditor (Toerana)
Aperçu cartographique avec repère déplaçable **et** champs latitude/longitude saisissables (alternative clavier ; le déplacement au clavier se fait par pas configurables) ; validation des bornes ; un seul lieu principal ; copie du lien d'itinéraire / de l'iframe / du JSON. La carte est décorative pour les lecteurs d'écran : l'adresse en texte est l'information.

### 3.19 EmptyState, Skeleton, Spinner
Vide : une phrase qui dit quoi faire (« Mbola tsy misy olona. Ampio ny voalohany. ») + action ; jamais d'humour ni d'excuses. Squelettes pour les listes > 300 ms ; spinner seulement pour les actions courtes.

### 3.20 Composants de la landing
`SectionHeading`, `Timeline` (fiainana / fiangonana), `PersonCard`, `PastorCard`, `DepartmentCard`, `JubileeCard`, `MapBlock`, `Footer`, `LanguageSwitcher` (§3.21), `FallbackNotice` (§3.21). Animations (GSAP/Three) **additives** : le contenu doit rester lisible sans elles, et `prefers-reduced-motion` désactive tout ce qui bouge. Détail dans [FEATURE.md](./FEATURE.md#landing).

### 3.21 LanguageSwitcher et FallbackNotice (landing)
**LanguageSwitcher** — dans l'en-tête et le pied de page. Liste des langues `public_enabled` (lue depuis `GET /public/languages`, jamais codée en dur), chacune écrite dans **sa propre langue** (« Malagasy / Français / English ») avec `lang` sur chaque entrée.
- Implémentation : **liens** (`<a href="/fr/…" hreflang="fr" lang="fr">`) dans une `<nav aria-label>` — pas un `<select>` ; fonctionne sans JavaScript et reste indexable.
- Conserve la **page courante** ; si la page n'existe pas dans la langue cible, mène à l'accueil de cette langue.
- Langue courante : `aria-current="true"`, texte + marque (pas la couleur seule). Une seule langue publique ⇒ le sélecteur **n'est pas rendu**.
- Choix mémorisé dans un cookie de préférence (aucune donnée personnelle) ; clavier : Tab / Entrée, cible ≥ 44 px ; sur mobile, ligne de liens dans le menu.
**FallbackNotice** — bandeau discret (`Banner` info, §3.13) affiché quand le contenu servi est en **repli** : « Mbola tsy voadika amin'ny teny frantsay ity pejy ity — aseho amin'ny teny malagasy. » (équivalents fr/en dans les messages). Rôle `status` (pas `alert`) ; ne masque jamais le contenu ; lien vers la version dans la langue d'origine. La page porte `noindex` et un canonique vers `mg` (voir [FEATURE.md](./FEATURE.md#landing)).

### 3.22 Composants de traduction (back office)
Utilisés dans l'onglet **Fitenin-teny** des fiches et dans la page **Fiteny** ([FEATURE.md](./FEATURE.md#langues-et-traductions--fiteny-)).
| Composant | Rôle et règles |
|---|---|
| `LocaleTabs` | `Tabs` (§3.9) : un onglet par langue **traduisible et activée** ; chaque onglet porte la pastille d'état (§3.4). Pas d'onglet pour la langue source. Flèches gauche/droite ; `aria-label` « {langue} — {état} ». |
| `TranslationEditor` | Vue **côte à côte** : source (lecture seule, langue d'origine, `lang` posé) à gauche / traduction à droite ; empilée sous `--bp-md`. Un champ source ⇒ un champ cible, même ordre ; compteur de caractères et alerte de longueur (> tolérance) ; champs `verses` marqués « traduction automatique interdite ». |
| `SuggestionBar` | Bouton « Soso-kevitra » (suggérer) visible seulement si un fournisseur est configuré et que l'utilisateur a `translate` ; états : chargement, succès (champs pré-remplis **non enregistrés**, marqués `machine`), avertissements (`warnings[]` en liste, ex. « terme du glossaire modifié »), quota atteint, fournisseur indisponible. Jamais de remplacement silencieux d'un texte déjà saisi : confirmation. |
| `StatusFlow` | Actions selon les droits : Enregistrer (brouillon) → Approuver (`publish`) → Retirer l'approbation ; « Périmée » affiche un **diff** source avant/après et l'action « Revérifier ». |
| `GlossaryHint` | Surligne dans la source les termes du glossaire (`do_not_translate` en gras souligné) et propose l'équivalent à l'insertion. |
| `CoverageCard` | Carte du tableau de bord : par langue, % de fiches **approuvées** par type d'entité (barre + nombre, jamais la couleur seule) ; lien vers la file « à relire ». |
| `LanguageForm` | Ajout/édition d'une langue : code (validé), noms, direction, repli, activation « traduisible » / « publique » ; l'activation publique est **désactivée avec explication** tant que le fichier d'interface manque (`UI_LOCALE_UNAVAILABLE`). |
| `UiLocalePicker` | Dans le profil et le pied du menu latéral : choix de la langue de l'**interface** du back office (mg / fr / en) ; indépendant de la langue des contenus. |
Règles communes : toute action destructive d'une traduction a **Undo** ; l'état « Navadika ho azy » (machine) ne se confond jamais visuellement avec « Nankatoavina » (approuvée) ; sauvegarde automatique du brouillon interdite pour les traductions approuvées (retour à « brouillon » explicite).

---

## 4. Patterns

| Pattern | Composition | Règles |
|---|---|---|
| **Liste + tiroir d'édition** | SearchField + Filtres + ResponsiveTable + Sheet + Toast/Undo | Même modèle pour olona, mpitandrina, sampana, jobily, fiainana, toerana |
| **Formulaire** | Field + groupes + barre d'actions collante | Erreurs en ligne **et** résumé en tête (focus sur le résumé à la soumission) ; actions : Tehirizo (primary), Foana (secondary) |
| **Suppression** | Dialog (si impact fort) ou **Undo** (sinon) | Jamais de suppression silencieuse |
| **Conflit de version** | Banner danger dans le tiroir | « Misy nanova ity zavatra ity » + action de rechargement |
| **Tableau de bord** | Filtres (une ligne) + grille de Scorecards + ChartCards | Filtres au-dessus des graphiques ; tout est comparable à la même période |
| **Session expirée** | Banner + redirection avec `?next=` | Conserve la page demandée (liste blanche) |
| **Permission refusée** | Page 403 explicite | Dit quoi demander et à qui ; le menu ne montre pas les modules interdits |
| **Traduire une fiche** | LocaleTabs + TranslationEditor + SuggestionBar + StatusFlow | Source toujours visible ; rien n'est public tant que « approuvé » ; la suggestion n'est jamais enregistrée seule |
| **Contenu en repli** | FallbackNotice + `noindex` | Signaler, ne jamais cacher ; le lecteur sait dans quelle langue il lit |

---

## 5. Contenu et rédaction (UX writing)

- **Malgache d'abord** (langue source), phrases courtes, verbes d'action clairs ; vouvoiement poli (forme standard). Le **français** et l'**anglais** suivent les mêmes règles : phrases courtes, verbes d'action, sentence case, vouvoiement en français ; ils se rédigent à partir du sens, pas mot à mot.
- Un terme = une chose **dans chaque langue** (voir le tableau de vocabulaire mg / fr / en de [PRD.md](./PRD.md#81-vocabulaire-dans-les-trois-langues) et le glossaire du back office) : *olona* (personnes), *mpitandrina* (pasteurs), *sampana* (départements), *jobily*, *toerana* (lieux), *fiainana* (frise de la ville-église) vs *fiangonana* (frise du bâtiment).
- Boutons = verbe ; confirmations = même verbe ; **erreurs** : dire ce qui s'est passé **et** comment corriger, sans s'excuser ni dramatiser.
- Messages d'authentification **génériques** (anti-énumération).
- Dates et nombres **formatés par la langue** via `Intl` (`JJ/MM/AAAA` en mg/fr, format anglais en `en`) ; espace insécable avant `:`, `;`, `?`, `!` en français ; fuseau `Indian/Antananarivo`.
- Les textes d'interface vivent dans les fichiers ICU `packages/i18n/messages/<langue>/{common,landing,admin}.json`, pas dans les composants ; clés stables, aucune concaténation de phrases (ICU : pluriels, genre, variables) ; **toute clé existe dans `mg`, `fr` et `en`** (`npm run i18n:check`).
- **Les noms propres** (FJKM, Antanetibe Fitiavana, noms de personnes, de lieux) ne se traduisent pas ; le contenu éditorial (récits, légendes) se traduit par le flux de [FEATURE.md](./FEATURE.md#langues-et-traductions--fiteny-), pas dans les fichiers de messages.
- **Textes de traduction automatique** : toujours étiquetés « machine » dans le back office ; jamais publics sans approbation.
- **Erreurs** : le serveur renvoie un `code` stable ; le message affiché vient de `errors.<code>` dans la langue de l'utilisateur.

---

## 6. Accessibilité (WCAG 2.2 AA — exigence, pas option)

| Domaine | Règle |
|---|---|
| Clavier | Tout est atteignable et utilisable au clavier ; ordre logique ; pas de piège (sauf dialogues, avec Échap) |
| Focus | Toujours visible (≥ 3:1) ; restitué après fermeture de tiroir/dialogue |
| Couleur | Jamais seule porteuse d'information (icône + texte pour les statuts, glyphes pour les graphiques) |
| Contraste | Seuils du §2.3 vérifiés automatiquement |
| Cibles | ≥ 44 × 44 px au tactile |
| Mouvement | `prefers-reduced-motion` respecté ; aucune animation > 5 s sans contrôle |
| Formulaires | Libellés visibles, erreurs liées, `autocomplete` correct |
| Lecteurs d'écran | Titres hiérarchiques, repères (`header`, `nav`, `main`), régions `aria-live` pour toasts/compteurs, alternatives textuelles et tableaux des graphiques |
| Zoom | Mise en page utilisable à 200 % et 320 px de large (reflow) |
| Langue | `lang` et `dir` du document = langue servie (`mg`, `fr`, `en`…) ; `lang` sur chaque fragment dans une autre langue (dont les entrées du sélecteur de langue) ; `title` et `description` traduits ; le lecteur d'écran n'est jamais forcé en malgache |
Vérification : `axe` en CI (aucune violation `serious`/`critical`), parcours clavier en E2E, passage manuel avec un lecteur d'écran avant la mise en production ([TESTING.md](./TESTING.md#8-tests-e2e-playwright)).

---

## 7. À faire / À ne pas faire

| ✅ À faire | ❌ À ne pas faire |
|---|---|
| Utiliser un jeton sémantique | Écrire un hex, un `rgba` ou un rayon en dur |
| Une action principale par écran | Plusieurs boutons primaires |
| Icône + texte pour les statuts | Distinguer un état par la couleur seule |
| Proposer **Annuler** après une suppression | Supprimer sans retour possible |
| Tableau alternatif pour chaque graphique | Graphique seul, sans équivalent textuel |
| Couleur de série attachée à l'entité (année) | Repeindre les séries quand le filtre change |
| Un seul axe vertical | Double axe |
| Garder le focus visible | `outline: none` sans remplacement |
| Messages d'erreur utiles et neutres | « Oups ! » / messages vagues / excuses |
| Cible tactile ≥ 44 px | Boutons icône de 24 px collés |

---

## 8. Exemple de code

**Jetons (CSS)**
```css
:root {
  --palette-teal-600: #2F6B5E;
  --palette-sand-50:  #FAF7F0;
  --color-action: var(--palette-teal-600);
  --color-background: var(--palette-sand-50);
  --space-4: 1rem;
  --radius-sm: 8px;
  --duration-base: 200ms;
  --ease-standard: cubic-bezier(.2, 0, 0, 1);
}
@media (prefers-reduced-motion: reduce) {
  :root { --duration-fast: 0ms; --duration-base: 0ms; --duration-slow: 0ms; }
}
```

**Bouton (React, jetons uniquement)**
```tsx
export function Button({ variant = 'primary', loading, children, ...rest }: ButtonProps) {
  return (
    <button
      className={styles.button}
      data-variant={variant}
      aria-busy={loading || undefined}
      disabled={rest.disabled || loading}
      {...rest}
    >
      {children}
    </button>
  );
}
```
```css
.button { min-height: 44px; padding-inline: var(--space-5); border-radius: var(--radius-sm);
  background: var(--color-action); color: var(--color-on-action);
  transition: background var(--duration-fast) var(--ease-standard); }
.button:hover { background: var(--color-action-strong); }
.button:focus-visible { outline: 2px solid var(--color-focus-ring); outline-offset: 2px; }
.button[data-variant='danger'] { background: var(--color-danger); }
```

**Couleurs de graphique lues depuis les jetons**
```ts
const css = getComputedStyle(document.documentElement);
export const seriesColors = [1, 2, 3, 4, 5, 6].map(n => css.getPropertyValue(`--chart-${n}`).trim());
export const otherColor = css.getPropertyValue('--chart-other').trim();
```

---

## 9. Migration depuis les prototypes

### 9.1 Correspondance des jetons existants
| Prototype | Nouveau jeton |
|---|---|
| `--bg` | `--color-background` |
| `--ink` | `--color-text` |
| `--muted` | `--color-text-muted` |
| `--line` | `--color-border` |
| `--brand` | `--color-brand` |
| `--brand-d` | `--color-brand-strong` |
| `--teal` | `--color-action` |
| `--teal-d` | `--color-action-strong` |
| `--teal-b` | `--color-action-accent` (graphiques : `--chart-1`) |
| `--stone` | `--color-surface-muted` |
| `--good` / `--bad` / `--warn` | `--color-success` / `--color-danger` / `--color-warning` |
| `#fff` (×36) | `--color-surface` ou `--color-on-action` (selon le rôle) |
| `rgba(…)` (×23) | `--color-overlay`, `--shadow-*`, `--color-*-bg` (via `color-mix`) |
| `border-radius` divers | `--radius-xs/sm/md/pill` |

> Les noms de variables du prototype ci-dessus sont ceux des feuilles de style existantes : à confirmer par un `grep` au moment de la migration (la table est un point de départ, pas une vérité figée).

### 9.2 Ordre de migration
1. Créer `packages/design-tokens` (primitifs → sémantiques) et le miroir TS.
2. Remplacer dans le CSS les hex/rgba par les jetons (script de remplacement assisté + revue visuelle).
3. Réduire les rayons aux 4 valeurs.
4. Extraire les composants du §3 dans `packages/ui`, un par un, avec tests de composants.
5. Brancher Chart.js sur les jetons `--chart-*`.
6. Activer le linter (§9.3) et la CI de contraste.
7. Extraire tous les textes en dur des prototypes vers `packages/i18n/messages/mg/*.json` (clés stables), puis créer `fr` et `en` (traduits, relus) ; activer `npm run i18n:check`.

### 9.3 Garde-fous automatiques
- **Stylelint** : interdit `color-named`, `color-no-hex` et `declaration-property-value-disallowed-list` pour `border-radius`/`box-shadow` hors du paquet de jetons.
- **ESLint** : interdit les littéraux de couleur dans les props de style et dans les options Chart.js (règle personnalisée).
- **Revue** : toute nouvelle valeur visuelle ⇒ proposer un jeton, pas une exception.
- **i18n** : ESLint interdit les chaînes littérales visibles dans le JSX (hors attributs techniques) et les codes de langue en dur (`'mg'`, `'fr'`, `'en'`) hors configuration ; Stylelint impose les propriétés logiques (§2.11).
- **Versionnage** : le paquet de jetons suit SemVer ; un renommage = changement majeur avec table de migration dans le journal des modifications.

---

## 10. Questions ouvertes (à trancher en revue de design)

- Thème sombre : v1 ou après ? (décision proposée : après la v1.)
- Validation CVD formelle de la palette de données (script de validation) : à planifier en P6.
- Icônes : jeu unique (proposé : jeu SVG open source en « sprite » local, pas de police d'icônes) ?
- Texte alternatif des photos historiques : qui le rédige (saisie dans le back office, champ requis) ?
- Variante texturée des graphiques : activée par réglage utilisateur ou seulement en impression ?
- Langues : le sélecteur de la landing affiche-t-il les noms complets ou les codes (MG / FR / EN) sur mobile ? (proposé : noms complets, codes sous 360 px.)
- Les traductions « machine » non approuvées sont-elles visibles des **relecteurs** sur un aperçu privé (lien signé) avant publication ? (proposé : oui, à partir de P3.)

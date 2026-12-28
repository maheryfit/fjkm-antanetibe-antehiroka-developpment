# DATABASE — MySQL 9.7 LTS

Documents liés : [ARCHITECTURE.md](./ARCHITECTURE.md) (ADR-006) · [API.md](./API.md) · [AUTHENTICATION & SECURITY.md](./AUTHENTICATION%20%26%20SECURITY.md) · [TESTING.md](./TESTING.md)

---

## 1. Conventions

| Sujet | Règle |
|---|---|
| Moteur / jeu de caractères | `InnoDB`, `utf8mb4`, collation `utf8mb4_0900_ai_ci` (insensible à la casse et aux accents pour la recherche) |
| Identifiants | `id INT UNSIGNED AUTO_INCREMENT`, attribué par la base ; références du même type. L'application et l'API les traitent comme des **chaînes opaques**. Ils se devinent : tout accès est contrôlé par les droits, et les **fichiers** des photos gardent un nom aléatoire (ULID). `request_id` (corrélation HTTP) reste un ULID |
| Dates | `DATETIME(3)` en **UTC**. Connexion ouverte avec `time_zone = '+00:00'`. L'affichage en `Indian/Antananarivo` (UTC+3) est fait par les fronts. |
| Noms | tables au pluriel `snake_case`, colonnes `snake_case`, FK `<table_singulier>_id` |
| Colonnes communes (contenu) | `status ENUM('draft','published')`, `version INT UNSIGNED` (concurrence optimiste), `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at` (suppression logique) |
| Contraintes | clés étrangères **toujours déclarées**, `CHECK` activés (MySQL les applique), `NOT NULL` par défaut |
| Texte long | `TEXT` pour les contenus ≤ 64 ko, `MEDIUMTEXT` pour les traces d'erreur |
| JSON | seulement pour des structures libres lues d'un bloc (`blocks`, `verses`, `facts`, `value` de `settings`) |
| Secrets | jamais en clair : mots de passe en Argon2id, jetons en SHA-256 |
| Création du schéma | uniquement par **migrations** (Drizzle Kit) ; aucune modification manuelle en production |
| **Langues du contenu** | Le **malgache (`mg`) est la langue source** : il reste dans les colonnes des tables de contenu ci-dessous. Les autres langues vivent dans `content_translations` (une ligne par fiche × langue) ; les langues disponibles sont des **lignes** de `languages`. Voir §3.3. |
| Codes de langue | BCP 47, minuscules pour la langue (`mg`, `fr`, `en`, `zh-Hans`), `VARCHAR(12)` `ascii_bin` |

## 2. Diagramme entité-relation

```mermaid
erDiagram
  roles ||--o{ users : "attribué à"
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
  users ||--o{ sessions : "ouvre"
  users ||--o{ user_tokens : ""
  users ||--o{ audit_log : "agit"
  users ||--o{ connection_logs : "peut référencer"
  languages ||--o{ content_translations : "locale"
  languages ||--o{ glossary_translations : "locale"
  languages ||--o{ users : "ui_locale"
  languages |o--o{ languages : "fallback_code"
  glossary_terms ||--o{ glossary_translations : ""
  persons ||--o{ content_translations : "entity (polymorphe)"
  timeline_entries ||--o{ content_translations : "entity (polymorphe)"
  departments ||--o{ content_translations : "entity (polymorphe)"
  person_groups ||--o{ persons : "regroupe"
  timelines ||--o{ timeline_categories : ""
  timelines ||--o{ timeline_entries : ""
  timeline_categories ||--o{ timeline_entries : ""
  timeline_entries }o--o{ persons : "timeline_entry_persons"
  persons ||--o{ media : "photos (owner)"
  pastors ||--o{ media : ""
  musicians ||--o{ media : ""
  timeline_entries ||--o{ media : ""
  departments ||--o{ media : ""
  jubilees ||--o{ media : ""
  monitor_checks ||--o{ monitor_results : ""
  monitor_checks ||--o{ monitor_incidents : ""
```

Domaines : **accès** (roles, permissions, role_permissions, users, sessions, user_tokens) · **langues et traductions** (languages, content_translations, glossary_terms, glossary_translations) · **contenu** (person_groups, persons, pastors, musicians, timelines, timeline_categories, timeline_entries, timeline_entry_persons, departments, jubilees, media, places) · **exploitation** (connection_logs, error_logs, audit_log, settings, job_runs) · **supervision** (monitor_checks, monitor_results, monitor_incidents) · **analytics** (analytics_metrics).

## 3. Schéma SQL de référence

> **Mots réservés MySQL 9** à éviter comme noms de colonnes/tables sans backticks : `groups`, `lead`, `rank`, `lag`, `row_number`… (d'où `person_groups` et `lead_text`).

> La source de vérité est `apps/api/src/db/schema/*.ts` (Drizzle) ; le SQL ci-dessous est la forme attendue de la migration initiale `0000_init.sql`. Il sert de référence de revue.

### 3.1 Accès

```sql
CREATE TABLE roles (
  id          INT UNSIGNED NOT NULL,
  `key`       VARCHAR(40)  NOT NULL,                 -- 'admin', 'editor', 'viewer', ou slug personnalisé
  name        VARCHAR(80)  NOT NULL,                 -- 'Administratera', …
  description VARCHAR(255) NULL,
  is_locked   TINYINT(1)   NOT NULL DEFAULT 0,       -- admin : non modifiable, non supprimable
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_key (`key`),
  UNIQUE KEY uq_roles_name (name)
) ENGINE=InnoDB;

-- Catalogue FIXE des permissions (issu de packages/contracts : modules × actions), rempli par le seed.
CREATE TABLE permissions (
  id      INT UNSIGNED NOT NULL,
  module  VARCHAR(30) NOT NULL,   -- dashboard, olona, mpitandrina, fiainana, fiangonana, sampana, jobily, logs, mpampiasa, monitor, toerana, fiteny
  action  VARCHAR(20) NOT NULL,   -- view, create, edit, delete, publish, translate
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions (module, action),
  CONSTRAINT ck_permissions_action CHECK (action IN ('view','create','edit','delete','publish','translate'))
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
  role_id       INT UNSIGNED NOT NULL,
  permission_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE users (
  id                  INT UNSIGNED NOT NULL,
  name                VARCHAR(80)  NOT NULL,
  email               VARCHAR(190) NOT NULL,          -- stocké en minuscules
  password_hash       VARCHAR(255) NULL,              -- Argon2id ; NULL tant que l'invitation n'est pas acceptée
  role_id             INT UNSIGNED NOT NULL,
  status              ENUM('active','disabled') NOT NULL DEFAULT 'active',  -- UI : Mavitrika / Najanona
  failed_login_count  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until        DATETIME(3) NULL,
  last_login_at       DATETIME(3) NULL,
  password_changed_at DATETIME(3) NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  ui_locale           VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NULL,   -- langue de l'interface et des e-mails ; NULL = langue par défaut ; FK ajoutée en §3.3
  version             INT UNSIGNED NOT NULL DEFAULT 1,
  created_at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at          DATETIME(3) NULL,
  active_email        VARCHAR(190) GENERATED ALWAYS AS (IF(deleted_at IS NULL, email, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_active_email (active_email),    -- unicité parmi les comptes non supprimés
  KEY ix_users_role (role_id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
  CONSTRAINT ck_users_email CHECK (CAST(email AS BINARY) = CAST(LOWER(email) AS BINARY))   -- CAST : la collation ai_ci rendrait la comparaison simple toujours vraie
) ENGINE=InnoDB;

CREATE TABLE sessions (
  id                   INT UNSIGNED NOT NULL,   -- = claim `sid` du JWT
  user_id              INT UNSIGNED NOT NULL,
  family_id            INT UNSIGNED NOT NULL,   -- chaîne de rotation d'un même login
  refresh_token_hash   CHAR(64) CHARACTER SET ascii NOT NULL,                     -- SHA-256 du jeton opaque
  previous_token_hash  CHAR(64) CHARACTER SET ascii NULL,                         -- pour détecter la réutilisation
  remember             TINYINT(1) NOT NULL DEFAULT 0,
  user_agent           VARCHAR(255) NULL,
  ip                   VARCHAR(45)  NULL,
  created_at           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_used_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  idle_expires_at      DATETIME(3) NOT NULL,
  absolute_expires_at  DATETIME(3) NOT NULL,
  revoked_at           DATETIME(3) NULL,
  revoked_reason       ENUM('logout','logout_all','rotated_reuse','password_changed','user_disabled','role_changed','admin_revoked','expired') NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_refresh (refresh_token_hash),
  KEY ix_sessions_user (user_id, revoked_at),
  KEY ix_sessions_family (family_id),
  KEY ix_sessions_expiry (absolute_expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE user_tokens (            -- invitation et réinitialisation de mot de passe
  id          INT UNSIGNED NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  purpose     ENUM('invite','reset') NOT NULL,
  token_hash  CHAR(64) CHARACTER SET ascii NOT NULL,
  expires_at  DATETIME(3) NOT NULL,
  used_at     DATETIME(3) NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_tokens_hash (token_hash),
  KEY ix_user_tokens_user (user_id, purpose),
  CONSTRAINT fk_user_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

```sql
CREATE TABLE password_history (     -- empreintes des mots de passe précédents (AUTH §8)
  id            INT UNSIGNED NOT NULL,
  user_id       INT UNSIGNED NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id), KEY ix_ph_user (user_id, created_at),
  CONSTRAINT fk_ph_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

### 3.2 Contenu

```sql
CREATE TABLE person_groups (         -- groupes de la page « Olona » (GROUPS est un mot réservé MySQL)
  id INT UNSIGNED NOT NULL,
  slug VARCHAR(60) NOT NULL, title VARCHAR(160) NOT NULL, sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (id), UNIQUE KEY uq_groups_slug (slug)
) ENGINE=InnoDB;

CREATE TABLE persons (               -- Olona
  id          INT UNSIGNED NOT NULL,
  slug        VARCHAR(120) NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  role_label  VARCHAR(255) NULL,                  -- « Dadabe · maritrano… » (max 255 ; un libellé historique dépasse 120)
  years_label VARCHAR(40)  NULL,                  -- « 1886 – 1964 »
  note        VARCHAR(300) NULL,
  group_id    INT UNSIGNED NOT NULL,
  status      ENUM('draft','published') NOT NULL DEFAULT 'draft',
  published_at DATETIME(3) NULL,
  version     INT UNSIGNED NOT NULL DEFAULT 1,
  created_by  INT UNSIGNED NULL,
  updated_by  INT UNSIGNED NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at  DATETIME(3) NULL,
  active_slug VARCHAR(120) GENERATED ALWAYS AS (IF(deleted_at IS NULL, slug, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_persons_slug (active_slug),
  KEY ix_persons_list (status, deleted_at, group_id, name),
  FULLTEXT KEY ft_persons (name, role_label, note),
  CONSTRAINT fk_persons_group FOREIGN KEY (group_id) REFERENCES person_groups(id) ON DELETE RESTRICT,
  CONSTRAINT fk_persons_cb FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_persons_ub FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE pastors (               -- Mpitandrina
  id INT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  years_label VARCHAR(40) NULL,                   -- « 1886 – 1888 »
  start_year SMALLINT UNSIGNED NULL, end_year SMALLINT UNSIGNED NULL,   -- pour le tri chronologique
  is_current TINYINT(1) NOT NULL DEFAULT 0,
  current_flag TINYINT(1) GENERATED ALWAYS AS (IF(is_current = 1 AND deleted_at IS NULL AND status = 'published', 1, NULL)) STORED,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pastors_one_current (current_flag),         -- au plus UN pasteur « ankehitriny » publié
  KEY ix_pastors_list (status, deleted_at, start_year),
  CONSTRAINT ck_pastors_years CHECK (end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
) ENGINE=InnoDB;

CREATE TABLE musicians (             -- Mpitendry zava-maneno : les musiciens de la paroisse (droits du module olona)
  id INT UNSIGNED NOT NULL,
  name VARCHAR(80) NOT NULL,
  years_label VARCHAR(40) NULL,                   -- « 1965–1980 »
  start_year SMALLINT UNSIGNED NULL,              -- pour le tri chronologique
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY ix_musicians_list (status, deleted_at, start_year),
  CONSTRAINT fk_musicians_cb FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_musicians_ub FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE timelines (             -- 2 lignes seedées : town-church (module fiainana), building (module fiangonana)
  id INT UNSIGNED NOT NULL,
  `key` VARCHAR(30) NOT NULL, title VARCHAR(160) NOT NULL,
  module VARCHAR(30) NOT NULL,                    -- module de droits : fiainana | fiangonana
  layout ENUM('stage','list') NOT NULL DEFAULT 'list',
  category_label VARCHAR(40) NOT NULL,            -- « Sokajy » ou « Dingana »
  PRIMARY KEY (id), UNIQUE KEY uq_timelines_key (`key`)
) ENGINE=InnoDB;

CREATE TABLE timeline_categories (   -- catégories (tanana, finoana…) ou étapes de construction (s0…s5)
  id INT UNSIGNED NOT NULL,
  timeline_id INT UNSIGNED NOT NULL,
  slug VARCHAR(40) NOT NULL, label VARCHAR(80) NOT NULL, sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (id), UNIQUE KEY uq_tc (timeline_id, slug),
  CONSTRAINT fk_tc_timeline FOREIGN KEY (timeline_id) REFERENCES timelines(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE timeline_entries (      -- Fiainana / Fiangonana (entrées de frise)
  id INT UNSIGNED NOT NULL,
  timeline_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NULL,
  label VARCHAR(30) NOT NULL,                     -- « 1873 », « 1790–1800 », « Fanjakan’Andrianampoinimerina »
  sort_year SMALLINT NULL,                        -- dérivé de `label` pour trier
  body TEXT NOT NULL,                             -- max 2000 caractères côté API (le contenu historique dépasse 300)
  facts JSON NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY ix_te_list (timeline_id, status, deleted_at, sort_year),
  CONSTRAINT fk_te_timeline FOREIGN KEY (timeline_id) REFERENCES timelines(id) ON DELETE RESTRICT,
  CONSTRAINT fk_te_category FOREIGN KEY (category_id) REFERENCES timeline_categories(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE timeline_entry_persons ( -- « Olona voalaza »
  entry_id INT UNSIGNED NOT NULL,
  person_id INT UNSIGNED NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (entry_id, person_id),
  CONSTRAINT fk_tep_entry FOREIGN KEY (entry_id) REFERENCES timeline_entries(id) ON DELETE CASCADE,
  CONSTRAINT fk_tep_person FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE departments (           -- Sampana
  id INT UNSIGNED NOT NULL,
  slug VARCHAR(60) NOT NULL, code VARCHAR(40) NOT NULL, name VARCHAR(80) NULL, title VARCHAR(160) NOT NULL,
  founded_year SMALLINT UNSIGNED NULL, founded_text VARCHAR(120) NULL,
  info VARCHAR(300) NULL,
  blocks JSON NULL,                               -- [{h, p?, kv?, ul?, after?}]
  verses JSON NULL,                               -- [{text, ref?}]
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  active_slug VARCHAR(60) GENERATED ALWAYS AS (IF(deleted_at IS NULL, slug, NULL)) STORED,
  PRIMARY KEY (id), UNIQUE KEY uq_departments_slug (active_slug),
  KEY ix_departments_list (status, deleted_at, founded_year),
  CONSTRAINT ck_departments_year CHECK (founded_year IS NULL OR founded_year BETWEEN 1800 AND 2100)
) ENGINE=InnoDB;

CREATE TABLE jubilees (              -- Jobily
  id INT UNSIGNED NOT NULL,
  n SMALLINT UNSIGNED NOT NULL,                   -- 100, 150…
  title VARCHAR(80) NOT NULL, when_label VARCHAR(20) NULL, lead_text VARCHAR(300) NULL,   -- `lead` est réservé (fonction de fenêtre)
  facts JSON NULL,                                -- ["…", "…"]
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  active_n SMALLINT UNSIGNED GENERATED ALWAYS AS (IF(deleted_at IS NULL, n, NULL)) STORED,
  PRIMARY KEY (id), UNIQUE KEY uq_jubilees_n (active_n),
  CONSTRAINT ck_jubilees_n CHECK (n BETWEEN 1 AND 999)
) ENGINE=InnoDB;

CREATE TABLE media (                 -- photos rattachées à n'importe quel contenu
  id INT UNSIGNED NOT NULL,
  owner_type ENUM('person','pastor','musician','timeline_entry','department','jubilee') NOT NULL,
  owner_id   INT UNSIGNED NOT NULL,
  storage_key VARCHAR(255) NOT NULL,              -- chemin/clé dans le stockage (jamais d'URL en dur)
  mime VARCHAR(40) NOT NULL, bytes INT UNSIGNED NOT NULL, width SMALLINT UNSIGNED NOT NULL, height SMALLINT UNSIGNED NOT NULL,
  alt VARCHAR(200) NULL, caption VARCHAR(300) NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_media_owner (owner_type, owner_id, sort_order),
  CONSTRAINT fk_media_cb FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
-- owner_id n'a pas de FK (polymorphe) : l'intégrité est assurée par le service + job de purge des orphelins + test d'intégrité.

CREATE TABLE places (                -- Toerana
  id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  type ENUM('church','parking','meeting','other') NOT NULL DEFAULT 'other',
  address VARCHAR(255) NULL,
  lat DECIMAL(9,6) NOT NULL, lng DECIMAL(9,6) NOT NULL,
  hours VARCHAR(255) NULL, notes VARCHAR(500) NULL,
  is_main TINYINT(1) NOT NULL DEFAULT 0,
  coordinates_confirmed TINYINT(1) NOT NULL DEFAULT 0,      -- 0 tant que la position est un exemple
  main_flag TINYINT(1) GENERATED ALWAYS AS (IF(is_main = 1 AND status = 'published' AND deleted_at IS NULL, 1, NULL)) STORED,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft', published_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL, updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_places_one_main (main_flag),               -- au plus UN lieu principal publié
  CONSTRAINT ck_places_lat CHECK (lat BETWEEN -90 AND 90),
  CONSTRAINT ck_places_lng CHECK (lng BETWEEN -180 AND 180)
) ENGINE=InnoDB;
```

### 3.3 Langues et traductions

Principe : la **langue source (`mg`)** est stockée dans les colonnes des tables de §3.2 ; chaque autre langue est une ligne de `content_translations`. Ajouter une langue = `INSERT` dans `languages` (aucune migration). Ajouter un type de contenu traduisible = l'ajouter au **registre** de `packages/contracts` (aucune migration non plus).

```sql
CREATE TABLE languages (
  code VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,            -- BCP 47 : mg, fr, en, plus tard sw, de…
  name_native VARCHAR(60) NOT NULL,                                           -- « Malagasy », « Français », « English »
  name_en VARCHAR(60) NOT NULL,
  direction ENUM('ltr','rtl') NOT NULL DEFAULT 'ltr',
  is_source TINYINT(1) NOT NULL DEFAULT 0,                                    -- langue d'origine du contenu : exactement une (mg)
  source_flag TINYINT(1) GENERATED ALWAYS AS (IF(is_source = 1, 1, NULL)) STORED,
  fallback_code VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NULL,       -- langue de repli ; NULL ⇒ langue source
  translation_enabled TINYINT(1) NOT NULL DEFAULT 1,                          -- accepte des traductions dans le back office
  public_enabled TINYINT(1) NOT NULL DEFAULT 0,                               -- visible sur la landing (exige un fichier d'interface : vérifié par le service)
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (code),
  UNIQUE KEY uq_languages_one_source (source_flag),                           -- une seule langue source
  CONSTRAINT fk_lang_fallback FOREIGN KEY (fallback_code) REFERENCES languages(code) ON DELETE RESTRICT,
  CONSTRAINT ck_lang_code CHECK (code REGEXP '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  CONSTRAINT ck_lang_no_self_fallback CHECK (fallback_code IS NULL OR fallback_code <> code),
  CONSTRAINT ck_lang_source CHECK (is_source = 0 OR (public_enabled = 1 AND translation_enabled = 0 AND fallback_code IS NULL))
) ENGINE=InnoDB;

ALTER TABLE users ADD CONSTRAINT fk_users_ui_locale FOREIGN KEY (ui_locale) REFERENCES languages(code) ON DELETE SET NULL;

CREATE TABLE content_translations (   -- une ligne par (fiche, langue non source)
  id INT UNSIGNED NOT NULL,
  entity_type VARCHAR(30) CHARACTER SET ascii NOT NULL,                       -- person | person_group | timeline | timeline_category | timeline_entry | department | jubilee | place | media (registre `contracts`)
  entity_id   INT UNSIGNED NOT NULL,        -- polymorphe : pas de FK (voir invariants)
  locale      VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  fields      JSON NOT NULL,                                                  -- { "roleLabel": "…", "note": "…" } : uniquement les champs traduisibles du registre
  review_status ENUM('draft','machine','approved') NOT NULL DEFAULT 'draft',  -- UI : Brouillon / Machine / Approuvé (« Manque » = pas de ligne)
  origin ENUM('human','machine','mixed') NOT NULL DEFAULT 'human',           -- mixed : proposition machine corrigée par un humain
  mt_provider VARCHAR(30) NULL, mt_model VARCHAR(80) NULL, mt_at DATETIME(3) NULL,
  mt_warnings JSON NULL,                                                      -- ex. termes « à ne pas traduire » altérés
  source_hash CHAR(64) CHARACTER SET ascii NOT NULL,                          -- SHA-256 des champs source traduisibles (JSON canonique) au moment de la traduction
  is_outdated TINYINT(1) NOT NULL DEFAULT 0,                                  -- 1 quand la source a changé depuis (UI : Périmé)
  approved_by INT UNSIGNED NULL,
  approved_at DATETIME(3) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_by INT UNSIGNED NULL,
  updated_by INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_ct_entity_locale (entity_type, entity_id, locale),            -- une traduction par fiche et par langue
  KEY ix_ct_queue (locale, review_status, entity_type),                       -- file « à relire », couverture
  KEY ix_ct_outdated (locale, is_outdated),
  CONSTRAINT fk_ct_locale FOREIGN KEY (locale) REFERENCES languages(code) ON DELETE RESTRICT,
  CONSTRAINT fk_ct_ab FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_ct_cb FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_ct_ub FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT ck_ct_fields CHECK (JSON_TYPE(fields) = 'OBJECT'),
  CONSTRAINT ck_ct_approved CHECK ((review_status = 'approved') = (approved_at IS NOT NULL)),
  CONSTRAINT ck_ct_machine CHECK (review_status <> 'machine' OR origin = 'machine'),   -- « Machine » = proposition non relue
  CONSTRAINT ck_ct_mt CHECK (origin = 'human' OR mt_provider IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE glossary_terms (          -- Rakibolana : termes de référence (écrits en malgache)
  id INT UNSIGNED NOT NULL,
  term VARCHAR(120) COLLATE utf8mb4_0900_as_cs NOT NULL,                      -- sensible à la casse et aux accents
  do_not_translate TINYINT(1) NOT NULL DEFAULT 0,                             -- noms propres, sigles : conservés tels quels dans toutes les langues
  notes VARCHAR(300) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id), UNIQUE KEY uq_glossary_term (term)
) ENGINE=InnoDB;

CREATE TABLE glossary_translations (   -- équivalents d'un terme, par langue (vide si do_not_translate = 1)
  term_id INT UNSIGNED NOT NULL,
  locale VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  target_term VARCHAR(120) NOT NULL,
  PRIMARY KEY (term_id, locale),
  CONSTRAINT fk_gt_term FOREIGN KEY (term_id) REFERENCES glossary_terms(id) ON DELETE CASCADE,
  CONSTRAINT fk_gt_locale FOREIGN KEY (locale) REFERENCES languages(code) ON DELETE CASCADE
) ENGINE=InnoDB;
```

**Champs traduisibles (registre `TRANSLATABLE_FIELDS` dans `packages/contracts`)** — le service refuse toute clé hors registre.

| `entity_type` | Table source | Champs traduisibles (clés de `fields`) | Non traduits (partagés) | Traduction automatique interdite |
|---|---|---|---|---|
| `person` | `persons` | `roleLabel`, `note` | `name`, `yearsLabel`, `groupId`, `slug` | — |
| `person_group` | `person_groups` | `title` | `slug`, `sortOrder` | — |
| `timeline` | `timelines` | `title`, `categoryLabel` | `key`, `module`, `layout` | — |
| `timeline_category` | `timeline_categories` | `label` | `slug`, `sortOrder` | — |
| `timeline_entry` | `timeline_entries` | `label`, `body`, `facts[]` | `sortYear`, `categoryId`, liens vers les personnes | — |
| `department` | `departments` | `name`, `title`, `foundedText`, `info`, `blocks[]` (`h`, `p`, `kv`, `ul`, `after`), `verses[].text` | `code`, `foundedYear`, `verses[].ref` | **`verses[].text`** (versets) |
| `jubilee` | `jubilees` | `title`, `whenLabel`, `leadText`, `facts[]` | `n` | — |
| `place` | `places` | `name`, `address`, `hours`, `notes` | `type`, `lat`, `lng`, `isMain`, `coordinatesConfirmed` | — |
| `media` | `media` | `alt`, `caption` | fichier, dimensions, ordre | — |
| *(pastors)* | `pastors` | *aucun* (nom et période seulement) | tout | — |

**Règles de lecture et d'écriture**
- **Repli à la lecture** : `locale` demandée → `languages.fallback_code` → langue source. Une traduction n'est utilisée que si `review_status = 'approved'` **et** `languages.public_enabled = 1` **et** la fiche source est `published` et non supprimée. Le service de lecture publique prend la valeur traduite champ par champ **uniquement si** la traduction est approuvée ; il ne mélange jamais deux langues dans une même fiche.
- **Péremption** : à chaque modification des champs source traduisibles d'une fiche, le service recalcule `source_hash` et, dans la **même transaction**, met `is_outdated = 1` sur les traductions dont l'empreinte diffère. Une traduction périmée **reste servie** si `TRANSLATION_SERVE_OUTDATED=true`, sinon elle est traitée comme absente.
- **Approbation** : refusée si un champ non vide de la source n'a pas de valeur non vide dans `fields` ; fixe `approved_by`, `approved_at` ; recalcule `source_hash` et remet `is_outdated = 0`.
- **Longueurs** : par défaut aucune limite (`TRANSLATION_LENGTH_TOLERANCE=0`). Avec un facteur de 1 à 10, une valeur traduite peut dépasser sa limite source de ce facteur (1,25 = 25 %) ; au-delà, `422`.
- **Calcul de l'empreinte** : SHA-256 du JSON canonique (clés triées, texte normalisé NFC) des seules valeurs source traduisibles de la fiche.
- **Aucune ligne** pour la langue source (`languages.is_source = 1`) : le service refuse, un test d'intégrité le vérifie.

### 3.4 Exploitation

```sql
CREATE TABLE connection_logs (       -- onglet « Logs fidirana »
  id INT UNSIGNED NOT NULL,
  ts DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  user_id INT UNSIGNED NULL,
  email VARCHAR(190) NOT NULL,
  event ENUM('login','failed','logout','locked','refresh_reuse','password_reset','password_changed') NOT NULL,
  ip VARCHAR(45) NULL, country CHAR(2) NULL, city VARCHAR(80) NULL,
  user_agent VARCHAR(255) NULL, reason VARCHAR(160) NULL,
  PRIMARY KEY (id), KEY ix_cl_ts (ts), KEY ix_cl_email (email, ts), KEY ix_cl_event (event, ts), KEY ix_cl_ip (ip, ts),
  CONSTRAINT fk_cl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE error_logs (            -- onglet « Logs hadisoana » : une ligne par empreinte
  id INT UNSIGNED NOT NULL,
  fingerprint CHAR(40) CHARACTER SET ascii NOT NULL,        -- SHA-1(source|code|path normalisé|message normalisé)
  source ENUM('api','web','admin') NOT NULL,
  level ENUM('warning','error','critical') NOT NULL,
  code SMALLINT UNSIGNED NOT NULL DEFAULT 0,                -- statut HTTP ou 0 (erreur JS)
  path VARCHAR(255) NOT NULL, message VARCHAR(500) NOT NULL, stack MEDIUMTEXT NULL,
  occurrences INT UNSIGNED NOT NULL DEFAULT 1,
  first_seen_at DATETIME(3) NOT NULL, last_seen_at DATETIME(3) NOT NULL,
  resolved_at DATETIME(3) NULL, resolved_by INT UNSIGNED NULL,
  sentry_event_id VARCHAR(40) NULL,
  PRIMARY KEY (id), UNIQUE KEY uq_el_fp (fingerprint),
  KEY ix_el_seen (last_seen_at), KEY ix_el_open (level, resolved_at)
) ENGINE=InnoDB;

CREATE TABLE audit_log (             -- qui a modifié quoi
  id INT UNSIGNED NOT NULL,
  ts DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  user_id INT UNSIGNED NULL,
  action VARCHAR(40) NOT NULL,                              -- create | update | delete | restore | publish | unpublish | role.permissions…
  entity VARCHAR(40) NOT NULL, entity_id INT UNSIGNED NULL,
  changes JSON NULL,                                        -- diff {champ: [avant, après]} ; jamais de secret
  ip VARCHAR(45) NULL, request_id CHAR(26) CHARACTER SET ascii NULL,
  PRIMARY KEY (id), KEY ix_audit_entity (entity, entity_id, ts), KEY ix_audit_user (user_id, ts), KEY ix_audit_ts (ts)
) ENGINE=InnoDB;

CREATE TABLE settings (              -- paramètres modifiables dans l'interface
  `key` VARCHAR(80) NOT NULL, value JSON NOT NULL,
  updated_by INT UNSIGNED NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`key`)
) ENGINE=InnoDB;
-- Clés : monitor.thresholds {slowMs, uptimeMin, sslDays}, monitor.alerts {emails[], enabled},
--        security.alerts.state {cursor, sent{}} (alertes de sécurité : dernier rejeu traité, derniers envois ; voir AUTH §11.1)

CREATE TABLE job_runs (              -- historique des tâches planifiées (analytics-sync, monitor-run, purge)
  id INT UNSIGNED NOT NULL,
  job VARCHAR(40) NOT NULL, started_at DATETIME(3) NOT NULL, finished_at DATETIME(3) NULL,
  status ENUM('running','ok','failed') NOT NULL, details JSON NULL, error VARCHAR(500) NULL,
  PRIMARY KEY (id), KEY ix_job_runs (job, started_at)
) ENGINE=InnoDB;
```

```sql
CREATE TABLE idempotency_keys (      -- clés d'idempotence des créations (API.md §1.4)
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  idem_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,   -- valeur choisie par le client, sensible à la casse
  fingerprint CHAR(64) CHARACTER SET ascii NOT NULL,                      -- SHA-256 de (méthode, route, paramètres, corps)
  state ENUM('processing','done') NOT NULL,
  response_status INT UNSIGNED NULL,
  response JSON NULL,                                                     -- data, meta, etag rejoués
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_idempotency_user_key (user_id, idem_key),
  KEY ix_idempotency_expires (expires_at),
  CONSTRAINT fk_idempotency_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### 3.5 Supervision

```sql
CREATE TABLE monitor_checks (        -- cibles surveillées (home, api-olona, api-jobily, cdn, dns…)
  id INT UNSIGNED NOT NULL,
  `key` VARCHAR(40) NOT NULL, name VARCHAR(80) NOT NULL,
  kind ENUM('http','dns','ssl') NOT NULL DEFAULT 'http',
  target VARCHAR(255) NOT NULL,                              -- URL ou nom d'hôte, construit depuis la configuration au seed
  expected_status SMALLINT UNSIGNED NOT NULL DEFAULT 200,
  timeout_ms INT UNSIGNED NOT NULL, enabled TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id), UNIQUE KEY uq_mc_key (`key`)
) ENGINE=InnoDB;

CREATE TABLE monitor_results (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  check_id INT UNSIGNED NOT NULL,
  ts DATETIME(3) NOT NULL,
  status ENUM('ok','degraded','down') NOT NULL,
  response_ms INT UNSIGNED NULL, http_status SMALLINT UNSIGNED NULL,
  ssl_days_left SMALLINT NULL, error VARCHAR(255) NULL,
  PRIMARY KEY (id), KEY ix_mr (check_id, ts), KEY ix_mr_ts (ts),
  CONSTRAINT fk_mr_check FOREIGN KEY (check_id) REFERENCES monitor_checks(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE monitor_incidents (
  id INT UNSIGNED NOT NULL,
  check_id INT UNSIGNED NOT NULL,
  started_at DATETIME(3) NOT NULL, ended_at DATETIME(3) NULL,
  severity ENUM('degraded','down') NOT NULL, summary VARCHAR(255) NOT NULL,
  alerted_at DATETIME(3) NULL,
  PRIMARY KEY (id), KEY ix_mi (check_id, started_at), KEY ix_mi_open (ended_at),
  CONSTRAINT fk_mi_check FOREIGN KEY (check_id) REFERENCES monitor_checks(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

### 3.6 Analytics

```sql
CREATE TABLE analytics_metrics (     -- agrégats journaliers synchronisés depuis GA4
  metric_date   DATE NOT NULL,
  metric        ENUM('visitors','visitors_country','page_views','button_clicks',
                     'engagement_seconds','page_engagement_seconds','page_users') NOT NULL,
  dimension_key VARCHAR(120) NOT NULL DEFAULT '',            -- '' (total) | code pays | id de page | id de bouton
  -- engagement_seconds : secondes d'engagement par jour ('') ; page_engagement_seconds et page_users : par page.
  -- Temps moyen = somme des secondes ÷ somme des visiteurs (ou des utilisateurs de la page) du mois ; NULL sans mesure.
  value         BIGINT UNSIGNED NOT NULL,
  synced_at     DATETIME(3) NOT NULL,
  PRIMARY KEY (metric, metric_date, dimension_key),
  KEY ix_am_date (metric_date)
) ENGINE=InnoDB;
-- Le tableau de bord s'en sert pour : visiteurs/mois, camembert par pays, heatmap page × jour de semaine
-- (GROUP BY page_id, DAYOFWEEK(metric_date)), clics par bouton, histogramme mensuel par année.
```

## 4. Invariants garantis par la base

| Invariant | Mécanisme |
|---|---|
| Un seul e-mail actif par compte | colonne générée `active_email` + `UNIQUE` |
| Un seul pasteur « ankehitriny » publié | colonne générée `current_flag` + `UNIQUE` |
| Un seul lieu principal publié | colonne générée `main_flag` + `UNIQUE` |
| Slug unique parmi les éléments non supprimés | colonnes générées `active_slug` |
| Coordonnées valides | `CHECK` latitude/longitude |
| Pas de rôle supprimé s'il a des utilisateurs / suppression d'un rôle verrouillé impossible | FK `RESTRICT` + règle de service |
| Un jeton de refresh n'existe qu'une fois | `UNIQUE (refresh_token_hash)` |
| Suppression d'un utilisateur ⇒ ses sessions disparaissent | FK `ON DELETE CASCADE` |
| Suppression d'une personne ⇒ liens frise ↔ personne retirés | `ON DELETE CASCADE` sur la table de liaison |
| Une seule langue source | colonne générée `source_flag` + `UNIQUE` |
| Une traduction par fiche et par langue | `UNIQUE (entity_type, entity_id, locale)` |
| Une traduction pointe une langue existante ; une langue utilisée ne peut pas être supprimée | FK `RESTRICT` |
| Code de langue valide, pas de repli sur soi-même, langue source toujours publique et non traduisible | `CHECK` |
| `approved` ⇔ `approved_at` renseigné ; « Machine » ⇒ origine machine ; origine machine ⇒ fournisseur renseigné | `CHECK` |

**Invariants appliqués par le service (dans une transaction avec `SELECT … FOR UPDATE`)** — non exprimables en SQL pur et couverts par des tests d'intégrité ([TESTING.md](./TESTING.md)) :
- il reste toujours **au moins un administrateur actif** (suppression, désactivation ou changement de rôle refusés sinon) ;
- un utilisateur ne peut **pas supprimer son propre compte** ;
- le rôle `admin` (verrouillé) conserve **toutes** les permissions ;
- cocher une permission d'écriture implique `view` sur le même module (et décocher `view` retire les autres) ;
- les médias orphelins (propriétaire supprimé définitivement) sont purgés ;
- **traductions** : aucune ligne pour la langue source ; clés de `fields` ⊆ registre ; `entity_id` désigne une fiche existante du type indiqué (pas de FK car polymorphe : service + purge + test) ; l'approbation exige la complétude ; la péremption est posée dans la transaction qui modifie la source ; supprimer une fiche (logique, restauration, purge) applique la même action à ses traductions ;
- **langues** : la langue source ne peut être ni désactivée ni supprimée ; `public_enabled` n'est accepté que si un fichier d'interface existe pour cette langue (liste `UI_LOCALES` de `contracts`) ; ajouter une langue crée les équivalents de glossaire manquants à compléter (jamais de valeur inventée).

## 5. Index et requêtes critiques

| Requête | Index utilisé |
|---|---|
| Liste admin d'une ressource (statut, recherche, tri, pagination) | `ix_<table>_list` ; recherche par `FULLTEXT` ou `LIKE 'x%'` |
| Lecture publique d'une frise | `ix_te_list (timeline_id, status, deleted_at, sort_year)` |
| Validation de session à chaque requête | `PRIMARY` (sessions.id) |
| Rotation de refresh | `uq_sessions_refresh` |
| Logs filtrés par période / événement / e-mail / IP | `ix_cl_*` |
| Tableau de bord | clé primaire `(metric, metric_date, dimension_key)` |
| Résultats de monitoring sur 30 jours | `ix_mr (check_id, ts)` |
| Traduction d'une fiche dans une langue (lecture publique, éditeur) | `uq_ct_entity_locale` |
| File « à relire » et couverture par langue et par type | `ix_ct_queue (locale, review_status, entity_type)` |
| Traductions périmées d'une langue | `ix_ct_outdated` |

Règle : toute nouvelle requête de liste doit venir avec son index et un test `EXPLAIN` qui interdit un parcours complet sur les tables volumineuses (`connection_logs`, `monitor_results`, `audit_log`).

## 6. Rétention (tâche `purge`)

| Donnée | Durée (variable d'environnement) | Valeur de départ |
|---|---|---|
| `connection_logs` | `LOG_RETENTION_DAYS_CONNECTION` | 90 jours |
| `error_logs` (résolues) | `LOG_RETENTION_DAYS_ERRORS` | 180 jours |
| `monitor_results` | `MONITOR_RETENTION_DAYS` | 400 jours |
| `sessions` révoquées/expirées | `SESSION_PURGE_DAYS` | 30 jours |
| `user_tokens` expirés | `TOKEN_PURGE_DAYS` | 7 jours |
| `idempotency_keys` expirées | `IDEMPOTENCY_TTL_HOURS` (durée de vie à la création) | 24 heures |
| Éléments supprimés logiquement | `SOFT_DELETE_PURGE_DAYS` | 30 jours (puis suppression définitive + médias) |
| `audit_log` | `AUDIT_RETENTION_DAYS` | 730 jours |
| `content_translations` d'une fiche purgée | suit `SOFT_DELETE_PURGE_DAYS` | supprimées avec la fiche (jamais avant) |

## 7. Migrations

- Générées par `npm run db:generate -w apps/api` (Drizzle Kit) à partir des fichiers `schema/*.ts`, **relues en PR** (pas de `DROP` sans plan), appliquées par `npm run db:migrate`.
- **Compatibles avec la version précédente** (expand → migrate → contract) : une release peut s'exécuter pendant que la migration est appliquée.
- Jamais modifier une migration déjà appliquée ; en corriger une = en écrire une nouvelle.
- Rollback = restauration de sauvegarde (la procédure est répétée à chaque trimestre) ou migration corrective ; pas de « down » automatique.
- La CI applique **toutes** les migrations sur une base vide, puis vérifie que `drizzle-kit check` ne détecte aucune dérive.

## 8. Seed (`npm run db:seed`)

Idempotent (upsert par clé naturelle : `slug`, `key`, `(module, action)`), trois niveaux :
1. **Référentiel** (toujours) : permissions (issues de `packages/contracts`), rôles `admin` / `editor` / `translator` / `viewer` avec leur matrice, **langues** (`mg` source et publique ; `fr` et `en` traduisibles, **non publiques** tant que l'équipe ne les active pas), **glossaire de départ** (voir ci-dessous), timelines et leurs catégories, groupes d'olona, vérifications de monitoring, paramètres par défaut (seuils lus de `config/defaults.ts`).
2. **Contenu historique** (`SEED_CONTENT=true`) : le même contenu que la migration `0002_content_data` (voir ci-dessous), plus les **97 photos** (ré-encodées en WebP dans le stockage de l’API, lues dans `SEED_IMAGES_DIR`). Rien de ce qui existe n’est réécrit.
3. **Données de démo** (`SEED_DEMO=true`, interdit en production) : utilisateurs de test, logs, résultats de monitoring.

**Glossaire de départ** (à valider par le relecteur) : *ne pas traduire* — `FJKM`, `Antanetibe Fitiavana`, `Antehiroka` ; *équivalents* — `mpitandrina` → pasteur / pastor, `sampana` → département / department, `jobily` → jubilé / jubilee, `fiangonana` → église / church.

Le contenu historique est chargé en malgache ; avec `SEED_CONTENT=true`, le seed ajoute aussi, pour chaque langue cible de la table `languages`, une traduction par fiche (`apps/api/src/db/seed/translations-data/`, 113 fiches : groupes, frises et catégories, personnes, fiches de frise, sampana, jobily, lieux). Ces lignes sont **rédigées à partir du malgache par l'assistant** et enregistrées à l'état `machine` (origine `machine`, fournisseur `seed-draft`) : **jamais `approved`**, donc invisibles sur `/public/*` jusqu'à la relecture et l'approbation par une personne. L'étape est idempotente : une traduction déjà présente (relue ou corrigée) n'est jamais réécrite. Les versets ne sont pas traduits, et les médias (`media`) n'ont pas encore de file de relecture.

### Migration de données `0002_content_data`
`db:migrate` charge le contenu historique (26 olona, 10 mpitandrina, 27 entrées « fiainana », 22 entrées « fiangonana », 12 sampana avec leurs pages, 7 jobily, 2 lieux, textes du site et passages du livre dans `settings` `site.*`). Le contenu n'est inséré **que si les tables de contenu sont toutes vides** ; les réglages `site.*` absents sont ajoutés. Les photos ne sont pas dans la migration : `db:seed` les produit (fichiers). Le fichier est généré par `apps/api/scripts/generate-content-migration.ts` ; une migration fusionnée ne se modifie jamais : une correction de contenu passe par le back office ou par une nouvelle migration.

Aucun compte administrateur n'est créé par le seed : voir `npm run user:create-admin` ([SETUP.md](./SETUP.md)).

### Correspondance prototype → base

| Prototype (`localStorage`) | Table / colonne |
|---|---|
| `olona.{name, role, group, when, note, photos}` | `persons.{name, role_label, group_id, years_label, note}` + `media` |
| `mpitandrina.{name, years, current}` | `pastors.{name, years_label, is_current}` (+ `start_year`/`end_year` dérivés) |
| `fiainana.{label, category, text, people}` | `timeline_entries` (timeline `town-church`) + `timeline_entry_persons` |
| `fiangonana.{label, stage, text}` | `timeline_entries` (timeline `building`, catégorie = étape) |
| `sampana.{code, name, title, year, founded, info, verse, verseRef}` | `departments.{code, name, title, founded_year, founded_text, info, verses[]}` |
| `jobily.{n, title, when, lead, facts}` | `jubilees.{n, title, when_label, lead_text, facts[]}` |
| `mpampiasa`, `roles` | `users`, `roles`, `role_permissions` |
| `places` | `places` |
| *(nouveau)* langues d'interface | `languages` + `users.ui_locale` ; textes fixes dans `i18n/<code>.json` (pas en base) |
| *(nouveau)* versions fr / en | `content_translations` |
| `monitor` (seuils) | `settings['monitor.thresholds']`, `settings['monitor.alerts']` |
| `status: published|draft` | `status` (contenu) ; `active|disabled` (utilisateurs) |

## 9. Sauvegarde et restauration

- Quotidienne : `mysqldump --single-transaction --routines --triggers` (compressé, chiffré) + copie du dossier médias ; envoi hors serveur ; conservation 30 jours.
- Tests de restauration trimestriels sur une base vide, avec vérification : nombre de lignes par table, intégrité des FK (`CHECK TABLE`), connexion d'un administrateur.
- Les identifiants de connexion à la base utilisent un compte applicatif **sans** droit `DROP`/`CREATE USER` ; les migrations utilisent un compte distinct (`DB_MIGRATION_USER`).

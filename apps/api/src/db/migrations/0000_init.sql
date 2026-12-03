CREATE TABLE `analytics_metrics` (
	`metric_date` date NOT NULL,
	`metric` enum('visitors','visitors_country','page_views','button_clicks') NOT NULL,
	`dimension_key` varchar(120) NOT NULL DEFAULT '',
	`value` bigint unsigned NOT NULL,
	`synced_at` datetime(3) NOT NULL,
	CONSTRAINT `analytics_metrics_metric_metric_date_dimension_key_pk` PRIMARY KEY(`metric`,`metric_date`,`dimension_key`)
);
--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`ts` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`user_id` char(26) character set ascii collate ascii_bin,
	`action` varchar(40) NOT NULL,
	`entity` varchar(40) NOT NULL,
	`entity_id` char(26) character set ascii collate ascii_bin,
	`changes` json,
	`ip` varchar(45),
	`request_id` char(26) character set ascii collate ascii_bin,
	CONSTRAINT `audit_log_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `connection_logs` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`ts` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`user_id` char(26) character set ascii collate ascii_bin,
	`email` varchar(190) NOT NULL,
	`event` enum('login','failed','logout','locked','refresh_reuse','password_reset','password_changed') NOT NULL,
	`ip` varchar(45),
	`country` char(2),
	`city` varchar(80),
	`user_agent` varchar(255),
	`reason` varchar(160),
	CONSTRAINT `connection_logs_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `content_translations` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`entity_type` varchar(30) NOT NULL,
	`entity_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`locale` varchar(12) character set ascii collate ascii_bin NOT NULL,
	`fields` json NOT NULL,
	`review_status` enum('draft','machine','approved') NOT NULL DEFAULT 'draft',
	`origin` enum('human','machine','mixed') NOT NULL DEFAULT 'human',
	`mt_provider` varchar(30),
	`mt_model` varchar(80),
	`mt_at` datetime(3),
	`mt_warnings` json,
	`source_hash` char(64) character set ascii NOT NULL,
	`is_outdated` boolean NOT NULL DEFAULT false,
	`approved_by` char(26) character set ascii collate ascii_bin,
	`approved_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	CONSTRAINT `content_translations_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_ct_entity_locale` UNIQUE(`entity_type`,`entity_id`,`locale`),
	CONSTRAINT `ck_ct_fields` CHECK(JSON_TYPE(fields) = 'OBJECT'),
	CONSTRAINT `ck_ct_approved` CHECK((review_status = 'approved') = (approved_at IS NOT NULL)),
	CONSTRAINT `ck_ct_machine` CHECK(review_status <> 'machine' OR origin = 'machine'),
	CONSTRAINT `ck_ct_mt` CHECK(origin = 'human' OR mt_provider IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`slug` varchar(60) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name` varchar(80),
	`title` varchar(160) NOT NULL,
	`founded_year` smallint unsigned,
	`founded_text` varchar(120),
	`info` varchar(300),
	`blocks` json,
	`verses` json,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`active_slug` varchar(60) GENERATED ALWAYS AS (if(deleted_at is null, slug, null)) STORED,
	CONSTRAINT `departments_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_departments_slug` UNIQUE(`active_slug`),
	CONSTRAINT `ck_departments_year` CHECK(founded_year IS NULL OR founded_year BETWEEN 1800 AND 2100)
);
--> statement-breakpoint
CREATE TABLE `glossary_terms` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`term` varchar(120) character set utf8mb4 collate utf8mb4_0900_as_cs NOT NULL,
	`do_not_translate` boolean NOT NULL DEFAULT false,
	`notes` varchar(300),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	CONSTRAINT `glossary_terms_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_glossary_term` UNIQUE(`term`)
);
--> statement-breakpoint
CREATE TABLE `glossary_translations` (
	`term_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`locale` varchar(12) character set ascii collate ascii_bin NOT NULL,
	`target_term` varchar(120) NOT NULL,
	CONSTRAINT `glossary_translations_term_id_locale_pk` PRIMARY KEY(`term_id`,`locale`)
);
--> statement-breakpoint
CREATE TABLE `languages` (
	`code` varchar(12) character set ascii collate ascii_bin NOT NULL,
	`name_native` varchar(60) NOT NULL,
	`name_en` varchar(60) NOT NULL,
	`direction` enum('ltr','rtl') NOT NULL DEFAULT 'ltr',
	`is_source` boolean NOT NULL DEFAULT false,
	`source_flag` tinyint GENERATED ALWAYS AS (if(is_source = 1, 1, null)) STORED,
	`fallback_code` varchar(12) character set ascii collate ascii_bin,
	`translation_enabled` boolean NOT NULL DEFAULT true,
	`public_enabled` boolean NOT NULL DEFAULT false,
	`sort_order` smallint NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	CONSTRAINT `languages_code_pk` PRIMARY KEY(`code`),
	CONSTRAINT `uq_languages_one_source` UNIQUE(`source_flag`),
	CONSTRAINT `ck_lang_code` CHECK(code REGEXP '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
	CONSTRAINT `ck_lang_no_self_fallback` CHECK(fallback_code IS NULL OR fallback_code <> code),
	CONSTRAINT `ck_lang_source` CHECK(is_source = 0 OR (public_enabled = 1 AND translation_enabled = 0 AND fallback_code IS NULL))
);
--> statement-breakpoint
CREATE TABLE `error_logs` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`fingerprint` char(40) character set ascii NOT NULL,
	`source` enum('api','web','admin') NOT NULL,
	`level` enum('warning','error','critical') NOT NULL,
	`code` smallint unsigned NOT NULL DEFAULT 0,
	`path` varchar(255) NOT NULL,
	`message` varchar(500) NOT NULL,
	`stack` mediumtext,
	`occurrences` int unsigned NOT NULL DEFAULT 1,
	`first_seen_at` datetime(3) NOT NULL,
	`last_seen_at` datetime(3) NOT NULL,
	`resolved_at` datetime(3),
	`resolved_by` char(26) character set ascii collate ascii_bin,
	`sentry_event_id` varchar(40),
	CONSTRAINT `error_logs_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_el_fp` UNIQUE(`fingerprint`)
);
--> statement-breakpoint
CREATE TABLE `job_runs` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`job` varchar(40) NOT NULL,
	`started_at` datetime(3) NOT NULL,
	`finished_at` datetime(3),
	`status` enum('running','ok','failed') NOT NULL,
	`details` json,
	`error` varchar(500),
	CONSTRAINT `job_runs_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `jubilees` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`n` smallint unsigned NOT NULL,
	`title` varchar(80) NOT NULL,
	`when_label` varchar(20),
	`lead_text` varchar(300),
	`facts` json,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`active_n` smallint unsigned GENERATED ALWAYS AS (if(deleted_at is null, n, null)) STORED,
	CONSTRAINT `jubilees_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_jubilees_n` UNIQUE(`active_n`),
	CONSTRAINT `ck_jubilees_n` CHECK(n BETWEEN 1 AND 999)
);
--> statement-breakpoint
CREATE TABLE `media` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`owner_type` enum('person','pastor','timeline_entry','department','jubilee') NOT NULL,
	`owner_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`storage_key` varchar(255) NOT NULL,
	`mime` varchar(40) NOT NULL,
	`bytes` int unsigned NOT NULL,
	`width` smallint unsigned NOT NULL,
	`height` smallint unsigned NOT NULL,
	`alt` varchar(200),
	`caption` varchar(300),
	`sort_order` smallint NOT NULL DEFAULT 0,
	`created_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `media_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitor_checks` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`key` varchar(40) NOT NULL,
	`name` varchar(80) NOT NULL,
	`kind` enum('http','dns','ssl') NOT NULL DEFAULT 'http',
	`target` varchar(255) NOT NULL,
	`expected_status` smallint unsigned NOT NULL DEFAULT 200,
	`timeout_ms` int unsigned NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	CONSTRAINT `monitor_checks_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_mc_key` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `monitor_incidents` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`check_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`started_at` datetime(3) NOT NULL,
	`ended_at` datetime(3),
	`severity` enum('degraded','down') NOT NULL,
	`summary` varchar(255) NOT NULL,
	`alerted_at` datetime(3),
	CONSTRAINT `monitor_incidents_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `monitor_results` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`check_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`ts` datetime(3) NOT NULL,
	`status` enum('ok','degraded','down') NOT NULL,
	`response_ms` int unsigned,
	`http_status` smallint unsigned,
	`ssl_days_left` smallint,
	`error` varchar(255),
	CONSTRAINT `monitor_results_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `pastors` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`name` varchar(80) NOT NULL,
	`years_label` varchar(40),
	`start_year` smallint unsigned,
	`end_year` smallint unsigned,
	`is_current` boolean NOT NULL DEFAULT false,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`current_flag` tinyint GENERATED ALWAYS AS (if(is_current = 1 and deleted_at is null and status = 'published', 1, null)) STORED,
	CONSTRAINT `pastors_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_pastors_one_current` UNIQUE(`current_flag`),
	CONSTRAINT `ck_pastors_years` CHECK(end_year IS NULL OR start_year IS NULL OR end_year >= start_year)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`module` varchar(30) NOT NULL,
	`action` varchar(20) NOT NULL,
	CONSTRAINT `permissions_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_permissions` UNIQUE(`module`,`action`),
	CONSTRAINT `ck_permissions_action` CHECK(action IN ('view','create','edit','delete','publish','translate'))
);
--> statement-breakpoint
CREATE TABLE `person_groups` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`slug` varchar(60) NOT NULL,
	`title` varchar(160) NOT NULL,
	`sort_order` smallint NOT NULL DEFAULT 0,
	CONSTRAINT `person_groups_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_groups_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `persons` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`slug` varchar(120) NOT NULL,
	`name` varchar(80) NOT NULL,
	`role_label` varchar(120),
	`years_label` varchar(40),
	`note` varchar(300),
	`group_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`active_slug` varchar(120) GENERATED ALWAYS AS (if(deleted_at is null, slug, null)) STORED,
	CONSTRAINT `persons_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_persons_slug` UNIQUE(`active_slug`)
);
--> statement-breakpoint
CREATE TABLE `places` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`name` varchar(120) NOT NULL,
	`type` enum('church','parking','meeting','other') NOT NULL DEFAULT 'other',
	`address` varchar(255),
	`lat` decimal(9,6) NOT NULL,
	`lng` decimal(9,6) NOT NULL,
	`hours` varchar(255),
	`notes` varchar(500),
	`is_main` boolean NOT NULL DEFAULT false,
	`coordinates_confirmed` boolean NOT NULL DEFAULT false,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`main_flag` tinyint GENERATED ALWAYS AS (if(is_main = 1 and status = 'published' and deleted_at is null, 1, null)) STORED,
	CONSTRAINT `places_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_places_one_main` UNIQUE(`main_flag`),
	CONSTRAINT `ck_places_lat` CHECK(lat BETWEEN -90 AND 90),
	CONSTRAINT `ck_places_lng` CHECK(lng BETWEEN -180 AND 180)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`role_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`permission_id` char(26) character set ascii collate ascii_bin NOT NULL,
	CONSTRAINT `role_permissions_role_id_permission_id_pk` PRIMARY KEY(`role_id`,`permission_id`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`key` varchar(40) NOT NULL,
	`name` varchar(80) NOT NULL,
	`description` varchar(255),
	`is_locked` boolean NOT NULL DEFAULT false,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	CONSTRAINT `roles_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_roles_key` UNIQUE(`key`),
	CONSTRAINT `uq_roles_name` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`user_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`family_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`refresh_token_hash` char(64) character set ascii NOT NULL,
	`previous_token_hash` char(64) character set ascii,
	`remember` boolean NOT NULL DEFAULT false,
	`user_agent` varchar(255),
	`ip` varchar(45),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`last_used_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`idle_expires_at` datetime(3) NOT NULL,
	`absolute_expires_at` datetime(3) NOT NULL,
	`revoked_at` datetime(3),
	`revoked_reason` enum('logout','logout_all','rotated_reuse','password_changed','user_disabled','role_changed','admin_revoked','expired'),
	CONSTRAINT `sessions_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_sessions_refresh` UNIQUE(`refresh_token_hash`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(80) NOT NULL,
	`value` json NOT NULL,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	CONSTRAINT `settings_key_pk` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `timeline_categories` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`timeline_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`slug` varchar(40) NOT NULL,
	`label` varchar(80) NOT NULL,
	`sort_order` smallint NOT NULL DEFAULT 0,
	CONSTRAINT `timeline_categories_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_tc` UNIQUE(`timeline_id`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `timeline_entries` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`timeline_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`category_id` char(26) character set ascii collate ascii_bin,
	`label` varchar(30) NOT NULL,
	`sort_year` smallint,
	`body` text NOT NULL,
	`facts` json,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` char(26) character set ascii collate ascii_bin,
	`updated_by` char(26) character set ascii collate ascii_bin,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	CONSTRAINT `timeline_entries_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `timeline_entry_persons` (
	`entry_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`person_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`sort_order` smallint NOT NULL DEFAULT 0,
	CONSTRAINT `timeline_entry_persons_entry_id_person_id_pk` PRIMARY KEY(`entry_id`,`person_id`)
);
--> statement-breakpoint
CREATE TABLE `timelines` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`key` varchar(30) NOT NULL,
	`title` varchar(160) NOT NULL,
	`module` varchar(30) NOT NULL,
	`layout` enum('stage','list') NOT NULL DEFAULT 'list',
	`category_label` varchar(40) NOT NULL,
	CONSTRAINT `timelines_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_timelines_key` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `user_tokens` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`user_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`purpose` enum('invite','reset') NOT NULL,
	`token_hash` char(64) character set ascii NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`used_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_tokens_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_user_tokens_hash` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(26) character set ascii collate ascii_bin NOT NULL,
	`name` varchar(80) NOT NULL,
	`email` varchar(190) NOT NULL,
	`password_hash` varchar(255),
	`role_id` char(26) character set ascii collate ascii_bin NOT NULL,
	`status` enum('active','disabled') NOT NULL DEFAULT 'active',
	`failed_login_count` smallint unsigned NOT NULL DEFAULT 0,
	`locked_until` datetime(3),
	`last_login_at` datetime(3),
	`password_changed_at` datetime(3),
	`must_change_password` boolean NOT NULL DEFAULT false,
	`ui_locale` varchar(12) character set ascii collate ascii_bin,
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	`active_email` varchar(190) GENERATED ALWAYS AS (if(deleted_at is null, email, null)) STORED,
	CONSTRAINT `users_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_users_active_email` UNIQUE(`active_email`),
	CONSTRAINT `ck_users_email` CHECK(CAST(email AS BINARY) = CAST(LOWER(email) AS BINARY))
);
--> statement-breakpoint
ALTER TABLE `audit_log` ADD CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `connection_logs` ADD CONSTRAINT `fk_cl_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `content_translations` ADD CONSTRAINT `fk_ct_locale` FOREIGN KEY (`locale`) REFERENCES `languages`(`code`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `content_translations` ADD CONSTRAINT `fk_ct_ab` FOREIGN KEY (`approved_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `content_translations` ADD CONSTRAINT `fk_ct_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `content_translations` ADD CONSTRAINT `fk_ct_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `departments` ADD CONSTRAINT `fk_departments_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `departments` ADD CONSTRAINT `fk_departments_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `glossary_translations` ADD CONSTRAINT `fk_gt_term` FOREIGN KEY (`term_id`) REFERENCES `glossary_terms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `glossary_translations` ADD CONSTRAINT `fk_gt_locale` FOREIGN KEY (`locale`) REFERENCES `languages`(`code`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `languages` ADD CONSTRAINT `fk_lang_fallback` FOREIGN KEY (`fallback_code`) REFERENCES `languages`(`code`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `error_logs` ADD CONSTRAINT `fk_el_resolver` FOREIGN KEY (`resolved_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `jubilees` ADD CONSTRAINT `fk_jubilees_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `jubilees` ADD CONSTRAINT `fk_jubilees_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media` ADD CONSTRAINT `fk_media_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `monitor_incidents` ADD CONSTRAINT `fk_mi_check` FOREIGN KEY (`check_id`) REFERENCES `monitor_checks`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `monitor_results` ADD CONSTRAINT `fk_mr_check` FOREIGN KEY (`check_id`) REFERENCES `monitor_checks`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pastors` ADD CONSTRAINT `fk_pastors_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `pastors` ADD CONSTRAINT `fk_pastors_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `fk_persons_group` FOREIGN KEY (`group_id`) REFERENCES `person_groups`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `fk_persons_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `persons` ADD CONSTRAINT `fk_persons_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `places` ADD CONSTRAINT `fk_places_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `places` ADD CONSTRAINT `fk_places_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `role_permissions` ADD CONSTRAINT `fk_rp_perm` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `settings` ADD CONSTRAINT `fk_settings_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_categories` ADD CONSTRAINT `fk_tc_timeline` FOREIGN KEY (`timeline_id`) REFERENCES `timelines`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entries` ADD CONSTRAINT `fk_te_timeline` FOREIGN KEY (`timeline_id`) REFERENCES `timelines`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entries` ADD CONSTRAINT `fk_te_category` FOREIGN KEY (`category_id`) REFERENCES `timeline_categories`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entries` ADD CONSTRAINT `fk_te_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entries` ADD CONSTRAINT `fk_te_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entry_persons` ADD CONSTRAINT `fk_tep_entry` FOREIGN KEY (`entry_id`) REFERENCES `timeline_entries`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `timeline_entry_persons` ADD CONSTRAINT `fk_tep_person` FOREIGN KEY (`person_id`) REFERENCES `persons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_tokens` ADD CONSTRAINT `fk_user_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `fk_users_ui_locale` FOREIGN KEY (`ui_locale`) REFERENCES `languages`(`code`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_am_date` ON `analytics_metrics` (`metric_date`);--> statement-breakpoint
CREATE INDEX `ix_audit_entity` ON `audit_log` (`entity`,`entity_id`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_audit_user` ON `audit_log` (`user_id`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_audit_ts` ON `audit_log` (`ts`);--> statement-breakpoint
CREATE INDEX `ix_cl_ts` ON `connection_logs` (`ts`);--> statement-breakpoint
CREATE INDEX `ix_cl_email` ON `connection_logs` (`email`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_cl_event` ON `connection_logs` (`event`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_cl_ip` ON `connection_logs` (`ip`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_ct_queue` ON `content_translations` (`locale`,`review_status`,`entity_type`);--> statement-breakpoint
CREATE INDEX `ix_ct_outdated` ON `content_translations` (`locale`,`is_outdated`);--> statement-breakpoint
CREATE INDEX `ix_departments_list` ON `departments` (`status`,`deleted_at`,`founded_year`);--> statement-breakpoint
CREATE INDEX `ix_el_seen` ON `error_logs` (`last_seen_at`);--> statement-breakpoint
CREATE INDEX `ix_el_open` ON `error_logs` (`level`,`resolved_at`);--> statement-breakpoint
CREATE INDEX `ix_job_runs` ON `job_runs` (`job`,`started_at`);--> statement-breakpoint
CREATE INDEX `ix_media_owner` ON `media` (`owner_type`,`owner_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `ix_mi` ON `monitor_incidents` (`check_id`,`started_at`);--> statement-breakpoint
CREATE INDEX `ix_mi_open` ON `monitor_incidents` (`ended_at`);--> statement-breakpoint
CREATE INDEX `ix_mr` ON `monitor_results` (`check_id`,`ts`);--> statement-breakpoint
CREATE INDEX `ix_mr_ts` ON `monitor_results` (`ts`);--> statement-breakpoint
CREATE INDEX `ix_pastors_list` ON `pastors` (`status`,`deleted_at`,`start_year`);--> statement-breakpoint
CREATE INDEX `ix_persons_list` ON `persons` (`status`,`deleted_at`,`group_id`,`name`);--> statement-breakpoint
CREATE INDEX `ix_sessions_user` ON `sessions` (`user_id`,`revoked_at`);--> statement-breakpoint
CREATE INDEX `ix_sessions_family` ON `sessions` (`family_id`);--> statement-breakpoint
CREATE INDEX `ix_sessions_expiry` ON `sessions` (`absolute_expires_at`);--> statement-breakpoint
CREATE INDEX `ix_te_list` ON `timeline_entries` (`timeline_id`,`status`,`deleted_at`,`sort_year`);--> statement-breakpoint
CREATE INDEX `ix_user_tokens_user` ON `user_tokens` (`user_id`,`purpose`);--> statement-breakpoint
CREATE INDEX `ix_users_role` ON `users` (`role_id`);
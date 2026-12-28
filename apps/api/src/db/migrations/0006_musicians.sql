CREATE TABLE `musicians` (
	`id` int unsigned auto_increment NOT NULL,
	`name` varchar(80) NOT NULL,
	`years_label` varchar(40),
	`start_year` smallint unsigned,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`published_at` datetime(3),
	`version` int unsigned NOT NULL DEFAULT 1,
	`created_by` int unsigned,
	`updated_by` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
	`deleted_at` datetime(3),
	CONSTRAINT `musicians_id_pk` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `musicians` ADD CONSTRAINT `fk_musicians_cb` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `musicians` ADD CONSTRAINT `fk_musicians_ub` FOREIGN KEY (`updated_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_musicians_list` ON `musicians` (`status`,`deleted_at`,`start_year`);
--> statement-breakpoint
-- Les musiciens déjà cités dans le livre (réglage « site.olona »), repris tels quels : ils se gèrent désormais depuis le back office.
-- Seulement si la table est vide : rejouée, ou après une saisie à la main, elle ne change rien.
INSERT INTO `musicians` (`name`, `years_label`, `start_year`, `status`, `published_at`)
SELECT `seed`.`name`, `seed`.`years_label`, `seed`.`start_year`, 'published', UTC_TIMESTAMP(3)
FROM (
  SELECT 'RAINISOANALY' AS `name`, '1890' AS `years_label`, 1890 AS `start_year`
  UNION ALL SELECT 'Itplahy RAZAFIMIHETRA', '1900', 1900
  UNION ALL SELECT 'RANDRIANASOLLO Frederic', '1965', 1965
  UNION ALL SELECT 'RABEMANANTSOA Barson Charles', '1965', 1965
  UNION ALL SELECT 'RAZANAKOTO Rodin', '1980', 1980
  UNION ALL SELECT 'RANDRIAMANANA Daniel', '1983', 1983
  UNION ALL SELECT 'RAHARINAVALONA Mamy', '1983', 1983
  UNION ALL SELECT 'RABEHARIMANANA René Claude', '1983', 1983
  UNION ALL SELECT 'RAZAFIMIHETRA Fidelys', '1988', 1988
  UNION ALL SELECT 'RABARY André', '1990', 1990
  UNION ALL SELECT 'CAROL Fabien', '1992', 1992
  UNION ALL SELECT 'RAKOTONIRINA Fenoherimbola', '1996', 1996
  UNION ALL SELECT 'RAZANAKOTO Rado', '2000', 2000
  UNION ALL SELECT 'ANDRIANILANA Roja Tianaharijaona', '2021', 2021
  UNION ALL SELECT 'ANDRIANANTENAINA Jean Jacques', '2022', 2022
) AS `seed`
WHERE NOT EXISTS (SELECT 1 FROM `musicians`);

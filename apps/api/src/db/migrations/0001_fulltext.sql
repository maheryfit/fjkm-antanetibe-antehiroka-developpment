-- Index plein texte non exprimable en Drizzle (DATABASE.md §3.2).
CREATE FULLTEXT INDEX `ft_persons` ON `persons` (`name`, `role_label`, `note`);

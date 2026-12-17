CREATE TABLE `idempotency_keys` (
	`id` int unsigned auto_increment NOT NULL,
	`user_id` int unsigned NOT NULL,
	`idem_key` varchar(64) character set ascii collate ascii_bin NOT NULL,
	`fingerprint` char(64) character set ascii NOT NULL,
	`state` enum('processing','done') NOT NULL,
	`response_status` int unsigned,
	`response` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`expires_at` datetime(3) NOT NULL,
	CONSTRAINT `idempotency_keys_id_pk` PRIMARY KEY(`id`),
	CONSTRAINT `uq_idempotency_user_key` UNIQUE(`user_id`,`idem_key`)
);
--> statement-breakpoint
ALTER TABLE `idempotency_keys` ADD CONSTRAINT `fk_idempotency_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_idempotency_expires` ON `idempotency_keys` (`expires_at`);
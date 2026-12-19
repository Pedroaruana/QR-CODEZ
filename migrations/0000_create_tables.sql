CREATE TABLE `codes` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`destination` text DEFAULT 'photo' NOT NULL,
	`link` text,
	`message` text,
	`photo_key` text,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`deleted_at` integer,
	CONSTRAINT "codes_destination_valid" CHECK("codes"."destination" in ('photo', 'link'))
);
--> statement-breakpoint
CREATE INDEX `codes_expires_at_idx` ON `codes` (`expires_at`);--> statement-breakpoint
CREATE TABLE `reads` (
	`code_id` text NOT NULL,
	`day` text NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`last_at` integer NOT NULL,
	PRIMARY KEY(`code_id`, `day`),
	FOREIGN KEY (`code_id`) REFERENCES `codes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`code_id` text NOT NULL,
	`reason` text NOT NULL,
	`detail` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`code_id`) REFERENCES `codes`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "reports_reason_valid" CHECK("reports"."reason" in ('intimate', 'violence', 'scam', 'rights'))
);
--> statement-breakpoint
CREATE INDEX `reports_code_id_idx` ON `reports` (`code_id`);
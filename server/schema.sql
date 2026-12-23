CREATE TABLE `revisions` (
	`version` integer PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`actor` text NOT NULL,
	`time` integer NOT NULL,
	`action` text NOT NULL,
	`book` text NOT NULL,
	`changes` text NOT NULL
);
CREATE TABLE `edit_grants` (
	`digest` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `unlock_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`time` integer NOT NULL
);

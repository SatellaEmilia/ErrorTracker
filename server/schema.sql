CREATE TABLE `revisions` (
	`version` integer PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`actor` text NOT NULL,
	`time` integer NOT NULL,
	`action` text NOT NULL,
	`book` text NOT NULL,
	`changes` text NOT NULL
);

ALTER TABLE `prompts` RENAME TO `prompt`;--> statement-breakpoint
ALTER TABLE `prompt` ADD `preview_url` text NOT NULL;
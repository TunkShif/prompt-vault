ALTER TABLE `prompt` RENAME COLUMN "preview_url" TO "preview_key";--> statement-breakpoint
ALTER TABLE `prompt` ADD `preview_content_type` text DEFAULT 'image/jpeg' NOT NULL;--> statement-breakpoint
ALTER TABLE `prompt` ADD `user_id` text REFERENCES user(id);--> statement-breakpoint
CREATE INDEX `prompt_user_id_created_at_idx` ON `prompt` (`user_id`,`created_at`);

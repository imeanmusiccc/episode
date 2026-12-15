ALTER TABLE ep_accounts ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE ep_accounts ADD COLUMN verify_digest TEXT;
--> statement-breakpoint
ALTER TABLE ep_accounts ADD COLUMN verify_until INTEGER;
--> statement-breakpoint
ALTER TABLE ep_accounts ADD COLUMN reset_digest TEXT;
--> statement-breakpoint
ALTER TABLE ep_accounts ADD COLUMN reset_until INTEGER;

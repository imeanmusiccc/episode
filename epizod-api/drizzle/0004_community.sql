ALTER TABLE profiles ADD COLUMN public_id TEXT;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN publication TEXT;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN published_at INTEGER;
--> statement-breakpoint
CREATE UNIQUE INDEX profiles_public_id ON profiles(public_id);

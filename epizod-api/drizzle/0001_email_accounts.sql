CREATE TABLE ep_accounts (id TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, verifier TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE ep_sessions (digest TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE ep_auth_limits (bucket TEXT PRIMARY KEY NOT NULL, count INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE ep_imports (platform_id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL);

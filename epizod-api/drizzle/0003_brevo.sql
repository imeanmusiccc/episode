CREATE TABLE ep_mail_service (id INTEGER PRIMARY KEY CHECK(id=1), sender TEXT NOT NULL, ciphertext TEXT NOT NULL, iv TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE ep_pending_signup (digest TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, expires INTEGER NOT NULL);

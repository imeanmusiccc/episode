ALTER TABLE ep_accounts ADD COLUMN recovery_digest TEXT;
--> statement-breakpoint
CREATE TABLE ep_follow (
  viewer TEXT NOT NULL,
  target TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(viewer,target)
);
--> statement-breakpoint
CREATE INDEX ep_follow_target ON ep_follow(target,created);
--> statement-breakpoint
CREATE TABLE ep_hearts (
  actor TEXT NOT NULL,
  author TEXT NOT NULL,
  item TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(actor,author,item)
);
--> statement-breakpoint
CREATE INDEX ep_hearts_item ON ep_hearts(author,item);
--> statement-breakpoint
CREATE TABLE ep_discussion (
  id TEXT PRIMARY KEY NOT NULL,
  actor TEXT NOT NULL,
  author TEXT NOT NULL,
  item TEXT NOT NULL,
  body TEXT NOT NULL,
  spoiler INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX ep_discussion_item ON ep_discussion(author,item,created);

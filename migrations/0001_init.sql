-- FeedLog initial schema (D1 / SQLite)

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('note', 'news')),
  title TEXT,
  body TEXT NOT NULL,
  link_url TEXT,
  link_title TEXT,
  link_description TEXT,
  link_image TEXT,
  link_domain TEXT,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE IF NOT EXISTS post_media (
  id TEXT PRIMARY KEY,
  post_id TEXT REFERENCES posts(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
  post_id UNINDEXED,
  title,
  body,
  link_title,
  link_domain,
  tags_text,
  tokenize = 'unicode61'
);

CREATE INDEX IF NOT EXISTS idx_posts_pinned_created
  ON posts(is_pinned DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_posts_type_created
  ON posts(type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_post_tags_tag
  ON post_tags(tag_id, post_id);

CREATE INDEX IF NOT EXISTS idx_post_media_post
  ON post_media(post_id, sort_order);

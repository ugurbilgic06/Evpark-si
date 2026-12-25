-- Apply before updating the Worker. Existing news rows are untouched.
-- Forum posts share comments.id, moderation, blocks, reports, traffic and deletion.
-- Each forum post has a unique internal i prefixed with f: (never a news hash).
CREATE TABLE IF NOT EXISTS topics (
  c INTEGER PRIMARY KEY REFERENCES comments(id) ON DELETE CASCADE,
  section INTEGER NOT NULL CHECK(section BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  car TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS comments_parent ON comments(p,id);
CREATE INDEX IF NOT EXISTS comments_forum ON comments(l,id) WHERE p IS NULL AND i GLOB 'f:*';
CREATE TABLE IF NOT EXISTS useful (
  c INTEGER NOT NULL REFERENCES topics(c) ON DELETE CASCADE,
  d TEXT NOT NULL, origin TEXT NOT NULL, PRIMARY KEY(c,d)
);
-- IP hashes scoped to the action and post. Older reports stay in the manual queue.
CREATE TABLE IF NOT EXISTS report_origins (
  r INTEGER PRIMARY KEY REFERENCES reports(id) ON DELETE CASCADE,
  origin TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_reports (
  pid TEXT NOT NULL, d TEXT NOT NULL, k TEXT NOT NULL, t INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(pid,d)
);
CREATE INDEX IF NOT EXISTS user_reports_open ON user_reports(done,pid);
-- Keep other people's replies accessible under an empty, anonymous heading.
CREATE TRIGGER IF NOT EXISTS clear_topic AFTER UPDATE OF s ON comments
WHEN NEW.s='del' AND NEW.i GLOB 'f:*' AND NEW.p IS NULL
BEGIN
  UPDATE topics SET title='', car='' WHERE c=NEW.id;
  DELETE FROM useful WHERE c=NEW.id;
END;
CREATE INDEX IF NOT EXISTS traffic_user ON traffic(u,t);

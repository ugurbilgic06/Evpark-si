-- Evpark Community (Topluluk tab): reactions and comments under the daily EV news. Minutes are counted since 1970.
-- Accounts: id is 'a:' or 'g:' plus the SHA-256 of the Apple or Google user id, so the provider's id itself is not kept.
-- pid is a random public id shown with comments; nk is the nickname in lower case, for uniqueness.
-- rules is the minute the community rules were accepted, ban the minute the account was banned (0 = never).
-- rt is Apple's refresh token, kept only to revoke it when the account is deleted (needs the SIWA key).
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  pid TEXT NOT NULL UNIQUE,
  nick TEXT,
  nk TEXT UNIQUE,
  rules INTEGER NOT NULL DEFAULT 0,
  ban INTEGER NOT NULL DEFAULT 0,
  t INTEGER NOT NULL,
  rt TEXT
);
-- Banned account ids stay here after the account is deleted, so a new sign-in with the same Apple or Google account stays banned.
CREATE TABLE IF NOT EXISTS bans (id TEXT PRIMARY KEY, t INTEGER NOT NULL, why TEXT);
-- Sign-in sessions: h is the SHA-256 of the token the app holds.
CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, u TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_u ON sessions (u);
-- One reaction (r: 0 useful, 1 like, 2 surprised, 3 dislike) per device and news item. d is the SHA-256 of the item id and the
-- device key, so one device cannot be followed from item to item. Rows older than a year are deleted.
CREATE TABLE IF NOT EXISTS reactions (i TEXT NOT NULL, d TEXT NOT NULL, r INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (i, d));
-- News items that have comments: id (first 16 hex of the SHA-256 of the link), news language, headline and link.
CREATE TABLE IF NOT EXISTS items (i TEXT PRIMARY KEY, l TEXT NOT NULL, h TEXT NOT NULL, u TEXT NOT NULL, t INTEGER NOT NULL);
-- Comments. p is the top comment a reply belongs to (one level). s: ok (shown), held (stopped by the filter or by reports,
-- waits for review), gone (removed by moderation, why says why; the author still sees it with the reason), del (deleted by
-- its author but kept empty because others replied; u is '' once the author's account is deleted).
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  i TEXT NOT NULL,
  l TEXT NOT NULL,
  p INTEGER,
  u TEXT NOT NULL,
  x TEXT NOT NULL,
  s TEXT NOT NULL,
  why TEXT,
  t INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS comments_i ON comments (i, t);
CREATE INDEX IF NOT EXISTS comments_u ON comments (u, t);
CREATE INDEX IF NOT EXISTS comments_s ON comments (s);
-- Reports (notice and action). d is the SHA-256 of the comment id and the reporter's device key: one report per device.
-- done is the minute a moderator dealt with it. Reports older than 400 days are deleted.
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  c INTEGER NOT NULL,
  k TEXT NOT NULL,
  d TEXT NOT NULL,
  t INTEGER NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  UNIQUE (c, d)
);
CREATE INDEX IF NOT EXISTS reports_open ON reports (done, c);
-- A user's blocks: u no longer sees comments by b.
CREATE TABLE IF NOT EXISTS blocks (u TEXT NOT NULL, b TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (u, b));
-- Traffic data that Turkish law 5651 asks hosts to keep for one to two years: the address and minute of each comment.
-- Kept apart from the comment text and deleted after 400 days.
CREATE TABLE IF NOT EXISTS traffic (c INTEGER NOT NULL, u TEXT NOT NULL, ip TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS traffic_t ON traffic (t);
-- What happened and why (held, report, block, delete, account-deleted, and the moderator's approve, remove, ban). Deleted after 400 days.
CREATE TABLE IF NOT EXISTS log (t INTEGER NOT NULL, a TEXT NOT NULL, c INTEGER, u TEXT, note TEXT);
CREATE INDEX IF NOT EXISTS log_t ON log (t);

-- Moderation by hand (Claude checks the queue every day and asks Mirac when unsure). M is the current minute.
--   Queue:   SELECT c.id, c.s, c.why, c.x, i.h, (SELECT COUNT(*) FROM reports r WHERE r.c = c.id AND r.done = 0) AS reports
--            FROM comments c LEFT JOIN items i ON i.i = c.i
--            WHERE c.s = 'held' OR c.id IN (SELECT c FROM reports WHERE done = 0) ORDER BY c.t;
--   Approve: UPDATE comments SET s = 'ok', why = NULL WHERE id = :c; UPDATE reports SET done = M WHERE c = :c;
--            INSERT INTO log (t, a, c) VALUES (M, 'approve', :c);
--   Remove:  UPDATE comments SET s = 'gone', why = :reason WHERE id = :c; UPDATE reports SET done = M WHERE c = :c;
--            INSERT INTO log (t, a, c, note) VALUES (M, 'remove', :c, :reason);
--   Ban:     UPDATE users SET ban = M WHERE id = :u; INSERT OR IGNORE INTO bans (id, t, why) VALUES (:u, M, :reason);
--            UPDATE comments SET s = 'gone', why = 'ban' WHERE u = :u AND s IN ('ok', 'held');
--            INSERT INTO log (t, a, u, note) VALUES (M, 'ban', :u, :reason);
--            (A banned user stays signed in, so the account can still be deleted from the app.)

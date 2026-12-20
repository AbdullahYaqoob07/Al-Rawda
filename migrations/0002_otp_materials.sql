CREATE TABLE login_codes (
  address TEXT PRIMARY KEY, digest TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE app_sessions (
  digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  role TEXT NOT NULL, learner TEXT, expires INTEGER NOT NULL
);
CREATE INDEX session_expiry ON app_sessions(expires);
CREATE TABLE classroom_codes (
  digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  learner TEXT NOT NULL, expires INTEGER NOT NULL, UNIQUE(user_id, learner)
);
CREATE TABLE materials (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES user(id),
  resource TEXT NOT NULL, grants TEXT NOT NULL
);
CREATE TABLE material_files (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES user(id),
  descriptor TEXT NOT NULL, mux_id TEXT, material TEXT REFERENCES materials(id) ON DELETE SET NULL
);
CREATE INDEX material_files_parent ON material_files(material);

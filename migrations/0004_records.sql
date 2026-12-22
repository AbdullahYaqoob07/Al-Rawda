CREATE TABLE records (
  type TEXT NOT NULL,
  id TEXT NOT NULL,
  family TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL,
  PRIMARY KEY (type, id)
);
CREATE INDEX records_family ON records(family);
CREATE TABLE records_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
);
INSERT INTO records_revision VALUES (1, 0);

// Safe to run on every start: nothing here overwrites existing data.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS documents (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   TEXT NOT NULL REFERENCES users(id),
  title      TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  content    JSONB NOT NULL,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS document_shares (
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id),
  role        TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);

CREATE INDEX IF NOT EXISTS documents_owner_id_idx ON documents (owner_id);
CREATE INDEX IF NOT EXISTS document_shares_user_id_idx ON document_shares (user_id);
`;

// Returns only the rows it actually added, which tells us the database is new.
export const SEED_USERS_SQL = `
INSERT INTO users (id, name, email) VALUES
  ('alice', 'Alice Johnson', 'alice@example.com'),
  ('bob',   'Bob Smith',     'bob@example.com'),
  ('carol', 'Carol Lee',     'carol@example.com')
ON CONFLICT DO NOTHING
RETURNING id;
`;

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending',
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shops_status ON shops (status, created_at);

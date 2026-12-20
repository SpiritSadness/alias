-- Unify Cloud Content Database (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  game TEXT NOT NULL CHECK (game IN ('tod', 'never', 'alias')),
  tier TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('truth', 'dare', 'fant', 'never', 'word')),
  tone TEXT CHECK (tone IS NULL OR tone IN ('light', 'story', 'deep')),
  angle TEXT,
  topic TEXT,
  text TEXT NOT NULL,
  norm_text TEXT NOT NULL UNIQUE,
  is_adult INTEGER NOT NULL DEFAULT 0 CHECK (is_adult IN (0, 1)),
  quality_score REAL NOT NULL DEFAULT 8.0,
  source TEXT NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'ai-factory', 'manual')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'rejected')),
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_lookup
  ON cards (game, tier, kind, status, is_adult);

CREATE INDEX IF NOT EXISTS idx_cards_recent
  ON cards (game, tier, kind, created_at DESC);

CREATE TABLE IF NOT EXISTS generation_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game TEXT NOT NULL,
  tier TEXT NOT NULL,
  kind TEXT NOT NULL,
  angle TEXT,
  topic TEXT,
  generated_count INTEGER NOT NULL DEFAULT 0,
  passed_validator INTEGER NOT NULL DEFAULT 0,
  accepted_count INTEGER NOT NULL DEFAULT 0,
  model TEXT,
  created_at INTEGER NOT NULL
);

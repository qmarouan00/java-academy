-- ============================================================================
-- Java Academy — Schéma SQLite / Cloudflare D1 pour le stockage des avis
-- Exécution : wrangler d1 execute academy-reviews --file=db/schema.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  course TEXT NOT NULL,
  category TEXT NOT NULL,
  module TEXT DEFAULT '',
  author TEXT DEFAULT '',
  message TEXT NOT NULL,
  page_url TEXT DEFAULT '',
  ip_hash TEXT DEFAULT '',
  user_agent TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_course ON reviews (course);
CREATE INDEX IF NOT EXISTS idx_reviews_category ON reviews (category);
CREATE INDEX IF NOT EXISTS idx_reviews_ip_recent ON reviews (ip_hash, created_at DESC);

-- Rajasthan Solar Association — D1 database schema
-- Apply with:  npx wrangler d1 execute rsa-db --remote --file=schema.sql
-- Safe to re-run: every table is created only if missing. No demo data.

CREATE TABLE IF NOT EXISTS members (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  member_type   TEXT,
  status        TEXT DEFAULT 'Active',
  tier          TEXT,
  city          TEXT,
  district      TEXT,
  gst_number    TEXT,
  capacity_mw   REAL DEFAULT 0,
  email         TEXT,
  phone         TEXT,
  joined_on     TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contacts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  member_id     INTEGER REFERENCES members(id) ON DELETE SET NULL,
  designation   TEXT,
  phone         TEXT,
  email         TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pipeline (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT NOT NULL,
  member_id      INTEGER REFERENCES members(id) ON DELETE SET NULL,
  stage          TEXT DEFAULT 'Lead',
  value_inr      REAL DEFAULT 0,
  capacity_mw    REAL DEFAULT 0,
  expected_close TEXT,
  owner          TEXT,
  notes          TEXT,
  created_at     TEXT DEFAULT (datetime('now')),
  updated_at     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS revenue (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  received_on   TEXT,
  stream        TEXT NOT NULL,
  member_id     INTEGER REFERENCES members(id) ON DELETE SET NULL,
  payer         TEXT,
  amount        REAL NOT NULL DEFAULT 0,
  payment_mode  TEXT,
  reference     TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS expenses (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  spent_on      TEXT,
  category      TEXT,
  description   TEXT NOT NULL,
  paid_to       TEXT,
  amount        REAL NOT NULL DEFAULT 0,
  status        TEXT DEFAULT 'Pending',
  approved_by   TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT NOT NULL,
  category      TEXT,
  member_id     INTEGER REFERENCES members(id) ON DELETE SET NULL,
  url           TEXT,
  doc_date      TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS employees (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  role          TEXT,
  status        TEXT DEFAULT 'Active',
  phone         TEXT,
  email         TEXT,
  joined_on     TEXT,
  monthly_salary REAL DEFAULT 0,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bre26 (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  participation  TEXT,
  member_id      INTEGER REFERENCES members(id) ON DELETE SET NULL,
  contact_person TEXT,
  phone          TEXT,
  email          TEXT,
  amount         REAL DEFAULT 0,
  payment_status TEXT DEFAULT 'Pending',
  notes          TEXT,
  created_at     TEXT DEFAULT (datetime('now')),
  updated_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_members_status  ON members(status);
CREATE INDEX IF NOT EXISTS idx_pipeline_stage  ON pipeline(stage);
CREATE INDEX IF NOT EXISTS idx_revenue_stream  ON revenue(stream);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(status);

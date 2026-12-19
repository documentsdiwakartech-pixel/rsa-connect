-- Rajasthan Solar Association CRM — Cloudflare D1 schema
-- Apply with:  npm run db:remote     (local: npm run db:local)
-- In the Cloudflare dashboard D1 Console, paste schema-console.sql instead (one line, no comments).
-- Safe to re-run: tables are created only if missing. Contains no data.
-- Existing databases are upgraded automatically by src/schema-upgrade.js.

-- Member companies. Imported from the RSA members Excel sheet, then kept up to date in the app.
CREATE TABLE IF NOT EXISTS members (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_no  TEXT UNIQUE,              -- e.g. RSA/12/2014/001
  name             TEXT NOT NULL,            -- company name
  business_area    TEXT,                     -- Developer, EPC, Manufacturer, IPP ...
  status           TEXT DEFAULT 'Active',    -- Active | Pending | Inactive
  contact_person   TEXT,                     -- authorised person to talk to
  designation      TEXT,
  mobile           TEXT,
  email            TEXT,
  address          TEXT,
  city             TEXT,
  website          TEXT,
  gst_number       TEXT,
  capacity_mw      REAL DEFAULT 0,           -- operating capacity (MW)
  fee_amount       REAL DEFAULT 0,           -- membership fee structure (₹)
  tenure_start     TEXT,                     -- membership start
  fee_received_on  TEXT,                     -- last fee received (date or year)
  valid_till       TEXT,                     -- membership due / valid till (date or year)
  fee_status       TEXT,                     -- Received | Pending | In process
  remarks          TEXT,
  created_at       TEXT DEFAULT (datetime('now')),
  updated_at       TEXT DEFAULT (datetime('now'))
);

-- Upcoming capacity / projects in the pipeline.
CREATE TABLE IF NOT EXISTS pipeline (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  title          TEXT NOT NULL,
  member_id      INTEGER REFERENCES members(id) ON DELETE SET NULL,
  stage          TEXT DEFAULT 'Planned',     -- Planned | Under development | Under construction | Commissioned | Dropped
  capacity_mw    REAL DEFAULT 0,
  location       TEXT,
  expected_cod   TEXT,
  value_inr      REAL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT DEFAULT (datetime('now')),
  updated_at     TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS revenue (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  received_on   TEXT,
  stream        TEXT NOT NULL,               -- Membership | Events | Legal Cases | Other Initiative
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
  status        TEXT DEFAULT 'Pending',      -- Pending | Approved | Rejected
  approved_by   TEXT,
  checked_by     TEXT,
  verified_by    TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT NOT NULL,
  category      TEXT,
  visibility    TEXT DEFAULT 'Admin only',   -- Admin only | All members
  member_id     INTEGER REFERENCES members(id) ON DELETE SET NULL,
  url           TEXT,
  doc_date      TEXT,
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now')),
  updated_at    TEXT DEFAULT (datetime('now')),
  parent_id     INTEGER,                     -- folder this item is in (NULL = top level)
  is_folder     INTEGER NOT NULL DEFAULT 0,
  file_name     TEXT,                        -- original uploaded file name
  mime_type     TEXT,
  size_bytes    INTEGER,
  r2_key        TEXT,                        -- where the file lives in the R2 bucket
  uploaded_by   TEXT
);

-- RSA's own staff.
CREATE TABLE IF NOT EXISTS employees (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT NOT NULL,
  role           TEXT,
  status         TEXT DEFAULT 'Active',
  phone          TEXT,
  email          TEXT,
  joined_on      TEXT,
  monthly_salary REAL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT DEFAULT (datetime('now')),
  updated_at     TEXT DEFAULT (datetime('now'))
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

-- Logins. role = 'admin' (Super Admin, full access), 'staff' (RSA employee: what their roles allow)
-- or 'member' (tied to one member company; member sign-in is switched off for now).
-- A new member account has no password yet: it signs in once with its one-time
-- access code (stored only as a SHA-256 hash) and must then choose a password.
CREATE TABLE IF NOT EXISTS users (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT,
  email            TEXT UNIQUE,              -- lower-case; may be NULL for members who sign in with registration no.
  role             TEXT NOT NULL DEFAULT 'member',
  member_id        INTEGER UNIQUE REFERENCES members(id) ON DELETE CASCADE,
  password_hash    TEXT,
  invite_hash      TEXT,
  active           INTEGER NOT NULL DEFAULT 1,
  phone            TEXT,
  employee_code    TEXT,
  photo_key        TEXT,                     -- R2 key of the profile photo
  must_change_password INTEGER NOT NULL DEFAULT 0,  -- 1 while on a password set by the admin
  last_login_at    TEXT,
  created_at       TEXT DEFAULT (datetime('now')),
  updated_at       TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash   TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at   TEXT NOT NULL,
  created_at   TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS login_attempts (
  login        TEXT PRIMARY KEY,
  failures     INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

CREATE INDEX IF NOT EXISTS idx_members_status   ON members(status);
CREATE INDEX IF NOT EXISTS idx_pipeline_member  ON pipeline(member_id);
CREATE INDEX IF NOT EXISTS idx_revenue_member   ON revenue(member_id);
CREATE INDEX IF NOT EXISTS idx_revenue_stream   ON revenue(stream);
CREATE INDEX IF NOT EXISTS idx_expenses_status  ON expenses(status);
CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_parent ON documents(parent_id);

-- BRE 26 event: stalls, panel speakers, agenda (panel discussion + activity halls, Day 1-3),
-- coordination team and lamp lighting guests. Photos are stored in R2 (photo_key).
CREATE TABLE IF NOT EXISTS bre_stalls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stall_no TEXT NOT NULL,
  size TEXT,
  zone TEXT,
  status TEXT DEFAULT 'Vacant',
  booked_by TEXT,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  contact_person TEXT,
  phone TEXT,
  amount REAL DEFAULT 0,
  payment_status TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bre_stalls_no ON bre_stalls(stall_no COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS bre_speakers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  designation TEXT,
  organisation TEXT,
  panel TEXT,
  day TEXT,
  status TEXT DEFAULT 'Invited',
  phone TEXT,
  email TEXT,
  photo_key TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bre_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue TEXT NOT NULL,
  day TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  title TEXT NOT NULL,
  moderator TEXT,
  speakers TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bre_sessions_venue ON bre_sessions(venue, day
);

CREATE TABLE IF NOT EXISTS bre_team (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  responsibility TEXT,
  area TEXT,
  phone TEXT,
  email TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bre_guests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  designation TEXT,
  organisation TEXT,
  status TEXT DEFAULT 'Invited',
  sort_order INTEGER DEFAULT 0,
  phone TEXT,
  photo_key TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- App settings, e.g. the admin's custom menu section names (key 'nav_labels', JSON).
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Bills and supporting documents for expenses (files in R2 under expense-files/).
-- Department Review: departments (the 8 RSA roles are added on first use) and daily reports.
CREATE TABLE IF NOT EXISTS expense_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  size_bytes INTEGER, r2_key TEXT NOT NULL,
  uploaded_by TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_expense_files_expense ON expense_files(expense_id
);

CREATE TABLE IF NOT EXISTS review_departments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  head TEXT,
  color TEXT,
  items TEXT,
  sort_order INTEGER DEFAULT 0,
  active TEXT DEFAULT 'Yes',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS review_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  department_id INTEGER NOT NULL REFERENCES review_departments(id) ON DELETE CASCADE,
  report_date TEXT NOT NULL,
  status TEXT DEFAULT 'Draft',
  health TEXT,
  items TEXT,
  remarks TEXT,
  open_issues TEXT,
  filed_by TEXT,
  submitted_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_review_reports_day ON review_reports(department_id, report_date
);

CREATE INDEX IF NOT EXISTS idx_review_reports_date ON review_reports(report_date
);

-- Roles and permissions. permissions = JSON {"members": ["view", "export"], ...}.
-- A staff user's access is the combination of all their roles.
CREATE TABLE IF NOT EXISTS roles (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT,
  permissions TEXT NOT NULL DEFAULT '{}',
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

-- One-time "forgot password" links (only a SHA-256 hash of the token is stored).
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);


-- Approvals (multi-level). The app adds these automatically too.
CREATE TABLE IF NOT EXISTS approval_workflows (type TEXT PRIMARY KEY, levels TEXT NOT NULL DEFAULT '[]', updated_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS approval_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, type TEXT NOT NULL, description TEXT,
    amount REAL, priority TEXT DEFAULT 'Normal', department TEXT, needed_by TEXT,
    requester_id INTEGER REFERENCES users(id) ON DELETE SET NULL, requester_name TEXT,
    status TEXT NOT NULL DEFAULT 'Draft', levels TEXT NOT NULL DEFAULT '[]', current_level INTEGER NOT NULL DEFAULT 0,
    submitted_at TEXT, decided_at TEXT, deleted_at TEXT,
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status);
CREATE TABLE IF NOT EXISTS approval_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
    level INTEGER, action TEXT NOT NULL, user_id INTEGER, user_name TEXT, comment TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_approval_actions_request ON approval_actions(request_id);
CREATE TABLE IF NOT EXISTS approval_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL, mime_type TEXT, size_bytes INTEGER, r2_key TEXT NOT NULL, uploaded_by TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_approval_files_request ON approval_files(request_id);

-- Who belongs to which department (Department Review). Employees see only their own departments.
CREATE TABLE IF NOT EXISTS department_members (department_id INTEGER NOT NULL REFERENCES review_departments(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (department_id, user_id));
CREATE INDEX IF NOT EXISTS idx_department_members_user ON department_members(user_id);

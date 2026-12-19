// Roles and permissions.
//
// users.role is 'admin' (Super Admin: everything, can't be limited), 'staff' (RSA employees:
// what their roles allow) or 'member' (member-company logins; switched off for now).
// A staff user's access is the combination (union) of all the roles given to them.

export const ACTIONS = ["view", "create", "edit", "delete", "export", "approve"];

// What can be switched on for each section. Profile is always available to everyone.
export const PERMISSION_MODULES = [
  { key: "dashboard", label: "Dashboard", group: "General", actions: ["view"] },
  { key: "members", label: "Members", group: "General", actions: ["view", "create", "edit", "delete", "export"] },
  { key: "documents", label: "Documents", group: "General", actions: ["view", "create", "edit", "delete"],
    note: "Shows documents shared with employees or all members. Admin-only documents stay hidden." },
  { key: "revenue", label: "Revenue", group: "Finance", actions: ["view", "create", "edit", "delete", "export"] },
  { key: "expenses", label: "Approval/Expenses", group: "Finance", actions: ["view", "create", "edit", "delete", "export", "approve"],
    note: "Approve = set an expense to Approved or Rejected." },
  { key: "approvals", label: "Approvals", group: "Finance", actions: ["view", "create", "edit", "delete", "export", "approve"],
    note: "Everyone sees their own requests and those waiting for them. Create = raise requests, Edit = see all requests, Delete = move any to Trash. Approvers are set in Workflow settings." },
  { key: "employees", label: "Employees", group: "Team", actions: ["view", "create", "edit", "delete", "export"] },
  { key: "review", label: "Department Review", group: "Team", actions: ["view", "create", "edit", "delete", "export", "approve"],
    note: "Without Approve, people see only the departments they belong to (set in Users & access). Approve = see every department and manage the department list." },
  { key: "bre26", label: "BRE 26", group: "Events", actions: ["view", "create", "edit", "delete", "export"] },
];
const MODULE_KEYS = new Set(PERMISSION_MODULES.map((m) => m.key));

// Starting permissions of the "Employee" role (dashboard, members, approvals, revenue,
// shared documents, BRE). Admins can change them on the Roles page.
const EMPLOYEE_DEFAULT = {
  dashboard: ["view"],
  members: ["view", "export"],
  documents: ["view"],
  revenue: ["view", "create", "edit", "export"],
  expenses: ["view", "create", "edit", "export"],
  approvals: ["view", "create"],
  review: ["view", "create", "edit"],
  bre26: ["view", "create", "edit", "export"],
};

export const DEFAULT_STAFF_PASSWORD = "RSA@123";

export const ACCESS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS roles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT,
    permissions TEXT NOT NULL DEFAULT '{}',
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
  )`,
  `CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used_at    TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )`,
  "CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id)",
];

// Extra columns on users (added to existing databases by schema-upgrade).
export const USER_COLUMNS = {
  phone: "TEXT",
  employee_code: "TEXT",
  photo_key: "TEXT",
  must_change_password: "INTEGER NOT NULL DEFAULT 0",
};

// Keeps only known sections and actions.
export function cleanPermissions(input) {
  const out = {};
  for (const mod of PERMISSION_MODULES) {
    const want = Array.isArray(input?.[mod.key]) ? input[mod.key] : [];
    const acts = mod.actions.filter((a) => want.includes(a));
    // Any other right on a section needs view.
    if (acts.length && !acts.includes("view")) acts.unshift("view");
    if (acts.length) out[mod.key] = acts;
  }
  return out;
}

const ALL = Object.fromEntries(PERMISSION_MODULES.map((m) => [m.key, [...m.actions]]));

export async function permissionsFor(db, user) {
  if (!user || user.role !== "staff") return mergePermissions(user, []);
  const { results } = await db
    .prepare("SELECT r.permissions FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?")
    .bind(user.id)
    .all();
  return mergePermissions(user, results);
}

// Combines the permissions of a user's roles (rows of { permissions: JSON }).
export function mergePermissions(user, results) {
  if (!user) return {};
  if (user.role === "admin") return ALL;
  if (user.role !== "staff") return {};
  const merged = {};
  for (const r of results) {
    let p = {};
    try { p = JSON.parse(r.permissions || "{}"); } catch {}
    for (const [k, acts] of Object.entries(cleanPermissions(p))) merged[k] = [...new Set([...(merged[k] || []), ...acts])];
  }
  return merged;
}

export const can = (user, module, action = "view") =>
  !!user && (user.role === "admin" || (MODULE_KEYS.has(module) && (user.perms?.[module] || []).includes(action)));

export async function seedRoles(db) {
  const done = await db.prepare("SELECT value FROM app_settings WHERE key = 'roles_seeded'").first();
  if (done) return;
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO roles (name, description, permissions) VALUES (?, ?, ?)")
      .bind("Employee", "RSA staff: dashboard, members, approvals, revenue, shared documents and BRE.", JSON.stringify(EMPLOYEE_DEFAULT)),
    db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('roles_seeded', '1')"),
  ]);
}

// Department Review was admin-only at first; give the Employee role their own department's
// review once (each employee sees only the departments they belong to).
export async function grantReviewToEmployees(db) {
  const done = await db.prepare("SELECT value FROM app_settings WHERE key = 'review_for_staff'").first();
  if (done) return;
  const role = await db.prepare("SELECT id, permissions FROM roles WHERE name = 'Employee'").first();
  const steps = [];
  if (role) {
    let p = {};
    try { p = JSON.parse(role.permissions || "{}"); } catch {}
    p.review = [...new Set([...(p.review || []), "view", "create", "edit"])];
    steps.push(db.prepare("UPDATE roles SET permissions = ?, updated_at = datetime('now') WHERE id = ?").bind(JSON.stringify(p), role.id));
  }
  steps.push(db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('review_for_staff', '1')"));
  await db.batch(steps);
}

// Creates the employee logins once, with the default password and the Employee role.
// A login that already exists (by email) is left as it is.
export async function seedStaff(db, staff, hashPassword) {
  const done = await db.prepare("SELECT value FROM app_settings WHERE key = 'staff_seeded'").first();
  if (done || !staff.length) return;
  const role = await db.prepare("SELECT id FROM roles WHERE name = 'Employee'").first();
  const hash = await hashPassword(DEFAULT_STAFF_PASSWORD);
  const steps = [];
  for (const s of staff) {
    const email = s.email.trim().toLowerCase();
    steps.push(db.prepare(`INSERT OR IGNORE INTO users (name, email, role, password_hash, must_change_password)
                           VALUES (?, ?, 'staff', ?, 1)`).bind(s.name, email, hash));
    if (role) {
      steps.push(db.prepare(`INSERT OR IGNORE INTO user_roles (user_id, role_id)
                             SELECT id, ? FROM users WHERE email = ? AND role = 'staff'`).bind(role.id, email));
    }
  }
  steps.push(db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('staff_seeded', '1')"));
  await db.batch(steps);
}

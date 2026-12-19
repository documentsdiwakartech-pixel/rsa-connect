// Brings an existing D1 database up to date on the first request after a deploy,
// so schema changes never need a manual step in the Cloudflare console.
// Every step is safe to repeat.
import { BRE_SCHEMA } from "./bre.js";
import { EXPENSE_FILES_SCHEMA } from "./expense-files.js";
import { REVIEW_SCHEMA, seedDepartments, syncDepartmentMembers } from "./review.js";
import { ACCESS_SCHEMA, USER_COLUMNS, seedRoles, seedStaff, grantReviewToEmployees } from "./access.js";
import { STAFF } from "./staff.js";
import { APPROVALS_SCHEMA, seedApprovals } from "./approvals.js";
import { hashPassword } from "./auth.js";

const DOCUMENT_COLUMNS = {
  parent_id: "INTEGER",
  is_folder: "INTEGER NOT NULL DEFAULT 0",
  file_name: "TEXT",
  mime_type: "TEXT",
  size_bytes: "INTEGER",
  r2_key: "TEXT",
  uploaded_by: "TEXT",
};

// Raise this whenever upgrade() gains a step. Databases already at this version skip the
// whole upgrade with one query, so a fresh server instance answers its first request quickly.
const SCHEMA_VERSION = "2026-12-19c";

let upgraded = null;

export function ensureSchema(db) {
  if (!upgraded) {
    upgraded = upgrade(db).catch((err) => {
      upgraded = null; // try again on the next request
      throw err;
    });
  }
  return upgraded;
}

async function upgrade(db) {
  const v = await db.prepare("SELECT value FROM app_settings WHERE key = 'schema_version'").first().catch(() => null);
  if (v?.value === SCHEMA_VERSION) return;
  await runUpgrade(db);
  await db.prepare(`INSERT INTO app_settings (key, value, updated_at) VALUES ('schema_version', ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).bind(SCHEMA_VERSION).run();
}

async function runUpgrade(db) {
  const { results } = await db.prepare("PRAGMA table_info(documents)").all();
  if (!results.length) return; // tables not created yet; the API reports that clearly
  const have = new Set(results.map((c) => c.name));
  const steps = Object.entries(DOCUMENT_COLUMNS)
    .filter(([name]) => !have.has(name))
    .map(([name, type]) => db.prepare(`ALTER TABLE documents ADD COLUMN ${name} ${type}`));
  steps.push(db.prepare("CREATE INDEX IF NOT EXISTS idx_documents_parent ON documents(parent_id)"));
  for (const sql of BRE_SCHEMA) steps.push(db.prepare(sql));
  steps.push(db.prepare("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT (datetime('now')))"));
  // Expenses: who checked and verified the bill.
  const exp = new Set((await db.prepare("PRAGMA table_info(expenses)").all()).results.map((c) => c.name));
  for (const col of ["checked_by", "verified_by"]) if (!exp.has(col)) steps.push(db.prepare(`ALTER TABLE expenses ADD COLUMN ${col} TEXT`));
  for (const sql of [...EXPENSE_FILES_SCHEMA, ...REVIEW_SCHEMA, ...ACCESS_SCHEMA, ...APPROVALS_SCHEMA]) steps.push(db.prepare(sql));
  // Users: profile details and "still on the default password".
  const userCols = new Set((await db.prepare("PRAGMA table_info(users)").all()).results.map((c) => c.name));
  for (const [col, type] of Object.entries(USER_COLUMNS)) if (!userCols.has(col)) steps.push(db.prepare(`ALTER TABLE users ADD COLUMN ${col} ${type}`));
  await db.batch(steps);
  await seedDepartments(db);
  await seedRoles(db);
  await seedStaff(db, STAFF, (p) => hashPassword(p));
  await seedApprovals(db);
  await grantReviewToEmployees(db);
  // Link employees to their departments once, from department heads and Employees roles.
  if (!(await db.prepare("SELECT value FROM app_settings WHERE key = 'dept_members_synced'").first())) {
    await syncDepartmentMembers(db);
    await db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('dept_members_synced', '1')").run();
  }
  // The document date used to be filled in automatically with the upload day. It is now the
  // release date chosen by the admin, so clear the automatic values once.
  const reset = await db.prepare("SELECT value FROM app_settings WHERE key = 'release_date_reset'").first();
  if (!reset) {
    await db.batch([
      db.prepare("UPDATE documents SET doc_date = NULL WHERE is_folder = 0 AND doc_date = date(created_at)"),
      db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('release_date_reset', '1')"),
    ]);
  }
}

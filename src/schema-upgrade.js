// Brings an existing D1 database up to date on the first request after a deploy,
// so schema changes never need a manual step in the Cloudflare console.
// Every step is safe to repeat.
import { BRE_SCHEMA } from "./bre.js";

const DOCUMENT_COLUMNS = {
  parent_id: "INTEGER",
  is_folder: "INTEGER NOT NULL DEFAULT 0",
  file_name: "TEXT",
  mime_type: "TEXT",
  size_bytes: "INTEGER",
  r2_key: "TEXT",
  uploaded_by: "TEXT",
};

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
  const { results } = await db.prepare("PRAGMA table_info(documents)").all();
  if (!results.length) return; // tables not created yet; the API reports that clearly
  const have = new Set(results.map((c) => c.name));
  const steps = Object.entries(DOCUMENT_COLUMNS)
    .filter(([name]) => !have.has(name))
    .map(([name, type]) => db.prepare(`ALTER TABLE documents ADD COLUMN ${name} ${type}`));
  steps.push(db.prepare("CREATE INDEX IF NOT EXISTS idx_documents_parent ON documents(parent_id)"));
  for (const sql of BRE_SCHEMA) steps.push(db.prepare(sql));
  steps.push(db.prepare("CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT DEFAULT (datetime('now')))"));
  await db.batch(steps);
}

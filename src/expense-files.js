// Bills and supporting documents attached to expenses. Bytes live in R2
// (binding FILES) under expense-files/; the list lives in D1 (expense_files). Admin only.
//
//   GET    /api/expense-files/:expenseId           list
//   POST   /api/expense-files/:expenseId?name=..   upload one file (raw bytes)
//   GET    /api/expense-files/:expenseId/:fileId   view (?download=1 to download)
//   DELETE /api/expense-files/:expenseId/:fileId   delete
import { MAX_BYTES, TYPES, extOf, cleanName, fileResponse } from "./documents.js";

export const EXPENSE_FILES_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS expense_files (id INTEGER PRIMARY KEY AUTOINCREMENT, expense_id INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE, file_name TEXT NOT NULL, mime_type TEXT, size_bytes INTEGER, r2_key TEXT NOT NULL, uploaded_by TEXT, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_expense_files_expense ON expense_files(expense_id)`,
];

export async function expenseFilesRoute({ request, env, user, expenseId, fileId, json, HttpError }) {
  const db = env.DB;
  const eid = Number(expenseId);
  if (!Number.isInteger(eid)) throw new HttpError(400, "Invalid id");
  const expense = await db.prepare("SELECT id FROM expenses WHERE id = ?").bind(eid).first();
  if (!expense) throw new HttpError(404, "Expense not found.");
  const method = request.method;

  if (!fileId) {
    if (method === "GET") {
      const { results } = await db.prepare("SELECT id, file_name, mime_type, size_bytes, uploaded_by, created_at FROM expense_files WHERE expense_id = ? ORDER BY id").bind(eid).all();
      return json(results);
    }
    if (method === "POST") {
      if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected yet. See the README: “Set up file storage”.");
      const name = cleanName(new URL(request.url).searchParams.get("name")) || "bill";
      const size = Number(request.headers.get("content-length") || 0);
      if (!size) throw new HttpError(400, "The file is empty.");
      if (size > MAX_BYTES) throw new HttpError(413, "Files can be up to 95 MB each.");
      const ext = extOf(name);
      const mime = TYPES[ext] || "application/octet-stream";
      const key = `expense-files/${eid}/${crypto.randomUUID()}${ext ? "." + ext : ""}`;
      await env.FILES.put(key, request.body, { httpMetadata: { contentType: mime } });
      try {
        const row = await db.prepare(`INSERT INTO expense_files (expense_id, file_name, mime_type, size_bytes, r2_key, uploaded_by)
          VALUES (?, ?, ?, ?, ?, ?) RETURNING id, file_name, mime_type, size_bytes, uploaded_by, created_at`)
          .bind(eid, name, mime, size, key, user.name || user.email).first();
        return json(row, 201);
      } catch (err) {
        await env.FILES.delete(key);
        throw err;
      }
    }
    throw new HttpError(405, "Method not allowed");
  }

  const fid = Number(fileId);
  if (!Number.isInteger(fid)) throw new HttpError(400, "Invalid id");
  const file = await db.prepare("SELECT * FROM expense_files WHERE id = ? AND expense_id = ?").bind(fid, eid).first();
  if (!file) throw new HttpError(404, "File not found.");
  if (method === "GET") {
    if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected.");
    const obj = await env.FILES.get(file.r2_key);
    if (!obj) throw new HttpError(404, "The file is missing from storage.");
    return fileResponse(obj, file.file_name, file.file_name, new URL(request.url));
  }
  if (method === "DELETE") {
    await db.prepare("DELETE FROM expense_files WHERE id = ?").bind(fid).run();
    if (env.FILES) await env.FILES.delete(file.r2_key).catch(() => {});
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

// Removes an expense's files from R2 and D1 before the expense itself is deleted.
export async function deleteExpenseFiles(env, expenseId) {
  const { results } = await env.DB.prepare("SELECT r2_key FROM expense_files WHERE expense_id = ?").bind(expenseId).all();
  if (results.length && env.FILES) await env.FILES.delete(results.map((r) => r.r2_key)).catch(() => {});
  await env.DB.prepare("DELETE FROM expense_files WHERE expense_id = ?").bind(expenseId).run();
}

// BRE 26 event tables: stalls, panel speakers, agenda (panel + activity halls),
// coordination team and lamp lighting guests. All admin only.
// Photos (speakers and guests) are stored in the R2 bucket under bre-photos/.

export const BRE_TABLES = ["bre_stalls", "bre_speakers", "bre_sessions", "bre_team", "bre_guests"];
export const PHOTO_TABLES = new Set(["bre_speakers", "bre_guests"]);
const MAX_PHOTO = 5 * 1024 * 1024;
const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

export const BRE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS bre_stalls (id INTEGER PRIMARY KEY AUTOINCREMENT, stall_no TEXT NOT NULL, size TEXT, zone TEXT, status TEXT DEFAULT 'Vacant', booked_by TEXT, member_id INTEGER REFERENCES members(id) ON DELETE SET NULL, contact_person TEXT, phone TEXT, amount REAL DEFAULT 0, payment_status TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_bre_stalls_no ON bre_stalls(stall_no COLLATE NOCASE)`,
  `CREATE TABLE IF NOT EXISTS bre_speakers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, designation TEXT, organisation TEXT, panel TEXT, day TEXT, status TEXT DEFAULT 'Invited', phone TEXT, email TEXT, photo_key TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS bre_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, venue TEXT NOT NULL, day TEXT NOT NULL, start_time TEXT, end_time TEXT, title TEXT NOT NULL, moderator TEXT, speakers TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_bre_sessions_venue ON bre_sessions(venue, day)`,
  `CREATE TABLE IF NOT EXISTS bre_team (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, responsibility TEXT, area TEXT, phone TEXT, email TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS bre_guests (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, designation TEXT, organisation TEXT, status TEXT DEFAULT 'Invited', sort_order INTEGER DEFAULT 0, phone TEXT, photo_key TEXT, notes TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
];

// POST /api/bre_stalls/bulk {prefix, from, to, size, zone}: adds stalls A1..A40 (skips existing numbers).
export async function bulkStalls(request, env, json, HttpError) {
  let b;
  try { b = await request.json(); } catch { throw new HttpError(400, "Invalid JSON body."); }
  const prefix = String(b.prefix || "").trim().slice(0, 10);
  const from = Number(b.from), to = Number(b.to);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) throw new HttpError(400, "Enter a valid number range (from ≤ to).");
  if (to - from + 1 > 500) throw new HttpError(400, "Add at most 500 stalls at a time.");
  const size = String(b.size || "").trim() || null;
  const zone = String(b.zone || "").trim() || null;
  const stmts = [];
  for (let n = from; n <= to; n++) {
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO bre_stalls (stall_no, size, zone, status) VALUES (?, ?, ?, 'Vacant')").bind(prefix + n, size, zone));
  }
  const res = await env.DB.batch(stmts);
  const added = res.reduce((s, r) => s + (r.meta?.changes || 0), 0);
  return json({ added, skipped: stmts.length - added });
}

// /api/bre-photo/:table/:id  GET (image) | PUT (raw image bytes, ?type=image/png) | DELETE
export async function photoRoute({ request, env, table, id, json, HttpError }) {
  if (!PHOTO_TABLES.has(table)) throw new HttpError(404, "Not found");
  const rowId = Number(id);
  if (!Number.isInteger(rowId)) throw new HttpError(400, "Invalid id");
  const row = await env.DB.prepare(`SELECT id, photo_key FROM ${table} WHERE id = ?`).bind(rowId).first();
  if (!row) throw new HttpError(404, "Record not found.");
  if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected yet. See the README: “Set up file storage”.");
  const method = request.method;

  if (method === "GET") {
    if (!row.photo_key) throw new HttpError(404, "No photo.");
    const obj = await env.FILES.get(row.photo_key);
    if (!obj) throw new HttpError(404, "No photo.");
    const type = obj.httpMetadata?.contentType;
    return new Response(obj.body, {
      headers: {
        "content-type": PHOTO_TYPES[type] ? type : "application/octet-stream",
        "x-content-type-options": "nosniff",
        "cache-control": "private, max-age=86400",
        "content-security-policy": "default-src 'none'",
      },
    });
  }

  if (method === "PUT") {
    const type = new URL(request.url).searchParams.get("type") || "";
    if (!PHOTO_TYPES[type]) throw new HttpError(400, "Use a JPG, PNG, WEBP or GIF photo.");
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength) throw new HttpError(400, "The photo is empty.");
    if (bytes.byteLength > MAX_PHOTO) throw new HttpError(413, "Photos can be up to 5 MB.");
    if (!looksLike(new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)), type)) throw new HttpError(400, "That file isn't a valid image.");
    const key = `bre-photos/${table}/${rowId}-${crypto.randomUUID()}.${PHOTO_TYPES[type]}`;
    await env.FILES.put(key, bytes, { httpMetadata: { contentType: type } });
    await env.DB.prepare(`UPDATE ${table} SET photo_key = ?, updated_at = datetime('now') WHERE id = ?`).bind(key, rowId).run();
    if (row.photo_key) await env.FILES.delete(row.photo_key).catch(() => {});
    return json({ ok: true, photo_key: key });
  }

  if (method === "DELETE") {
    if (row.photo_key) {
      await env.DB.prepare(`UPDATE ${table} SET photo_key = NULL, updated_at = datetime('now') WHERE id = ?`).bind(rowId).run();
      await env.FILES.delete(row.photo_key).catch(() => {});
    }
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

// Removes a row's photo from R2 when the row itself is deleted.
export async function deletePhotoOf(env, table, rowId) {
  if (!PHOTO_TABLES.has(table) || !env.FILES) return;
  const row = await env.DB.prepare(`SELECT photo_key FROM ${table} WHERE id = ?`).bind(rowId).first();
  if (row?.photo_key) await env.FILES.delete(row.photo_key).catch(() => {});
}

function looksLike(b, type) {
  const at = (...xs) => xs.every((x, i) => b[i] === x);
  if (type === "image/jpeg") return at(0xff, 0xd8, 0xff);
  if (type === "image/png") return at(0x89, 0x50, 0x4e, 0x47);
  if (type === "image/gif") return at(0x47, 0x49, 0x46);
  if (type === "image/webp") return at(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return false;
}

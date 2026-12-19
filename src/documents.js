// Documents: folders and uploaded files. File contents live in Cloudflare R2
// (binding FILES); names, folders and visibility live in D1 (table documents).
//
//   GET    /api/documents                 list (only what is shared with this login)
//   POST   /api/documents                 create a folder            (create right)  JSON
//   POST   /api/documents/upload          upload one file            (create right)  raw bytes
//   GET    /api/documents/:id/file        view (?download=1 to download)
//   PUT    /api/documents/:id             rename / edit / move       (edit right)    JSON
//   DELETE /api/documents/:id             delete file or folder tree (delete right)
//
// Who can see a document (visibility): "Admin only" (Super Admin), "Employees" (RSA staff
// and the Super Admin) or "All members" (everyone who signs in).

export const MAX_BYTES = 95 * 1024 * 1024; // Workers accept request bodies up to 100 MB
const SHARED = "All members";
const STAFF = "Employees";
const VISIBILITY = ["Admin only", STAFF, SHARED];
const SEES = { admin: null, staff: new Set([STAFF, SHARED]), member: new Set([SHARED]) };

// Only these types are shown inside the browser; everything else downloads.
export const TYPES = {
  pdf: "application/pdf",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp",
  txt: "text/plain; charset=utf-8", csv: "text/plain; charset=utf-8",
  mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  zip: "application/zip",
};
export const INLINE = new Set(["pdf", "png", "jpg", "jpeg", "gif", "webp", "bmp", "txt", "csv", "mp4", "webm", "mp3", "wav", "m4a"]);

export const extOf = (name) => (String(name || "").match(/\.([a-z0-9]{1,8})$/i) || [])[1]?.toLowerCase() || "";
export const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f\\/]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);

const FIELDS = "id, title, category, visibility, member_id, doc_date, notes, parent_id, is_folder, file_name, mime_type, size_bytes, url, uploaded_by, created_at, updated_at";

export async function documentsRoute({ request, env, user, id, action, json, HttpError, level, can }) {
  const db = env.DB;
  const method = request.method;
  const admin = level === "admin";
  const allow = (act) => {
    if (level === "member" || !can(act)) throw new HttpError(403, "You don't have permission to change documents. Ask the Super Admin.");
  };
  // Staff can't hide a document from themselves: "Admin only" becomes "Employees".
  const visibilityFor = (v, fallback) => {
    const want = VISIBILITY.includes(v) ? v : fallback || (admin ? "Admin only" : STAFF);
    return !admin && want === "Admin only" ? STAFF : want;
  };
  const visibleIds = async () => new Set((await listVisible(db, level)).map((d) => d.id));
  const parentFor = async (pid) => {
    const parent = await parentFolder(db, pid, HttpError);
    if (parent && !admin && !(await visibleIds()).has(parent.id)) throw new HttpError(400, "That folder doesn't exist any more.");
    return parent;
  };

  if (id === "upload") {
    if (method !== "POST") throw new HttpError(405, "Method not allowed");
    allow("create");
    return json(await upload(request, env, user, HttpError, parentFor, visibilityFor), 201);
  }

  if (!id) {
    if (method === "GET") return json(await listVisible(db, level));
    if (method === "POST") {
      allow("create");
      const b = await request.json().catch(() => ({}));
      const title = cleanName(b.title);
      if (!title) throw new HttpError(400, "Enter a folder name.");
      const parent = await parentFor(b.parent_id);
      const row = await db
        .prepare(`INSERT INTO documents (title, is_folder, parent_id, visibility, category, uploaded_by)
                  VALUES (?, 1, ?, ?, ?, ?) RETURNING ${FIELDS}`)
        .bind(title, parent?.id ?? null, visibilityFor(b.visibility, parent?.visibility), b.category || null, user.name || user.email)
        .first();
      return json(row, 201);
    }
    throw new HttpError(405, "Method not allowed");
  }

  const docId = Number(id);
  if (!Number.isInteger(docId)) throw new HttpError(400, "Invalid id");

  if (action === "file" && method === "GET") return serveFile(db, env, docId, level, new URL(request.url), HttpError);
  if (action) throw new HttpError(404, "Not found");
  if (method !== "GET" && !admin && !(await visibleIds()).has(docId)) throw new HttpError(404, "Document not found.");

  if (method === "GET") {
    const visible = await listVisible(db, level);
    const row = visible.find((d) => d.id === docId);
    if (!row) throw new HttpError(404, "Document not found.");
    return json(row);
  }

  if (method === "PUT" || method === "PATCH") {
    allow("edit");
    const current = await db.prepare("SELECT * FROM documents WHERE id = ?").bind(docId).first();
    if (!current) throw new HttpError(404, "Document not found.");
    const b = await request.json().catch(() => ({}));
    const data = {};
    if ("title" in b) {
      data.title = cleanName(b.title);
      if (!data.title) throw new HttpError(400, "The name can't be empty.");
    }
    for (const k of ["category", "doc_date", "notes"]) if (k in b) data[k] = b[k] === "" ? null : b[k];
    if ("member_id" in b) data.member_id = b.member_id ? Number(b.member_id) : null;
    if ("visibility" in b) data.visibility = visibilityFor(b.visibility, current.visibility);
    if ("parent_id" in b) {
      const parent = await parentFor(b.parent_id);
      if (parent && (await descendantIds(db, docId)).includes(parent.id)) throw new HttpError(400, "A folder can't be moved into itself.");
      data.parent_id = parent?.id ?? null;
    }
    const cols = Object.keys(data);
    if (!cols.length) throw new HttpError(400, "Nothing to save.");
    const row = await db
      .prepare(`UPDATE documents SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ? RETURNING ${FIELDS}`)
      .bind(...Object.values(data), docId)
      .first();
    // Sharing or unsharing a folder applies to everything inside it.
    if (current.is_folder && "visibility" in data) {
      const ids = (await descendantIds(db, docId)).filter((x) => x !== docId);
      for (let i = 0; i < ids.length; i += 90) {
        const part = ids.slice(i, i + 90);
        await db.prepare(`UPDATE documents SET visibility = ? WHERE id IN (${part.map(() => "?").join(",")})`).bind(data.visibility, ...part).run();
      }
    }
    return json(row);
  }

  if (method === "DELETE") {
    allow("delete");
    const ids = await descendantIds(db, docId);
    if (!ids.length) throw new HttpError(404, "Document not found.");
    if (!admin) {
      const seen = await visibleIds();
      if (ids.some((x) => !seen.has(x))) throw new HttpError(403, "This folder has documents only the Super Admin can see, so only the Super Admin can delete it.");
    }
    const keys = [];
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      const { results } = await db.prepare(`SELECT r2_key FROM documents WHERE r2_key IS NOT NULL AND id IN (${part.map(() => "?").join(",")})`).bind(...part).all();
      keys.push(...results.map((r) => r.r2_key));
    }
    if (keys.length && env.FILES) {
      for (let i = 0; i < keys.length; i += 1000) await env.FILES.delete(keys.slice(i, i + 1000));
    }
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      await db.prepare(`DELETE FROM documents WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).run();
    }
    return json({ ok: true, deleted: ids.length });
  }

  throw new HttpError(405, "Method not allowed");
}

async function upload(request, env, user, HttpError, parentFor, visibilityFor) {
  if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected yet. See the README: “Set up file storage”.");
  const url = new URL(request.url);
  const fileName = cleanName(url.searchParams.get("name")) || "file";
  // Optional display name chosen before upload; the original name keeps the file type.
  const title = cleanName(url.searchParams.get("title")) || fileName;
  const released = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("doc_date") || "") ? url.searchParams.get("doc_date") : null;
  const size = Number(request.headers.get("content-length") || 0);
  if (!size) throw new HttpError(400, "The file is empty.");
  if (size > MAX_BYTES) throw new HttpError(413, "Files can be up to 95 MB each.");

  const db = env.DB;
  const parent = await parentFor(url.searchParams.get("parent_id"));
  const ext = extOf(fileName);
  const mime = TYPES[ext] || "application/octet-stream";
  const visibility = visibilityFor(url.searchParams.get("visibility"), parent?.visibility);
  const key = `documents/${crypto.randomUUID()}${ext ? "." + ext : ""}`;

  await env.FILES.put(key, request.body, { httpMetadata: { contentType: mime } });
  try {
    return await db
      .prepare(`INSERT INTO documents (title, file_name, mime_type, size_bytes, r2_key, parent_id, visibility, category, doc_date, uploaded_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${FIELDS}`)
      .bind(title, fileName, mime, size, key, parent?.id ?? null, visibility, url.searchParams.get("category") || null, released, user.name || user.email)
      .first();
  } catch (err) {
    await env.FILES.delete(key);
    throw err;
  }
}

async function serveFile(db, env, id, level, url, HttpError) {
  const visible = await listVisible(db, level);
  const doc = visible.find((d) => d.id === id && !d.is_folder);
  if (!doc) throw new HttpError(404, "File not found.");
  const row = await db.prepare("SELECT r2_key FROM documents WHERE id = ?").bind(id).first();
  if (!row?.r2_key) throw new HttpError(404, "This document has no uploaded file.");
  if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected.");
  const obj = await env.FILES.get(row.r2_key);
  if (!obj) throw new HttpError(404, "The file is missing from storage.");

  return fileResponse(obj, doc.title, doc.file_name, url);
}

// Streams an R2 object safely: only known-safe types open in the browser,
// everything else downloads. Download name = title + the original extension.
export function fileResponse(obj, title, fileName, url) {
  const ext = extOf(fileName);
  let name = title || fileName || "file";
  if (ext && extOf(name) !== ext) name += "." + ext;
  const inline = !url.searchParams.get("download") && INLINE.has(ext);
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(obj.body, {
    headers: {
      "content-type": TYPES[ext] || "application/octet-stream",
      "content-length": String(obj.size),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "x-content-type-options": "nosniff",
      "cache-control": "private, no-store",
    },
  });
}

async function parentFolder(db, parentId, HttpError) {
  if (parentId === undefined || parentId === null || parentId === "" || parentId === "null") return null;
  const row = await db.prepare("SELECT id, visibility FROM documents WHERE id = ? AND is_folder = 1").bind(Number(parentId)).first();
  if (!row) throw new HttpError(400, "That folder doesn't exist any more.");
  return row;
}

async function descendantIds(db, rootId) {
  const { results } = await db
    .prepare(`WITH RECURSIVE tree(id) AS (SELECT id FROM documents WHERE id = ?
              UNION ALL SELECT d.id FROM documents d JOIN tree t ON d.parent_id = t.id) SELECT id FROM tree`)
    .bind(rootId)
    .all();
  return results.map((r) => r.id);
}

// level: "admin" sees everything; "staff" and "member" see an item only if it, and every
// folder above it, is shared with them.
export const VISIBLE_SQL = `SELECT ${FIELDS} FROM documents ORDER BY is_folder DESC, title COLLATE NOCASE`;

export async function listVisible(db, level) {
  return filterVisible((await db.prepare(VISIBLE_SQL).all()).results, level);
}

// Documents a login of this level may see: its own visibility and every parent folder's.
export function filterVisible(results, level) {
  const sees = level in SEES ? SEES[level] : SEES.member;
  if (!sees) return results;
  const byId = new Map(results.map((d) => [d.id, d]));
  const ok = new Map();
  const visible = (d, depth = 0) => {
    if (ok.has(d.id)) return ok.get(d.id);
    let v = sees.has(d.visibility);
    if (v && d.parent_id) {
      const p = byId.get(d.parent_id);
      v = !!p && depth < 50 && visible(p, depth + 1);
    }
    ok.set(d.id, v);
    return v;
  };
  return results.filter((d) => visible(d));
}

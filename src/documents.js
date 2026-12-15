// Documents: folders and uploaded files. File contents live in the RSA Google Drive
// (src/drive.js); names, folders and sharing live in D1 (table documents).
//
//   GET    /api/documents                 list (members: only what is shared with them)
//   POST   /api/documents                 create a folder            (admin)  JSON
//   POST   /api/documents/upload          upload one file            (admin)  raw bytes
//   GET    /api/documents/:id/file        view (?download=1 to download)
//   PUT    /api/documents/:id             rename / edit / move       (admin)  JSON
//   DELETE /api/documents/:id             delete file or folder tree (admin)
//   GET    /api/drive/status | /connect | /callback,  POST /api/drive/disconnect   (admin)
import * as drive from "./drive.js";

const MAX_BYTES = 95 * 1024 * 1024; // Workers accept request bodies up to 100 MB
const SHARED = "All members";

// Only these types are shown inside the browser; everything else downloads.
const TYPES = {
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
const INLINE = new Set(["pdf", "png", "jpg", "jpeg", "gif", "webp", "bmp", "txt", "csv", "mp4", "webm", "mp3", "wav", "m4a"]);

const extOf = (name) => (String(name || "").match(/\.([a-z0-9]{1,8})$/i) || [])[1]?.toLowerCase() || "";
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f\\/]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);

const FIELDS = "id, title, category, visibility, member_id, doc_date, notes, parent_id, is_folder, file_name, mime_type, size_bytes, url, uploaded_by, drive_file_id, created_at, updated_at";

export async function documentsRoute({ request, env, user, id, action, json, HttpError }) {
  const db = env.DB;
  const method = request.method;
  const admin = user.role === "admin";
  const requireAdmin = () => { if (!admin) throw new HttpError(403, "Only RSA admins can change documents."); };

  if (id === "upload") {
    if (method !== "POST") throw new HttpError(405, "Method not allowed");
    requireAdmin();
    return json(await upload(request, env, user, HttpError), 201);
  }

  if (!id) {
    if (method === "GET") return json(await listVisible(db, admin));
    if (method === "POST") {
      requireAdmin();
      const b = await request.json().catch(() => ({}));
      const title = cleanName(b.title);
      if (!title) throw new HttpError(400, "Enter a folder name.");
      const parent = await parentFolder(db, b.parent_id, HttpError);
      const row = await db
        .prepare(`INSERT INTO documents (title, is_folder, parent_id, visibility, category, uploaded_by)
                  VALUES (?, 1, ?, ?, ?, ?) RETURNING ${FIELDS}`)
        .bind(title, parent?.id ?? null, b.visibility || parent?.visibility || "Admin only", b.category || null, user.name || user.email)
        .first();
      // Mirror the folder in Drive right away when connected (otherwise it is created on first upload).
      try { row.drive_file_id = await drive.ensureFolder(env, db, row.id); } catch { /* not connected yet */ }
      return json(row, 201);
    }
    throw new HttpError(405, "Method not allowed");
  }

  const docId = Number(id);
  if (!Number.isInteger(docId)) throw new HttpError(400, "Invalid id");

  if (action === "file" && method === "GET") return serveFile(db, env, docId, admin, new URL(request.url), HttpError);
  if (action) throw new HttpError(404, "Not found");

  if (method === "GET") {
    const visible = await listVisible(db, admin);
    const row = visible.find((d) => d.id === docId);
    if (!row) throw new HttpError(404, "Document not found.");
    return json(row);
  }

  if (method === "PUT" || method === "PATCH") {
    requireAdmin();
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
    if ("visibility" in b) data.visibility = b.visibility === SHARED ? SHARED : "Admin only";
    if ("parent_id" in b) {
      const parent = await parentFolder(db, b.parent_id, HttpError);
      if (parent && (await descendantIds(db, docId)).includes(parent.id)) throw new HttpError(400, "A folder can't be moved into itself.");
      data.parent_id = parent?.id ?? null;
    }
    const cols = Object.keys(data);
    if (!cols.length) throw new HttpError(400, "Nothing to save.");
    // Keep Google Drive in step first, so a Drive error leaves the app unchanged.
    if (current.drive_file_id) {
      if (data.title && data.title !== current.title) await drive.rename(env, db, current.drive_file_id, driveName(data.title, current.file_name));
      if ("parent_id" in data && (data.parent_id ?? null) !== (current.parent_id ?? null)) await drive.move(env, db, current.drive_file_id, data.parent_id);
    }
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
    requireAdmin();
    const ids = await descendantIds(db, docId);
    if (!ids.length) throw new HttpError(404, "Document not found.");
    // Move to the Drive trash (recoverable for 30 days). Trashing a folder takes everything in it;
    // items whose Drive folder was never created are trashed one by one.
    const top = await db.prepare("SELECT drive_file_id FROM documents WHERE id = ?").bind(docId).first();
    if (top?.drive_file_id) await drive.trash(env, db, top.drive_file_id);
    else {
      for (let i = 0; i < ids.length; i += 90) {
        const part = ids.slice(i, i + 90);
        const { results } = await db.prepare(`SELECT drive_file_id FROM documents WHERE is_folder = 0 AND drive_file_id IS NOT NULL AND id IN (${part.map(() => "?").join(",")})`).bind(...part).all();
        for (const r of results) await drive.trash(env, db, r.drive_file_id);
      }
    }
    for (let i = 0; i < ids.length; i += 90) {
      const part = ids.slice(i, i + 90);
      await db.prepare(`DELETE FROM documents WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).run();
    }
    return json({ ok: true, deleted: ids.length });
  }

  throw new HttpError(405, "Method not allowed");
}

async function upload(request, env, user, HttpError) {
  const url = new URL(request.url);
  const fileName = cleanName(url.searchParams.get("name")) || "file";
  const size = Number(request.headers.get("content-length") || 0);
  if (!size) throw new HttpError(400, "The file is empty.");
  if (size > MAX_BYTES) throw new HttpError(413, "Files can be up to 95 MB each.");

  const db = env.DB;
  const parent = await parentFolder(db, url.searchParams.get("parent_id"), HttpError);
  const ext = extOf(fileName);
  const mime = TYPES[ext] || "application/octet-stream";
  const visibility = url.searchParams.get("visibility") === SHARED ? SHARED : parent?.visibility || "Admin only";

  const fileId = await drive.uploadFile(env, db, { name: fileName, mime, size, body: request.body, parentDocId: parent?.id ?? null });
  try {
    return await db
      .prepare(`INSERT INTO documents (title, file_name, mime_type, size_bytes, drive_file_id, parent_id, visibility, category, doc_date, uploaded_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, date('now'), ?) RETURNING ${FIELDS}`)
      .bind(fileName, fileName, mime, size, fileId, parent?.id ?? null, visibility, url.searchParams.get("category") || null, user.name || user.email)
      .first();
  } catch (err) {
    await drive.trash(env, db, fileId).catch(() => {});
    throw err;
  }
}

// Name used in Drive: the app title, keeping the original file extension.
function driveName(title, fileName) {
  const ext = extOf(fileName);
  return ext && extOf(title) !== ext ? `${title}.${ext}` : title;
}

async function serveFile(db, env, id, admin, url, HttpError) {
  const visible = await visibleRows(db, admin);
  const doc = visible.find((d) => d.id === id && !d.is_folder);
  if (!doc) throw new HttpError(404, "File not found.");
  if (!doc.drive_file_id) throw new HttpError(404, "This document has no uploaded file.");
  const obj = await drive.download(env, db, doc.drive_file_id);

  // Download name: the (possibly renamed) title, keeping the original extension.
  const ext = extOf(doc.file_name);
  let name = doc.title || doc.file_name || "file";
  if (ext && extOf(name) !== ext) name += "." + ext;
  const inline = !url.searchParams.get("download") && INLINE.has(ext);
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  const length = obj.headers.get("content-length");
  return new Response(obj.body, {
    headers: {
      "content-type": TYPES[ext] || "application/octet-stream",
      ...(length ? { "content-length": length } : {}),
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

// Members see an item only if it, and every folder above it, is shared with all members.
// What a user may see; for members the Drive file id is removed (they open files through the app).
export async function listVisible(db, admin) {
  const rows = await visibleRows(db, admin);
  return admin ? rows : rows.map(({ drive_file_id, ...d }) => d);
}

async function visibleRows(db, admin) {
  const { results } = await db.prepare(`SELECT ${FIELDS} FROM documents ORDER BY is_folder DESC, title COLLATE NOCASE`).all();
  if (admin) return results;
  const byId = new Map(results.map((d) => [d.id, d]));
  const ok = new Map();
  const visible = (d, depth = 0) => {
    if (ok.has(d.id)) return ok.get(d.id);
    let v = d.visibility === SHARED;
    if (v && d.parent_id) {
      const p = byId.get(d.parent_id);
      v = !!p && depth < 50 && visible(p, depth + 1);
    }
    ok.set(d.id, v);
    return v;
  };
  return results.filter((d) => visible(d));
}

/* ------------------------------------------------------------ Drive connection */

export async function driveRoute({ request, env, user, action, json, HttpError }) {
  if (user.role !== "admin") throw new HttpError(403, "Only RSA admins can manage Google Drive.");
  const db = env.DB;
  const url = new URL(request.url);
  const redirectUri = `${url.origin}/api/drive/callback`;
  const back = (q) => Response.redirect(`${url.origin}/#/documents?${q}`, 302);

  if (action === "status" && request.method === "GET") return json({ ...(await drive.status(env, db)), redirectUri });

  if (action === "connect" && request.method === "GET") {
    if (!drive.driveConfigured(env)) return back("drive=not-configured");
    const state = crypto.randomUUID();
    const res = Response.redirect(drive.authUrl(env, redirectUri, state), 302);
    const headers = new Headers(res.headers);
    headers.append("set-cookie", `rsa_drive_state=${state}; Path=/api/drive; HttpOnly; SameSite=Lax; Max-Age=600${url.protocol === "https:" ? "; Secure" : ""}`);
    return new Response(null, { status: 302, headers });
  }

  if (action === "callback" && request.method === "GET") {
    const cookie = (request.headers.get("cookie") || "").match(/(?:^|;\s*)rsa_drive_state=([^;]+)/);
    const state = url.searchParams.get("state");
    if (url.searchParams.get("error")) return back("drive=cancelled");
    if (!cookie || !state || cookie[1] !== state) return back("drive=failed");
    try {
      await drive.completeConnect(env, db, url.searchParams.get("code"), redirectUri);
    } catch (e) {
      return back("drive=failed&reason=" + encodeURIComponent(e.message));
    }
    const res = back("drive=connected");
    const headers = new Headers(res.headers);
    headers.append("set-cookie", "rsa_drive_state=; Path=/api/drive; Max-Age=0");
    return new Response(null, { status: 302, headers });
  }

  if (action === "disconnect" && request.method === "POST") {
    await drive.disconnect(env, db);
    return json({ ok: true });
  }
  throw new HttpError(404, "Not found");
}

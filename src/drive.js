// Google Drive storage for documents.
//
// An RSA admin connects the association's Google account once (OAuth, scope
// drive.file: the app can only see files and folders it created itself).
// The refresh token is stored in D1, encrypted with a key derived from
// GOOGLE_CLIENT_SECRET. Files go into a "RSA Connect Documents" folder in that
// account's Drive, mirroring the app's folders.
//
// Worker secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const ROOT_FOLDER_NAME = "RSA Connect Documents";
const FOLDER_MIME = "application/vnd.google-apps.folder";

// Endpoints can be overridden (only for automated tests against a mock server).
const urls = (env) => ({
  auth: env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  token: env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
  revoke: env.GOOGLE_REVOKE_URL || "https://oauth2.googleapis.com/revoke",
  api: env.DRIVE_API_BASE || "https://www.googleapis.com/drive/v3",
  upload: env.DRIVE_UPLOAD_BASE || "https://www.googleapis.com/upload/drive/v3",
});

export class DriveError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export const driveConfigured = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/* ------------------------------------------------------------ settings */

async function getSetting(db, key) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row ? row.value : null;
}
async function setSetting(db, key, value) {
  if (value === null || value === undefined) return db.prepare("DELETE FROM settings WHERE key = ?").bind(key).run();
  return db
    .prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
              ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .bind(key, value)
    .run();
}

/* ------------------------------------------------------------ encryption */

const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function aesKey(env) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode("rsa-drive-token:" + env.GOOGLE_CLIENT_SECRET));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function seal(env, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), enc.encode(text));
  return `${b64(iv)}.${b64(ct)}`;
}
async function open(env, sealed) {
  const [iv, ct] = String(sealed).split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await aesKey(env), unb64(ct));
  return new TextDecoder().decode(pt);
}

/* ------------------------------------------------------------ OAuth */

export function authUrl(env, redirectUri, state) {
  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${urls(env).auth}?${q}`;
}

export async function completeConnect(env, db, code, redirectUri) {
  const res = await fetch(urls(env).token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri, grant_type: "authorization_code",
    }),
  });
  const tok = await res.json().catch(() => ({}));
  if (!res.ok || !tok.refresh_token) {
    throw new DriveError(tok.error_description || tok.error || "Google didn't return a refresh token. Try connecting again.", 400);
  }
  const sealed = await seal(env, tok.refresh_token);
  await setSetting(db, "drive_refresh_token", sealed);
  cachedToken = { sealed, value: tok.access_token, expires: Date.now() + (tok.expires_in - 120) * 1000 };

  const about = await api(env, db, "GET", "/about?fields=user(emailAddress,displayName)");
  await setSetting(db, "drive_account", about.user?.emailAddress || "");
  // Re-use the app's root folder if it still exists; otherwise create it.
  let rootId = await getSetting(db, "drive_root_folder");
  if (rootId) {
    const f = await api(env, db, "GET", `/files/${rootId}?fields=id,trashed`).catch(() => null);
    if (!f || f.trashed) rootId = null;
  }
  if (!rootId) {
    rootId = (await api(env, db, "POST", "/files?fields=id", { name: ROOT_FOLDER_NAME, mimeType: FOLDER_MIME })).id;
    await setSetting(db, "drive_root_folder", rootId);
    // Folders created under an earlier root are gone; recreate them on demand.
    await db.prepare("UPDATE documents SET drive_file_id = NULL WHERE is_folder = 1").run();
  }
  return about.user?.emailAddress || "";
}

export async function disconnect(env, db) {
  const sealed = await getSetting(db, "drive_refresh_token");
  if (sealed) {
    try {
      const token = await open(env, sealed);
      await fetch(urls(env).revoke, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) });
    } catch { /* already revoked or secret changed */ }
  }
  cachedToken = null;
  await setSetting(db, "drive_refresh_token", null);
  await setSetting(db, "drive_account", null);
}

export async function status(env, db) {
  const [token, account, root] = await Promise.all([
    getSetting(db, "drive_refresh_token"), getSetting(db, "drive_account"), getSetting(db, "drive_root_folder"),
  ]);
  return {
    configured: driveConfigured(env),
    connected: driveConfigured(env) && !!token,
    account: token ? account : null,
    folderUrl: token && root ? `https://drive.google.com/drive/folders/${root}` : null,
  };
}

let cachedToken = null;
async function accessToken(env, db) {
  if (!driveConfigured(env)) throw new DriveError("Google Drive isn't set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (see README).", 503);
  // Read the stored token each time so a disconnect takes effect in every Worker instance at once.
  const sealed = await getSetting(db, "drive_refresh_token");
  if (!sealed) throw new DriveError("Google Drive isn't connected. An admin can connect it on the Documents page.", 503);
  if (cachedToken && cachedToken.sealed === sealed && cachedToken.expires > Date.now()) return cachedToken.value;
  let refresh;
  try { refresh = await open(env, sealed); } catch {
    throw new DriveError("Google Drive needs to be reconnected (the client secret changed).", 503);
  }
  const res = await fetch(urls(env).token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refresh, grant_type: "refresh_token" }),
  });
  const tok = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (tok.error === "invalid_grant") {
      await setSetting(db, "drive_refresh_token", null);
      throw new DriveError("Google Drive access was removed or expired. An admin needs to reconnect it on the Documents page.", 503);
    }
    throw new DriveError("Couldn't reach Google Drive. Try again in a minute.");
  }
  cachedToken = { sealed, value: tok.access_token, expires: Date.now() + (tok.expires_in - 120) * 1000 };
  return cachedToken.value;
}

async function api(env, db, method, path, body) {
  const res = await fetch(urls(env).api + path, {
    method,
    headers: { authorization: `Bearer ${await accessToken(env, db)}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 404) throw new DriveError("The file is no longer in Google Drive.", 404);
    throw new DriveError(data.error?.message || `Google Drive error (${res.status})`);
  }
  return data;
}

/* ------------------------------------------------------------ files */

async function rootFolder(env, db) {
  const id = await getSetting(db, "drive_root_folder");
  if (!id) throw new DriveError("Google Drive isn't connected. An admin can connect it on the Documents page.", 503);
  return id;
}

// Drive folder for an app folder (or the root when docId is null), created on demand.
export async function ensureFolder(env, db, docId, depth = 0) {
  if (!docId) return rootFolder(env, db);
  const row = await db.prepare("SELECT id, title, parent_id, drive_file_id FROM documents WHERE id = ? AND is_folder = 1").bind(docId).first();
  if (!row) return rootFolder(env, db);
  if (row.drive_file_id) return row.drive_file_id;
  if (depth > 50) throw new DriveError("Folders are nested too deeply.", 400);
  const parent = await ensureFolder(env, db, row.parent_id, depth + 1);
  const created = await api(env, db, "POST", "/files?fields=id", { name: row.title, mimeType: FOLDER_MIME, parents: [parent] });
  await db.prepare("UPDATE documents SET drive_file_id = ? WHERE id = ?").bind(created.id, row.id).run();
  return created.id;
}

export async function uploadFile(env, db, { name, mime, size, body, parentDocId }) {
  const parent = await ensureFolder(env, db, parentDocId);
  const token = await accessToken(env, db);
  const init = await fetch(`${urls(env).upload}/files?uploadType=resumable&fields=id`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": mime,
      "x-upload-content-length": String(size),
    },
    body: JSON.stringify({ name, parents: [parent] }),
  });
  const location = init.headers.get("location");
  if (!init.ok || !location) {
    const e = await init.json().catch(() => ({}));
    throw new DriveError(e.error?.message || `Google Drive refused the upload (${init.status}).`);
  }
  // Stream the bytes straight through with a fixed length (Drive needs Content-Length).
  const { readable, writable } = new FixedLengthStream(size);
  const pipe = body.pipeTo(writable);
  const put = await fetch(location, { method: "PUT", headers: { "content-type": mime }, body: readable });
  await pipe.catch(() => {});
  const data = await put.json().catch(() => ({}));
  if (!put.ok || !data.id) throw new DriveError(data.error?.message || `Upload to Google Drive failed (${put.status}).`);
  return data.id;
}

export async function rename(env, db, fileId, name) {
  if (fileId) await api(env, db, "PATCH", `/files/${fileId}?fields=id`, { name });
}

export async function move(env, db, fileId, newParentDocId) {
  if (!fileId) return;
  const current = await api(env, db, "GET", `/files/${fileId}?fields=parents`);
  const target = await ensureFolder(env, db, newParentDocId);
  const remove = (current.parents || []).join(",");
  await api(env, db, "PATCH", `/files/${fileId}?fields=id&addParents=${target}${remove ? `&removeParents=${remove}` : ""}`, {});
}

// Moves to the Drive trash (recoverable for 30 days) rather than deleting outright.
export async function trash(env, db, fileId) {
  if (!fileId) return;
  try { await api(env, db, "PATCH", `/files/${fileId}?fields=id`, { trashed: true }); }
  catch (e) { if (e.status !== 404) throw e; }
}

export async function download(env, db, fileId) {
  const res = await fetch(`${urls(env).api}/files/${fileId}?alt=media`, {
    headers: { authorization: `Bearer ${await accessToken(env, db)}` },
  });
  if (res.status === 404) throw new DriveError("The file is no longer in Google Drive.", 404);
  if (!res.ok) throw new DriveError(`Couldn't load the file from Google Drive (${res.status}).`);
  return res;
}

export const viewUrl = (fileId) => `https://drive.google.com/file/d/${fileId}/view`;

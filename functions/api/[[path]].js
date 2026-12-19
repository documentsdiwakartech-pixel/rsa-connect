// RSA CRM API (Cloudflare Pages Functions + D1).
// Access is enforced here: admins see everything; member logins see a limited
// slice (active member directory, shared documents, their own company).
import {
  hashPassword, verifyPassword, timingSafeEqual, createSession, sessionCookie,
  newAccessCode, hashAccessCode, sha256, readCookie, SESSION_COOKIE, randomHex, newSession,
} from "../../src/auth.js";
import { documentsRoute, listVisible, filterVisible, VISIBLE_SQL } from "../../src/documents.js";
import { BRE_TABLES, bulkStalls, importStalls, photoRoute, deletePhotoOf } from "../../src/bre.js";
import { expenseFilesRoute, deleteExpenseFiles } from "../../src/expense-files.js";
import { reviewRoute, reviewScope, departmentsRoute, syncDepartmentMembers } from "../../src/review.js";
import { approvalsRoute, approvalFilesRoute } from "../../src/approvals.js";
import { PERMISSION_MODULES, ACTIONS, DEFAULT_STAFF_PASSWORD, can, cleanPermissions, permissionsFor, mergePermissions } from "../../src/access.js";
import { sendMail, mailConfigured } from "../../src/mailer.js";

const REVENUE_STREAMS = ["Membership", "Events", "Legal Cases", "Other Initiative"];

// Columns a member login may see about other member companies.
const MEMBER_PUBLIC_FIELDS = [
  "id", "name", "business_area", "status", "contact_person", "designation",
  "mobile", "email", "address", "city", "website", "capacity_mw", "tenure_start",
];
// Columns a member login may change on its own company record.
const MEMBER_SELF_EDIT = ["contact_person", "designation", "mobile", "email", "address", "city", "website", "capacity_mw", "gst_number"];

const TABLES = new Set(["members", "revenue", "expenses", "employees", "bre26", "review_departments", ...BRE_TABLES]);
// Which permission section each table belongs to.
const TABLE_MODULE = Object.fromEntries([...TABLES].map((t) => [t, t === "review_departments" ? "review" : BRE_TABLES.includes(t) ? "bre26" : t]));

// List order for tables where newest-first isn't the natural order.
const ORDER = {
  bre_stalls: " ORDER BY zone COLLATE NOCASE, length(stall_no), stall_no COLLATE NOCASE",
  bre_sessions: " ORDER BY day, start_time, id",
  bre_guests: " ORDER BY sort_order, id",
  bre_speakers: " ORDER BY panel COLLATE NOCASE, name COLLATE NOCASE",
  bre_team: " ORDER BY name COLLATE NOCASE",
  review_departments: " ORDER BY sort_order, id",
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
const isAdmin = (u) => u && u.role === "admin";
const isStaff = (u) => u && (u.role === "admin" || u.role === "staff");
const reviewAll = (u) => isAdmin(u) || can(u, "review", "approve");
const requireAdmin = (u) => { if (!isAdmin(u)) throw new HttpError(403, "Only the Super Admin can do this."); };
const VERB = { view: "see", create: "add", edit: "change", delete: "delete", export: "export", approve: "approve" };
const need = (u, module, action = "view") => {
  if (!can(u, module, action)) throw new HttpError(403, `You don't have permission to ${VERB[action] || action} this. Ask the Super Admin.`);
};
const todayISO = () => new Date().toISOString().slice(0, 10);
const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, member_id: u.member_id,
  must_set_password: !!u.must_set_password, must_change_password: !!u.must_change_password,
  has_photo: !!u.photo_key, perms: u.perms || {},
});

/* ------------------------------------------------------------------ helpers */

const columnCache = new Map();
async function columnsOf(db, table) {
  if (!columnCache.has(table)) {
    const { results } = await db.prepare(`PRAGMA table_info(${table})`).all();
    columnCache.set(table, results.map((c) => c.name).filter((n) => !["id", "created_at", "updated_at", "photo_key"].includes(n)));
  }
  return columnCache.get(table);
}

function pick(body, allowed) {
  const out = {};
  for (const col of allowed) {
    if (body && Object.prototype.hasOwnProperty.call(body, col)) {
      let v = body[col];
      if (typeof v === "string") v = v.trim();
      out[col] = v === "" || v === undefined ? null : v;
    }
  }
  return out;
}

const only = (row, fields) => Object.fromEntries(fields.filter((f) => f in row).map((f) => [f, row[f]]));

async function insertRow(db, table, data) {
  const cols = Object.keys(data);
  if (!cols.length) throw new HttpError(400, "Nothing to save.");
  return db
    .prepare(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")}) RETURNING *`)
    .bind(...Object.values(data))
    .first();
}

async function updateRow(db, table, id, data, extraWhere = "", extraArgs = []) {
  const cols = Object.keys(data);
  if (!cols.length) throw new HttpError(400, "Nothing to save.");
  const row = await db
    .prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = datetime('now')
              WHERE id = ? ${extraWhere} RETURNING *`)
    .bind(...Object.values(data), id, ...extraArgs)
    .first();
  if (!row) throw new HttpError(404, "Record not found.");
  return row;
}

async function body(request) {
  try { return await request.json(); } catch { throw new HttpError(400, "Invalid JSON body."); }
}

/* --------------------------------------------------------------------- auth */

async function login(request, env) {
  const db = env.DB;
  const { login: rawLogin, password } = await body(request);
  const login = String(rawLogin || "").trim().toLowerCase();
  if (!login || !password) throw new HttpError(400, "Enter your email and password.");

  // Lock-out state, the login and its role permissions: one round trip.
  // Member-company logins are switched off for now: only RSA admins and employees sign in.
  const userSql = "SELECT * FROM users WHERE email = ? AND role IN ('admin', 'staff')";
  const [att, found, roleRows] = await db.batch([
    db.prepare("SELECT failures, locked_until FROM login_attempts WHERE login = ?").bind(login),
    db.prepare(userSql).bind(login),
    db.prepare(`SELECT r.permissions FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
      WHERE u.email = ? AND u.role = 'staff'`).bind(login),
  ]);
  const attempt = att.results[0];
  if (attempt?.locked_until && attempt.locked_until > new Date().toISOString()) {
    throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  }

  // First sign-in of the admin configured in Cloudflare secrets creates the admin account.
  const adminEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  let user = found.results[0];
  if (!user && adminEmail && login === adminEmail && env.ADMIN_PASSWORD) {
    const exists = await db.prepare("SELECT id FROM users WHERE email = ?").bind(adminEmail).first();
    if (!exists && timingSafeEqual(String(password), String(env.ADMIN_PASSWORD))) {
      await db.prepare("INSERT INTO users (name, email, role, password_hash) VALUES (?, ?, 'admin', ?)")
        .bind(env.ADMIN_NAME || "RSA Admin", adminEmail, await hashPassword(String(password), iterations(env)))
        .run();
      user = await db.prepare(userSql).bind(login).first();
    }
  }

  let ok = false;
  if (user && user.active) {
    if (user.password_hash) ok = await verifyPassword(String(password), user.password_hash);
    else if (user.invite_hash) ok = timingSafeEqual(await hashAccessCode(password), user.invite_hash);
  }

  if (!ok) {
    const failures = (attempt?.failures || 0) + 1;
    const locked = failures >= 8 ? new Date(Date.now() + 15 * 60e3).toISOString() : null;
    await db
      .prepare(`INSERT INTO login_attempts (login, failures, locked_until) VALUES (?, ?, ?)
                ON CONFLICT(login) DO UPDATE SET failures = excluded.failures, locked_until = excluded.locked_until`)
      .bind(login, locked ? 0 : failures, locked)
      .run();
    throw new HttpError(401, "That email and password don't match.");
  }

  const session = await newSession(db, user.id);
  await db.batch([
    db.prepare("DELETE FROM login_attempts WHERE login = ?").bind(login),
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").bind(user.id),
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(new Date().toISOString()),
    session.stmt,
  ]);
  const token = session.token;
  const perms = mergePermissions(user, roleRows.results);
  return json(
    { user: publicUser({ ...user, perms, must_set_password: !user.password_hash }) },
    200,
    { "set-cookie": sessionCookie(token, request) }
  );
}

async function logout(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", request, 0) });
}

async function changePassword(request, env, user) {
  const db = env.DB;
  const { current, password } = await body(request);
  if (!password || String(password).length < 8) throw new HttpError(400, "Use at least 8 characters for the new password.");
  const row = await db.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
  if (row.password_hash && !(await verifyPassword(String(current || ""), row.password_hash))) {
    throw new HttpError(400, "Your current password is not correct.");
  }
  await db.batch([
    db.prepare("UPDATE users SET password_hash = ?, invite_hash = NULL, must_change_password = 0, updated_at = datetime('now') WHERE id = ?")
      .bind(await hashPassword(String(password), iterations(env)), user.id),
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").bind(user.id, user.token_hash),
    db.prepare("DELETE FROM password_resets WHERE user_id = ?").bind(user.id),
  ]);
  return json({ ok: true });
}

/* ------------------------------------------------- forgot / reset password */

const RESET_MINUTES = 60;

// Emails a one-time reset link. The answer is the same whether or not the email
// has a login, so this can't be used to find out who has an account.
async function forgotPassword(request, env) {
  const db = env.DB;
  const { email: raw } = await body(request);
  const email = String(raw || "").trim().toLowerCase();
  if (!firstEmail(email)) throw new HttpError(400, "Enter the email you sign in with.");
  if (!mailConfigured(env)) {
    throw new HttpError(503, "Password reset by email isn't switched on yet. Ask the RSA admin to reset your password.");
  }
  const sent = { ok: true, message: "If that email has an RSA Connect login, a reset link is on its way. Check your inbox (and spam)." };
  const user = await db.prepare("SELECT id, name, email FROM users WHERE email = ? AND active = 1 AND role IN ('admin', 'staff')").bind(email).first();
  if (!user) return json(sent);
  // At most one email every 2 minutes per login.
  const recent = await db.prepare("SELECT 1 FROM password_resets WHERE user_id = ? AND created_at > datetime('now', '-2 minutes')").bind(user.id).first();
  if (recent) return json(sent);
  const token = randomHex(32);
  await db.batch([
    db.prepare("DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?").bind(user.id, new Date().toISOString()),
    db.prepare("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .bind(await sha256(token), user.id, new Date(Date.now() + RESET_MINUTES * 60e3).toISOString()),
  ]);
  const origin = (env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
  const link = `${origin}/#reset=${token}`;
  try {
    await sendMail(env, {
      to: user.email,
      subject: "Reset your RSA Connect password",
      text: `Hello ${user.name || ""},

We received a request to reset the password of your RSA Connect account (${user.email}).

Open this link to choose a new password. It works once, for ${RESET_MINUTES} minutes:
${link}

If you didn't ask for this, ignore this email. Your password stays the same.

Rajasthan Solar Association`,
    });
  } catch (err) {
    console.error("reset email failed", err);
    await db.prepare("DELETE FROM password_resets WHERE user_id = ?").bind(user.id).run();
    throw new HttpError(502, "The reset email couldn't be sent. Try again in a few minutes, or ask the RSA admin.");
  }
  return json(sent);
}

async function resetPassword(request, env) {
  const db = env.DB;
  const { token, password } = await body(request);
  if (!/^[0-9a-f]{64}$/.test(String(token || ""))) throw new HttpError(400, "This reset link isn't valid. Ask for a new one.");
  if (!password || String(password).length < 8) throw new HttpError(400, "Use at least 8 characters for the new password.");
  const row = await db.prepare(`SELECT r.user_id FROM password_resets r JOIN users u ON u.id = r.user_id
                                WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > ? AND u.active = 1`)
    .bind(await sha256(String(token)), new Date().toISOString()).first();
  if (!row) throw new HttpError(400, "This reset link has expired or was already used. Ask for a new one.");
  await db.batch([
    db.prepare("UPDATE users SET password_hash = ?, invite_hash = NULL, must_change_password = 0, updated_at = datetime('now') WHERE id = ?")
      .bind(await hashPassword(String(password), iterations(env)), row.user_id),
    db.prepare("DELETE FROM password_resets WHERE user_id = ?").bind(row.user_id),
    db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(row.user_id),
  ]);
  return json({ ok: true });
}

/* ------------------------------------------------------------------ profile */

const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function profileRoute(request, env, user, sub) {
  const db = env.DB;
  const method = request.method;
  if (sub === "photo") {
    if (method === "GET") {
      const id = Number(new URL(request.url).searchParams.get("user")) || user.id;
      if (id !== user.id && !isStaff(user)) throw new HttpError(404, "Not found");
      const row = await db.prepare("SELECT photo_key FROM users WHERE id = ?").bind(id).first();
      const obj = row?.photo_key && env.FILES ? await env.FILES.get(row.photo_key) : null;
      if (!obj) throw new HttpError(404, "No photo.");
      return new Response(obj.body, { headers: { "content-type": obj.httpMetadata?.contentType || "image/jpeg", "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" } });
    }
    if (method === "PUT") {
      if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected.");
      const type = new URL(request.url).searchParams.get("type");
      if (!PHOTO_TYPES[type]) throw new HttpError(400, "Use a JPG, PNG or WEBP photo.");
      const size = Number(request.headers.get("content-length") || 0);
      if (!size || size > 5 * 1024 * 1024) throw new HttpError(413, "Photos can be up to 5 MB.");
      const key = `avatars/${user.id}-${crypto.randomUUID()}.${PHOTO_TYPES[type]}`;
      await env.FILES.put(key, request.body, { httpMetadata: { contentType: type } });
      const old = await db.prepare("SELECT photo_key FROM users WHERE id = ?").bind(user.id).first();
      await db.prepare("UPDATE users SET photo_key = ?, updated_at = datetime('now') WHERE id = ?").bind(key, user.id).run();
      if (old?.photo_key) await env.FILES.delete(old.photo_key).catch(() => {});
      return json({ ok: true });
    }
    if (method === "DELETE") {
      const old = await db.prepare("SELECT photo_key FROM users WHERE id = ?").bind(user.id).first();
      await db.prepare("UPDATE users SET photo_key = NULL WHERE id = ?").bind(user.id).run();
      if (old?.photo_key && env.FILES) await env.FILES.delete(old.photo_key).catch(() => {});
      return json({ ok: true });
    }
    throw new HttpError(405, "Method not allowed");
  }
  if (sub) throw new HttpError(404, "Not found");
  if (method === "GET") {
    const [me, roles] = await Promise.all([
      db.prepare("SELECT id, name, email, role, phone, employee_code, photo_key, last_login_at, created_at, must_change_password FROM users WHERE id = ?").bind(user.id).first(),
      db.prepare("SELECT r.id, r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ? ORDER BY r.name").bind(user.id).all(),
    ]);
    const { photo_key, ...rest } = me;
    return json({ ...rest, has_photo: !!photo_key, roles: roles.results, perms: user.perms || {}, modules: PERMISSION_MODULES });
  }
  if (method === "PUT") {
    const b = await body(request);
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim();
    if (!name) throw new HttpError(400, "Enter your full name.");
    if (name.length > 80) throw new HttpError(400, "The name can be up to 80 characters.");
    const phone = String(b.phone ?? "").trim().slice(0, 40) || null;
    await db.prepare("UPDATE users SET name = ?, phone = ?, updated_at = datetime('now') WHERE id = ?").bind(name, phone, user.id).run();
    return json({ ok: true, name, phone });
  }
  throw new HttpError(405, "Method not allowed");
}

const iterations = (env) => Math.min(Math.max(Number(env.PBKDF2_ITERATIONS) || 100000, 10000), 100000);

/* ---------------------------------------------------------------- dashboard */

// Dashboard figures, from one batch: one database round trip.
async function stats(db, user) {
  const staff = isStaff(user);
  if (staff) need(user, "dashboard");
  const today = todayISO();
  const in60 = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const now = new Date();
  const fyStart = `${now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1}-04-01`;
  const q = [
    db.prepare(`SELECT COUNT(*) AS total,
                SUM(status = 'Active') AS active, SUM(status = 'Pending') AS pending, SUM(status = 'Inactive') AS inactive
         FROM members`),
    db.prepare(`SELECT id, name, business_area, city, capacity_mw, status, tenure_start FROM members
                WHERE status != 'Inactive' ORDER BY COALESCE(tenure_start, created_at) DESC, id DESC LIMIT 6`),
  ];
  if (!staff) {
    q.push(user.member_id ? db.prepare("SELECT * FROM members WHERE id = ?").bind(user.member_id) : db.prepare("SELECT NULL AS none WHERE 0"));
    q.push(db.prepare(VISIBLE_SQL));
  } else {
    q.push(
      db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM revenue"),
      db.prepare(`SELECT COALESCE(SUM(CASE WHEN status = 'Approved' THEN amount END), 0) AS approved,
                SUM(status = 'Pending') AS pending FROM expenses`),
      db.prepare("SELECT stream, COALESCE(SUM(amount), 0) AS total FROM revenue GROUP BY stream"),
      db.prepare("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS n FROM revenue WHERE stream = 'Membership' AND received_on >= ?").bind(fyStart),
      db.prepare(`SELECT id, name, contact_person, mobile, fee_amount, valid_till, fee_status FROM members
                WHERE status != 'Inactive' AND length(valid_till) = 10 AND valid_till <= ?
                ORDER BY valid_till LIMIT 8`).bind(in60),
      db.prepare(`SELECT COALESCE(NULLIF(business_area, ''), 'Not specified') AS area, COUNT(*) AS n
                FROM members WHERE status = 'Active' GROUP BY area ORDER BY n DESC`),
      db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(fee_amount), 0) AS amount FROM members
                WHERE status != 'Inactive' AND fee_status IN ('Pending', 'In process')`),
    );
  }
  const res = (await db.batch(q)).map((x) => x.results);
  const members = res[0][0];
  const recent = res[1];
  const base = {
    members: {
      total: members.total || 0, active: members.active || 0, pending: members.pending || 0,
      inactive: members.inactive || 0,
    },
    recentMembers: !staff ? recent.map((r) => only(r, MEMBER_PUBLIC_FIELDS)) : can(user, "members") ? recent : [],
  };
  if (!staff) {
    const mine = res[2][0];
    const docs = filterVisible(res[3], "member").filter((d) => !d.is_folder)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5);
    return { ...base, myMember: mine ? memberSelfView(mine) : null, sharedDocuments: docs };
  }
  const [revenue, expenses, streams, fyFees, renewals, areas, pendingFees] =
    [res[2][0], res[3][0], res[4], res[5][0], res[6], res[7], res[8][0]];
  const byStream = Object.fromEntries(REVENUE_STREAMS.map((s) => [s, 0]));
  for (const r of streams) byStream[REVENUE_STREAMS.includes(r.stream) ? r.stream : "Other Initiative"] += r.total;

  const seeMembers = can(user, "members");
  const seeMoney = can(user, "revenue") || can(user, "expenses");
  return {
    ...base,
    canSee: { members: seeMembers, revenue: can(user, "revenue"), expenses: can(user, "expenses") },
    finance: !seeMoney ? null : {
      revenue: revenue.total || 0,
      approvedExpenses: expenses.approved || 0,
      net: (revenue.total || 0) - (expenses.approved || 0),
      awaitingApproval: expenses.pending || 0,
      feesThisFy: fyFees.total || 0,
      feesThisFyCount: fyFees.n || 0,
      fyStart,
      pendingFeesCount: pendingFees.n || 0,
      pendingFeesAmount: pendingFees.amount || 0,
    },
    revenueByStream: can(user, "revenue") ? byStream : null,
    renewals: seeMembers ? renewals.map((r) => ({ ...r, overdue: r.valid_till < today })) : [],
    businessAreas: seeMembers ? areas : [],
  };
}

function memberSelfView(m) {
  return only(m, [...MEMBER_PUBLIC_FIELDS, "registration_no", "gst_number", "fee_amount", "fee_received_on", "valid_till", "fee_status"]);
}

// Requests waiting for this login's approval (nav badge), from pending rows and the user's roles.
function myApprovalCount(user, pending, roleRows) {
  const roles = new Set(roleRows.map((r) => r.role_id));
  return pending.filter((r) => {
    let l; try { l = JSON.parse(r.levels)[r.current_level]; } catch {}
    return l && ((l.approver_type === "admin" && isAdmin(user)) || (l.approver_type === "user" && l.approver_id === user.id) || (l.approver_type === "role" && roles.has(l.approver_id)));
  }).length;
}

// Menu badges. Every count comes from one batch: one database round trip.
async function counts(db, user) {
  if (!isStaff(user)) {
    const [m, docs] = await db.batch([db.prepare("SELECT COUNT(*) AS n FROM members WHERE status = 'Active'"), db.prepare(VISIBLE_SQL)]);
    return { members: m.results[0].n, documents: filterVisible(docs.results, "member").filter((d) => !d.is_folder).length };
  }
  const q = {};
  for (const t of ["members", "revenue", "expenses", "employees"]) if (can(user, t)) q[t] = `SELECT COUNT(*) AS n FROM ${t}`;
  if (can(user, "documents")) q.documents = VISIBLE_SQL;
  if (can(user, "bre26")) q.bre26 = "SELECT COUNT(*) AS n FROM bre_stalls WHERE status = 'Booked'";
  if (isAdmin(user)) q.users = "SELECT COUNT(*) AS n FROM users WHERE role IN ('admin', 'staff')";
  if (can(user, "approvals")) {
    q.pending = "SELECT levels, current_level FROM approval_requests WHERE status = 'Pending' AND deleted_at IS NULL";
    q.myroles = "SELECT role_id FROM user_roles WHERE user_id = ?";
  }
  const keys = Object.keys(q);
  if (!keys.length) return {};
  const res = await db.batch(keys.map((k) => (k === "myroles" ? db.prepare(q[k]).bind(user.id) : db.prepare(q[k]))));
  const r = Object.fromEntries(keys.map((k, i) => [k, res[i].results]));
  const out = {};
  for (const k of ["members", "revenue", "expenses", "employees", "bre26", "users"]) if (r[k]) out[k] = r[k][0].n;
  if (r.documents) out.documents = filterVisible(r.documents, docLevel(user)).filter((d) => !d.is_folder).length;
  if (r.pending) out.approvals = myApprovalCount(user, r.pending, r.myroles);
  return out;
}

async function search(db, user, q) {
  q = String(q || "").trim();
  if (q.length < 2) return { members: [], other: [] };
  const like = `%${q.replace(/[%_]/g, "")}%`;
  const staff = isStaff(user);
  const memberSql = `SELECT id, name, business_area, contact_person, mobile, email, registration_no, status, city FROM members
     WHERE (name LIKE ?1 OR contact_person LIKE ?1 OR email LIKE ?1 OR mobile LIKE ?1 OR registration_no LIKE ?1
            OR business_area LIKE ?1 OR city LIKE ?1)
     ${staff ? "" : "AND status = 'Active'"}
     ORDER BY status = 'Inactive', name LIMIT 8`;
  const members = staff && !can(user, "members") ? []
    : (await db.prepare(memberSql).bind(like).all()).results.map((r) => (staff ? r : only(r, MEMBER_PUBLIC_FIELDS)));

  const other = [];
  if (staff) {
    const sets = [];
    if (can(user, "employees")) sets.push(["employees", db.prepare("SELECT id, name AS title, role AS sub FROM employees WHERE name LIKE ?1 OR role LIKE ?1 OR phone LIKE ?1 LIMIT 4").bind(like)]);
    if (can(user, "bre26")) {
      sets.push(["bre26", db.prepare("SELECT id, name AS title, participation AS sub FROM bre26 WHERE name LIKE ?1 OR contact_person LIKE ?1 LIMIT 4").bind(like)]);
      sets.push(["bre26", db.prepare("SELECT id, name AS title, COALESCE(designation, panel) AS sub, 'speakers' AS tab FROM bre_speakers WHERE name LIKE ?1 OR organisation LIKE ?1 OR panel LIKE ?1 LIMIT 3").bind(like)]);
      sets.push(["bre26", db.prepare("SELECT id, name AS title, designation AS sub, 'guests' AS tab FROM bre_guests WHERE name LIKE ?1 OR designation LIKE ?1 LIMIT 3").bind(like)]);
      sets.push(["bre26", db.prepare("SELECT id, name AS title, responsibility AS sub, 'team' AS tab FROM bre_team WHERE name LIKE ?1 OR responsibility LIKE ?1 OR phone LIKE ?1 LIMIT 3").bind(like)]);
      sets.push(["bre26", db.prepare("SELECT id, 'Stall ' || stall_no AS title, COALESCE(booked_by, status) AS sub, 'stalls' AS tab FROM bre_stalls WHERE stall_no LIKE ?1 OR booked_by LIKE ?1 LIMIT 3").bind(like)]);
    }
    if (sets.length) {
      const res = await db.batch(sets.map(([, st]) => st));
      sets.forEach(([t], i) => res[i].results.forEach((r) => other.push({ ...r, module: t })));
    }
  }
  if (!staff || can(user, "documents")) {
    const ql = q.toLowerCase();
    (await listVisible(db, docLevel(user)))
      .filter((d) => d.title.toLowerCase().includes(ql)).slice(0, 4)
      .forEach((d) => other.push({ id: d.id, title: d.title, sub: d.category, is_folder: d.is_folder, parent_id: d.parent_id, module: "documents" }));
  }
  return { members, other };
}

/* ------------------------------------------------------------ member pages */

async function memberProfile(db, user, id) {
  const m = await db.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
  const own = user.member_id === id;
  if (!m || (!isStaff(user) && !own && m.status !== "Active")) throw new HttpError(404, "Member not found.");
  if (!isStaff(user)) {
    return { member: own ? memberSelfView(m) : only(m, MEMBER_PUBLIC_FIELDS), own };
  }
  const payments = can(user, "revenue")
    ? (await db.prepare("SELECT * FROM revenue WHERE member_id = ? ORDER BY received_on DESC, id DESC").bind(id).all()).results
    : null;
  if (!isAdmin(user)) delete m.remarks;
  return { member: m, payments, own: false };
}

// Which documents a login can see: everything (Super Admin), shared with employees, or members only.
const docLevel = (u) => (isAdmin(u) ? "admin" : isStaff(u) ? "staff" : "member");

/* ------------------------------------------------------------ user access */

function firstEmail(text) {
  const m = String(text || "").match(/[A-Z0-9._%+'-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return m ? m[0].toLowerCase() : null;
}

// Creates (or re-issues) a member login and returns the one-time access code.
async function issueMemberAccess(db, member) {
  const code = newAccessCode();
  const codeHash = await hashAccessCode(code);
  const existing = await db.prepare("SELECT id, email FROM users WHERE member_id = ?").bind(member.id).first();
  let email = existing?.email ?? null;
  if (!existing) {
    const candidate = firstEmail(member.email);
    if (candidate && !(await db.prepare("SELECT 1 FROM users WHERE email = ?").bind(candidate).first())) email = candidate;
    await db
      .prepare("INSERT INTO users (name, email, role, member_id, invite_hash) VALUES (?, ?, 'member', ?, ?)")
      .bind(member.contact_person || member.name, email, member.id, codeHash)
      .run();
  } else {
    await db.batch([
      db.prepare("UPDATE users SET password_hash = NULL, invite_hash = ?, active = 1, updated_at = datetime('now') WHERE id = ?").bind(codeHash, existing.id),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(existing.id),
    ]);
  }
  return {
    member_id: member.id, company: member.name, registration_no: member.registration_no,
    contact_person: member.contact_person, mobile: member.mobile, login_email: email, access_code: code,
  };
}

// Users & access: RSA admins and employees (member-company logins are off for now).
async function usersRoute(request, env, user, id, action) {
  requireAdmin(user);
  const db = env.DB;
  const method = request.method;
  const rolesOf = async (uid) => (await db.prepare("SELECT role_id FROM user_roles WHERE user_id = ?").bind(uid).all()).results.map((r) => r.role_id);
  const setRoles = async (uid, roleIds) => {
    const valid = new Set((await db.prepare("SELECT id FROM roles").all()).results.map((r) => r.id));
    const ids = [...new Set((roleIds || []).map(Number))].filter((x) => valid.has(x));
    await db.batch([
      db.prepare("DELETE FROM user_roles WHERE user_id = ?").bind(uid),
      ...ids.map((rid) => db.prepare("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)").bind(uid, rid)),
    ]);
  };
  const setDepartments = async (uid, deptIds) => {
    const valid = new Set((await db.prepare("SELECT id FROM review_departments").all()).results.map((r) => r.id));
    const ids = [...new Set((deptIds || []).map(Number))].filter((x) => valid.has(x));
    await db.batch([
      db.prepare("DELETE FROM department_members WHERE user_id = ?").bind(uid),
      ...ids.map((d) => db.prepare("INSERT INTO department_members (department_id, user_id) VALUES (?, ?)").bind(d, uid)),
    ]);
  };
  const cleanEmail = (v) => {
    const email = String(v || "").trim().toLowerCase();
    if (!firstEmail(email) || firstEmail(email) !== email) throw new HttpError(400, "Enter a valid email.");
    return email;
  };
  const cleanPassword = (v) => {
    const pw = String(v || "") || DEFAULT_STAFF_PASSWORD;
    if (pw.length < 6) throw new HttpError(400, "Use at least 6 characters for the password.");
    return pw;
  };

  if (!id && method === "GET") {
    const [users, links, depts] = await Promise.all([
      db.prepare(`SELECT id, name, email, role, phone, employee_code, active, last_login_at, created_at, must_change_password,
                         photo_key IS NOT NULL AS has_photo, password_hash IS NOT NULL AS has_password
                  FROM users WHERE role IN ('admin', 'staff') ORDER BY role, name COLLATE NOCASE`).all(),
      db.prepare("SELECT user_id, role_id FROM user_roles").all(),
      db.prepare("SELECT user_id, department_id FROM department_members").all(),
    ]);
    return json(users.results.map((u) => ({ ...u, role_ids: links.results.filter((l) => l.user_id === u.id).map((l) => l.role_id),
      department_ids: depts.results.filter((l) => l.user_id === u.id).map((l) => l.department_id) })));
  }
  if (!id && method === "POST") {
    const b = await body(request);
    const email = cleanEmail(b.email);
    if (await db.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first()) throw new HttpError(409, "A login with this email already exists.");
    const password = cleanPassword(b.password);
    const row = await db.prepare(`INSERT INTO users (name, email, role, phone, employee_code, password_hash, must_change_password)
                                  VALUES (?, ?, ?, ?, ?, ?, 1) RETURNING id`)
      .bind(String(b.name || "").trim() || email.split("@")[0], email, b.super_admin ? "admin" : "staff",
        String(b.phone || "").trim() || null, String(b.employee_code || "").trim() || null, await hashPassword(password, iterations(env)))
      .first();
    await setRoles(row.id, b.role_ids);
    if ("department_ids" in b) await setDepartments(row.id, b.department_ids);
    return json({ id: row.id, email, password }, 201);
  }

  const uid = Number(id);
  if (!Number.isInteger(uid)) throw new HttpError(400, "Invalid id");
  const target = await db.prepare("SELECT * FROM users WHERE id = ? AND role IN ('admin', 'staff')").bind(uid).first();
  if (!target) throw new HttpError(404, "Login not found.");

  // Set a new password (default RSA@123) that they should change after signing in.
  if (action === "password" && method === "POST") {
    const b = await body(request);
    const password = cleanPassword(b.password);
    await db.batch([
      db.prepare("UPDATE users SET password_hash = ?, invite_hash = NULL, must_change_password = 1, active = 1, updated_at = datetime('now') WHERE id = ?")
        .bind(await hashPassword(password, iterations(env)), uid),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid),
    ]);
    return json({ ok: true, email: target.email, password });
  }
  if (action) throw new HttpError(404, "Not found");

  if (method === "PUT" || method === "PATCH") {
    const b = await body(request);
    const self = uid === user.id;
    const data = {};
    if ("name" in b) data.name = String(b.name || "").trim() || target.name;
    if ("phone" in b) data.phone = String(b.phone || "").trim() || null;
    if ("employee_code" in b) data.employee_code = String(b.employee_code || "").trim() || null;
    if ("email" in b) {
      data.email = cleanEmail(b.email);
      if (data.email !== target.email && await db.prepare("SELECT 1 FROM users WHERE email = ?").bind(data.email).first()) throw new HttpError(409, "Another login already uses this email.");
    }
    if ("active" in b) {
      if (self && !b.active) throw new HttpError(400, "You can't disable your own login.");
      data.active = b.active ? 1 : 0;
    }
    if ("super_admin" in b) {
      if (self && !b.super_admin) throw new HttpError(400, "You can't remove your own Super Admin access.");
      data.role = b.super_admin ? "admin" : "staff";
    }
    if (Object.keys(data).length) await updateRow(db, "users", uid, data);
    if ("role_ids" in b) await setRoles(uid, b.role_ids);
    if ("department_ids" in b) await setDepartments(uid, b.department_ids);
    if (data.active === 0) await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
    return json({ ok: true, role_ids: await rolesOf(uid) });
  }
  if (method === "DELETE") {
    if (uid === user.id) throw new HttpError(400, "You can't delete your own login.");
    if (target.photo_key && env.FILES) await env.FILES.delete(target.photo_key).catch(() => {});
    await db.prepare("DELETE FROM users WHERE id = ?").bind(uid).run();
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

// Roles: named sets of permissions. Super Admin is built in and can't be changed.
async function rolesRoute(request, env, user, id) {
  const db = env.DB;
  const method = request.method;
  if (method === "GET" && !id) {
    if (!isStaff(user)) throw new HttpError(403, "Not allowed.");
    const [roles, counts, admins] = await Promise.all([
      db.prepare("SELECT * FROM roles ORDER BY name COLLATE NOCASE").all(),
      db.prepare("SELECT ur.role_id, COUNT(*) AS n FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE u.role = 'staff' GROUP BY ur.role_id").all(),
      db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").first(),
    ]);
    const n = new Map(counts.results.map((c) => [c.role_id, c.n]));
    return json({
      modules: PERMISSION_MODULES, actions: ACTIONS, super_admin_users: admins.n,
      roles: roles.results.map((r) => {
        let permissions = {};
        try { permissions = cleanPermissions(JSON.parse(r.permissions || "{}")); } catch {}
        return { ...r, permissions, users: n.get(r.id) || 0 };
      }),
    });
  }
  requireAdmin(user);
  const read = async () => {
    const b = await body(request);
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim();
    if (!name) throw new HttpError(400, "Enter a role name.");
    if (name.length > 60) throw new HttpError(400, "Role names can be up to 60 characters.");
    if (/^super ?admin$/i.test(name)) throw new HttpError(400, "Super Admin is a built-in role. Choose another name.");
    return { name, description: String(b.description ?? "").trim().slice(0, 300) || null, permissions: JSON.stringify(cleanPermissions(b.permissions)) };
  };
  try {
    if (!id && method === "POST") return json(await insertRow(db, "roles", await read()), 201);
    const rid = Number(id);
    if (!Number.isInteger(rid)) throw new HttpError(400, "Invalid id");
    if (method === "PUT") {
      const data = await read();
      const row = await db.prepare("UPDATE roles SET name = ?, description = ?, permissions = ?, updated_at = datetime('now') WHERE id = ? RETURNING *")
        .bind(data.name, data.description, data.permissions, rid).first();
      if (!row) throw new HttpError(404, "Role not found.");
      return json(row);
    }
    if (method === "DELETE") {
      const res = await db.prepare("DELETE FROM roles WHERE id = ?").bind(rid).run();
      if (!res.meta.changes) throw new HttpError(404, "Role not found.");
      await db.prepare("DELETE FROM user_roles WHERE role_id = ?").bind(rid).run();
      return json({ ok: true });
    }
  } catch (err) {
    if (/UNIQUE constraint failed: roles.name/i.test(String(err?.message))) throw new HttpError(409, "Another role already has this name.");
    throw err;
  }
  throw new HttpError(405, "Method not allowed");
}

/* ------------------------------------------------------------ Excel import */

const IMPORT_FIELDS = [
  "registration_no", "name", "address", "contact_person", "mobile", "email", "business_area",
  "fee_amount", "tenure_start", "fee_received_on", "valid_till", "fee_status", "status", "remarks",
];

async function importMembers(request, env, user) {
  requireAdmin(user);
  const db = env.DB;
  // Member logins are off for now, so the import never creates them.
  const { rows, recordFees = true } = await body(request);
  const createLogins = false;
  if (!Array.isArray(rows) || !rows.length) throw new HttpError(400, "No rows to import.");
  if (rows.length > 2000) throw new HttpError(400, "Import at most 2000 rows at a time.");

  const clean = rows
    .map((r) => pick(r, IMPORT_FIELDS))
    .filter((r) => r.name && r.registration_no)
    .map((r) => ({ ...r, registration_no: String(r.registration_no).toUpperCase(), fee_amount: Number(r.fee_amount) || 0 }));

  const before = new Set(
    (await db.prepare("SELECT registration_no FROM members").all()).results.map((r) => r.registration_no)
  );

  const cols = IMPORT_FIELDS;
  const upsert = `INSERT INTO members (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})
    ON CONFLICT(registration_no) DO UPDATE SET ${cols.filter((c) => c !== "registration_no").map((c) => `${c} = excluded.${c}`).join(", ")},
    updated_at = datetime('now')`;
  for (let i = 0; i < clean.length; i += 100) {
    await db.batch(clean.slice(i, i + 100).map((r) => db.prepare(upsert).bind(...cols.map((c) => r[c] ?? null))));
  }

  const members = (await db.prepare("SELECT * FROM members").all()).results;
  const byReg = new Map(members.map((m) => [m.registration_no, m]));

  let feesRecorded = 0;
  if (recordFees) {
    const stmts = [];
    for (const r of clean) {
      const m = byReg.get(r.registration_no);
      if (!m || r.fee_status !== "Received" || !r.fee_amount || !/^\d{4}-\d{2}-\d{2}$/.test(r.fee_received_on || "")) continue;
      const ref = `Membership fee ${r.registration_no}`;
      stmts.push(
        db.prepare(`INSERT INTO revenue (received_on, stream, member_id, payer, amount, reference, notes)
                    SELECT ?1, 'Membership', ?2, ?3, ?4, ?5, 'Imported from members sheet'
                    WHERE NOT EXISTS (SELECT 1 FROM revenue WHERE reference = ?5 AND received_on = ?1)`)
          .bind(r.fee_received_on, m.id, m.name, r.fee_amount, ref)
      );
    }
    for (let i = 0; i < stmts.length; i += 100) {
      const res = await db.batch(stmts.slice(i, i + 100));
      feesRecorded += res.reduce((s, x) => s + (x.meta?.changes || 0), 0);
    }
  }

  const credentials = [];
  if (createLogins) {
    const withLogin = new Set(
      (await db.prepare("SELECT member_id FROM users WHERE member_id IS NOT NULL").all()).results.map((r) => r.member_id)
    );
    for (const r of clean) {
      const m = byReg.get(r.registration_no);
      if (m && m.status !== "Inactive" && !withLogin.has(m.id)) {
        credentials.push(await issueMemberAccess(db, m));
        withLogin.add(m.id);
      }
    }
  }

  const created = clean.filter((r) => !before.has(r.registration_no)).length;
  return json({ imported: clean.length, created, updated: clean.length - created, feesRecorded, credentials });
}

/* --------------------------------------------------------------- generic CRUD */

async function crud(request, env, user, table, id) {
  const db = env.DB;
  const method = request.method;
  const module = TABLE_MODULE[table];
  // Staff (and the Super Admin) work by permission; member logins only read the member directory.
  const staff = isStaff(user);
  const admin = staff;
  if (!staff && table !== "members") throw new HttpError(403, "Not available to your account.");
  if (staff) need(user, module, { GET: "view", POST: "create", PUT: "edit", PATCH: "edit", DELETE: "delete" }[method] || "view");
  // Approving or rejecting an expense needs the Approve right.
  const checkApproval = async (data, rowId) => {
    if (table !== "expenses" || !("status" in data) || can(user, "expenses", "approve")) return;
    const current = rowId ? (await db.prepare("SELECT status FROM expenses WHERE id = ?").bind(rowId).first())?.status : "Pending";
    if ((data.status || "Pending") !== (current || "Pending")) throw new HttpError(403, "You don't have permission to approve or reject expenses.");
  };


  if (!id) {
    if (method === "GET") {
      let sql = table === "expenses"
        ? "SELECT *, (SELECT COUNT(*) FROM expense_files WHERE expense_id = expenses.id) AS file_count FROM expenses"
        : `SELECT * FROM ${table}`;
      const args = [];
      if (!admin && table === "members") sql += " WHERE status = 'Active'";
      sql += table === "members" ? " ORDER BY name COLLATE NOCASE" : ORDER[table] || " ORDER BY created_at DESC, id DESC";
      let { results } = await db.prepare(sql).bind(...args).all();
      if (!admin && table === "members") results = results.map((r) => only(r, MEMBER_PUBLIC_FIELDS));
      // Member remarks are for the Super Admin only.
      if (table === "members" && !isAdmin(user)) results.forEach((r) => delete r.remarks);
      return json(results);
    }
    if (method === "POST") {
      if (!admin) throw new HttpError(403, "Only RSA admins can add this.");
      const data = pick(await body(request), (await columnsOf(db, table)).filter((c) => table !== "members" || c !== "remarks" || isAdmin(user)));
      if (table === "members" && data.registration_no) data.registration_no = String(data.registration_no).toUpperCase();
      await checkApproval(data, null);
      return json(await insertRow(db, table, data), 201);
    }
    throw new HttpError(405, "Method not allowed");
  }

  const rowId = Number(id);
  if (!Number.isInteger(rowId)) throw new HttpError(400, "Invalid id");

  if (method === "GET") {
    if (table === "members") return json(await memberProfile(db, user, rowId));
    let sql = `SELECT * FROM ${table} WHERE id = ?`;
    const args = [rowId];
    const row = await db.prepare(sql).bind(...args).first();
    if (!row) throw new HttpError(404, "Record not found.");
    return json(row);
  }

  if (method === "PUT" || method === "PATCH") {
    const b = await body(request);
    if (admin) {
      const data = pick(b, (await columnsOf(db, table)).filter((c) => table !== "members" || c !== "remarks" || isAdmin(user)));
      if (table === "members" && data.registration_no) data.registration_no = String(data.registration_no).toUpperCase();
      await checkApproval(data, rowId);
      return json(await updateRow(db, table, rowId, data));
    }
    if (table === "members") {
      if (rowId !== user.member_id) throw new HttpError(403, "You can only edit your own company.");
      return json(memberSelfView(await updateRow(db, "members", rowId, pick(b, MEMBER_SELF_EDIT))));
    }
    throw new HttpError(403, "Only RSA admins can change this.");
  }

  if (method === "DELETE") {
    let sql = `DELETE FROM ${table} WHERE id = ?`;
    const args = [rowId];
    if (!staff) throw new HttpError(403, "Not allowed.");
    await deletePhotoOf(env, table, rowId);
    if (table === "expenses") await deleteExpenseFiles(env, rowId);
    const res = await db.prepare(sql).bind(...args).run();
    if (!res.meta.changes) throw new HttpError(404, "Record not found.");
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

/* --------------------------------------------------- section names (menu) */

// Admins can rename the menu sections. Stored as one JSON object; empty = default name.
const LABEL_KEYS = ["dashboard", "my", "members", "revenue", "expenses", "approvals", "documents", "employees", "review", "bre26", "profile", "admin_group", "access", "roles", "import"];

async function labelsRoute(request, env, user) {
  const db = env.DB;
  const read = async () => {
    const row = await db.prepare("SELECT value FROM app_settings WHERE key = 'nav_labels'").first();
    try { return JSON.parse(row?.value || "{}"); } catch { return {}; }
  };
  if (request.method === "GET") return json(await read());
  if (request.method === "PUT") {
    requireAdmin(user);
    const b = await body(request);
    const out = {};
    for (const k of LABEL_KEYS) {
      const v = String(b?.labels?.[k] ?? "").replace(/\s+/g, " ").trim();
      if (v.length > 40) throw new HttpError(400, "Section names can be up to 40 characters.");
      if (v) out[k] = v;
    }
    await db.prepare(`INSERT INTO app_settings (key, value, updated_at) VALUES ('nav_labels', ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).bind(JSON.stringify(out)).run();
    return json(out);
  }
  throw new HttpError(405, "Method not allowed");
}

/* ------------------------------------------------------------------ router */

export async function onRequest({ request, env, params, data, waitUntil }) {
  const [a, b, c, ...rest] = params.path || [];
  const method = request.method;
  const user = data.user;
  try {
    if (rest.length) throw new HttpError(404, "Not found");
    if (a === "auth") {
      if (b === "login" && method === "POST") return await login(request, env);
      if (b === "logout" && method === "POST") return await logout(request, env);
      if (b === "me" && method === "GET") return json({ user: publicUser(user) });
      if (b === "password" && method === "POST") return await changePassword(request, env, user);
      if (b === "forgot" && method === "POST") return await forgotPassword(request, env);
      if (b === "reset" && method === "POST") return await resetPassword(request, env);
      throw new HttpError(404, "Not found");
    }
    if (a === "labels" && !b) return await labelsRoute(request, env, user);
    if (a === "stats" && method === "GET") return json(await stats(env.DB, user));
    if (a === "counts" && method === "GET") return json(await counts(env.DB, user));
    if (a === "search" && method === "GET") return json(await search(env.DB, user, new URL(request.url).searchParams.get("q")));
    if (a === "profile") return await profileRoute(request, env, user, b);
    if (a === "users") return await usersRoute(request, env, user, b, c);
    if (a === "roles" && !c) return await rolesRoute(request, env, user, b);
    if (a === "import" && b === "members" && method === "POST") return await importMembers(request, env, user);
    if (a === "documents") {
      if (isStaff(user)) need(user, "documents", "view");
      return await documentsRoute({ request, env, user, id: b, action: c, json, HttpError, level: docLevel(user), can: (act) => can(user, "documents", act) });
    }
    if (a === "expense-files") {
      need(user, "expenses", method === "GET" ? "view" : "edit");
      return await expenseFilesRoute({ request, env, user, expenseId: b, fileId: c, json, HttpError });
    }
    if (a === "approvals") {
      if (isStaff(user)) need(user, "approvals", "view");
      return await approvalsRoute({ request, env, user, id: b, action: c, json, HttpError, isAdmin, sendMail, mailConfigured,
        can: (act) => isAdmin(user) || can(user, "approvals", act), waitUntil: waitUntil || ((p) => p.catch(() => {})) });
    }
    if (a === "approval-files") {
      if (isStaff(user)) need(user, "approvals", "view");
      return await approvalFilesRoute({ request, env, user, rid: b, fid: c, json, HttpError, isAdmin, seeAll: isAdmin(user) || can(user, "approvals", "edit") });
    }
    if (a === "review") {
      if (method === "PUT" && !can(user, "review", "edit")) need(user, "review", "create");
      else need(user, "review", method === "GET" ? "view" : method === "DELETE" ? "delete" : "edit");
      return await reviewRoute({ request, env, user, sub: b, id: c, json, HttpError, scope: await reviewScope(env.DB, user, reviewAll(user)) });
    }
    if (a === "review_departments") {
      if (!isStaff(user)) throw new HttpError(403, "Not available to your account.");
      if (method === "GET") { need(user, "review", "view"); if (!c) return await departmentsRoute({ db: env.DB, user, all: reviewAll(user), id: b, json, HttpError }); }
      else if (!reviewAll(user)) throw new HttpError(403, "Only the Super Admin can change the department list.");
    }
    if (a === "bre-photo") { need(user, "bre26", method === "GET" ? "view" : "edit"); return await photoRoute({ request, env, table: b, id: c, json, HttpError }); }
    if (a === "bre_stalls" && b === "import" && method === "POST") { need(user, "bre26", "create"); need(user, "bre26", "edit"); return await importStalls(request, env, json, HttpError); }
    if (a === "bre_stalls" && b === "bulk" && method === "POST") { need(user, "bre26", "create"); return await bulkStalls(request, env, json, HttpError); }
    if (TABLES.has(a) && !c) {
      const res = await crud(request, env, user, a, b);
      // A new or changed employee role / department head puts that person in the department.
      if ((a === "employees" || a === "review_departments") && (method === "POST" || method === "PUT" || method === "PATCH") && res.ok) {
        const rowId = Number(b) || (await res.clone().json().catch(() => ({}))).id;
        if (rowId) await syncDepartmentMembers(env.DB, a === "employees" ? { employeeId: rowId } : { departmentId: rowId }).catch((e) => console.error(e));
      }
      return res;
    }
    throw new HttpError(404, "Not found");
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    const msg = String(err?.message || err);
    if (/no such table/i.test(msg)) return json({ error: "Database tables are missing. Run schema.sql (see README)." }, 500);
    if (/UNIQUE constraint failed: members.registration_no/i.test(msg)) return json({ error: "Another member already has this registration number." }, 409);
    if (/UNIQUE constraint failed: users.email/i.test(msg)) return json({ error: "Another login already uses this email." }, 409);
    if (/UNIQUE constraint failed: bre_stalls.stall_no/i.test(msg)) return json({ error: "Another stall already has this number." }, 409);
    const missing = /NOT NULL constraint failed: \w+\.(\w+)/i.exec(msg);
    if (missing) return json({ error: `Please fill in ${missing[1].replace(/_/g, " ")}.` }, 400);
    console.error(err);
    return json({ error: "Something went wrong on the server." }, 500);
  }
}

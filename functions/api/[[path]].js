// RSA CRM API (Cloudflare Pages Functions + D1).
// Access is enforced here: admins see everything; member logins see a limited
// slice (active member directory, shared documents, their own company).
import {
  hashPassword, verifyPassword, timingSafeEqual, createSession, sessionCookie,
  newAccessCode, hashAccessCode, sha256, readCookie, SESSION_COOKIE,
} from "../../src/auth.js";
import { documentsRoute, listVisible } from "../../src/documents.js";
import { BRE_TABLES, bulkStalls, photoRoute, deletePhotoOf } from "../../src/bre.js";

const REVENUE_STREAMS = ["Membership", "Events", "Legal Cases", "Other Initiative"];
const CLOSED_PIPELINE = ["Commissioned", "Dropped"];

// Columns a member login may see about other member companies.
const MEMBER_PUBLIC_FIELDS = [
  "id", "name", "business_area", "status", "contact_person", "designation",
  "mobile", "email", "address", "city", "website", "capacity_mw", "tenure_start",
];
// Columns a member login may change on its own company record.
const MEMBER_SELF_EDIT = ["contact_person", "designation", "mobile", "email", "address", "city", "website", "capacity_mw", "gst_number"];

const ADMIN_ONLY = new Set(["revenue", "expenses", "employees", "bre26", ...BRE_TABLES]);
const TABLES = new Set(["members", "pipeline", "revenue", "expenses", "employees", "bre26", ...BRE_TABLES]);

// List order for tables where newest-first isn't the natural order.
const ORDER = {
  bre_stalls: " ORDER BY zone COLLATE NOCASE, length(stall_no), stall_no COLLATE NOCASE",
  bre_sessions: " ORDER BY day, start_time, id",
  bre_guests: " ORDER BY sort_order, id",
  bre_speakers: " ORDER BY panel COLLATE NOCASE, name COLLATE NOCASE",
  bre_team: " ORDER BY name COLLATE NOCASE",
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
const requireAdmin = (u) => { if (!isAdmin(u)) throw new HttpError(403, "Only RSA admins can do this."); };
const todayISO = () => new Date().toISOString().slice(0, 10);
const publicUser = (u) => ({
  id: u.id, name: u.name, email: u.email, role: u.role, member_id: u.member_id,
  must_set_password: !!u.must_set_password,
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
  if (!login || !password) throw new HttpError(400, "Enter your email (or registration number) and password.");

  const attempt = await db.prepare("SELECT failures, locked_until FROM login_attempts WHERE login = ?").bind(login).first();
  if (attempt?.locked_until && attempt.locked_until > new Date().toISOString()) {
    throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  }

  // First sign-in of the admin configured in Cloudflare secrets creates the admin account.
  const adminEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (adminEmail && login === adminEmail && env.ADMIN_PASSWORD) {
    const exists = await db.prepare("SELECT id FROM users WHERE email = ?").bind(adminEmail).first();
    if (!exists && timingSafeEqual(String(password), String(env.ADMIN_PASSWORD))) {
      await db.prepare("INSERT INTO users (name, email, role, password_hash) VALUES (?, ?, 'admin', ?)")
        .bind(env.ADMIN_NAME || "RSA Admin", adminEmail, await hashPassword(String(password), iterations(env)))
        .run();
    }
  }

  let user = await db.prepare("SELECT * FROM users WHERE email = ?").bind(login).first();
  if (!user) {
    user = await db
      .prepare("SELECT u.* FROM users u JOIN members m ON m.id = u.member_id WHERE lower(m.registration_no) = ?")
      .bind(login)
      .first();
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
    throw new HttpError(401, "That email/registration number and password don't match.");
  }

  await db.batch([
    db.prepare("DELETE FROM login_attempts WHERE login = ?").bind(login),
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").bind(user.id),
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(new Date().toISOString()),
  ]);
  const { token } = await createSession(db, user.id);
  return json(
    { user: publicUser({ ...user, must_set_password: !user.password_hash }) },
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
    db.prepare("UPDATE users SET password_hash = ?, invite_hash = NULL, updated_at = datetime('now') WHERE id = ?")
      .bind(await hashPassword(String(password), iterations(env)), user.id),
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").bind(user.id, user.token_hash),
  ]);
  return json({ ok: true });
}

const iterations = (env) => Math.min(Math.max(Number(env.PBKDF2_ITERATIONS) || 100000, 10000), 100000);

/* ---------------------------------------------------------------- dashboard */

async function stats(db, user) {
  const one = (sql, ...a) => db.prepare(sql).bind(...a).first();
  const closed = CLOSED_PIPELINE.map(() => "?").join(",");
  const [members, pipe, recent] = await Promise.all([
    one(`SELECT COUNT(*) AS total,
                SUM(status = 'Active') AS active, SUM(status = 'Pending') AS pending, SUM(status = 'Inactive') AS inactive,
                COALESCE(SUM(CASE WHEN status = 'Active' THEN capacity_mw END), 0) AS active_mw
         FROM members`),
    one(`SELECT COUNT(*) AS n, COALESCE(SUM(capacity_mw), 0) AS mw, COALESCE(SUM(value_inr), 0) AS value
         FROM pipeline WHERE stage IS NULL OR stage NOT IN (${closed})`, ...CLOSED_PIPELINE),
    db.prepare(`SELECT id, name, business_area, city, capacity_mw, status, tenure_start FROM members
                WHERE status != 'Inactive' ORDER BY COALESCE(tenure_start, created_at) DESC, id DESC LIMIT 6`).all(),
  ]);
  const base = {
    members: {
      total: members.total || 0, active: members.active || 0, pending: members.pending || 0,
      inactive: members.inactive || 0, activeMw: members.active_mw || 0,
    },
    pipeline: { open: pipe.n || 0, mw: pipe.mw || 0 },
    recentMembers: recent.results.map((r) => (isAdmin(user) ? r : only(r, MEMBER_PUBLIC_FIELDS))),
  };

  if (!isAdmin(user)) {
    const [mine, docs] = await Promise.all([
      user.member_id ? one("SELECT * FROM members WHERE id = ?", user.member_id) : null,
      listVisible(db, false).then((docs) => ({
        results: docs.filter((d) => !d.is_folder).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5),
      })),
    ]);
    return { ...base, myMember: mine ? memberSelfView(mine) : null, sharedDocuments: docs.results };
  }

  const today = todayISO();
  const in60 = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const now = new Date();
  const fyStart = `${now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1}-04-01`;
  const [revenue, expenses, streams, fyFees, renewals, areas] = await Promise.all([
    one("SELECT COALESCE(SUM(amount), 0) AS total FROM revenue"),
    one(`SELECT COALESCE(SUM(CASE WHEN status = 'Approved' THEN amount END), 0) AS approved,
                SUM(status = 'Pending') AS pending FROM expenses`),
    db.prepare("SELECT stream, COALESCE(SUM(amount), 0) AS total FROM revenue GROUP BY stream").all(),
    one("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS n FROM revenue WHERE stream = 'Membership' AND received_on >= ?", fyStart),
    db.prepare(`SELECT id, name, contact_person, mobile, fee_amount, valid_till, fee_status FROM members
                WHERE status != 'Inactive' AND length(valid_till) = 10 AND valid_till <= ?
                ORDER BY valid_till LIMIT 8`).bind(in60).all(),
    db.prepare(`SELECT COALESCE(NULLIF(business_area, ''), 'Not specified') AS area, COUNT(*) AS n
                FROM members WHERE status = 'Active' GROUP BY area ORDER BY n DESC`).all(),
  ]);
  const byStream = Object.fromEntries(REVENUE_STREAMS.map((s) => [s, 0]));
  for (const r of streams.results) byStream[REVENUE_STREAMS.includes(r.stream) ? r.stream : "Other Initiative"] += r.total;
  const pendingFees = await one(
    `SELECT COUNT(*) AS n, COALESCE(SUM(fee_amount), 0) AS amount FROM members
     WHERE status != 'Inactive' AND fee_status IN ('Pending', 'In process')`
  );

  return {
    ...base,
    pipeline: { ...base.pipeline, value: pipe.value || 0 },
    finance: {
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
    revenueByStream: byStream,
    renewals: renewals.results.map((r) => ({ ...r, overdue: r.valid_till < today })),
    businessAreas: areas.results,
  };
}

function memberSelfView(m) {
  return only(m, [...MEMBER_PUBLIC_FIELDS, "registration_no", "gst_number", "fee_amount", "fee_received_on", "valid_till", "fee_status"]);
}

async function counts(db, user) {
  if (isAdmin(user)) {
    const names = ["members", "pipeline", "revenue", "expenses", "documents", "employees", "bre26", "users"];
    const rows = await db.batch(names.map((t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`)));
    const out = Object.fromEntries(names.map((t, i) => [t, rows[i].results[0].n]));
    // Nav badge for BRE 26: stalls booked.
    out.bre26 = (await db.prepare("SELECT COUNT(*) AS n FROM bre_stalls WHERE status = 'Booked'").first().catch(() => null))?.n ?? 0;
    return out;
  }
  const [m, p] = await db.batch([
    db.prepare("SELECT COUNT(*) AS n FROM members WHERE status = 'Active'"),
    db.prepare("SELECT COUNT(*) AS n FROM pipeline WHERE member_id = ?").bind(user.member_id || -1),
  ]);
  const docs = (await listVisible(db, false)).filter((d) => !d.is_folder).length;
  return { members: m.results[0].n, documents: docs, pipeline: p.results[0].n };
}

async function search(db, user, q) {
  q = String(q || "").trim();
  if (q.length < 2) return { members: [], other: [] };
  const like = `%${q.replace(/[%_]/g, "")}%`;
  const memberSql = `SELECT id, name, business_area, contact_person, mobile, email, registration_no, status, city FROM members
     WHERE (name LIKE ?1 OR contact_person LIKE ?1 OR email LIKE ?1 OR mobile LIKE ?1 OR registration_no LIKE ?1
            OR business_area LIKE ?1 OR city LIKE ?1)
     ${isAdmin(user) ? "" : "AND status = 'Active'"}
     ORDER BY status = 'Inactive', name LIMIT 8`;
  const members = (await db.prepare(memberSql).bind(like).all()).results
    .map((r) => (isAdmin(user) ? r : only(r, MEMBER_PUBLIC_FIELDS)));

  const other = [];
  if (isAdmin(user)) {
    const sets = await db.batch([
      db.prepare("SELECT id, name AS title, role AS sub FROM employees WHERE name LIKE ?1 OR role LIKE ?1 OR phone LIKE ?1 LIMIT 4").bind(like),
      db.prepare("SELECT id, name AS title, participation AS sub FROM bre26 WHERE name LIKE ?1 OR contact_person LIKE ?1 LIMIT 4").bind(like),
      db.prepare("SELECT id, title, category AS sub, is_folder, parent_id FROM documents WHERE title LIKE ?1 OR category LIKE ?1 LIMIT 4").bind(like),
      db.prepare("SELECT id, title, stage AS sub FROM pipeline WHERE title LIKE ?1 OR location LIKE ?1 LIMIT 4").bind(like),
      db.prepare("SELECT id, name AS title, COALESCE(designation, panel) AS sub, 'speakers' AS tab FROM bre_speakers WHERE name LIKE ?1 OR organisation LIKE ?1 OR panel LIKE ?1 LIMIT 3").bind(like),
      db.prepare("SELECT id, name AS title, designation AS sub, 'guests' AS tab FROM bre_guests WHERE name LIKE ?1 OR designation LIKE ?1 LIMIT 3").bind(like),
      db.prepare("SELECT id, name AS title, responsibility AS sub, 'team' AS tab FROM bre_team WHERE name LIKE ?1 OR responsibility LIKE ?1 OR phone LIKE ?1 LIMIT 3").bind(like),
      db.prepare("SELECT id, 'Stall ' || stall_no AS title, COALESCE(booked_by, status) AS sub, 'stalls' AS tab FROM bre_stalls WHERE stall_no LIKE ?1 OR booked_by LIKE ?1 LIMIT 3").bind(like),
    ]);
    ["employees", "bre26", "documents", "pipeline", "bre26", "bre26", "bre26", "bre26"].forEach((t, i) => sets[i].results.forEach((r) => other.push({ ...r, module: t })));
  } else {
    const ql = q.toLowerCase();
    (await listVisible(db, false))
      .filter((d) => d.title.toLowerCase().includes(ql)).slice(0, 4)
      .forEach((d) => other.push({ id: d.id, title: d.title, sub: d.category, is_folder: d.is_folder, parent_id: d.parent_id, module: "documents" }));
  }
  return { members, other };
}

/* ------------------------------------------------------------ member pages */

async function memberProfile(db, user, id) {
  const m = await db.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
  const own = user.member_id === id;
  if (!m || (!isAdmin(user) && !own && m.status !== "Active")) throw new HttpError(404, "Member not found.");
  const pipeline = (isAdmin(user) || own)
    ? (await db.prepare("SELECT * FROM pipeline WHERE member_id = ? ORDER BY created_at DESC").bind(id).all()).results
    : [];
  if (!isAdmin(user)) {
    return { member: own ? memberSelfView(m) : only(m, MEMBER_PUBLIC_FIELDS), pipeline, own };
  }
  const [payments, login] = await Promise.all([
    db.prepare("SELECT * FROM revenue WHERE member_id = ? ORDER BY received_on DESC, id DESC").bind(id).all(),
    db.prepare("SELECT id, email, active, password_hash IS NOT NULL AS has_password, last_login_at FROM users WHERE member_id = ?").bind(id).first(),
  ]);
  return { member: m, pipeline, payments: payments.results, login, own };
}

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

async function usersRoute(request, env, user, id, action) {
  requireAdmin(user);
  const db = env.DB;
  const method = request.method;
  if (!id && method === "GET") {
    const { results } = await db.prepare(
      `SELECT u.id, u.name, u.email, u.role, u.member_id, u.active, u.last_login_at, u.created_at,
              u.password_hash IS NOT NULL AS has_password, m.name AS company, m.registration_no
       FROM users u LEFT JOIN members m ON m.id = u.member_id ORDER BY u.role, company, u.name`
    ).all();
    return json(results);
  }
  if (!id && method === "POST") {
    // Add another admin (RSA staff) login.
    const b = await body(request);
    const email = String(b.email || "").trim().toLowerCase();
    if (!firstEmail(email)) throw new HttpError(400, "Enter a valid email.");
    if (await db.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first()) throw new HttpError(409, "A login with this email already exists.");
    const code = newAccessCode();
    await db.prepare("INSERT INTO users (name, email, role, invite_hash) VALUES (?, ?, 'admin', ?)")
      .bind(b.name || email, email, await hashAccessCode(code)).run();
    return json({ login_email: email, access_code: code }, 201);
  }
  const uid = Number(id);
  if (action === "reset" && method === "POST") {
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(uid).first();
    if (!u) throw new HttpError(404, "Login not found.");
    if (u.member_id) {
      const m = await db.prepare("SELECT * FROM members WHERE id = ?").bind(u.member_id).first();
      return json(await issueMemberAccess(db, m));
    }
    const code = newAccessCode();
    await db.batch([
      db.prepare("UPDATE users SET password_hash = NULL, invite_hash = ?, active = 1 WHERE id = ?").bind(await hashAccessCode(code), uid),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid),
    ]);
    return json({ login_email: u.email, access_code: code });
  }
  if (!action && (method === "PUT" || method === "PATCH")) {
    if (uid === user.id) throw new HttpError(400, "You can't change your own login here.");
    const b = await body(request);
    const data = pick(b, ["active", "email", "name"]);
    if ("email" in data && data.email) {
      data.email = String(data.email).toLowerCase();
      if (!firstEmail(data.email)) throw new HttpError(400, "Enter a valid email.");
    }
    if ("active" in data) data.active = data.active ? 1 : 0;
    const row = await updateRow(db, "users", uid, data);
    if (!row.active) await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(uid).run();
    return json({ ok: true });
  }
  if (!action && method === "DELETE") {
    if (uid === user.id) throw new HttpError(400, "You can't delete your own login.");
    await db.prepare("DELETE FROM users WHERE id = ?").bind(uid).run();
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

async function memberAccess(env, user, id) {
  requireAdmin(user);
  const m = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
  if (!m) throw new HttpError(404, "Member not found.");
  return json(await issueMemberAccess(env.DB, m));
}

/* ------------------------------------------------------------ Excel import */

const IMPORT_FIELDS = [
  "registration_no", "name", "address", "contact_person", "mobile", "email", "business_area",
  "fee_amount", "tenure_start", "fee_received_on", "valid_till", "fee_status", "status", "remarks",
];

async function importMembers(request, env, user) {
  requireAdmin(user);
  const db = env.DB;
  const { rows, createLogins = true, recordFees = true } = await body(request);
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
  const admin = isAdmin(user);
  if (ADMIN_ONLY.has(table)) requireAdmin(user);

  // Members can manage only their own company's pipeline rows.
  const ownPipeline = table === "pipeline" && !admin;
  if (ownPipeline && !user.member_id) throw new HttpError(403, "No member company is linked to this login.");

  if (!id) {
    if (method === "GET") {
      let sql = `SELECT * FROM ${table}`;
      const args = [];
      if (!admin && table === "members") sql += " WHERE status = 'Active'";
      if (ownPipeline) { sql += " WHERE member_id = ?"; args.push(user.member_id); }
      sql += table === "members" ? " ORDER BY name COLLATE NOCASE" : ORDER[table] || " ORDER BY created_at DESC, id DESC";
      let { results } = await db.prepare(sql).bind(...args).all();
      if (!admin && table === "members") results = results.map((r) => only(r, MEMBER_PUBLIC_FIELDS));
      return json(results);
    }
    if (method === "POST") {
      if (!admin && !ownPipeline) throw new HttpError(403, "Only RSA admins can add this.");
      const data = pick(await body(request), await columnsOf(db, table));
      if (ownPipeline) data.member_id = user.member_id;
      if (table === "members" && data.registration_no) data.registration_no = String(data.registration_no).toUpperCase();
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
    if (ownPipeline) { sql += " AND member_id = ?"; args.push(user.member_id); }
    const row = await db.prepare(sql).bind(...args).first();
    if (!row) throw new HttpError(404, "Record not found.");
    return json(row);
  }

  if (method === "PUT" || method === "PATCH") {
    const b = await body(request);
    if (admin) {
      const data = pick(b, await columnsOf(db, table));
      if (table === "members" && data.registration_no) data.registration_no = String(data.registration_no).toUpperCase();
      return json(await updateRow(db, table, rowId, data));
    }
    if (table === "members") {
      if (rowId !== user.member_id) throw new HttpError(403, "You can only edit your own company.");
      return json(memberSelfView(await updateRow(db, "members", rowId, pick(b, MEMBER_SELF_EDIT))));
    }
    if (ownPipeline) {
      const data = pick(b, (await columnsOf(db, table)).filter((c) => c !== "member_id"));
      return json(await updateRow(db, table, rowId, data, "AND member_id = ?", [user.member_id]));
    }
    throw new HttpError(403, "Only RSA admins can change this.");
  }

  if (method === "DELETE") {
    let sql = `DELETE FROM ${table} WHERE id = ?`;
    const args = [rowId];
    if (ownPipeline) { sql += " AND member_id = ?"; args.push(user.member_id); }
    else requireAdmin(user);
    await deletePhotoOf(env, table, rowId);
    const res = await db.prepare(sql).bind(...args).run();
    if (!res.meta.changes) throw new HttpError(404, "Record not found.");
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

/* --------------------------------------------------- section names (menu) */

// Admins can rename the menu sections. Stored as one JSON object; empty = default name.
const LABEL_KEYS = ["dashboard", "my", "members", "pipeline", "revenue", "expenses", "documents", "employees", "bre26", "admin_group", "access", "import"];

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

export async function onRequest({ request, env, params, data }) {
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
      throw new HttpError(404, "Not found");
    }
    if (a === "labels" && !b) return await labelsRoute(request, env, user);
    if (a === "stats" && method === "GET") return json(await stats(env.DB, user));
    if (a === "counts" && method === "GET") return json(await counts(env.DB, user));
    if (a === "search" && method === "GET") return json(await search(env.DB, user, new URL(request.url).searchParams.get("q")));
    if (a === "users") return await usersRoute(request, env, user, b, c);
    if (a === "import" && b === "members" && method === "POST") return await importMembers(request, env, user);
    if (a === "members" && b && c === "access" && method === "POST") return await memberAccess(env, user, Number(b));
    if (a === "documents") return await documentsRoute({ request, env, user, id: b, action: c, json, HttpError });
    if (a === "bre-photo") { requireAdmin(user); return await photoRoute({ request, env, table: b, id: c, json, HttpError }); }
    if (a === "bre_stalls" && b === "bulk" && method === "POST") { requireAdmin(user); return await bulkStalls(request, env, json, HttpError); }
    if (TABLES.has(a) && !c) return await crud(request, env, user, a, b);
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

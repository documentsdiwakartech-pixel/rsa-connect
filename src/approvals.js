// Approvals: requests (purchase, payment, travel, leave, ...) approved level by level.
//
// Each request type has a workflow: an ordered list of levels. A level names who approves
// it (one person, anyone with a role, or any Super Admin) and can apply only from an amount
// upwards. When a request is submitted the matching levels are copied onto it, so later
// workflow changes don't affect requests already in progress.
//
//   GET    /api/approvals                    requests this login can see (+ workflows, people)
//   POST   /api/approvals                    new request {..., submit: true|false}
//   GET    /api/approvals/:id                one request with its history
//   PUT    /api/approvals/:id                edit a draft / returned request {..., submit}
//   POST   /api/approvals/:id/:action        approve | reject | return | withdraw | comment | trash | restore
//   DELETE /api/approvals/:id                delete for good (from Trash)
//   GET    /api/approvals/workflows          workflow settings
//   PUT    /api/approvals/workflows          save workflow settings (Super Admin)
//   GET|POST /api/approval-files/:id         list / upload attachments
//   GET|DELETE /api/approval-files/:id/:fid  view / delete an attachment
import { MAX_BYTES, TYPES, extOf, cleanName, fileResponse } from "./documents.js";

export const APPROVAL_TYPES = ["Purchase", "Payment", "Expense reimbursement", "Travel", "Leave", "Event / BRE", "Membership", "Other"];
export const PRIORITIES = ["Low", "Normal", "High", "Urgent"];
const STATUSES = ["Draft", "Pending", "Approved", "Rejected", "Returned", "Withdrawn"];

export const APPROVALS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS approval_workflows (type TEXT PRIMARY KEY, levels TEXT NOT NULL DEFAULT '[]', updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS approval_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, type TEXT NOT NULL, description TEXT,
    amount REAL, priority TEXT DEFAULT 'Normal', department TEXT, needed_by TEXT,
    requester_id INTEGER REFERENCES users(id) ON DELETE SET NULL, requester_name TEXT,
    status TEXT NOT NULL DEFAULT 'Draft', levels TEXT NOT NULL DEFAULT '[]', current_level INTEGER NOT NULL DEFAULT 0,
    submitted_at TEXT, decided_at TEXT, deleted_at TEXT,
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status)`,
  `CREATE TABLE IF NOT EXISTS approval_actions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
    level INTEGER, action TEXT NOT NULL, user_id INTEGER, user_name TEXT, comment TEXT, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_approval_actions_request ON approval_actions(request_id)`,
  `CREATE TABLE IF NOT EXISTS approval_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL, mime_type TEXT, size_bytes INTEGER, r2_key TEXT NOT NULL, uploaded_by TEXT, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS idx_approval_files_request ON approval_files(request_id)`,
];

// First run: every type starts with one level, "Management", approved by any Super Admin.
// The Employee role gets Approvals (view + create) so staff can raise requests.
export async function seedApprovals(db) {
  const done = await db.prepare("SELECT value FROM app_settings WHERE key = 'approvals_seeded'").first();
  if (done) return;
  const level = JSON.stringify([{ name: "Management", approver_type: "admin", approver_id: null, min_amount: null }]);
  const steps = APPROVAL_TYPES.map((t) => db.prepare("INSERT OR IGNORE INTO approval_workflows (type, levels) VALUES (?, ?)").bind(t, level));
  const emp = await db.prepare("SELECT id, permissions FROM roles WHERE name = 'Employee'").first();
  if (emp) {
    let p = {};
    try { p = JSON.parse(emp.permissions || "{}"); } catch {}
    p.approvals = [...new Set([...(p.approvals || []), "view", "create"])];
    steps.push(db.prepare("UPDATE roles SET permissions = ? WHERE id = ?").bind(JSON.stringify(p), emp.id));
  }
  steps.push(db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('approvals_seeded', '1')"));
  await db.batch(steps);
}

const code = (id) => `APR-${String(id).padStart(4, "0")}`;
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };

function cleanLevels(levels) {
  if (!Array.isArray(levels)) return [];
  return levels.slice(0, 10).map((l) => ({
    name: text(l?.name, 60) || "Approval",
    approver_type: ["user", "role", "admin"].includes(l?.approver_type) ? l.approver_type : "admin",
    approver_id: l?.approver_type === "admin" ? null : Number(l?.approver_id) || null,
    min_amount: l?.min_amount === "" || l?.min_amount == null || isNaN(Number(l.min_amount)) ? null : Math.max(0, Number(l.min_amount)),
  })).filter((l) => l.approver_type === "admin" || l.approver_id);
}

export async function approvalsRoute({ request, env, user, id, action, json, HttpError, can, isAdmin, waitUntil, sendMail, mailConfigured }) {
  const db = env.DB;
  const method = request.method;
  if (!["admin", "staff"].includes(user.role)) throw new HttpError(403, "Not available to your account.");
  const admin = isAdmin(user);
  const seeAll = admin || can("edit");
  // My roles, and all people and roles (to name approvers), in one round trip.
  const [mine, allUsers, allRoles] = await db.batch([
    db.prepare("SELECT role_id FROM user_roles WHERE user_id = ?").bind(user.id),
    db.prepare("SELECT id, name, email, role, active FROM users WHERE role IN ('admin', 'staff') ORDER BY name COLLATE NOCASE"),
    db.prepare("SELECT id, name FROM roles ORDER BY name COLLATE NOCASE"),
  ]);
  const myRoles = new Set(mine.results.map((r) => r.role_id));
  const ppl = { users: allUsers.results, roles: allRoles.results };
  const people = async () => ppl;
  const labelOf = (l, ppl) => (l.approver_type === "admin" ? "Super Admin"
    : l.approver_type === "role" ? `${ppl.roles.find((r) => r.id === l.approver_id)?.name || "Role"} (any)`
    : ppl.users.find((u) => u.id === l.approver_id)?.name || "Former user");
  const matches = (l) => !!l && ((l.approver_type === "admin" && admin) || (l.approver_type === "user" && l.approver_id === user.id)
    || (l.approver_type === "role" && myRoles.has(l.approver_id)));
  const involved = (r) => r.requester_id === user.id || r.levels.some((l) => matches(l));
  const shape = (row, ppl) => {
    const levels = parse(row.levels, []).map((l) => ({ ...l, label: labelOf(l, ppl) }));
    const r = { ...row, code: code(row.id), levels };
    const cur = r.status === "Pending" ? levels[r.current_level] : null;
    r.current_label = cur ? `L${r.current_level + 1} of ${levels.length} · ${cur.name}` : "";
    r.current_approver = cur ? cur.label : "";
    r.mine_to_act = !!cur && matches(cur) && !r.deleted_at;
    r.can_act = !!cur && (r.mine_to_act || admin) && !r.deleted_at;
    r.is_mine = r.requester_id === user.id;
    return r;
  };
  const load = async (rid) => {
    const row = await db.prepare("SELECT * FROM approval_requests WHERE id = ?").bind(rid).first();
    if (!row) throw new HttpError(404, "Request not found.");
    const r = shape(row, await people());
    if (!seeAll && !involved(r)) throw new HttpError(404, "Request not found.");
    return r;
  };
  const log = (rid, level, act, comment) => db.prepare("INSERT INTO approval_actions (request_id, level, action, user_id, user_name, comment) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(rid, level, act, user.id, user.name || user.email, comment || null);

  // Email the people who must act, or the requester about a decision (best effort).
  const notify = (r, kind) => {
    if (!mailConfigured(env)) return;
    waitUntil((async () => {
      const origin = (env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
      let to = [];
      let subject, body;
      if (kind === "approver") {
        const l = r.levels[r.current_level];
        if (!l) return;
        const sql = l.approver_type === "admin" ? ["SELECT email FROM users WHERE role = 'admin' AND active = 1", []]
          : l.approver_type === "user" ? ["SELECT email FROM users WHERE id = ? AND active = 1", [l.approver_id]]
          : ["SELECT u.email FROM users u JOIN user_roles ur ON ur.user_id = u.id WHERE ur.role_id = ? AND u.active = 1", [l.approver_id]];
        to = (await db.prepare(sql[0]).bind(...sql[1]).all()).results.map((x) => x.email);
        subject = `Approval needed: ${r.code} ${r.title}`;
        body = `${r.code} · ${r.type}${r.amount ? ` · ₹${Math.round(r.amount).toLocaleString("en-IN")}` : ""} · ${r.priority}\n${r.title}\nRequested by ${r.requester_name}\n\nIt is waiting for your approval (level ${r.current_level + 1} of ${r.levels.length}: ${l.name}).\nOpen: ${origin}/#/approvals/${r.id}`;
      } else {
        const req = r.requester_id && (await db.prepare("SELECT email FROM users WHERE id = ?").bind(r.requester_id).first());
        if (!req) return;
        to = [req.email];
        subject = `${r.code} ${kind.toLowerCase()}: ${r.title}`;
        body = `Your request ${r.code} "${r.title}" was ${kind.toLowerCase()} by ${user.name || user.email}.\nOpen: ${origin}/#/approvals/${r.id}`;
      }
      for (const addr of [...new Set(to)].filter((a) => a && a !== user.email)) {
        await sendMail(env, { to: addr, subject, text: `Hello,\n\n${body}\n\nRSA Connect` }).catch((e) => console.error("approval email failed", e));
      }
    })());
  };

  // ---- workflow settings
  if (id === "workflows") {
    if (method === "GET") {
      const rows = (await db.prepare("SELECT type, levels FROM approval_workflows").all()).results;
      return json({ types: APPROVAL_TYPES, workflows: Object.fromEntries(APPROVAL_TYPES.map((t) => [t, parse(rows.find((r) => r.type === t)?.levels, [])])), ...ppl });
    }
    if (method === "PUT") {
      if (!admin) throw new HttpError(403, "Only the Super Admin can change approval workflows.");
      const b = await request.json().catch(() => ({}));
      const steps = [];
      for (const t of APPROVAL_TYPES) {
        if (!b.workflows || !(t in b.workflows)) continue;
        const levels = cleanLevels(b.workflows[t]);
        steps.push(db.prepare(`INSERT INTO approval_workflows (type, levels, updated_at) VALUES (?, ?, datetime('now'))
          ON CONFLICT(type) DO UPDATE SET levels = excluded.levels, updated_at = excluded.updated_at`).bind(t, JSON.stringify(levels)));
      }
      if (steps.length) await db.batch(steps);
      return json({ ok: true });
    }
    throw new HttpError(405, "Method not allowed");
  }

  // Levels a new submission goes through: the type's workflow, minus levels below their amount.
  const levelsFor = async (type, amount) => {
    const row = await db.prepare("SELECT levels FROM approval_workflows WHERE type = ?").bind(type).first();
    let levels = parse(row?.levels, []).filter((l) => l.min_amount == null || (Number(amount) || 0) >= l.min_amount);
    if (!levels.length) levels = [{ name: "Management", approver_type: "admin", approver_id: null, min_amount: null }];
    return levels;
  };
  const readBody = async () => {
    const b = await request.json().catch(() => ({}));
    const data = {
      title: text(b.title, 160), type: APPROVAL_TYPES.includes(b.type) ? b.type : null,
      description: text(b.description, 4000) || null,
      amount: b.amount === "" || b.amount == null ? null : Number(b.amount),
      priority: PRIORITIES.includes(b.priority) ? b.priority : "Normal",
      department: text(b.department, 80) || null,
      needed_by: /^\d{4}-\d{2}-\d{2}$/.test(b.needed_by || "") ? b.needed_by : null,
    };
    if (!data.title) throw new HttpError(400, "Enter a title.");
    if (!data.type) throw new HttpError(400, "Choose the request type.");
    if (data.amount != null && (!isFinite(data.amount) || data.amount < 0)) throw new HttpError(400, "Enter a valid amount.");
    return { data, submit: !!b.submit };
  };

  // ---- list / create
  if (!id) {
    if (method === "GET") {
      const [reqs, deptRows] = await db.batch([
        db.prepare("SELECT * FROM approval_requests ORDER BY id DESC"),
        db.prepare("SELECT name FROM review_departments ORDER BY sort_order, id"),
      ]);
      const rows = reqs.results.map((r) => shape(r, ppl));
      const list = seeAll ? rows : rows.filter(involved);
      const depts = deptRows.results.map((d) => d.name);
      return json({ requests: list, types: APPROVAL_TYPES, priorities: PRIORITIES, statuses: STATUSES, departments: depts,
        users: ppl.users.map(({ id, name }) => ({ id, name })), see_all: seeAll, is_admin: admin });
    }
    if (method === "POST") {
      if (!can("create")) throw new HttpError(403, "You don't have permission to raise requests. Ask the Super Admin.");
      const { data, submit } = await readBody();
      const levels = submit ? await levelsFor(data.type, data.amount) : [];
      const row = await db.prepare(`INSERT INTO approval_requests (title, type, description, amount, priority, department, needed_by, requester_id, requester_name, status, levels, current_level, submitted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?) RETURNING id`)
        .bind(data.title, data.type, data.description, data.amount, data.priority, data.department, data.needed_by, user.id, user.name || user.email,
          submit ? "Pending" : "Draft", JSON.stringify(levels), submit ? new Date().toISOString() : null).first();
      await log(row.id, null, submit ? "Submitted" : "Created draft", null).run();
      const r = await load(row.id);
      if (submit) notify(r, "approver");
      return json(r, 201);
    }
    throw new HttpError(405, "Method not allowed");
  }

  const rid = Number(id);
  if (!Number.isInteger(rid)) throw new HttpError(400, "Invalid id");
  const r = await load(rid);

  if (!action && method === "GET") {
    const [history, files] = await db.batch([
      db.prepare("SELECT * FROM approval_actions WHERE request_id = ? ORDER BY id").bind(rid),
      db.prepare("SELECT id, file_name, size_bytes, uploaded_by, created_at FROM approval_files WHERE request_id = ? ORDER BY id").bind(rid),
    ]);
    return json({ ...r, history: history.results, files: files.results });
  }

  if (!action && method === "PUT") {
    if (!r.is_mine) throw new HttpError(403, "Only the person who raised this request can edit it.");
    if (!["Draft", "Returned"].includes(r.status) || r.deleted_at) throw new HttpError(400, "Only drafts and returned requests can be edited.");
    const { data, submit } = await readBody();
    const levels = submit ? await levelsFor(data.type, data.amount) : r.levels.map(({ label, ...l }) => l);
    await db.batch([
      db.prepare(`UPDATE approval_requests SET title = ?, type = ?, description = ?, amount = ?, priority = ?, department = ?, needed_by = ?,
        status = ?, levels = ?, current_level = 0, submitted_at = COALESCE(?, submitted_at), updated_at = datetime('now') WHERE id = ?`)
        .bind(data.title, data.type, data.description, data.amount, data.priority, data.department, data.needed_by,
          submit ? "Pending" : r.status, JSON.stringify(levels), submit ? new Date().toISOString() : null, rid),
      log(rid, null, submit ? (r.status === "Returned" ? "Resubmitted" : "Submitted") : "Edited", null),
    ]);
    const fresh = await load(rid);
    if (submit) notify(fresh, "approver");
    return json(fresh);
  }

  if (!action && method === "DELETE") {
    if (!r.deleted_at) throw new HttpError(400, "Move the request to Trash first.");
    if (!admin) throw new HttpError(403, "Only the Super Admin can delete requests for good.");
    const keys = (await db.prepare("SELECT r2_key FROM approval_files WHERE request_id = ?").bind(rid).all()).results.map((x) => x.r2_key);
    if (keys.length && env.FILES) await env.FILES.delete(keys).catch(() => {});
    await db.batch([
      db.prepare("DELETE FROM approval_files WHERE request_id = ?").bind(rid),
      db.prepare("DELETE FROM approval_actions WHERE request_id = ?").bind(rid),
      db.prepare("DELETE FROM approval_requests WHERE id = ?").bind(rid),
    ]);
    return json({ ok: true });
  }

  if (method !== "POST" || !action) throw new HttpError(405, "Method not allowed");
  const b = await request.json().catch(() => ({}));
  const comment = text(b.comment, 2000);
  const lvl = r.current_level;

  if (["approve", "reject", "return"].includes(action)) {
    if (!r.can_act) throw new HttpError(403, r.status === "Pending" ? "This request is waiting for someone else's approval." : `This request is ${r.status.toLowerCase()}.`);
    if (action !== "approve" && !comment) throw new HttpError(400, `Add a comment saying why you ${action === "reject" ? "reject" : "return"} it.`);
    const note = !r.mine_to_act && admin ? `${comment ? comment + " " : ""}(as Super Admin)` : comment;
    if (action === "approve") {
      const last = lvl + 1 >= r.levels.length;
      await db.batch([
        db.prepare(`UPDATE approval_requests SET current_level = ?, status = ?, decided_at = ?, updated_at = datetime('now') WHERE id = ? AND status = 'Pending' AND current_level = ?`)
          .bind(last ? lvl : lvl + 1, last ? "Approved" : "Pending", last ? new Date().toISOString() : null, rid, lvl),
        log(rid, lvl, "Approved", note),
      ]);
      const fresh = await load(rid);
      notify(fresh, last ? "Approved" : "approver");
      return json(fresh);
    }
    const status = action === "reject" ? "Rejected" : "Returned";
    await db.batch([
      db.prepare(`UPDATE approval_requests SET status = ?, decided_at = ?, updated_at = datetime('now') WHERE id = ? AND status = 'Pending'`)
        .bind(status, status === "Rejected" ? new Date().toISOString() : null, rid),
      log(rid, lvl, status, note),
    ]);
    const fresh = await load(rid);
    notify(fresh, status);
    return json(fresh);
  }
  if (action === "withdraw") {
    if (!r.is_mine || r.status !== "Pending") throw new HttpError(400, "Only your own pending requests can be withdrawn.");
    await db.batch([
      db.prepare("UPDATE approval_requests SET status = 'Withdrawn', updated_at = datetime('now') WHERE id = ?").bind(rid),
      log(rid, lvl, "Withdrawn", comment),
    ]);
    return json(await load(rid));
  }
  if (action === "comment") {
    if (!comment) throw new HttpError(400, "Write a comment.");
    await log(rid, r.status === "Pending" ? lvl : null, "Commented", comment).run();
    return json({ ok: true });
  }
  if (action === "trash" || action === "restore") {
    const allowed = admin || can("delete") || (r.is_mine && ["Draft", "Withdrawn", "Rejected", "Returned"].includes(r.status));
    if (!allowed) throw new HttpError(403, r.is_mine ? "Withdraw the request before moving it to Trash." : "You don't have permission to delete requests.");
    await db.batch([
      db.prepare(`UPDATE approval_requests SET deleted_at = ${action === "trash" ? "datetime('now')" : "NULL"}, updated_at = datetime('now') WHERE id = ?`).bind(rid),
      log(rid, null, action === "trash" ? "Moved to Trash" : "Restored", null),
    ]);
    return json({ ok: true });
  }
  throw new HttpError(404, "Not found");
}

// Attachments of a request. Whoever can see a request can see its files; the requester
// (while it is a draft or returned) and the Super Admin can add or remove them.
async function canSeeRequest(db, user, req, seeAll) {
  if (seeAll || req.requester_id === user.id) return true;
  const roles = new Set((await db.prepare("SELECT role_id FROM user_roles WHERE user_id = ?").bind(user.id).all()).results.map((r) => r.role_id));
  return parse(req.levels, []).some((l) => (l.approver_type === "admin" && user.role === "admin")
    || (l.approver_type === "user" && l.approver_id === user.id) || (l.approver_type === "role" && roles.has(l.approver_id)));
}

export async function approvalFilesRoute({ request, env, user, rid, fid, json, HttpError, isAdmin, seeAll }) {
  const db = env.DB;
  const id = Number(rid);
  if (!Number.isInteger(id)) throw new HttpError(400, "Invalid id");
  const req = await db.prepare("SELECT id, requester_id, status, levels FROM approval_requests WHERE id = ?").bind(id).first();
  if (!req || !(await canSeeRequest(db, user, req, seeAll))) throw new HttpError(404, "Request not found.");
  const method = request.method;
  const mayChange = isAdmin(user) || (req.requester_id === user.id && ["Draft", "Returned", "Pending"].includes(req.status));

  if (!fid) {
    if (method === "GET") {
      return json((await db.prepare("SELECT id, file_name, size_bytes, uploaded_by, created_at FROM approval_files WHERE request_id = ? ORDER BY id").bind(id).all()).results);
    }
    if (method === "POST") {
      if (!mayChange) throw new HttpError(403, "You can't add files to this request.");
      if (!env.FILES) throw new HttpError(500, "File storage (R2 bucket) isn't connected.");
      const name = cleanName(new URL(request.url).searchParams.get("name")) || "file";
      const size = Number(request.headers.get("content-length") || 0);
      if (!size) throw new HttpError(400, "The file is empty.");
      if (size > MAX_BYTES) throw new HttpError(413, "Files can be up to 95 MB each.");
      const ext = extOf(name);
      const mime = TYPES[ext] || "application/octet-stream";
      const key = `approval-files/${id}/${crypto.randomUUID()}${ext ? "." + ext : ""}`;
      await env.FILES.put(key, request.body, { httpMetadata: { contentType: mime } });
      try {
        return json(await db.prepare(`INSERT INTO approval_files (request_id, file_name, mime_type, size_bytes, r2_key, uploaded_by)
          VALUES (?, ?, ?, ?, ?, ?) RETURNING id, file_name, size_bytes, uploaded_by, created_at`)
          .bind(id, name, mime, size, key, user.name || user.email).first(), 201);
      } catch (err) { await env.FILES.delete(key); throw err; }
    }
    throw new HttpError(405, "Method not allowed");
  }
  const file = await db.prepare("SELECT * FROM approval_files WHERE id = ? AND request_id = ?").bind(Number(fid), id).first();
  if (!file) throw new HttpError(404, "File not found.");
  if (method === "GET") {
    const obj = env.FILES ? await env.FILES.get(file.r2_key) : null;
    if (!obj) throw new HttpError(404, "The file is missing from storage.");
    return fileResponse(obj, file.file_name, file.file_name, new URL(request.url));
  }
  if (method === "DELETE") {
    if (!mayChange) throw new HttpError(403, "You can't remove files from this request.");
    await db.prepare("DELETE FROM approval_files WHERE id = ?").bind(file.id).run();
    if (env.FILES) await env.FILES.delete(file.r2_key).catch(() => {});
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

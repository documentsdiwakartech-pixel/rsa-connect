// Department Review: one daily report per department (its updates, health,
// open issues and the head's remarks).
//
// Who sees what: the Super Admin and roles with the review "approve" right see every
// department. Everyone else sees only the departments they belong to (department_members,
// set in Users & access).
//
//   GET /api/review_departments  departments this person can see (+ their team)
//   writes to review_departments go through the generic CRUD, for people who see all
//   GET    /api/review/reports?date=YYYY-MM-DD          reports for one day
//   GET    /api/review/reports?from=YYYY-MM-DD&to=...   reports in a range (month view)
//   PUT    /api/review/reports                          create or update {department_id, report_date, ...}
//   DELETE /api/review/reports/:id

export const REVIEW_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS review_departments (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, head TEXT, color TEXT, items TEXT, sort_order INTEGER DEFAULT 0, active TEXT DEFAULT 'Yes', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS review_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, department_id INTEGER NOT NULL REFERENCES review_departments(id) ON DELETE CASCADE, report_date TEXT NOT NULL, status TEXT DEFAULT 'Draft', health TEXT, items TEXT, remarks TEXT, open_issues TEXT, filed_by TEXT, submitted_at TEXT, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_review_reports_day ON review_reports(department_id, report_date)`,
  `CREATE INDEX IF NOT EXISTS idx_review_reports_date ON review_reports(report_date)`,
  `CREATE TABLE IF NOT EXISTS department_members (department_id INTEGER NOT NULL REFERENCES review_departments(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (department_id, user_id))`,
  `CREATE INDEX IF NOT EXISTS idx_department_members_user ON department_members(user_id)`,
];

// The department ids a person may see, or null for all of them.
export async function reviewScope(db, user, all) {
  if (all) return null;
  const { results } = await db.prepare("SELECT department_id FROM department_members WHERE user_id = ?").bind(user.id).all();
  return new Set(results.map((r) => r.department_id));
}

// Puts each employee login in the department that matches their job, using what the admin
// already keeps in RSA Connect:
//   - a department's "Head (employee)" is that person's login (matched by name), and
//   - an Employees record whose Role names a department (e.g. "Graphic Designer") links
//     the login with the same email or name.
// It only adds people; the Departments ticks in Users & access can still be changed by hand.
// Pass { employeeId } or { departmentId } to look at just that record.
export async function syncDepartmentMembers(db, { employeeId, departmentId } = {}) {
  const sameName = (a, b) => `lower(trim(${a})) = lower(trim(${b}))`;
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO department_members (department_id, user_id)
      SELECT d.id, u.id FROM review_departments d JOIN users u ON u.role = 'staff' AND u.active = 1 AND ${sameName("u.name", "d.head")}
      WHERE trim(coalesce(d.head, '')) != ''${departmentId ? " AND d.id = ?1" : employeeId ? " AND 0" : ""}`).bind(...(departmentId ? [departmentId] : [])),
    db.prepare(`INSERT OR IGNORE INTO department_members (department_id, user_id)
      SELECT d.id, u.id FROM employees e
        JOIN review_departments d ON trim(coalesce(e.role, '')) != '' AND (${sameName("e.role", "d.name")} OR instr(lower(e.role), lower(d.name)) > 0)
        JOIN users u ON u.role = 'staff' AND u.active = 1 AND ((trim(coalesce(e.email, '')) != '' AND lower(trim(e.email)) = u.email) OR ${sameName("e.name", "u.name")})
      WHERE coalesce(e.status, '') != 'Left'${employeeId ? " AND e.id = ?1" : departmentId ? " AND d.id = ?1" : ""}`).bind(...(employeeId ? [employeeId] : departmentId ? [departmentId] : [])),
  ]);
}

// GET /api/review_departments[/:id], limited to the person's own departments.
export async function departmentsRoute({ db, user, all, id, json, HttpError }) {
  const where = all ? "" : " WHERE id IN (SELECT department_id FROM department_members WHERE user_id = ?1)";
  const args = all ? [] : [user.id];
  const [deps, team] = await db.batch([
    db.prepare(`SELECT * FROM review_departments${where} ORDER BY sort_order, id`).bind(...args),
    db.prepare(`SELECT dm.department_id, u.id, u.name, u.email FROM department_members dm JOIN users u ON u.id = dm.user_id
                WHERE u.active = 1 ORDER BY u.name COLLATE NOCASE`),
  ]);
  const rows = deps.results.map((d) => ({ ...d, team: team.results.filter((t) => t.department_id === d.id).map((t) => ({ id: t.id, name: t.name || t.email })) }));
  if (id) {
    const row = rows.find((d) => d.id === Number(id));
    if (!row) throw new HttpError(404, "Not found");
    return json(row);
  }
  return json(rows);
}

// The RSA roles and their key responsibilities, added once on first use.
const DEFAULT_DEPARTMENTS = [
  ["Research Officer", "Blue", ["Industry Research", "Policy & Regulatory Analysis", "Data Collection & Knowledge Sharing", "Industry Representation & Development"]],
  ["Office Key Person", "Gray", ["Office Administration", "Member Support & Coordination", "Documentation Support", "Correspondence"]],
  ["Digital Marketing", "Pink", ["Social Media Management", "Content Creation & Promotion", "Digital Branding & Membership Growth", "Website & Performance Monitoring"]],
  ["Graphic Designer", "Purple", ["Creative Design & Branding", "Social Media Creatives", "Event & Publication Designing", "Visual Communication & Coordination"]],
  ["Account Executive", "Green", ["Financial Record Management", "Billing & Payment Management", "Accounts & Financial Reporting", "Taxation & Statutory Compliance"]],
  ["Office & Field Executive", "Amber", ["Field Visits & Member Coordination", "Membership Development", "Industry Information & Issue Collection", "Association Activities & Follow-up"]],
  ["CEO", "Orange", ["Strategic Leadership & Vision", "Government & Industry Relations", "Membership & Business Development", "Organisational Management & Performance"]],
  ["CTO", "Teal", ["Technology & Innovation", "Technical Guidance & Support", "Industry Standards & Policy Support", "Technology Development & Knowledge Sharing"]],
];

export async function seedDepartments(db) {
  const done = await db.prepare("SELECT value FROM app_settings WHERE key = 'review_seeded'").first();
  if (done) return;
  const n = (await db.prepare("SELECT COUNT(*) AS n FROM review_departments").first()).n;
  const stmts = n ? [] : DEFAULT_DEPARTMENTS.map(([name, color, items], i) =>
    db.prepare("INSERT INTO review_departments (name, color, items, sort_order) VALUES (?, ?, ?, ?)").bind(name, color, items.join("\n"), i + 1));
  stmts.push(db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES ('review_seeded', '1')"));
  await db.batch(stmts);
}

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const parseItems = (s) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const out = (r) => r && { ...r, items: parseItems(r.items) };

export async function reviewRoute({ request, env, user, sub, id, json, HttpError, scope }) {
  const db = env.DB;
  const mine = (deptId) => !scope || scope.has(Number(deptId));
  if (sub !== "reports") throw new HttpError(404, "Not found");
  const method = request.method;

  if (method === "GET" && !id) {
    const q = new URL(request.url).searchParams;
    if (isDate(q.get("date"))) {
      const { results } = await db.prepare("SELECT * FROM review_reports WHERE report_date = ?").bind(q.get("date")).all();
      return json(results.filter((r) => mine(r.department_id)).map(out));
    }
    if (isDate(q.get("from")) && isDate(q.get("to"))) {
      const { results } = await db.prepare(`SELECT id, department_id, report_date, status, health,
          (open_issues IS NOT NULL AND trim(open_issues) != '') AS has_issues FROM review_reports
        WHERE report_date BETWEEN ? AND ? ORDER BY report_date`).bind(q.get("from"), q.get("to")).all();
      return json(results.filter((r) => mine(r.department_id)));
    }
    throw new HttpError(400, "Give a date (YYYY-MM-DD) or a from/to range.");
  }

  if (method === "PUT" && !id) {
    let b;
    try { b = await request.json(); } catch { throw new HttpError(400, "Invalid JSON body."); }
    const dept = Number(b.department_id);
    if (!Number.isInteger(dept) || !(await db.prepare("SELECT id FROM review_departments WHERE id = ?").bind(dept).first())) throw new HttpError(400, "Choose a department.");
    if (!mine(dept)) throw new HttpError(403, "You can only file reports for your own department.");
    if (!isDate(b.report_date)) throw new HttpError(400, "Choose a report date.");
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 60)
      .map((x) => ({ label: text(x?.label, 200), value: text(x?.value, 500), info: text(x?.info, 2000) }))
      .filter((x) => x.label || x.value || x.info);
    const status = b.status === "Submitted" ? "Submitted" : "Draft";
    const health = ["On track", "Needs attention"].includes(b.health) ? b.health : null;
    if (status === "Submitted" && !health) throw new HttpError(400, "Choose the health (On track or Needs attention) before submitting.");
    const row = await db.prepare(`INSERT INTO review_reports (department_id, report_date, status, health, items, remarks, open_issues, filed_by, submitted_at)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, CASE WHEN ?3 = 'Submitted' THEN datetime('now') END)
      ON CONFLICT(department_id, report_date) DO UPDATE SET status = ?3, health = ?4, items = ?5, remarks = ?6, open_issues = ?7, filed_by = ?8,
        submitted_at = CASE WHEN ?3 = 'Submitted' THEN COALESCE(review_reports.submitted_at, datetime('now')) END, updated_at = datetime('now')
      RETURNING *`)
      .bind(dept, b.report_date, status, health, JSON.stringify(items), text(b.remarks, 5000) || null, text(b.open_issues, 5000) || null, user.name || user.email)
      .first();
    return json(out(row));
  }

  if (method === "DELETE" && id) {
    const rep = await db.prepare("SELECT department_id FROM review_reports WHERE id = ?").bind(Number(id)).first();
    if (!rep || !mine(rep.department_id)) throw new HttpError(404, "Report not found.");
    const res = await db.prepare("DELETE FROM review_reports WHERE id = ?").bind(Number(id)).run();
    if (!res.meta.changes) throw new HttpError(404, "Report not found.");
    return json({ ok: true });
  }
  throw new HttpError(405, "Method not allowed");
}

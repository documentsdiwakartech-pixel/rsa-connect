// REST API backed by Cloudflare D1 (binding name: DB).
//
//   GET    /api/stats            dashboard figures
//   GET    /api/counts           record count per table (sidebar badges)
//   GET    /api/:table           list records, newest first
//   POST   /api/:table           create a record
//   PUT    /api/:table/:id       update a record
//   DELETE /api/:table/:id       delete a record

const TABLES = ["members", "contacts", "pipeline", "revenue", "expenses", "documents", "employees", "bre26"];
const CLOSED_STAGES = ["Won", "Lost"];
const REVENUE_STREAMS = ["Membership", "Events", "Legal Cases", "Other Initiative"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// Column whitelist comes from the live schema, so adding a column with
// ALTER TABLE is enough for the API to accept it.
const columnCache = new Map();
async function columnsOf(db, table) {
  if (!columnCache.has(table)) {
    const { results } = await db.prepare(`PRAGMA table_info(${table})`).all();
    columnCache.set(table, results.map((c) => c.name).filter((n) => !["id", "created_at", "updated_at"].includes(n)));
  }
  return columnCache.get(table);
}

function pick(body, columns) {
  const out = {};
  for (const col of columns) {
    if (Object.prototype.hasOwnProperty.call(body, col)) {
      const v = body[col];
      out[col] = v === "" || v === undefined ? null : v;
    }
  }
  return out;
}

async function stats(db) {
  const one = (sql, ...args) => db.prepare(sql).bind(...args).first();
  const closed = CLOSED_STAGES.map(() => "?").join(",");
  const [members, pipeOpen, pipeWon, revenue, expenses, streams, recent] = await Promise.all([
    one(`SELECT COUNT(*) AS total,
                SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) AS active,
                COALESCE(SUM(capacity_mw), 0) AS mw
         FROM members`),
    one(`SELECT COUNT(*) AS n, COALESCE(SUM(value_inr), 0) AS value FROM pipeline
         WHERE stage IS NULL OR stage NOT IN (${closed})`, ...CLOSED_STAGES),
    one(`SELECT COALESCE(SUM(value_inr), 0) AS value FROM pipeline WHERE stage = 'Won'`),
    one(`SELECT COALESCE(SUM(amount), 0) AS total FROM revenue`),
    one(`SELECT COALESCE(SUM(CASE WHEN status = 'Approved' THEN amount ELSE 0 END), 0) AS approved,
                SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending
         FROM expenses`),
    db.prepare(`SELECT stream, COALESCE(SUM(amount), 0) AS total FROM revenue GROUP BY stream`).all(),
    db.prepare(`SELECT id, name, member_type, city, capacity_mw, status, created_at
                FROM members ORDER BY created_at DESC, id DESC LIMIT 6`).all(),
  ]);

  const byStream = Object.fromEntries(REVENUE_STREAMS.map((s) => [s, 0]));
  for (const row of streams.results) {
    const key = REVENUE_STREAMS.includes(row.stream) ? row.stream : "Other Initiative";
    byStream[key] += row.total;
  }

  return {
    members: { total: members.total || 0, active: members.active || 0, mw: members.mw || 0 },
    pipeline: { open: pipeOpen.n || 0, openValue: pipeOpen.value || 0, wonValue: pipeWon.value || 0 },
    finance: {
      revenue: revenue.total || 0,
      approvedExpenses: expenses.approved || 0,
      net: (revenue.total || 0) - (expenses.approved || 0),
      awaitingApproval: expenses.pending || 0,
    },
    revenueByStream: byStream,
    recentMembers: recent.results,
  };
}

async function counts(db) {
  const rows = await db.batch(TABLES.map((t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`)));
  return Object.fromEntries(TABLES.map((t, i) => [t, rows[i].results[0].n]));
}

export async function onRequest({ request, env, params }) {
  const db = env.DB;
  if (!db) return json({ error: "D1 binding 'DB' is not configured for this Pages project." }, 500);

  const [resource, id, ...rest] = params.path || [];
  const method = request.method;

  try {
    if (resource === "stats" && method === "GET") return json(await stats(db));
    if (resource === "counts" && method === "GET") return json(await counts(db));

    if (!TABLES.includes(resource) || rest.length) return json({ error: "Not found" }, 404);
    const table = resource;

    if (!id) {
      if (method === "GET") {
        const { results } = await db.prepare(`SELECT * FROM ${table} ORDER BY created_at DESC, id DESC`).all();
        return json(results);
      }
      if (method === "POST") {
        const data = pick(await request.json(), await columnsOf(db, table));
        const cols = Object.keys(data);
        if (!cols.length) return json({ error: "No valid fields supplied" }, 400);
        const row = await db
          .prepare(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")}) RETURNING *`)
          .bind(...Object.values(data))
          .first();
        return json(row, 201);
      }
      return json({ error: "Method not allowed" }, 405);
    }

    const rowId = Number(id);
    if (!Number.isInteger(rowId)) return json({ error: "Invalid id" }, 400);

    if (method === "GET") {
      const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(rowId).first();
      return row ? json(row) : json({ error: "Not found" }, 404);
    }
    if (method === "PUT" || method === "PATCH") {
      const data = pick(await request.json(), await columnsOf(db, table));
      const cols = Object.keys(data);
      if (!cols.length) return json({ error: "No valid fields supplied" }, 400);
      const row = await db
        .prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = datetime('now')
                  WHERE id = ? RETURNING *`)
        .bind(...Object.values(data), rowId)
        .first();
      return row ? json(row) : json({ error: "Not found" }, 404);
    }
    if (method === "DELETE") {
      const res = await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(rowId).run();
      return res.meta.changes ? json({ ok: true }) : json({ error: "Not found" }, 404);
    }
    return json({ error: "Method not allowed" }, 405);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    if (/no such table/i.test(msg)) {
      return json({ error: "Database tables are missing. Run schema.sql against your D1 database (see README)." }, 500);
    }
    return json({ error: msg }, 500);
  }
}

// Rajasthan Solar Association — registry front end.
// Every section is described in MODULES; forms, tables and search are generated from it.
// To add a field: add a column in schema.sql (ALTER TABLE on the live DB) and a field entry here.

const MEMBER_TYPES = ["Developer", "EPC Contractor", "Manufacturer", "Distributor", "Consultant", "Installer", "Other"];
const STREAMS = ["Membership", "Events", "Legal Cases", "Other Initiative"];
const STAGES = ["Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];

const MODULES = {
  members: {
    label: "Members", singular: "member", title: "name",
    lede: "Every company registered with the association.",
    fields: [
      { key: "name", label: "Company name", required: true, full: true },
      { key: "member_type", label: "Type", type: "select", options: MEMBER_TYPES },
      { key: "status", label: "Status", type: "select", options: ["Active", "Inactive", "Pending"], default: "Active" },
      { key: "tier", label: "Membership tier", type: "select", options: ["Patron", "Corporate", "Associate", "Individual"] },
      { key: "capacity_mw", label: "Capacity (MW)", type: "number", step: "0.01" },
      { key: "city", label: "City" },
      { key: "district", label: "District" },
      { key: "gst_number", label: "GST number" },
      { key: "joined_on", label: "Joined on", type: "date" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "member_type", "city", "capacity_mw", "tier", "status"],
    sum: { key: "capacity_mw", label: "MW total", fmt: "mw" },
  },
  contacts: {
    label: "Contacts", singular: "contact", title: "name",
    lede: "People at member companies.",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "member_id", label: "Company", type: "member" },
      { key: "designation", label: "Designation" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email", full: true },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "member_id", "designation", "phone", "email"],
  },
  pipeline: {
    label: "Pipeline", singular: "pipeline item", title: "title",
    lede: "Deals and opportunities in progress.",
    fields: [
      { key: "title", label: "Deal / project", required: true, full: true },
      { key: "member_id", label: "Member", type: "member" },
      { key: "stage", label: "Stage", type: "select", options: STAGES, default: "Lead" },
      { key: "value_inr", label: "Value (₹)", type: "number", step: "1" },
      { key: "capacity_mw", label: "Capacity (MW)", type: "number", step: "0.01" },
      { key: "expected_close", label: "Expected close", type: "date" },
      { key: "owner", label: "Owner" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["title", "member_id", "stage", "value_inr", "capacity_mw", "expected_close"],
    sum: { key: "value_inr", label: "Total value", fmt: "inr" },
  },
  revenue: {
    label: "Revenue", singular: "revenue entry", title: "payer",
    lede: "Money received, by stream.",
    fields: [
      { key: "received_on", label: "Received on", type: "date", default: () => today() },
      { key: "stream", label: "Stream", type: "select", options: STREAMS, required: true, default: "Membership" },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1", required: true },
      { key: "member_id", label: "Member", type: "member" },
      { key: "payer", label: "Received from" },
      { key: "payment_mode", label: "Payment mode", type: "select", options: ["Bank transfer", "UPI", "Cheque", "Cash", "Other"] },
      { key: "reference", label: "Reference / receipt no.", full: true },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["received_on", "stream", "payer", "member_id", "payment_mode", "amount"],
    sum: { key: "amount", label: "Total", fmt: "inr" },
  },
  expenses: {
    label: "Expenses", singular: "expense", title: "description",
    lede: "Spending, with an approval status.",
    fields: [
      { key: "description", label: "Description", required: true, full: true },
      { key: "spent_on", label: "Date", type: "date", default: () => today() },
      { key: "category", label: "Category", type: "select", options: ["Events", "Office", "Legal", "Travel", "Salaries", "Marketing", "Other"] },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1", required: true },
      { key: "paid_to", label: "Paid to" },
      { key: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Rejected"], default: "Pending" },
      { key: "approved_by", label: "Approved by" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["spent_on", "description", "category", "paid_to", "status", "amount"],
    sum: { key: "amount", label: "Total", fmt: "inr" },
  },
  documents: {
    label: "Documents", singular: "document", title: "title",
    lede: "Links to agreements, certificates, filings and minutes.",
    fields: [
      { key: "title", label: "Title", required: true, full: true },
      { key: "category", label: "Category", type: "select", options: ["Agreement", "Certificate", "Invoice", "Legal", "Minutes", "Policy", "Other"] },
      { key: "doc_date", label: "Date", type: "date" },
      { key: "member_id", label: "Related member", type: "member" },
      { key: "url", label: "Link (Google Drive, etc.)", type: "url", full: true },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["title", "category", "member_id", "doc_date", "url"],
  },
  employees: {
    label: "Employees", singular: "employee", title: "name",
    lede: "Association staff.",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "role", label: "Role" },
      { key: "status", label: "Status", type: "select", options: ["Active", "On leave", "Left"], default: "Active" },
      { key: "joined_on", label: "Joined on", type: "date" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "monthly_salary", label: "Monthly salary (₹)", type: "number", step: "1" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "role", "phone", "joined_on", "status", "monthly_salary"],
  },
  bre26: {
    label: "BRE 26", singular: "BRE 26 entry", title: "name",
    lede: "Exhibitors, sponsors, delegates and speakers for BRE 2026.",
    fields: [
      { key: "name", label: "Organisation / name", required: true, full: true },
      { key: "participation", label: "Participation", type: "select", options: ["Exhibitor", "Sponsor", "Delegate", "Speaker", "Partner", "Visitor"] },
      { key: "member_id", label: "Member (if any)", type: "member" },
      { key: "contact_person", label: "Contact person" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1" },
      { key: "payment_status", label: "Payment", type: "select", options: ["Pending", "Partial", "Paid", "Complimentary"], default: "Pending" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "participation", "contact_person", "phone", "payment_status", "amount"],
    sum: { key: "amount", label: "Total", fmt: "inr" },
  },
};

const PILL = {
  Active: "ok", Approved: "ok", Won: "ok", Paid: "ok",
  Inactive: "dim", Left: "dim", Complimentary: "dim",
  Rejected: "bad", Lost: "bad",
};

/* ---------- helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toISOString().slice(0, 10);
const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
const num = (n) => (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (s) => (s ? new Date(s + (s.length === 10 ? "T00:00:00" : "Z")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

async function api(path, opts = {}) {
  const res = await fetch("/api/" + path, {
    ...opts,
    headers: { "content-type": "application/json", ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function toast(msg, isError = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (isError ? " error" : "");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = "toast"), 2600);
}

/* ---------- state ---------- */
const state = { counts: {}, members: [], rows: {}, query: "", sort: null };
const memberName = (id) => state.members.find((m) => m.id === Number(id))?.name || "";

async function refreshCounts() {
  try { state.counts = await api("counts"); } catch { state.counts = {}; }
  renderNav();
}
async function loadMembers() {
  state.members = await api("members");
  state.members.sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------- navigation ---------- */
function currentRoute() {
  const r = location.hash.replace(/^#\/?/, "");
  return MODULES[r] ? r : "dashboard";
}

function renderNav() {
  const route = currentRoute();
  const link = (key, label, count) =>
    `<a href="#/${key === "dashboard" ? "" : key}" class="${route === key ? "active" : ""}">
       <span>${label}</span>${count === undefined ? "" : `<span class="count">${count}</span>`}
     </a>`;
  $("#nav").innerHTML =
    link("dashboard", "Dashboard") +
    Object.entries(MODULES).map(([k, m]) => link(k, m.label, state.counts[k] ?? 0)).join("");
}

/* ---------- dashboard ---------- */
const card = (value, label, cls = "") => `<div class="card"><div class="value ${cls}">${value}</div><div class="label">${label}</div></div>`;

async function renderDashboard(view) {
  let s;
  try {
    s = await api("stats");
  } catch (e) {
    view.innerHTML = `<div class="page-head"><div><h1>Association overview</h1></div></div><div class="banner">${esc(e.message)}</div>`;
    return;
  }
  const recent = s.recentMembers.length
    ? `<div class="recent">${s.recentMembers.map((m) => `
        <div class="recent-row" data-member="${m.id}">
          <div><b>${esc(m.name)}</b><div class="meta">${esc([m.member_type, m.city].filter(Boolean).join(" · "))}</div></div>
          <div class="meta">${num(m.capacity_mw)} MW</div>
          <span class="pill ${PILL[m.status] || ""}">${esc(m.status || "—")}</span>
        </div>`).join("")}</div>`
    : `<div class="empty">No members yet. <a href="#/members" data-add="members">Add your first member</a> from the Members tab.</div>`;

  view.innerHTML = `
    <div class="page-head"><div>
      <h1>Association overview</h1>
      <p class="lede">A snapshot of members, capacity, and active deals.</p>
    </div></div>
    <div class="cards">
      ${card(num(s.members.total), "Registered members")}
      ${card(num(s.members.active), "Active members")}
      ${card(num(s.members.mw), "MW capacity across members")}
      ${card(num(s.pipeline.open), "Open pipeline items")}
    </div>
    <h2 class="section">Pipeline value</h2>
    <div class="cards">
      ${card(inr(s.pipeline.openValue), "In open deals")}
      ${card(inr(s.pipeline.wonValue), "Closed &amp; won")}
    </div>
    <h2 class="section">Finances</h2>
    <div class="cards">
      ${card(inr(s.finance.revenue), "Total revenue, all streams")}
      ${card(inr(s.finance.approvedExpenses), "Approved expenses")}
      ${card(inr(s.finance.net), "Net balance", s.finance.net < 0 ? "neg" : "")}
      ${card(num(s.finance.awaitingApproval), "Awaiting approval")}
    </div>
    <h2 class="section">Revenue by stream</h2>
    <div class="cards">${STREAMS.map((st) => card(inr(s.revenueByStream[st]), st)).join("")}</div>
    <h2 class="section">Recently added members</h2>
    ${recent}`;

  view.querySelectorAll("[data-member]").forEach((el) =>
    el.addEventListener("click", async () => {
      const row = state.members.find((m) => m.id === Number(el.dataset.member)) || (await api("members/" + el.dataset.member));
      openForm("members", row);
    }));
  const add = view.querySelector("[data-add]");
  if (add) add.addEventListener("click", (e) => { e.preventDefault(); location.hash = "#/members"; setTimeout(() => openForm("members"), 50); });
}

/* ---------- module list ---------- */
function cell(mod, key, row) {
  const f = mod.fields.find((x) => x.key === key) || {};
  const v = row[key];
  if (v === null || v === undefined || v === "") return { html: '<span style="color:var(--dim)">—</span>' };
  if (f.type === "member") return { html: esc(memberName(v)) };
  if (f.type === "date") return { html: esc(date(v)) };
  if (f.type === "url") return { html: `<a href="${esc(v)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Open ↗</a>` };
  if (f.type === "number") return { html: /₹/.test(f.label) ? inr(v) : num(v), num: true };
  if (f.type === "select" && ["status", "stage", "payment_status"].includes(key)) return { html: `<span class="pill ${PILL[v] || ""}">${esc(v)}</span>` };
  return { html: esc(v), wrap: String(v).length > 40 };
}

function filteredRows(key) {
  const mod = MODULES[key];
  const q = state.query.trim().toLowerCase();
  let rows = state.rows[key] || [];
  if (q) {
    rows = rows.filter((r) =>
      mod.fields.some((f) => String(f.type === "member" ? memberName(r[f.key]) : r[f.key] ?? "").toLowerCase().includes(q)));
  }
  if (state.sort && state.sort.module === key) {
    const { col, dir } = state.sort;
    const f = mod.fields.find((x) => x.key === col) || {};
    const val = (r) => (f.type === "member" ? memberName(r[col]) : r[col]);
    rows = [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null || x === "") return 1;
      if (y == null || y === "") return -1;
      return (f.type === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  return rows;
}

async function renderModule(view, key) {
  const mod = MODULES[key];
  view.innerHTML = `
    <div class="page-head">
      <div><h1>${mod.label}</h1><p class="lede">${mod.lede}</p></div>
      <button class="btn btn-primary" id="add-btn">+ Add ${mod.singular}</button>
    </div>
    <div class="toolbar">
      <input class="search" id="search" type="search" placeholder="Search ${mod.label.toLowerCase()}…" value="${esc(state.query)}" />
      <span class="summary" id="summary"></span>
    </div>
    <div id="list"></div>`;
  $("#add-btn").addEventListener("click", () => openForm(key));
  $("#search").addEventListener("input", (e) => { state.query = e.target.value; drawList(key); });

  try {
    state.rows[key] = await api(key);
  } catch (e) {
    $("#list").innerHTML = `<div class="banner">${esc(e.message)}</div>`;
    return;
  }
  drawList(key);
}

function drawList(key) {
  const mod = MODULES[key];
  const list = $("#list");
  if (!list) return;
  const all = state.rows[key] || [];
  const rows = filteredRows(key);

  let summary = `<b>${rows.length}</b> of ${all.length}`;
  if (mod.sum) {
    const total = rows.reduce((s, r) => s + (Number(r[mod.sum.key]) || 0), 0);
    summary += ` · ${mod.sum.label} <b>${mod.sum.fmt === "inr" ? inr(total) : num(total)}</b>`;
  }
  $("#summary").innerHTML = all.length ? summary : "";

  if (!all.length) {
    list.innerHTML = `<div class="empty">No ${mod.label.toLowerCase()} yet. <a href="#" id="empty-add">Add the first ${mod.singular}</a>.</div>`;
    $("#empty-add").addEventListener("click", (e) => { e.preventDefault(); openForm(key); });
    return;
  }
  if (!rows.length) {
    list.innerHTML = `<div class="empty">Nothing matches “${esc(state.query)}”.</div>`;
    return;
  }

  const head = mod.columns.map((c) => {
    const f = mod.fields.find((x) => x.key === c);
    const arrow = state.sort?.module === key && state.sort.col === c ? (state.sort.dir > 0 ? " ↑" : " ↓") : "";
    return `<th data-col="${c}" class="${f.type === "number" ? "num" : ""}">${esc(f.label.replace(/ \(.*\)$/, ""))}${arrow}</th>`;
  }).join("");
  const body = rows.map((r) => `<tr data-id="${r.id}">${mod.columns.map((c) => {
    const x = cell(mod, c, r);
    return `<td class="${x.num ? "num" : ""} ${x.wrap ? "wrap" : ""}">${x.html}</td>`;
  }).join("")}</tr>`).join("");

  list.innerHTML = `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  list.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => {
    const col = th.dataset.col;
    const dir = state.sort?.module === key && state.sort.col === col ? -state.sort.dir : 1;
    state.sort = { module: key, col, dir };
    drawList(key);
  }));
  list.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => {
    openForm(key, all.find((r) => r.id === Number(tr.dataset.id)));
  }));
}

/* ---------- add / edit form ---------- */
let formCtx = null;

function fieldHtml(f, value) {
  const id = "f-" + f.key;
  const req = f.required ? ' <span class="req">*</span>' : "";
  const v = value ?? "";
  let input;
  if (f.type === "select") {
    input = `<select id="${id}" name="${f.key}"><option value="">—</option>${f.options.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  } else if (f.type === "member") {
    input = `<select id="${id}" name="${f.key}"><option value="">—</option>${state.members.map((m) => `<option value="${m.id}" ${m.id === Number(v) ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>`;
  } else if (f.type === "textarea") {
    input = `<textarea id="${id}" name="${f.key}">${esc(v)}</textarea>`;
  } else {
    input = `<input id="${id}" name="${f.key}" type="${f.type || "text"}" value="${esc(v)}" ${f.step ? `step="${f.step}" min="0"` : ""} ${f.required ? "required" : ""} />`;
  }
  return `<div class="field ${f.full ? "full" : ""}"><label for="${id}">${esc(f.label)}${req}</label>${input}</div>`;
}

async function openForm(key, row = null) {
  const mod = MODULES[key];
  if (mod.fields.some((f) => f.type === "member")) { try { await loadMembers(); } catch {} }
  formCtx = { key, row };
  $("#dialog-title").textContent = row ? `Edit ${mod.singular}` : `Add ${mod.singular}`;
  $("#form-fields").innerHTML = mod.fields.map((f) => {
    const def = typeof f.default === "function" ? f.default() : f.default;
    return fieldHtml(f, row ? row[f.key] : def);
  }).join("");
  $("#form-error").textContent = "";
  $("#delete-btn").style.visibility = row ? "visible" : "hidden";
  $("#dialog").showModal();
  $("#form-fields input, #form-fields select")?.focus();
}

async function saveForm(e) {
  e.preventDefault();
  const { key, row } = formCtx;
  const mod = MODULES[key];
  const data = {};
  for (const f of mod.fields) {
    let v = $("#form").elements[f.key].value.trim();
    if (f.required && !v) {
      $("#form-error").textContent = `${f.label} is required.`;
      $("#form").elements[f.key].focus();
      return;
    }
    if ((f.type === "number" || f.type === "member") && v !== "") v = Number(v);
    data[f.key] = v === "" ? null : v;
  }
  $("#save-btn").disabled = true;
  try {
    if (row) await api(`${key}/${row.id}`, { method: "PUT", body: data });
    else await api(key, { method: "POST", body: data });
    $("#dialog").close();
    toast(row ? "Saved" : `${mod.singular[0].toUpperCase() + mod.singular.slice(1)} added`);
    await afterChange();
  } catch (err) {
    $("#form-error").textContent = err.message;
  } finally {
    $("#save-btn").disabled = false;
  }
}

async function deleteRow() {
  const { key, row } = formCtx;
  const mod = MODULES[key];
  const name = row[mod.title] || mod.singular;
  if (!confirm(`Delete “${name}”? This cannot be undone.`)) return;
  try {
    await api(`${key}/${row.id}`, { method: "DELETE" });
    $("#dialog").close();
    toast("Deleted");
    await afterChange();
  } catch (err) {
    $("#form-error").textContent = err.message;
  }
}

async function afterChange() {
  await Promise.all([refreshCounts(), loadMembers().catch(() => {})]);
  render();
}

/* ---------- boot ---------- */
async function render() {
  const route = currentRoute();
  renderNav();
  const view = $("#view");
  if (route === "dashboard") await renderDashboard(view);
  else await renderModule(view, route);
}

window.addEventListener("hashchange", () => { state.query = ""; render(); $("#view").focus(); window.scrollTo(0, 0); });
$("#form").addEventListener("submit", saveForm);
$("#delete-btn").addEventListener("click", deleteRow);
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => $("#dialog").close()));

(async () => {
  renderNav();
  await Promise.all([refreshCounts(), loadMembers().catch(() => {})]);
  render();
})();

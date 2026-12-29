// RSA CRM front end. Plain JS modules, no build step.
import { readFirstSheet } from "./xlsx-reader.js";
import { rowsToMembers } from "./member-import.js";

/* =========================================================== icons (Lucide, ISC) */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4M5.5 17a3 3 0 0 1 5 0"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  link: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  check: '<path d="M21.8 10A10 10 0 1 1 17 3.34"/><path d="m9 11 3 3L22 4"/>',
  sheet: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M8 13h2M14 13h2M8 17h2M14 17h2"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  back: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  folderPlus: '<path d="M12 10v6M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20v3a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0Z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  clipboard: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
};
Object.assign(ICONS, {
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7"/>',
});
const icon = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;
const hydrateIcons = (root = document) =>
  root.querySelectorAll("[data-icon]").forEach((el) => { if (!el.querySelector("svg")) el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)); });

/* =========================================================== helpers */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const todayISO = () => new Date().toISOString().slice(0, 10);
const inr = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
// Short form for big figures on cards: ₹1.52 Cr, ₹89.35 L.
function inrShort(n) {
  const v = Math.round(Number(n) || 0), a = Math.abs(v);
  const trim = (x) => x.toFixed(2).replace(/\.?0+$/, "");
  if (a >= 1e7) return `<span title="${inr(v)}">₹${trim(v / 1e7)}<small>Cr</small></span>`;
  if (a >= 1e5) return `<span title="${inr(v)}">₹${trim(v / 1e5)}<small>L</small></span>`;
  return inr(v);
}
const num = (n, d = 2) => (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: d });
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(s) {
  if (!s) return "";
  const str = String(s);
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  return str;
}
const initials = (name) => String(name || "?").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
const splitList = (s) => String(s || "").split(/\s*[,/;]\s*|\s{2,}/).map((x) => x.trim()).filter(Boolean);
const telHref = (p) => "tel:" + String(p).replace(/[^\d+]/g, "");
function waNumber(p) {
  const d = String(p || "").replace(/\D/g, "");
  if (d.length === 10) return "91" + d;
  if (d.length === 12 && d.startsWith("91")) return d;
  return d.length >= 10 ? d : null;
}
const dash = '<span class="dash">—</span>';

// ---- API calls
// GET results are kept for a short time, so going back to a page shows it at once instead of
// waiting for the server again. Any change (POST, PUT, DELETE, upload) clears them, so what
// you see after saving is always fresh. The same GET asked for twice at once is sent once.
const API_CACHE_MS = 20000;
const apiCache = new Map();
const apiInflight = new Map();
const clearApiCache = () => apiCache.clear();
const copy = (d) => (typeof structuredClone === "function" ? structuredClone(d) : JSON.parse(JSON.stringify(d)));
// Uploads use fetch/XMLHttpRequest directly; clear the cache for those too.
const rawFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  if (init.method && init.method !== "GET") { clearApiCache(); return rawFetch(input, init).finally(clearApiCache); }
  return rawFetch(input, init);
};

// Thin progress bar at the top while the app waits for the server.
let busy = 0, busyTimer = null;
function setBusy(delta) {
  busy = Math.max(0, busy + delta);
  const bar = document.getElementById("loadbar");
  if (!bar) return;
  clearTimeout(busyTimer);
  if (busy) busyTimer = setTimeout(() => bar.classList.add("on"), 150);
  else bar.classList.remove("on");
}

async function send(path, opts) {
  const init = {
    method: opts.method || "GET",
    headers: opts.body ? { "content-type": "application/json" } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
  };
  setBusy(1);
  try {
    let res;
    try { res = await rawFetch("/api/" + path, init); }
    catch {
      // A dropped connection (mobile data, Wi-Fi switch): try a read once more before giving up.
      if (init.method !== "GET") throw new Error("Couldn't reach the server. Check your internet connection and try again.");
      await new Promise((r) => setTimeout(r, 700));
      try { res = await rawFetch("/api/" + path, init); }
      catch { throw new Error("Couldn't reach the server. Check your internet connection and try again."); }
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "auth/login") { clearApiCache(); showLogin(); throw new Error(data.error || "Please sign in."); }
    if (!res.ok) throw new Error(data.error || (res.status >= 500 ? "The server had a problem. Please try again in a moment." : `Request failed (${res.status})`));
    return data;
  } finally { setBusy(-1); }
}

async function api(path, opts = {}) {
  const method = opts.method || "GET";
  if (method !== "GET") {
    clearApiCache();
    try { return await send(path, opts); } finally { clearApiCache(); }
  }
  const hit = apiCache.get(path);
  if (hit && Date.now() - hit.t < API_CACHE_MS) return copy(hit.data);
  if (!apiInflight.has(path)) {
    apiInflight.set(path, send(path, opts)
      .then((data) => { apiCache.set(path, { t: Date.now(), data }); return data; })
      .finally(() => apiInflight.delete(path)));
  }
  return copy(await apiInflight.get(path));
}

function toast(msg, isError = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (isError ? " error" : "");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.className = "toast"), 2800);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Couldn't copy. Select the text and copy it.", true); }
}

/* =========================================================== config */
const STREAMS = ["Membership", "Events", "Legal Cases", "Other Initiative"];
const BUSINESS_AREAS = ["Developer", "Captive Developer", "Independent Power Producer", "EPC", "Manufacturer", "Dealer", "Finance", "Insurance", "Consultant", "Other"];
const PILL = {
  Active: "green", Received: "green", Approved: "green", Paid: "green", Commissioned: "green",
  Pending: "amber", "In process": "amber", Partial: "amber", "Under construction": "amber",
  Inactive: "gray", Left: "gray", Dropped: "gray", Complimentary: "gray", "Admin only": "gray",
  Rejected: "red",
  Submitted: "green", "On track": "green", "Needs attention": "amber", Draft: "gray", "Not filed": "gray",
  Booked: "green", Confirmed: "green", Vacant: "gray", Reserved: "amber", Invited: "amber", Blocked: "red", Declined: "red",
};
const pill = (v) => (v ? `<span class="pill ${PILL[v] || ""}">${esc(v)}</span>` : dash);

const MEMBER_FIELDS = [
  { key: "name", label: "Company name", required: true, full: true },
  { key: "registration_no", label: "Registration no.", placeholder: "RSA/12/2026/466", admin: true },
  { key: "business_area", label: "Main business area", type: "select", options: BUSINESS_AREAS, allowOther: true },
  { key: "status", label: "Membership status", type: "select", options: ["Active", "Pending", "Inactive"], default: "Active", admin: true },
  { key: "capacity_mw", label: "Operating capacity (MW)", type: "number", step: "0.01" },
  { key: "contact_person", label: "Authorised person", hint: "The person RSA and other members should contact." },
  { key: "designation", label: "Designation" },
  { key: "mobile", label: "Mobile no.", hint: "Separate several numbers with commas." },
  { key: "email", label: "Email", hint: "The first email is used to sign in." },
  { key: "address", label: "Company address", type: "textarea", full: true },
  { key: "city", label: "City" },
  { key: "website", label: "Website", type: "url" },
  { key: "gst_number", label: "GST number" },
  { key: "fee_amount", label: "Fee structure (₹)", type: "number", step: "1", admin: true },
  { key: "tenure_start", label: "Tenure start", type: "date", admin: true },
  { key: "fee_received_on", label: "Fee received on", type: "date", admin: true },
  { key: "valid_till", label: "Valid till / due on", type: "date", admin: true },
  { key: "fee_status", label: "Fee status", type: "select", options: ["Received", "Pending", "In process"], admin: true },
  { key: "remarks", label: "Remarks (admin only)", type: "textarea", full: true, admin: true },
];

const MODULES = {
  revenue: {
    label: "Revenue", singular: "revenue entry", icon: "rupee", titleKey: "payer",
    lede: "Fees and other money received by RSA. Visible to admins only.",
    fields: [
      { key: "received_on", label: "Received on", type: "date", default: () => todayISO() },
      { key: "stream", label: "Stream", type: "select", options: STREAMS, required: true, default: "Membership" },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1", required: true },
      { key: "member_id", label: "Member company", type: "member" },
      { key: "payer", label: "Received from" },
      { key: "payment_mode", label: "Payment mode", type: "select", options: ["Bank transfer", "UPI", "Cheque", "Cash", "Other"] },
      { key: "reference", label: "Reference / receipt no.", full: true },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["received_on", "stream", "payer", "member_id", "payment_mode", "amount"],
    sum: { key: "amount", label: "Total", fmt: "inr" },
  },
  expenses: {
    label: "Approval/Expenses", singular: "expense", icon: "receipt", titleKey: "description",
    lede: "RSA spending, with an approval status.",
    fields: [
      { key: "description", label: "Description", required: true, full: true },
      { key: "spent_on", label: "Date", type: "date", default: () => todayISO() },
      { key: "category", label: "Category", type: "select", options: ["Events", "Office", "Legal", "Travel", "Salaries", "Marketing", "Other"] },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1", required: true },
      { key: "paid_to", label: "Paid to" },
      { key: "status", label: "Status", type: "select", options: ["Pending", "Approved", "Rejected"], default: "Pending" },
      { key: "checked_by", label: "Checked by" },
      { key: "verified_by", label: "Verified by" },
      { key: "approved_by", label: "Approved by" },
      { key: "bills", label: "Bill / supporting documents", type: "files", full: true, hint: "PDF, photos, Excel or any file, up to 95 MB each. You can add more later." },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["spent_on", "description", "category", "paid_to", "checked_by", "verified_by", "status", "bills", "amount"],
    sum: { key: "amount", label: "Total", fmt: "inr" },
  },
  employees: {
    label: "Employees", singular: "staff member", icon: "idcard", titleKey: "name",
    lede: "RSA's own staff.",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "role", label: "Role", hint: "Pick their department (e.g. Graphic Designer): their login then sees that department in Department Review." },
      { key: "status", label: "Status", type: "select", options: ["Active", "On leave", "Left"], default: "Active" },
      { key: "joined_on", label: "Joined on", type: "date" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "monthly_salary", label: "Monthly salary (₹)", type: "number", step: "1" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "role", "phone", "joined_on", "status", "monthly_salary"],
    sum: { key: "monthly_salary", label: "Monthly payroll", fmt: "inr" },
  },
  bre26: {
    label: "BRE 26", singular: "BRE 26 entry", icon: "ticket", titleKey: "name",
    lede: "Exhibitors, sponsors, delegates and speakers for BRE 2026.",
    fields: [
      { key: "name", label: "Organisation / name", required: true, full: true },
      { key: "participation", label: "Participation", type: "select", options: ["Exhibitor", "Sponsor", "Delegate", "Speaker", "Partner", "Visitor"] },
      { key: "member_id", label: "RSA member (if any)", type: "member" },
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
  review_departments: {
    label: "Departments", singular: "department", icon: "clipboard", titleKey: "name",
    fields: [
      { key: "name", label: "Department / role", required: true },
      { key: "head", label: "Head (employee)", type: "select", options: [] },
      { key: "items", label: "Key responsibilities (one per line)", type: "textarea", full: true, hint: "These become the update lines of each daily report." },
      { key: "color", label: "Colour", type: "select", options: ["Orange", "Blue", "Green", "Purple", "Teal", "Amber", "Pink", "Gray"], default: "Orange" },
      { key: "sort_order", label: "Order", type: "number", step: "1" },
      { key: "active", label: "Active", type: "select", options: ["Yes", "No"], default: "Yes", hint: "Inactive departments are hidden from reports." },
    ],
    columns: ["sort_order", "name", "head", "items", "active"],
  },
  bre_stalls: {
    label: "Stalls", singular: "stall", icon: "store", titleKey: "stall_no", filterKey: "status",
    fields: [
      { key: "stall_no", label: "Stall no.", required: true, placeholder: "e.g. A12" },
      { key: "zone", label: "Hall / zone", placeholder: "e.g. Hall A" },
      { key: "size", label: "Size", placeholder: "e.g. 3m × 3m" },
      { key: "status", label: "Status", type: "select", options: ["Vacant", "Booked", "Reserved", "Blocked"], default: "Vacant" },
      { key: "booked_by", label: "Booked by (company)", full: true },
      { key: "member_id", label: "RSA member (if any)", type: "member" },
      { key: "contact_person", label: "Contact person" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "amount", label: "Amount (₹)", type: "number", step: "1" },
      { key: "payment_status", label: "Payment", type: "select", options: ["Pending", "Partial", "Paid", "Complimentary"] },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["stall_no", "zone", "size", "status", "booked_by", "contact_person", "payment_status", "amount"],
    sum: { key: "amount", label: "Amount", fmt: "inr" },
  },
  bre_speakers: {
    label: "Panel speakers", singular: "speaker", icon: "mic", titleKey: "name",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "designation", label: "Designation" },
      { key: "organisation", label: "Organisation", full: true },
      { key: "panel", label: "Panel / topic", full: true },
      { key: "day", label: "Day", type: "select", options: ["Day 1", "Day 2", "Day 3"] },
      { key: "status", label: "Status", type: "select", options: ["Invited", "Confirmed", "Declined"], default: "Invited" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "designation", "organisation", "panel", "day", "status"],
  },
  bre_sessions: {
    label: "Agenda", singular: "agenda item", icon: "calendar", titleKey: "title",
    fields: [
      { key: "title", label: "Topic / activity", required: true, full: true },
      { key: "venue", label: "Venue", type: "select", options: ["Panel discussion", "Activity Hall-1", "Activity Hall-2"], required: true },
      { key: "day", label: "Day", type: "select", options: ["Day 1", "Day 2", "Day 3"], required: true },
      { key: "start_time", label: "Starts", type: "time" },
      { key: "end_time", label: "Ends", type: "time" },
      { key: "moderator", label: "Moderator / in charge", full: true },
      { key: "speakers", label: "Speakers / panelists", type: "textarea", full: true, hint: "One per line, or separated by commas" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["day", "start_time", "title", "moderator"],
  },
  bre_team: {
    label: "Coordination team", singular: "team member", icon: "users", titleKey: "name",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "responsibility", label: "Responsibility", placeholder: "e.g. Stall allotment" },
      { key: "area", label: "Area / duty", placeholder: "e.g. Activity Hall-1, Registration desk" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["name", "responsibility", "area", "phone", "email"],
  },
  bre_guests: {
    label: "Lamp lighting guests", singular: "guest", icon: "flame", titleKey: "name",
    fields: [
      { key: "name", label: "Full name", required: true },
      { key: "designation", label: "Designation", required: true },
      { key: "organisation", label: "Organisation / department", full: true },
      { key: "status", label: "Status", type: "select", options: ["Invited", "Confirmed", "Declined"], default: "Invited" },
      { key: "sort_order", label: "Order on stage", type: "number", step: "1", hint: "1 = first" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    columns: ["sort_order", "name", "designation", "organisation", "status"],
  },
};

/* =========================================================== state */
const state = { user: null, counts: {}, members: [], membersLoaded: false, rows: {}, ui: {}, labels: {} };
// Section name: the admin's custom name if one is set, otherwise the default.
const lbl = (key, def) => state.labels[key] || def;
// Super Admin: everything. Staff (RSA employees): what their roles allow.
const isAdmin = () => state.user?.role === "admin";
const isStaff = () => ["admin", "staff"].includes(state.user?.role);
const can = (mod, act = "view") => isAdmin() || (state.user?.perms?.[mod] || []).includes(act);
// Which permission section a table belongs to.
const modOf = (key) => (key === "review_departments" ? "review" : key.startsWith("bre") ? "bre26" : key);
const memberName = (id) => state.members.find((m) => m.id === Number(id))?.name || "";

async function loadMembers(force = false) {
  if (state.membersLoaded && !force) return state.members;
  state.members = await api("members");
  state.membersLoaded = true;
  return state.members;
}
async function refreshCounts() {
  try { state.counts = await api("counts"); } catch { state.counts = {}; }
  renderNav();
}

/* =========================================================== auth screens */
function showOnly(id) {
  ["login-screen", "setpw-screen", "reset-screen", "app-shell"].forEach((s) => ($("#" + s).hidden = s !== id));
}
function showLogin() {
  state.user = null;
  clearApiCache();
  showOnly("login-screen");
  setTimeout(() => $("#login-id").focus(), 30);
}

$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("#login-error");
  err.textContent = "";
  $("#forgot-msg").hidden = true;
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true;
  btn.textContent = "Signing in…";
  try {
    const { user } = await api("auth/login", { method: "POST", body: { login: $("#login-id").value, password: $("#login-pw").value } });
    $("#login-pw").value = "";
    await startSession(user);
  } catch (ex) {
    err.textContent = ex.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign in";
  }
});
$(".pw-toggle").addEventListener("click", (e) => {
  const input = $("#login-pw");
  input.type = input.type === "password" ? "text" : "password";
  e.currentTarget.setAttribute("aria-label", input.type === "password" ? "Show password" : "Hide password");
});
// Forgot password: emails a one-time reset link straight to the email typed above.
$("#forgot-link").addEventListener("click", async (e) => {
  e.preventDefault();
  const link = e.currentTarget, msg = $("#forgot-msg"), err = $("#login-error");
  const email = $("#login-id").value.trim();
  err.textContent = "";
  msg.hidden = true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    err.textContent = "Type your email above, then click Forgot password? again.";
    $("#login-id").focus();
    return;
  }
  if (link.dataset.busy) return;
  link.dataset.busy = "1";
  link.textContent = "Sending…";
  try {
    const r = await api("auth/forgot", { method: "POST", body: { email } });
    msg.textContent = r.message;
    msg.hidden = false;
  } catch (ex) { err.textContent = ex.message; }
  finally { delete link.dataset.busy; link.textContent = "Forgot password?"; }
});

// The link in the reset email opens /#reset=<token>.
function resetTokenFromUrl() {
  const m = /^#reset=([0-9a-f]{64})$/.exec(location.hash);
  return m ? m[1] : null;
}
function showReset(token) {
  showOnly("reset-screen");
  $("#reset-form").dataset.token = token;
  history.replaceState(null, "", location.pathname); // keep the token out of the address bar
  setTimeout(() => $("#reset-1").focus(), 30);
}
$("#reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const a = $("#reset-1").value, b = $("#reset-2").value, err = $("#reset-error");
  err.textContent = "";
  if (a.length < 8) return (err.textContent = "Use at least 8 characters.");
  if (a !== b) return (err.textContent = "The two passwords don't match.");
  try {
    await api("auth/reset", { method: "POST", body: { token: e.target.dataset.token, password: a } });
    $("#reset-1").value = $("#reset-2").value = "";
    showLogin();
    $("#login-error").textContent = "";
    toast("Password changed. Sign in with your new password.");
  } catch (ex) { err.textContent = ex.message; }
});

$("#setpw-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const a = $("#setpw-1").value, b = $("#setpw-2").value, err = $("#setpw-error");
  if (a.length < 8) return (err.textContent = "Use at least 8 characters.");
  if (a !== b) return (err.textContent = "The two passwords don't match.");
  try {
    await api("auth/password", { method: "POST", body: { password: a } });
    state.user.must_set_password = false;
    toast("Password saved");
    await startSession(state.user);
  } catch (ex) { err.textContent = ex.message; }
});

async function logout() {
  try { await api("auth/logout", { method: "POST", body: {} }); } catch {}
  Object.assign(state, { user: null, counts: {}, members: [], membersLoaded: false, rows: {}, ui: {} });
  location.hash = "#/";
  showLogin();
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-logout]")) { e.preventDefault(); logout(); } });

async function startSession(user) {
  clearApiCache();
  state.user = user;
  if (user.must_set_password) { showOnly("setpw-screen"); $("#setpw-1").focus(); return; }
  showOnly("app-shell");
  paintUser();
  $("#menu-my").hidden = isStaff() || !user.member_id;
  await loadLabels();
  refreshCounts();
  if (!isStaff() && user.member_id) {
    await loadMembers().catch(() => {});
    const mine = state.members.find((m) => m.id === user.member_id);
    if (mine) $("#user-role").textContent = "Member · " + mine.name;
  }
  render();
}

// Name, role and photo in the top bar.
function paintUser() {
  const user = state.user;
  $("#user-name").textContent = user.name || user.email || "";
  $("#user-role").textContent = isAdmin() ? "Super Admin" : isStaff() ? "Employee" : "Member";
  $("#user-avatar").innerHTML = user.has_photo ? `<img src="/api/profile/photo?v=${Date.now()}" alt="">` : esc(initials(user.name || user.email));
  $("#pw-banner").hidden = !user.must_change_password;
}

/* =========================================================== navigation */
// Section names are kept in the browser too, so the first page can draw without waiting.
async function loadLabels() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("rsa-labels") || "null"); } catch {}
  const fresh = api("labels").then((l) => {
    const changed = JSON.stringify(l) !== JSON.stringify(state.labels);
    state.labels = l;
    try { localStorage.setItem("rsa-labels", JSON.stringify(l)); } catch {}
    if (changed && saved && state.user) render();
  }).catch(() => { if (!saved) state.labels = {}; });
  if (saved) { state.labels = saved; return; }
  await fresh;
}

// Default section names, in menu order. "my" is the member-only "My membership" page.
const SECTION_NAMES = [
  ["dashboard", "Dashboard"], ["members", "Members"], ["revenue", "Revenue"],
  ["expenses", "Approval/Expenses"], ["approvals", "Approvals"], ["documents", "Documents"], ["employees", "Employees"], ["review", "Department Review"], ["bre26", "BRE 26"],
  ["profile", "My profile"],
  ["admin_group", "Administration (heading)"], ["access", "Users & access"], ["roles", "Role management"], ["import", "Import members"],
  ["my", "My membership (members only)"],
];

function editSectionNames() {
  openForm({
    title: "Edit section names",
    fields: SECTION_NAMES.map(([key, def]) => ({
      key, label: def, placeholder: def.replace(/ \(.*\)$/, ""),
    })),
    values: { id: 1, ...state.labels },
    saveLabel: "Save names",
    onSave: async (data) => {
      state.labels = await api("labels", { method: "PUT", body: { labels: data } });
      try { localStorage.setItem("rsa-labels", JSON.stringify(state.labels)); } catch {}
      toast("Section names saved");
    },
  });
  $("#form-fields").insertAdjacentHTML("afterbegin", `<p class="muted small full" style="margin:0">Type a new name for any section. Leave a box empty to keep the default name. Everyone sees the new names.</p>`);
}

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return { page: parts[0] || "dashboard", id: parts[1] ? Number(parts[1]) : null, sub: parts[1] || null };
}

function navItems() {
  const c = state.counts;
  if (isStaff()) {
    const items = [
      ["dashboard", lbl("dashboard", "Dashboard"), "grid"],
      ["members", lbl("members", "Members"), "users", c.members],
      ["revenue", lbl("revenue", "Revenue"), "rupee", c.revenue],
      ["expenses", lbl("expenses", "Approval/Expenses"), "receipt", c.expenses],
      ["approvals", lbl("approvals", "Approvals"), "check", c.approvals || undefined],
      ["documents", lbl("documents", "Documents"), "folder", c.documents],
      ["employees", lbl("employees", "Employees"), "idcard", c.employees],
      ["review", lbl("review", "Department Review"), "clipboard"],
      ["bre26", lbl("bre26", "BRE 26"), "ticket", c.bre26],
    ].filter(([key]) => can(key));
    items.push(["profile", lbl("profile", "My profile"), "user"]);
    if (isAdmin()) {
      items.push(["-", lbl("admin_group", "Administration")],
        ["access", lbl("access", "Users & access"), "shield", c.users],
        ["roles", lbl("roles", "Role management"), "key"],
        ["import", lbl("import", "Import members"), "upload"]);
    }
    return items;
  }
  return [
    ["dashboard", lbl("dashboard", "Dashboard"), "grid"],
    ...(state.user?.member_id ? [["my", lbl("my", "My membership"), "building"]] : []),
    ["members", lbl("members", "Member directory"), "users", c.members],
    ["documents", lbl("documents", "Documents"), "folder", c.documents],
  ];
}

function renderNav() {
  const { page } = parseRoute();
  $("#nav").innerHTML = navItems().map(([key, label, ic, count]) => {
    if (key === "-") return `<div class="nav-group">${esc(label)}</div>`;
    const active = page === key || (key === "my" && page === "members" && parseRoute().id === state.user?.member_id && !isAdmin());
    return `<a href="#/${key === "dashboard" ? "" : key}" class="${active ? "active" : ""}" title="${esc(label)}">
      ${icon(ic)}<span class="lbl">${esc(label)}</span>${count === undefined ? "" : `<span class="count">${num(count, 0)}</span>`}</a>`;
  }).join("") + (isAdmin() ? `<button type="button" class="nav-edit" id="edit-names" title="Edit section names">${icon("edit")}<span class="lbl">Edit section names</span></button>` : "");
  $("#edit-names")?.addEventListener("click", editSectionNames);
}

function pageHead({ icon: ic, title, lede, actions = "" }) {
  return `<div class="page-head">
    <div class="head-icon">${icon(ic)}</div>
    <div><h1>${title}</h1>${lede ? `<p>${lede}</p>` : ""}</div>
    <div class="head-actions">${actions}</div>
  </div>`;
}

let renderSeq = 0;
async function render() {
  if (!state.user) return;
  const seq = ++renderSeq;
  renderNav();
  const { page, id, sub } = parseRoute();
  // Each page draws into its own box. Opening another page replaces the box, so a slower
  // page that finishes loading later can't draw over the one now open. BRE 26 keeps its box
  // while switching sections, for smooth switching.
  const root = $("#view");
  let view = root.firstElementChild;
  if (!(view && view.classList.contains("page-box") && view.dataset.page === page && page === "bre26")) {
    root.innerHTML = `<div class="page-box" data-page="${esc(page)}"></div>`;
    view = root.firstElementChild;
  }
  closeSearch();
  try {
    if (page === "profile" && isStaff()) return await profilePage(view);
    if (page === "dashboard") {
      if (!isStaff()) return await memberDashboard(view);
      if (can("dashboard")) return await adminDashboard(view);
      return welcomePage(view);
    }
    if (page === "my") return await memberProfile(view, state.user.member_id);
    if (page === "members" && (can("members") || !isStaff())) return id ? await memberProfile(view, id) : await membersPage(view);
    if (page === "access" && isAdmin()) return await accessPage(view);
    if (page === "roles" && isAdmin()) return await rolesPage(view, id);
    if (page === "import" && isAdmin()) return importPage(view);
    if (page === "documents" && (can("documents") || !isStaff())) return await docsPage(view, id);
    if (page === "bre26" && can("bre26")) return await brePage(view, sub);
    if (page === "review" && can("review")) return await reviewPage(view, sub);
    if (page === "approvals" && isStaff() && can("approvals")) return await approvalsPage(view, id);
    if (MODULES[page] && !page.startsWith("bre") && page !== "review_departments" && can(page)) return await modulePage(view, page);
    view.innerHTML = `<div class="empty">This page doesn't exist or isn't available to your account. <a href="#/">Go to the dashboard</a>.</div>`;
  } catch (e) {
    if (seq !== renderSeq) return; // a newer page replaced this one while it was loading
    view.innerHTML = `<div class="banner">${esc(e.message)}</div>`;
  }
}

let lastPage = parseRoute().page;
window.addEventListener("hashchange", () => {
  const { page } = parseRoute();
  const samePage = page === lastPage && ["bre26", "review"].includes(page);
  lastPage = page;
  render();
  if (!samePage) { $("#view").focus({ preventScroll: true }); window.scrollTo(0, 0); }
  $("#app-shell").classList.remove("mobile-open");
});

/* =========================================================== dashboards */
const stat = (ic, label, value, foot = "", cls = "") =>
  `<div class="card stat"><div class="lbl">${icon(ic)}${label}</div><div class="val ${cls}">${value}</div>${foot ? `<div class="foot">${foot}</div>` : ""}</div>`;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };
const firstName = () => String(state.user?.name || "").split(/[\s,]+/)[0] || "";

async function adminDashboard(view) {
  view.innerHTML = '<div class="muted">Loading…</div>';
  const s = await api("stats");
  const f = s.finance;
  const seeMembers = s.canSee?.members !== false;
  const overdue = s.renewals.filter((r) => r.overdue).length;
  $("#bell").hidden = !s.renewals.length;
  $("#bell-count").textContent = s.renewals.length;
  const maxArea = Math.max(1, ...s.businessAreas.map((a) => a.n));
  const fyLabel = f ? `FY ${f.fyStart.slice(0, 4)}–${String(Number(f.fyStart.slice(0, 4)) + 1).slice(2)}` : "";

  view.innerHTML = `
    ${pageHead({
      icon: "grid", title: "Association overview",
      lede: `${greeting()}, ${esc(firstName())}. A snapshot of members${f ? ", fees and finances" : ""}.`,
      actions: `${isAdmin() ? `<a class="btn" href="#/import">${icon("upload")}Import members</a>` : ""}${can("members", "create") ? `<button class="btn btn-primary" id="add-member">${icon("plus")}Add member</button>` : ""}`,
    })}
    <div class="card strip">${icon("sheet")}<span><b>Membership register</b> <span class="muted">· ${num(s.members.total, 0)} registered · ${num(s.members.active, 0)} active · ${num(s.members.pending, 0)} pending · ${num(s.members.inactive, 0)} inactive</span></span>
      ${seeMembers ? `<a class="btn btn-sm" href="#/members">Open members</a>` : ""}</div>
    <div class="layout">
      <div class="stack">
        <div class="stats">
          ${stat("users", "Registered members", num(s.members.total, 0), `${num(s.members.inactive, 0)} inactive`)}
          ${stat("check", "Active members", num(s.members.active, 0), s.members.pending ? `${num(s.members.pending, 0)} pending renewal` : "")}
          ${stat("clock", "Pending renewal", num(s.members.pending, 0), "Fee or renewal awaited")}
          ${stat("users", "Inactive members", num(s.members.inactive, 0), "Not currently active")}
        </div>
        ${f ? `<div>
          <div class="section-title">Finances ${can("revenue") ? `<a class="small" href="#/revenue">Revenue →</a>` : ""}</div>
          <div class="stats">
            ${stat("rupee", "Total revenue", inrShort(f.revenue), "All streams")}
            ${stat("receipt", "Approved expenses", inrShort(f.approvedExpenses), f.awaitingApproval ? `${num(f.awaitingApproval, 0)} awaiting approval` : "Nothing awaiting approval")}
            ${stat("grid", "Net balance", inrShort(f.net), "Revenue − approved expenses", f.net < 0 ? "neg" : "")}
            ${stat("calendar", `Membership fees, ${fyLabel}`, inrShort(f.feesThisFy), `${num(f.feesThisFyCount, 0)} payments`)}
          </div>
        </div>` : ""}
        ${s.revenueByStream ? `<div>
          <div class="section-title">Revenue by stream</div>
          <div class="stats">${STREAMS.map((st) => stat("rupee", st, inrShort(s.revenueByStream[st]))).join("")}</div>
        </div>` : ""}
        ${seeMembers ? `<div class="card">
          <div class="card-head"><div><h3>Active members by business area</h3><p class="sub">${num(s.members.active, 0)} active members</p></div></div>
          <div class="bars">${s.businessAreas.length ? s.businessAreas.map((a) => `
            <div class="bar-row"><span>${esc(a.area)}</span><div class="bar-track"><div class="bar-fill" style="width:${(a.n / maxArea) * 100}%"></div></div><span class="n">${a.n}</span></div>`).join("")
            : '<div class="list-empty">No active members yet.</div>'}</div>
        </div>` : ""}
      </div>
      <div class="stack">
        ${seeMembers ? `<div class="card">
          <div class="card-head"><div><h3>Renewals due</h3><p class="sub">${overdue ? `${overdue} overdue · ` : ""}next 60 days</p></div>
            ${f.pendingFeesCount ? `<span class="pill amber">${f.pendingFeesCount} fee${f.pendingFeesCount > 1 ? "s" : ""} pending</span>` : ""}</div>
          <div class="list">${s.renewals.length ? s.renewals.map((r) => `
            <a class="list-row" href="#/members/${r.id}">
              <div><div class="t">${esc(r.name)}</div><div class="s">${esc(r.contact_person || "")}</div></div>
              <div class="r"><div>${inr(r.fee_amount)}</div><div class="s" style="color:${r.overdue ? "var(--red)" : ""}">${r.overdue ? "Overdue · " : "Due "}${fmtDate(r.valid_till)}</div></div>
            </a>`).join("") : '<div class="list-empty">No renewals due in the next 60 days.</div>'}</div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Recently joined</h3><p class="sub">Newest memberships</p></div></div>
          <div class="list">${s.recentMembers.length ? s.recentMembers.map((m) => `
            <a class="list-row" href="#/members/${m.id}">
              <div><div class="t">${esc(m.name)}</div><div class="s">${esc(m.business_area || "—")}</div></div>
              <div class="r s">${fmtDate(m.tenure_start)}</div>
            </a>`).join("") : `<div class="list-empty">No members yet.${isAdmin() ? ' <a href="#/import">Import the members sheet</a>.' : ""}</div>`}</div>
        </div>` : ""}
        ${quickLinks()}
      </div>
    </div>`;
  $("#add-member")?.addEventListener("click", () => editMember());
}

// Shortcuts to the sections this login can open.
function quickLinks() {
  const links = [["approvals", "Approvals", "check"], ["documents", "Documents", "folder"], ["expenses", "Approval/Expenses", "receipt"], ["bre26", "BRE 26", "ticket"], ["review", "Department Review", "clipboard"]]
    .filter(([k]) => can(k));
  if (!links.length) return "";
  return `<div class="card"><div class="card-head"><div><h3>Quick links</h3></div></div>
    <div class="list">${links.map(([k, l, ic]) => `<a class="list-row" href="#/${k}"><div class="ql">${icon(ic)}<span class="t">${esc(lbl(k, l))}</span></div><div class="r s">Open →</div></a>`).join("")}</div></div>`;
}

function welcomePage(view) {
  view.innerHTML = `${pageHead({ icon: "grid", title: `${greeting()}, ${esc(firstName())}`, lede: "Your sections are in the menu on the left." })}
    <div class="layout"><div class="stack">${quickLinks() || '<div class="empty">No sections have been given to your account yet. Ask the Super Admin.</div>'}</div><div class="stack"></div></div>`;
}

async function memberDashboard(view) {
  const s = await api("stats");
  const m = s.myMember;
  view.innerHTML = `
    ${pageHead({ icon: "grid", title: `${greeting()}, ${esc(firstName())}`, lede: "Your RSA membership and what's happening across the association." })}
    <div class="layout">
      <div class="stack">
        <div class="stats three">
          ${stat("users", "Active RSA members", num(s.members.active, 0))}
          ${stat("calendar", "Membership valid till", m?.valid_till ? fmtDate(m.valid_till) : "—", m?.fee_status ? `Fee: ${esc(m.fee_status)}` : "")}
          ${stat("folder", "Shared documents", num(state.counts.documents, 0), "From the RSA secretariat")}
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Recently joined members</h3><p class="sub">Say hello to the newest members</p></div><a class="btn btn-sm" href="#/members">Member directory</a></div>
          <div class="list">${s.recentMembers.map((r) => `
            <a class="list-row" href="#/members/${r.id}"><div><div class="t">${esc(r.name)}</div><div class="s">${esc(r.business_area || "")}</div></div>
            <div class="r s">${esc(r.contact_person || "")}</div></a>`).join("") || '<div class="list-empty">No members to show.</div>'}</div>
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Shared documents</h3><p class="sub">From the RSA secretariat</p></div><a class="btn btn-sm" href="#/documents">All documents</a></div>
          <div class="list">${s.sharedDocuments.map((d) => `
            <a class="list-row" href="/api/documents/${d.id}/file" target="_blank" rel="noopener"><div><div class="t">${esc(d.title)}</div><div class="s">${esc(d.category || "")}</div></div>
            <div class="r s">${fmtDate(d.doc_date)}</div></a>`).join("") || '<div class="list-empty">Nothing shared yet.</div>'}</div>
        </div>
      </div>
      <div class="stack">
        ${m ? `<div class="card">
          <div class="card-head"><div><h3>${esc(m.name)}</h3><p class="sub">${esc(m.business_area || "RSA member")}</p></div>${pill(m.status)}</div>
          <dl class="kv">
            <dt>Registration no.</dt><dd>${esc(m.registration_no || "—")}</dd>
            <dt>Member since</dt><dd>${fmtDate(m.tenure_start) || "—"}</dd>
            <dt>Valid till</dt><dd>${fmtDate(m.valid_till) || "—"}</dd>
            <dt>Membership fee</dt><dd>${m.fee_amount ? inr(m.fee_amount) : "—"}</dd>
            <dt>Fee status</dt><dd>${pill(m.fee_status)}</dd>
            <dt>Authorised person</dt><dd>${esc(m.contact_person || "—")}</dd>
          </dl>
          <div class="contact-actions"><a class="btn btn-soft" href="#/my">${icon("building")}My membership</a></div>
        </div>` : `<div class="card card-pad muted">No member company is linked to this login. Contact the RSA secretariat.</div>`}
      </div>
    </div>`;
}

/* =========================================================== members list */
async function membersPage(view) {
  const admin = isStaff();
  const ui = (state.ui.members ||= { status: admin ? "All" : "Active", area: "", q: "", limit: 100, sort: null });
  view.innerHTML = `
    ${pageHead({
      icon: "users", title: esc(admin ? lbl("members", "Members") : lbl("members", "Member directory")),
      lede: admin ? "Every company registered with RSA. Click a member for full details and contact info." : "Active RSA members and the authorised person to contact at each.",
      actions: `${can("members", "export") && isStaff() ? `<button class="btn" id="m-export">${icon("download")}Download Excel</button>` : ""}${isAdmin() ? `<a class="btn" href="#/import">${icon("upload")}Import</a>` : ""}${can("members", "create") && isStaff() ? `<button class="btn btn-primary" id="add-member">${icon("plus")}Add member</button>` : ""}`,
    })}
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="m-search" type="search" placeholder="Search company, person, phone, email${admin ? ", reg. no" : ""}…" value="${esc(ui.q)}"></div>
      <select class="filter" id="m-area"><option value="">All business areas</option></select>
      ${admin ? '<div class="chips" id="m-chips"></div>' : ""}
      <span class="summary" id="m-summary"></span>
    </div>
    <div id="m-list"><div class="muted">Loading…</div></div>`;
  $("#add-member")?.addEventListener("click", () => editMember());
  $("#m-export")?.addEventListener("click", () => {
    const cols = MEMBER_FIELDS.filter((f) => f.key !== "remarks" || isAdmin());
    downloadCsv(`rsa-members-${todayISO()}.csv`, [cols.map((f) => f.label), ...state.members.map((m) => cols.map((f) => m[f.key] ?? ""))]);
  });
  await loadMembers(true);
  const areas = [...new Set(state.members.map((m) => m.business_area).filter(Boolean))].sort();
  $("#m-area").insertAdjacentHTML("beforeend", areas.map((a) => `<option ${a === ui.area ? "selected" : ""}>${esc(a)}</option>`).join(""));
  $("#m-search").addEventListener("input", (e) => { ui.q = e.target.value; ui.limit = 100; drawMembers(); });
  $("#m-area").addEventListener("change", (e) => { ui.area = e.target.value; drawMembers(); });
  drawMembers();
}

function memberMatches(m, q) {
  if (!q) return true;
  const hay = [m.name, m.contact_person, m.mobile, m.email, m.registration_no, m.business_area, m.city, m.address].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}

function drawMembers() {
  const admin = isStaff();
  const ui = state.ui.members;
  const byArea = state.members.filter((m) => !ui.area || m.business_area === ui.area).filter((m) => memberMatches(m, ui.q));
  if (admin) {
    const countOf = (st) => (st === "All" ? byArea.length : byArea.filter((m) => m.status === st).length);
    $("#m-chips").innerHTML = ["All", "Active", "Pending", "Inactive"].map((st) =>
      `<button class="chip ${ui.status === st ? "on" : ""}" data-st="${st}">${st}<span>${countOf(st)}</span></button>`).join("");
    $$("#m-chips .chip").forEach((b) => b.addEventListener("click", () => { ui.status = b.dataset.st; ui.limit = 100; drawMembers(); }));
  }
  let rows = byArea.filter((m) => !admin || ui.status === "All" || m.status === ui.status);
  if (ui.sort) {
    const { col, dir } = ui.sort;
    rows = [...rows].sort((a, b) => {
      const x = a[col], y = b[col];
      if (x == null || x === "") return 1;
      if (y == null || y === "") return -1;
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  $("#m-summary").innerHTML = `<b>${rows.length}</b> shown`;

  const list = $("#m-list");
  if (!state.members.length) {
    list.innerHTML = admin
      ? `<div class="empty"><b>No members yet.</b><br>Import the RSA members Excel sheet or add members one by one.<div class="row-actions" style="justify-content:center"><a class="btn btn-primary" href="#/import">${icon("upload")}Import members sheet</a></div></div>`
      : `<div class="empty">No members to show yet.</div>`;
    return;
  }
  if (!rows.length) { list.innerHTML = `<div class="empty">No members match your search.</div>`; return; }

  const cols = admin
    ? [["name", "Company"], ["business_area", "Business area"], ["contact_person", "Authorised person"], ["fee_amount", "Fee", "num"], ["valid_till", "Valid till"], ["status", "Status"]]
    : [["name", "Company"], ["business_area", "Business area"], ["contact_person", "Authorised person"], ["mobile", "Phone"], ["email", "Email"]];
  const today = todayISO();
  const cell = (m, key) => {
    switch (key) {
      case "name": return `<div class="t">${esc(m.name)}</div>${admin && m.registration_no ? `<div class="s">${esc(m.registration_no)}</div>` : m.city ? `<div class="s">${esc(m.city)}</div>` : ""}`;
      case "contact_person": return m.contact_person ? `<div class="t">${esc(splitList(m.contact_person)[0])}</div>${admin && m.mobile ? `<div class="s">${esc(splitList(m.mobile)[0])}</div>` : ""}` : dash;
      case "fee_amount": return m.fee_amount ? inr(m.fee_amount) : dash;
      case "valid_till": {
        if (!m.valid_till) return dash;
        const late = m.status !== "Inactive" && m.valid_till.length === 10 && m.valid_till < today;
        return `<span style="${late ? "color:var(--red);font-weight:500" : ""}">${fmtDate(m.valid_till)}</span>${late ? '<div class="s" style="color:var(--red)">Overdue</div>' : ""}`;
      }
      case "status": return pill(m.status) + (m.fee_status && m.fee_status !== "Received" ? ` <span class="pill amber">Fee ${esc(m.fee_status.toLowerCase())}</span>` : "");
      case "mobile": return m.mobile ? esc(splitList(m.mobile)[0]) : dash;
      case "email": return m.email ? esc(splitList(m.email)[0]) : dash;
      default: return m[key] ? esc(m[key]) : dash;
    }
  };
  const arrow = (c) => (ui.sort?.col === c ? (ui.sort.dir > 0 ? " ↑" : " ↓") : "");
  list.innerHTML = `<div class="card table-card"><div class="table-wrap"><table class="stack">
    <thead><tr>${cols.map(([k, l, cls]) => `<th data-col="${k}" class="${cls || ""}">${l}${arrow(k)}</th>`).join("")}</tr></thead>
    <tbody>${rows.slice(0, ui.limit).map((m) => `<tr data-id="${m.id}">${cols.map(([k, l, cls]) => `<td data-label="${esc(String(l).replace(/<[^>]*>/g, ""))}" class="${cls || ""} ${k === "name" ? "wrap lead" : ""} ${k === "valid_till" ? "nowrap" : ""}">${cell(m, k)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>${rows.length > ui.limit ? `<div class="more-row"><button class="btn btn-sm" id="m-more">Show all ${rows.length}</button></div>` : ""}</div>`;
  $$("#m-list th").forEach((th) => th.addEventListener("click", () => {
    const col = th.dataset.col;
    ui.sort = { col, dir: ui.sort?.col === col ? -ui.sort.dir : 1 };
    drawMembers();
  }));
  $$("#m-list tbody tr").forEach((tr) => tr.addEventListener("click", () => (location.hash = `#/members/${tr.dataset.id}`)));
  $("#m-more")?.addEventListener("click", () => { ui.limit = Infinity; drawMembers(); });
}

/* =========================================================== member profile */
function contactLines(m) {
  const phones = splitList(m.mobile);
  const emails = splitList(m.email).filter((e) => e.includes("@"));
  const lines = [];
  phones.forEach((p) => {
    const wa = waNumber(p);
    lines.push(`<div class="contact-line">${icon("phone")}<span class="grow">${esc(p)}</span><span class="acts">
      <a class="btn btn-sm" href="${telHref(p)}">Call</a>${wa ? `<a class="btn btn-sm" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</span></div>`);
  });
  emails.forEach((e) => lines.push(`<div class="contact-line">${icon("mail")}<span class="grow">${esc(e)}</span><span class="acts"><a class="btn btn-sm" href="mailto:${esc(e)}">Email</a></span></div>`));
  if (m.address) lines.push(`<div class="contact-line">${icon("pin")}<span class="grow">${esc(m.address)}</span><span class="acts"><a class="btn btn-sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.address)}">Map</a></span></div>`);
  if (m.website) lines.push(`<div class="contact-line">${icon("globe")}<span class="grow">${esc(m.website)}</span><span class="acts"><a class="btn btn-sm" target="_blank" rel="noopener" href="${esc(/^https?:/i.test(m.website) ? m.website : "https://" + m.website)}">Open</a></span></div>`);
  return lines.join("") || '<div class="list-empty">No contact details yet.</div>';
}

async function memberProfile(view, id) {
  if (!id) { view.innerHTML = '<div class="empty">No member company is linked to this login.</div>'; return; }
  const data = await api(`members/${id}`);
  const m = data.member;
  const admin = isStaff();
  const canEdit = admin ? can("members", "edit") : data.own;
  const people = splitList(m.contact_person);
  const firstPhone = splitList(m.mobile)[0];
  const firstEmail = splitList(m.email).find((e) => e.includes("@"));
  const wa = waNumber(firstPhone);

  view.innerHTML = `
    <a class="back" href="#/${data.own && !admin ? "" : "members"}">${icon("back")}${data.own && !admin ? "Dashboard" : admin ? "Members" : "Member directory"}</a>
    <div class="profile-head">
      <div class="company-avatar">${esc(initials(m.name))}</div>
      <div style="flex:1;min-width:260px">
        <h1>${esc(m.name)}</h1>
        <div class="profile-meta">${pill(m.status)}${m.registration_no ? `<span>${esc(m.registration_no)}</span>` : ""}${m.business_area ? `<span>${esc(m.business_area)}</span>` : ""}${m.tenure_start ? `<span>Member since ${fmtDate(m.tenure_start)}</span>` : ""}</div>
      </div>
      <div class="head-actions">
        ${firstPhone ? `<a class="btn" href="${telHref(firstPhone)}">${icon("phone")}Call</a>` : ""}
        ${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">${icon("chat")}WhatsApp</a>` : ""}
        ${firstEmail ? `<a class="btn" href="mailto:${esc(firstEmail)}">${icon("mail")}Email</a>` : ""}
        ${canEdit ? `<button class="btn btn-primary" id="edit-member">${icon("edit")}Edit</button>` : ""}
      </div>
    </div>
    <div class="layout">
      <div class="stack">
        <div class="card">
          <div class="card-head"><div><h3>Authorised person to contact</h3><p class="sub">Who to talk to at ${esc(m.name)}</p></div></div>
          ${people.length ? `<div class="contact-person"><span class="avatar">${esc(initials(people[0]))}</span><div><b>${esc(people.join(", "))}</b><span class="muted">${esc(m.designation || "Authorised representative")}</span></div></div>` : ""}
          <div class="contact-lines">${contactLines(m)}</div>
        </div>
        ${admin && data.payments ? `<div class="card">
          <div class="card-head"><div><h3>Payments received</h3><p class="sub">${data.payments.length ? inr(data.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0)) + " in total" : "Fees and other payments from this member"}</p></div>
            ${can("revenue", "create") ? `<button class="btn btn-sm" id="add-payment">${icon("plus")}Record payment</button>` : ""}</div>
          <div class="list">${data.payments.map((p) => `<a class="list-row" href="#" data-payment="${p.id}">
            <div><div class="t">${esc(p.stream)}</div><div class="s">${esc([fmtDate(p.received_on), p.payment_mode, p.reference].filter(Boolean).join(" · "))}</div></div>
            <div class="r">${inr(p.amount)}</div></a>`).join("") || '<div class="list-empty">No payments recorded.</div>'}</div>
        </div>` : ""}
      </div>
      <div class="stack">
        <div class="card">
          <div class="card-head"><div><h3>Company</h3></div></div>
          <dl class="kv">
            <dt>Business area</dt><dd>${esc(m.business_area || "—")}</dd>
            <dt>City</dt><dd>${esc(m.city || "—")}</dd>
            <dt>Operating capacity</dt><dd>${m.capacity_mw ? num(m.capacity_mw) + " MW" : "—"}</dd>
            ${(admin || data.own) ? `<dt>GST number</dt><dd>${esc(m.gst_number || "—")}</dd>` : ""}
          </dl>
        </div>
        ${(admin || data.own) ? `<div class="card">
          <div class="card-head"><div><h3>Membership</h3><p class="sub">${admin ? "Fees go to RSA admin" : "Your membership with RSA"}</p></div>${pill(m.fee_status)}</div>
          <dl class="kv">
            <dt>Registration no.</dt><dd>${esc(m.registration_no || "—")}</dd>
            <dt>Fee structure</dt><dd>${m.fee_amount ? inr(m.fee_amount) : "—"}</dd>
            <dt>Tenure start</dt><dd>${fmtDate(m.tenure_start) || "—"}</dd>
            <dt>Fee received</dt><dd>${fmtDate(m.fee_received_on) || "—"}</dd>
            <dt>Valid till</dt><dd>${fmtDate(m.valid_till) || "—"}</dd>
            ${isAdmin() && m.remarks ? `<dt>Remarks</dt><dd>${esc(m.remarks)}</dd>` : ""}
          </dl>
        </div>` : ""}
      </div>
    </div>`;

  $("#edit-member")?.addEventListener("click", () => editMember(m, data.own && !admin));
  $("#add-payment")?.addEventListener("click", () => openModuleForm("revenue", null, { member_id: m.id, payer: m.name, stream: "Membership", amount: m.fee_amount || "" }));
  $$("[data-payment]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openModuleForm("revenue", data.payments.find((p) => p.id === Number(a.dataset.payment))); }));
}

function editMember(m = null, selfEdit = false) {
  const fields = MEMBER_FIELDS.filter((f) => isStaff() || !f.admin).filter((f) => f.key !== "remarks" || isAdmin()).filter((f) => !selfEdit || !["name", "business_area", "status"].includes(f.key));
  openForm({
    title: m ? (selfEdit ? "Update company details" : "Edit member") : "Add member",
    fields, values: m || {},
    onSave: async (data) => {
      if (m) await api(`members/${m.id}`, { method: "PUT", body: data });
      else {
        const row = await api("members", { method: "POST", body: data });
        location.hash = `#/members/${row.id}`;
      }
      toast(m ? "Saved" : "Member added");
    },
    onDelete: m && can("members", "delete") && isStaff() ? async () => {
      if (!confirm(`Delete ${m.name}? Their login, if any, is deleted too. Payments stay in Revenue.`)) return false;
      await api(`members/${m.id}`, { method: "DELETE" });
      location.hash = "#/members";
      toast("Member deleted");
    } : null,
  });
}

/* =========================================================== generic modules */
async function modulePage(view, key) {
  const mod = MODULES[key];
  const ui = (state.ui[key] ||= { q: "", sort: null });
  const canAdd = can(modOf(key), "create");
  view.innerHTML = `
    ${pageHead({
      icon: mod.icon, title: esc(lbl(key, mod.label)),
      lede: mod.lede,
      actions: `${can(modOf(key), "export") ? `<button class="btn" id="mod-export">${icon("download")}Download Excel</button>` : ""}${canAdd ? `<button class="btn btn-primary" id="add-btn">${icon("plus")}Add ${mod.singular}</button>` : ""}`,
    })}
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="mod-search" type="search" placeholder="Search ${mod.label.toLowerCase()}…" value="${esc(ui.q)}"></div>
      <span class="summary" id="mod-summary"></span>
    </div>
    <div id="mod-list"><div class="muted">Loading…</div></div>`;
  $("#add-btn")?.addEventListener("click", () => openModuleForm(key));
  $("#mod-export")?.addEventListener("click", () => exportModule(key));
  $("#mod-search").addEventListener("input", (e) => { ui.q = e.target.value; drawModule(key); });
  if (can("members") && mod.fields.some((f) => f.type === "member")) await loadMembers();
  // Employees: suggest the department names as roles, so a login lands in the right Department Review.
  if (key === "employees" && can("review")) mod.fields.find((f) => f.key === "role").list = (await api("review_departments").catch(() => [])).map((d) => d.name);
  state.rows[key] = await api(key);
  drawModule(key);
}

function moduleCell(mod, key, row) {
  const f = mod.fields.find((x) => x.key === key) || {};
  if (f.type === "files") return { html: row.file_count ? `<span class="att-count" title="${row.file_count} file${row.file_count > 1 ? "s" : ""} attached">${icon("file")}${row.file_count}</span>` : dash, cls: "nowrap" };
  const v = row[key];
  if (v === null || v === undefined || v === "") return { html: dash };
  if (f.type === "member") return { html: `<a href="#/members/${v}" onclick="event.stopPropagation()">${esc(memberName(v) || "Member #" + v)}</a>` };
  if (f.type === "date") return { html: esc(fmtDate(v)), cls: "nowrap" };
  if (f.type === "url") return { html: `<a href="${esc(v)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Open ${icon("link")}</a>` };
  if (f.type === "number") return { html: /₹/.test(f.label) ? inr(v) : num(v), cls: "num" };
  if (["status", "stage", "payment_status", "visibility"].includes(key)) return { html: pill(v) };
  return { html: key === mod.columns[0] ? `<span class="t">${esc(v)}</span>` : esc(v), cls: String(v).length > 40 ? "wrap" : "" };
}

function drawModule(key) {
  const mod = MODULES[key];
  const ui = state.ui[key];
  const list = $("#mod-list");
  if (!list) return;
  const all = state.rows[key] || [];
  const q = ui.q.trim().toLowerCase();
  let rows = ui.only && mod.filterKey ? all.filter((r) => r[mod.filterKey] === ui.only) : all;
  if (q) rows = rows.filter((r) => mod.fields.some((f) => String(f.type === "member" ? memberName(r[f.key]) : r[f.key] ?? "").toLowerCase().includes(q)));
  if (ui.sort) {
    const { col, dir } = ui.sort;
    const f = mod.fields.find((x) => x.key === col) || {};
    const val = (r) => (f.type === "member" ? memberName(r[col]) : r[col]);
    rows = [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null || x === "") return 1;
      if (y == null || y === "") return -1;
      return (f.type === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  let summary = all.length ? `<b>${rows.length}</b> of ${all.length}` : "";
  const summaryEl = $("#mod-summary");
  if (mod.sum && all.length) {
    const total = rows.reduce((s, r) => s + (Number(r[mod.sum.key]) || 0), 0);
    summary += ` · ${mod.sum.label} <b>${mod.sum.fmt === "inr" ? inr(total) : num(total) + " MW"}</b>`;
  }
  if (summaryEl) summaryEl.innerHTML = summary;
  const canAdd = can(modOf(key), "create");
  if (!all.length) {
    list.innerHTML = `<div class="empty"><b>No ${mod.label.toLowerCase()} yet.</b>${canAdd ? `<div class="row-actions" style="justify-content:center"><button class="btn btn-primary" id="empty-add">${icon("plus")}Add ${mod.singular}</button></div>` : ""}</div>`;
    $("#empty-add")?.addEventListener("click", () => openModuleForm(key));
    return;
  }
  if (!rows.length) { list.innerHTML = `<div class="empty">${ui.q ? `Nothing matches “${esc(ui.q)}”.` : "Nothing to show here."}</div>`; return; }
  let columns = (!isStaff() && mod.memberColumns) || mod.columns;
  if (!isStaff()) columns = columns.filter((c) => !(mod.fields.find((f) => f.key === c) || {}).admin);
  const arrow = (c) => (ui.sort?.col === c ? (ui.sort.dir > 0 ? " ↑" : " ↓") : "");
  const colLabel = (c) => (mod.fields.find((x) => x.key === c)?.label || c).replace(/ \(.*\)$/, "");
  list.innerHTML = `<div class="card table-card"><div class="table-wrap"><table class="stack">
    <thead><tr>${columns.map((c) => { const f = mod.fields.find((x) => x.key === c); return `<th data-col="${c}" class="${f.type === "number" ? "num" : ""}">${esc(colLabel(c))}${arrow(c)}</th>`; }).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr data-id="${r.id}">${columns.map((c, i) => { const x = moduleCell(mod, c, r); return `<td data-label="${esc(colLabel(c))}" class="${x.cls || ""}${i === 0 ? " lead" : ""}">${x.html}</td>`; }).join("")}</tr>`).join("")}</tbody>
  </table></div></div>`;
  $$("#mod-list th").forEach((th) => th.addEventListener("click", () => {
    const col = th.dataset.col;
    ui.sort = { col, dir: ui.sort?.col === col ? -ui.sort.dir : 1 };
    drawModule(key);
  }));
  $$("#mod-list tbody tr").forEach((tr) => tr.addEventListener("click", () => {
    const row = all.find((r) => r.id === Number(tr.dataset.id));
    openModuleForm(key, row);
  }));
}

async function openModuleForm(key, row = null, prefill = {}) {
  const mod = MODULES[key];
  const section = modOf(key);
  const filesField = mod.fields.find((f) => f.type === "files");
  if (can("members") && mod.fields.some((f) => f.type === "member")) await loadMembers().catch(() => {});
  const fields = mod.fields.filter((f) => isStaff() || !f.admin)
    // Only people with the Approve right can change an expense's status.
    .map((f) => (key === "expenses" && f.key === "status" && !can("expenses", "approve") ? { ...f, disabled: true, hint: "Only people who can approve expenses can change this." } : f));
  const readOnly = row ? !can(section, "edit") : !can(section, "create");
  openForm({
    title: readOnly ? mod.singular[0].toUpperCase() + mod.singular.slice(1) : row ? `Edit ${mod.singular}` : `Add ${mod.singular}`,
    fields, values: row || prefill, readOnly,
    onSave: async (data) => {
      const saved = row ? await api(`${key}/${row.id}`, { method: "PUT", body: data }) : await api(key, { method: "POST", body: data });
      const picked = filesField ? [...($("#f-" + filesField.key)?.files || [])] : [];
      if (picked.length) {
        const failed = [];
        for (const file of picked) {
          $("#att-chosen").textContent = `Uploading ${file.name}…`;
          try { await uploadAttachment(saved.id, file); } catch (e) { failed.push(`${file.name}: ${e.message}`); }
        }
        if (failed.length) {
          // The expense is saved and the other files are attached. Keep the dialog open on the
          // saved expense so only the failed files need choosing again.
          row = saved;
          $("#f-" + filesField.key).value = "";
          $("#att-chosen").textContent = "No new files chosen";
          drawAttachments(saved.id);
          throw new Error(`Saved, but ${failed.length} file${failed.length > 1 ? "s" : ""} didn't upload. Choose ${failed.length > 1 ? "them" : "it"} again to retry. ${failed.join("; ")}`);
        }
      }
      toast(row ? "Saved" : `${mod.singular[0].toUpperCase()}${mod.singular.slice(1)} added${picked.length ? ` with ${picked.length} file${picked.length > 1 ? "s" : ""}` : ""}`);
    },
    onDelete: row && can(section, "delete") ? async () => {
      if (!confirm(`Delete “${row[mod.titleKey] || mod.singular}”? This can't be undone.`)) return false;
      await api(`${key}/${row.id}`, { method: "DELETE" });
      toast("Deleted");
    } : null,
  });
  if (filesField) {
    const input = $("#f-" + filesField.key);
    input.addEventListener("change", () => {
      const n = input.files.length;
      const big = [...input.files].filter((f) => f.size > MAX_UPLOAD);
      $("#att-chosen").textContent = big.length ? `Too large (over 95 MB): ${big.map((f) => f.name).join(", ")}` : n ? `${n} new file${n > 1 ? "s" : ""} will upload when you save: ${[...input.files].map((f) => f.name).join(", ")}` : "No new files chosen";
      if (big.length) input.value = "";
    });
    if (row) drawAttachments(row.id, !readOnly);
    if (readOnly) $(".att-pick")?.remove();
  }
}

// Download Excel (CSV) of a section's table, in the order shown.
function exportModule(key) {
  const mod = MODULES[key];
  const fields = mod.fields.filter((f) => f.type !== "files" && (isStaff() || !f.admin));
  const rows = state.rows[key] || [];
  downloadCsv(`rsa-${lbl(key, mod.label).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${todayISO()}.csv`, [
    fields.map((f) => f.label),
    ...rows.map((r) => fields.map((f) => (f.type === "member" ? memberName(r[f.key]) : r[f.key] ?? ""))),
  ]);
}

/* =========================================================== BRE 26 */
const BRE_TABS = [
  ["overview", "Overview", "grid"],
  ["stalls", "Stalls", "store"],
  ["speakers", "Panel speakers", "mic"],
  ["panel", "Panel discussion agenda", "chat"],
  ["team", "Coordination team", "users"],
  ["guests", "Lamp lighting guests", "flame"],
  ["participants", "Participants & sponsors", "ticket"],
];
const BRE_VENUES = { panel: "Panel discussion", hall1: "Activity Hall-1", hall2: "Activity Hall-2" };
const BRE_DAYS = ["Day 1", "Day 2", "Day 3"];
const STALL_STATUSES = ["Booked", "Vacant", "Reserved", "Blocked"];
const PHOTO_MAX = 5 * 1024 * 1024;
const PHOTO_OK = ["image/jpeg", "image/png", "image/webp", "image/gif"];


// Switching sections keeps the page header and navigation in place and only swaps the content.
async function swapPane(body, draw) {
  body.style.minHeight = body.offsetHeight + "px"; // no jump while the next section loads
  body.innerHTML = '<div class="tab-pane"></div>';
  const pane = body.firstElementChild;
  try { await draw(pane); } finally { if (pane.isConnected) body.style.minHeight = ""; }
}

async function brePage(view, tab) {
  // The Activity Hall tabs were folded into the agenda: old links open it filtered to that hall.
  if (tab === "hall1" || tab === "hall2") { (state.ui.agenda ||= { day: "all", hall: "Panel discussion" }).hall = BRE_VENUES[tab]; tab = "panel"; }
  if (!BRE_TABS.some(([k]) => k === tab)) tab = "overview";
  const [, label] = BRE_TABS.find(([k]) => k === tab);
  const title = lbl("bre26", "BRE 26");
  let body = view.querySelector("#bre-body");
  if (!body) {
    view.innerHTML = `
      ${pageHead({ icon: "ticket", title: esc(title), lede: "Stalls, speakers, agenda, team and guests for BRE 2026.", actions: can("bre26", "export") ? `<button class="btn" id="bre-print">${icon("printer")}Print</button>` : "" })}
      <div id="bre-nav"></div>
      <div id="bre-body" class="tab-body"></div>`;
    $("#bre-print")?.addEventListener("click", () => window.print());
    body = $("#bre-body");
  }
  $("#bre-nav").innerHTML = sectionNav(BRE_TABS, tab, "bre26", `${title} sections`);
  if ($("#bre-print")) $("#bre-print").hidden = tab === "overview";
  body.dataset.printTitle = `${title} · ${label}`;
  await swapPane(body, (pane) => {
    if (tab === "overview") return breOverview(pane);
    if (tab === "stalls") return breStalls(pane);
    if (tab === "speakers") return brePeople(pane, "bre_speakers");
    if (tab === "guests") return brePeople(pane, "bre_guests");
    if (BRE_VENUES[tab]) return breAgenda(pane, BRE_VENUES[tab]);
    return breTable(pane, tab === "team" ? "bre_team" : "bre26");
  });
}

// Plain searchable table (coordination team, participants), reusing the module table.
async function breTable(body, key, extraTools = "") {
  const mod = MODULES[key];
  const ui = (state.ui[key] ||= { q: "", sort: null });
  body.innerHTML = `
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="mod-search" type="search" placeholder="Search ${mod.label.toLowerCase()}…" value="${esc(ui.q)}"></div>
      <span class="summary" id="mod-summary"></span>
      <span class="spacer"></span>${extraTools}
      ${can(modOf(key), "export") ? `<button class="btn" id="mod-export">${icon("download")}Download Excel</button>` : ""}
      ${can(modOf(key), "create") ? `<button class="btn btn-primary" id="bre-add">${icon("plus")}Add ${mod.singular}</button>` : ""}
    </div>
    <div id="mod-list"><div class="muted">Loading…</div></div>`;
  $("#bre-add")?.addEventListener("click", () => openModuleForm(key));
  $("#mod-export")?.addEventListener("click", () => exportModule(key));
  $("#mod-search").addEventListener("input", (e) => { ui.q = e.target.value; drawModule(key); });
  if (can("members") && mod.fields.some((f) => f.type === "member")) await loadMembers();
  const rows = await api(key);
  if (!body.isConnected) return;
  state.rows[key] = rows;
  drawModule(key);
}

async function breOverview(body) {
  const [stalls, speakers, sessions, team, guests, parts] = await Promise.all(
    ["bre_stalls", "bre_speakers", "bre_sessions", "bre_team", "bre_guests", "bre26"].map((k) => api(k)));
  if (!body.isConnected) return;
  const by = (rows, k, v) => rows.filter((r) => r[k] === v).length;
  const booked = stalls.filter((r) => r.status === "Booked");
  const collected = booked.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const venueCount = (v) => sessions.filter((r) => r.venue === v).length;
  body.innerHTML = `
    <div class="stats">
      ${stat("store", "Total stalls", num(stalls.length, 0), `${by(stalls, "status", "Reserved")} reserved · ${by(stalls, "status", "Blocked")} blocked`)}
      ${stat("check", "Stalls booked", num(booked.length, 0), `Booking value ${inr(collected)}`, "good")}
      ${stat("store", "Vacant stalls", num(by(stalls, "status", "Vacant"), 0), stalls.length ? `${Math.round((by(stalls, "status", "Vacant") / stalls.length) * 100)}% still available` : "Add stalls on the Stalls tab")}
      ${stat("mic", "Panel speakers", num(speakers.length, 0), `${by(speakers, "status", "Confirmed")} confirmed`)}
    </div>
    <div class="stats">
      ${stat("chat", "Panel discussions", num(venueCount("Panel discussion"), 0), BRE_DAYS.map((d) => `${d}: ${sessions.filter((r) => r.venue === "Panel discussion" && r.day === d).length}`).join(" · "))}
      ${stat("calendar", "Activity Hall-1", num(venueCount("Activity Hall-1"), 0), BRE_DAYS.map((d) => `${d}: ${sessions.filter((r) => r.venue === "Activity Hall-1" && r.day === d).length}`).join(" · "))}
      ${stat("calendar", "Activity Hall-2", num(venueCount("Activity Hall-2"), 0), BRE_DAYS.map((d) => `${d}: ${sessions.filter((r) => r.venue === "Activity Hall-2" && r.day === d).length}`).join(" · "))}
      ${stat("users", "Team & guests", `${num(team.length, 0)} · ${num(guests.length, 0)}`, `${team.length} coordinators · ${guests.length} lamp lighting guests · ${parts.length} participants`)}
    </div>
    <div class="card card-pad">
      <div class="card-title-row"><h3>Stall map</h3>${stallLegend(stalls)}<a class="btn btn-sm" href="#/bre26/stalls">Manage stalls</a></div>
      ${stalls.length ? stallGrid(stalls) : `<div class="empty">No stalls yet. <a href="#/bre26/stalls">Add stalls</a> to see which are booked and which are vacant.</div>`}
    </div>`;
  bindStallGrid(stalls);
}

function stallLegend(stalls) {
  return `<div class="legend">${STALL_STATUSES.map((st) => `<span><i class="sw st-${st.toLowerCase()}"></i>${st} <b>${stalls.filter((r) => r.status === st).length}</b></span>`).join("")}</div>`;
}
function stallGrid(stalls) {
  const zones = {};
  stalls.forEach((r) => (zones[r.zone || ""] ||= []).push(r));
  return Object.entries(zones).map(([zone, rows]) => `
    ${Object.keys(zones).length > 1 || zone ? `<div class="zone-name">${esc(zone || "No zone")}</div>` : ""}
    <div class="stall-grid">${rows.map((r) => `<button type="button" class="stall st-${String(r.status || "vacant").toLowerCase()}" data-stall="${r.id}"
      title="Stall ${esc(r.stall_no)} · ${esc(r.status || "Vacant")}${r.booked_by ? " · " + esc(r.booked_by) : ""}">${esc(r.stall_no)}</button>`).join("")}</div>`).join("");
}
function bindStallGrid(stalls) {
  $$("[data-stall]").forEach((b) => b.addEventListener("click", () => openModuleForm("bre_stalls", stalls.find((r) => r.id === Number(b.dataset.stall)))));
}

async function breStalls(body) {
  const key = "bre_stalls";
  const ui = (state.ui[key] ||= { q: "", sort: null, only: "" });
  if (can("members")) await loadMembers();
  const fresh = await api(key);
  if (!body.isConnected) return;
  state.rows[key] = fresh;
  const all = fresh;
  const chip = (v, l) => `<button type="button" class="chip ${ui.only === v ? "on" : ""}" data-only="${v}">${l}<span>${v ? all.filter((r) => r.status === v).length : all.length}</span></button>`;
  body.innerHTML = `
    <div class="card card-pad stall-card">
      <div class="card-title-row"><h3>Stall map</h3>${stallLegend(all)}
        <span class="spacer"></span>${can("bre26", "create") ? `<button class="btn btn-sm no-print" id="stall-bulk">${icon("plus")}Add stalls</button>
        ${can("bre26", "edit") ? `<button class="btn btn-sm no-print" id="stall-import">${icon("upload")}Import from Excel</button><input type="file" id="stall-file" accept=".xlsx" hidden>` : ""}
        <button class="btn btn-sm btn-primary no-print" id="bre-add">${icon("plus")}Add one stall</button>` : ""}</div>
      ${all.length ? stallGrid(all) : `<div class="empty"><b>No stalls yet.</b><br>Use <b>Add stalls</b> to create them in one go (for example A1 to A40), then mark each one as booked.</div>`}
    </div>
    <div class="toolbar">
      <div class="chips">${chip("", "All")}${STALL_STATUSES.map((st) => chip(st, st)).join("")}</div>
      <div class="search-box">${icon("search")}<input class="search-input" id="mod-search" type="search" placeholder="Search stall no., company…" value="${esc(ui.q)}"></div>
      <span class="summary" id="mod-summary"></span>
    </div>
    <div id="mod-list"></div>`;
  bindStallGrid(all);
  $$("[data-only]").forEach((b) => b.addEventListener("click", () => { ui.only = b.dataset.only; breStalls(body); }));
  $("#mod-search").addEventListener("input", (e) => { ui.q = e.target.value; drawModule(key); });
  $("#bre-add")?.addEventListener("click", () => openModuleForm(key));
  $("#stall-import")?.addEventListener("click", () => $("#stall-file").click());
  $("#stall-file")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) importStallSheet(file, () => breStalls(body));
  });
  $("#stall-bulk")?.addEventListener("click", () => openForm({
    title: "Add stalls",
    fields: [
      { key: "prefix", label: "Stall number prefix", placeholder: "e.g. A", hint: "Leave empty for plain numbers" },
      { key: "zone", label: "Hall / zone", placeholder: "e.g. Hall A" },
      { key: "from", label: "From number", type: "number", step: "1", required: true, default: "1" },
      { key: "to", label: "To number", type: "number", step: "1", required: true },
      { key: "size", label: "Size", placeholder: "e.g. 3m × 3m", full: true },
    ],
    saveLabel: "Add stalls",
    onSave: async (d) => {
      const r = await api("bre_stalls/bulk", { method: "POST", body: d });
      toast(`${r.added} stall${r.added === 1 ? "" : "s"} added${r.skipped ? ` · ${r.skipped} already existed` : ""}`);
    },
  }));
  drawModule(key);
}

// Reads a stall booking sheet: a header row with "Stall No.", then one row per stall.
// A row with a name but no stall number starts a section (e.g. "First View", "RSA"),
// which becomes the stalls' Hall / zone.
function parseStallSheet(sheet) {
  const norm = (v) => String(v ?? "").toLowerCase().replace(/[^a-z]/g, "");
  const h = sheet.findIndex((r) => r.some((c) => /^stallno/.test(norm(c))));
  if (h < 0) throw new Error("Couldn't find a “Stall No.” column in this sheet.");
  const col = (...names) => sheet[h].findIndex((c) => names.some((n) => norm(c).startsWith(n)));
  const c = { no: col("stallno"), size: col("stallsize", "size"), co: col("company", "exhibitor", "bookedby"), person: col("contact"),
    date: col("bookingdate", "date"), value: col("totalstallvalue", "value", "amount"), adv: col("bookingadvance", "advance"),
    bal: col("balance"), pay: col("paymentstatus", "payment"), rem: col("remarks", "notes") };
  const get = (r, i) => (i < 0 ? "" : String(r[i] ?? "").replace(/\s+/g, " ").trim());
  const money = (v) => Number(String(v).replace(/[^\d.]/g, "")) || 0;
  const out = [];
  let zone = "";
  for (const r of sheet.slice(h + 1)) {
    const no = get(r, c.no).replace(/^(\d+)\s+([A-Za-z])$/, "$1$2").replace(/\s*-\s*/g, "-").replace(/\s*&\s*/g, " & ");
    const company = get(r, c.co);
    if (!no) { if (company) zone = company; continue; }
    const value = money(get(r, c.value)), adv = money(get(r, c.adv));
    const bal = c.bal >= 0 && get(r, c.bal) !== "" ? money(get(r, c.bal)) : value - adv;
    const payText = get(r, c.pay);
    const status = /paid|full/i.test(payText) || (value && bal <= 0) ? "Paid" : adv > 0 || /adv|partial/i.test(payText) ? "Partial" : /comp/i.test(payText) ? "Complimentary" : "Pending";
    const size = get(r, c.size);
    const notes = [adv ? `Advance received ₹${adv.toLocaleString("en-IN")}` : "", value ? `Balance ₹${bal.toLocaleString("en-IN")}` : "",
      get(r, c.date) ? `Booked on ${get(r, c.date)}` : "", payText && status === "Pending" ? `Payment note: ${payText}` : "", get(r, c.rem)].filter(Boolean).join(" · ");
    out.push({ stall_no: no, size: /^\d+(\.\d+)?$/.test(size) ? `${size} sq m` : size, zone, booked_by: company, contact_person: get(r, c.person),
      amount: value, payment_status: status, notes });
  }
  return out;
}

async function importStallSheet(file, onDone) {
  let rows;
  try { rows = parseStallSheet(await readFirstSheet(file)); } catch (e) { toast(e.message || "Couldn't read this file."); return; }
  if (!rows.length) { toast("No stalls found in this sheet."); return; }
  const existing = new Set((state.rows.bre_stalls || []).map((s) => String(s.stall_no).toLowerCase()));
  const fresh = rows.filter((r) => !existing.has(r.stall_no.toLowerCase())).length;
  const zones = [...new Set(rows.map((r) => r.zone || "No section"))];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  openInfo("Import stalls", `
    <p><b>${rows.length}</b> booked stalls found in <b>${esc(file.name)}</b>: ${fresh} new, ${rows.length - fresh} already in the portal (they'll be updated).</p>
    <p class="muted small">${zones.map((z) => `${esc(z)}: ${rows.filter((r) => (r.zone || "No section") === z).length}`).join(" · ")} · Total value ${inr(total)}</p>
    <div class="table-wrap" style="max-height:300px"><table class="stack"><thead><tr><th>Stall</th><th>Section</th><th>Size</th><th>Company</th><th class="num">Value</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td class="lead" data-label="Stall">${esc(r.stall_no)}</td><td data-label="Section">${esc(r.zone)}</td><td data-label="Size">${esc(r.size)}</td><td data-label="Company">${esc(r.booked_by)}</td><td class="num" data-label="Value">${inr(r.amount)}</td></tr>`).join("")}</tbody></table></div>
    <p class="form-error" id="si-error"></p>
    <div class="row-actions"><span class="spacer"></span><button class="btn" id="si-cancel">Cancel</button><button class="btn btn-primary" id="si-go">${icon("upload")}Import ${rows.length} stalls</button></div>`);
  $("#si-cancel").addEventListener("click", () => $("#info-dialog").close());
  $("#si-go").addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const r = await api("bre_stalls/import", { method: "POST", body: { rows } });
      $("#info-dialog").close();
      toast(`${r.added} stall${r.added === 1 ? "" : "s"} added · ${r.updated} updated`);
      onDone();
    } catch (ex) { $("#si-error").textContent = ex.message; e.target.disabled = false; }
  });
}

// Speakers text -> [{ name, role }]. Handles one-per-line, "1. … 2. …" numbering, and
// comma-separated "Name Designation Company, Name Designation Company" lists.
const HONORIFIC = /^(mr|mrs|ms|dr|shri|smt|prof|sh|er|capt|col|hon'?ble)\.?$/i;
const ROLE_WORDS = new Set(("Chairman Chairperson Chair Managing Director Directors CEO CFO COO CTO CMD MD Chief Head Founder Co-Founder Cofounder President " +
  "Vice Senior Sr Manager Lead Partner Advocate Advocate-on-Record Secretary Officer Programme Program Regional In-charge Incharge Additional Joint " +
  "Principal General Executive Commissioner Engineer Consultant Member IAS IPS IRS IFS Deputy Assistant VP AVP SVP EVP Country Professor Energy " +
  "Sustainability ESG Strategy Business Founding Proprietor Owner Trustee Advisor Adviser Analyst Associate Collector Superintendent Minister MLA MP").split(" "));
const ORG = /\b(Ltd|Limited|Pvt|Inc|LLP|LLC|Group|Corporation|Corp|Nigam|Association|Services|Cell|Department|Dept|Ministry|Govt|Government|Council|Board|Authority|Institute|University|Industries|Foundation|Bank|Society|Federation|Chamber|Agency|Commission|Court)\b/i;
const words = (s) => s.split(/\s+/).filter(Boolean);
const isRole = (w) => ROLE_WORDS.has(w.replace(/[,.:;()–-]+$/, "").replace(/^[(]+/, ""));
const roleAt = (ws, from = 0) => ws.findIndex((w, i) => i >= from && isRole(w));

function splitPerson(text) {
  const t = text.replace(/^\s*\d{1,2}[.)]\s*/, "").replace(/\s+/g, " ").trim().replace(/[,;]$/, "");
  if (!t) return null;
  const comma = t.indexOf(",");
  const ws = words(comma > 0 ? t.slice(0, comma) : t);
  const start = HONORIFIC.test(ws[0] || "") ? 2 : 1;
  const k = roleAt(ws, start);
  if (k > 3 + (start - 1) || (k < 0 && comma < 0 && ws.length > 3 + (start - 1))) {
    const n = start + 1; // a name longer than this is really a name followed by the company
    return { name: ws.slice(0, n).join(" "), role: t.slice(t.indexOf(ws[n], ws.slice(0, n).join(" ").length)).trim() };
  }
  if (k > 0) {
    const name = ws.slice(0, k).join(" ");
    return { name, role: t.slice(t.indexOf(ws[k], name.length)).replace(/^[,\s–-]+/, "") };
  }
  if (comma > 0) return { name: t.slice(0, comma).trim(), role: t.slice(comma + 1).trim() };
  return { name: t, role: "" };
}

function parsePeople(raw) {
  const s = String(raw || "").trim();
  if (!s) return [];
  let parts;
  if (/\n/.test(s)) parts = s.split(/\s*\n+\s*/);
  else if (/(^|\s)1[.)]\s*\S/.test(s) && /\s2[.)]\s*\S/.test(s)) parts = s.split(/(?:^|\s)(?=\d{1,2}[.)]\s*[A-Z])/);
  else {
    // Commas separate people, but also a person's name, title and company. A piece starts a
    // new person when it opens with a name: an honorific, or two+ words before a role word.
    parts = [];
    let prevNameOnly = false;
    for (const piece of s.split(/\s*[,;]\s*/).filter(Boolean)) {
      const ws = words(piece);
      const k = roleAt(ws);
      const merge = parts.length && !HONORIFIC.test(ws[0]) && k < 2
        && (k === 0 || k === 1 || ORG.test(piece) || /^[A-Z0-9&.-]{2,8}$/.test(piece) || prevNameOnly);
      if (merge) parts[parts.length - 1] += ", " + piece;
      else parts.push(piece);
      prevNameOnly = !merge && k < 0 && ws.length <= 4;
    }
  }
  return parts.map(splitPerson).filter(Boolean);
}

// ---- Agenda: list of headings per day; click a session for its full details.
const AGENDA_DAYS = ["all", ...BRE_DAYS];
const timeRange = (r) => (r.start_time ? `${fmtTime(r.start_time)}${r.end_time ? ` – ${fmtTime(r.end_time)}` : ""}` : "Time TBD");
const byStart = (a, b) => String(a.day).localeCompare(String(b.day)) || String(a.start_time || "99").localeCompare(String(b.start_time || "99")) || a.id - b.id;

// Speakers of a session, and its topic. A long list of names typed in the topic box is
// shown as the speakers, with the topic marked as missing.
function sessionPeople(r) {
  let people = parsePeople(r.speakers);
  let title = String(r.title || "").trim();
  let noTopic = false;
  if (!people.length && title.length > 90) {
    const guess = parsePeople(title);
    if (guess.length >= 3 && guess.filter((p) => p.role).length >= 2) { people = guess; noTopic = true; }
  }
  return { title, people, noTopic };
}
const peopleList = (people) => `<ol class="ppl-list">${people.map((p) => `<li><span class="pn">${esc(p.name)}</span>${p.role ? `<span class="pr">${esc(p.role)}</span>` : ""}</li>`).join("")}</ol>`;

const VENUE_CLS = { "Panel discussion": "vn-panel", "Activity Hall-1": "vn-h1", "Activity Hall-2": "vn-h2" };
// Display name of a hall (the stored value stays "Panel discussion").
const venueLabel = (v) => (v === "Panel discussion" ? "Panel Discussion" : v);
const venueTag = (v) => `<span class="vn-tag ${VENUE_CLS[v] || ""}">${esc(venueLabel(v))}</span>`;

// Panel discussion agenda shows the whole programme (all halls) with a hall filter;
// the Activity Hall tabs show their own hall. Speaker names open the speaker's profile.
async function breAgenda(body, venue) {
  const ui = (state.ui.agenda ||= { day: "all", hall: "Panel discussion" });
  if (!Object.values(BRE_VENUES).includes(ui.hall)) ui.hall = "Panel discussion";
  const programme = venue === "Panel discussion";
  const [sessions, speakers] = await Promise.all([api("bre_sessions"), api("bre_speakers").catch(() => [])]);
  if (!body.isConnected) return;
  const hall = programme ? ui.hall : venue;
  // Panel discussion is the short programme of every session (all halls): time, heading
  // and hall only. Activity Hall-1 / Hall-2 show their own sessions in full, with speakers.
  const withSpeakers = hall !== "Panel discussion";
  const venues = withSpeakers ? [hall] : Object.values(BRE_VENUES);
  const all = sessions.filter((r) => venues.includes(r.venue)).sort(byStart);
  const count = (d) => (d === "all" ? all.length : all.filter((r) => r.day === d).length);
  const days = ui.day === "all" ? BRE_DAYS : [ui.day];
  const shownPeople = speakerIndex(all, speakers);
  const hallCount = (v) => sessions.filter((r) => v === "Panel discussion" || r.venue === v).length;
  const row = (r) => {
    const isPanel = r.venue === "Panel discussion";
    const { title, people, noTopic } = sessionPeople(r);
    const max = 6;
    if (!withSpeakers) return `<div class="ag-row" role="button" tabindex="0" data-session="${r.id}">
      <span class="ag-time"><b>${r.start_time ? fmtTime(r.start_time) : "TBD"}</b>${r.end_time ? `<small>${fmtTime(r.end_time)}</small>` : ""}</span>
      <span class="ag-main"><span class="ag-title ${noTopic ? "missing" : ""}">${noTopic ? "Topic not added yet" : esc(title)}</span>
        <span class="ag-meta">${venueTag(r.venue)}</span></span>
      <span class="ag-go" aria-hidden="true">›</span></div>`;
    return `<div class="ag-row" role="button" tabindex="0" data-session="${r.id}">
      <span class="ag-time"><b>${r.start_time ? fmtTime(r.start_time) : "TBD"}</b>${r.end_time ? `<small>${fmtTime(r.end_time)}</small>` : ""}</span>
      <span class="ag-main">
        <span class="ag-title ${noTopic ? "missing" : ""}">${noTopic ? "Topic not added yet" : esc(title)}</span>
        <span class="ag-meta">${r.moderator ? `<span>${isPanel ? "Moderator" : "In charge"}: <b>${esc(r.moderator)}</b></span>` : ""}${people.length ? `<span>${people.length} ${isPanel ? (people.length === 1 ? "panelist" : "panelists") : (people.length === 1 ? "speaker" : "speakers")}</span>` : ""}</span>
        ${people.length ? `<span class="spk-chips">${people.slice(0, max).map((p) => spkChip(p, speakers)).join("")}${people.length > max ? `<span class="spk-more">+${people.length - max} more</span>` : ""}</span>` : ""}
        ${people.length ? `<span class="ag-print">${people.map((p) => esc(p.name + (p.role ? ` (${p.role})` : ""))).join("; ")}</span>` : ""}
      </span>
      <span class="ag-go" aria-hidden="true">›</span></div>`;
  };
  const addBtn = (day, v) => (can("bre26", "create") ? `<button class="btn btn-sm no-print" data-add-day="${day}" data-add-venue="${esc(v)}">${icon("plus")}Add</button>` : "");
  body.innerHTML = `
    ${programme ? `<div class="vn-filter no-print" role="tablist" aria-label="Hall">${Object.values(BRE_VENUES).map((v) =>
      `<button type="button" role="tab" aria-selected="${hall === v}" class="vn-btn ${VENUE_CLS[v] || ""} ${hall === v ? "on" : ""}" data-hall="${esc(v)}">${esc(venueLabel(v))}<span>${hallCount(v)}</span></button>`).join("")}</div>` : ""}
    <div class="toolbar ag-toolbar no-print">
      <div class="seg seg-sm" role="tablist" aria-label="Day">${AGENDA_DAYS.map((d) =>
        `<button type="button" role="tab" aria-selected="${ui.day === d}" class="${ui.day === d ? "on" : ""}" data-day="${d}">${d === "all" ? "All days" : d}<span>${count(d)}</span></button>`).join("")}</div>
      <span class="spacer"></span>
      ${withSpeakers ? `<button class="btn" id="ag-spk" ${shownPeople.length ? "" : "disabled"}>${icon("mic")}Speakers<span class="btn-count">${shownPeople.length}</span></button>` : ""}
      ${can("bre26", "export") && all.length ? `<button class="btn" id="ag-csv">${icon("download")}Download Excel</button>` : ""}
      ${can("bre26", "create") ? `<button class="btn btn-primary" id="ag-add">${icon("plus")}Add session</button>` : ""}
    </div>
    <div class="ag-days">${days.map((day) => {
      const rows = all.filter((r) => r.day === day);
      return `<section class="card ag-day">
        <header><h3>${day}</h3><span class="muted small">${rows.length} ${rows.length === 1 ? "session" : "sessions"}</span>${addBtn(day, withSpeakers ? hall : "Activity Hall-1")}</header>
        ${rows.length ? `<div class="ag-list">${rows.map(row).join("")}</div>` : `<div class="empty small">Nothing planned yet.</div>`}
      </section>`;
    }).join("")}</div>`;
  const redraw = () => breAgenda(body, venue);
  $$("[data-hall]", body).forEach((b) => b.addEventListener("click", () => { ui.hall = b.dataset.hall; redraw(); }));
  $$("[data-day]", body).forEach((b) => b.addEventListener("click", () => { ui.day = b.dataset.day; redraw(); }));
  $$("[data-add-day]", body).forEach((b) => b.addEventListener("click", () => editSession(null, { venue: b.dataset.addVenue, day: b.dataset.addDay })));
  $("#ag-add")?.addEventListener("click", () => editSession(null, { venue: withSpeakers ? hall : "Activity Hall-1", day: ui.day === "all" ? "Day 1" : ui.day }));
  const open = (el) => viewSession(all.find((r) => r.id === Number(el.dataset.session)), sessions, speakers, !withSpeakers);
  $$("[data-session]", body).forEach((el) => {
    el.addEventListener("click", (e) => { if (!e.target.closest("[data-spk]")) open(el); });
    el.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === el) { e.preventDefault(); open(el); } });
  });
  bindSpeakerChips(body, sessions, speakers);
  $("#ag-spk")?.addEventListener("click", () => speakerDirectory(shownPeople, sessions, speakers, hall));
  $("#ag-csv")?.addEventListener("click", () => {
    const rows = [["Day", "Starts", "Ends", "Hall", "Topic", "Moderator / in charge", "No.", "Speaker", "Designation & organisation", "Notes"]];
    for (const r of all) {
      const { title, people, noTopic } = sessionPeople(r);
      const base = [r.day, r.start_time ? fmtTime(r.start_time) : "", r.end_time ? fmtTime(r.end_time) : "", r.venue, noTopic ? "" : title, r.moderator || ""];
      if (!people.length) rows.push([...base, "", "", "", r.notes || ""]);
      people.forEach((p, i) => rows.push([...base, i + 1, p.name, p.role, i === 0 ? r.notes || "" : ""]));
    }
    downloadCsv(`bre-${hall.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-agenda-${todayISO()}.csv`, rows);
  });
}

// ---- Speakers: everyone named in sessions, matched to the Panel speakers list by name.
const speakerOf = (name, speakers) => speakers.find((s) => normName(s.name) === normName(name));
const spkPhoto = (s, size = "") => (s?.photo_key
  ? `<img class="spk-ph ${size}" src="/api/bre-photo/bre_speakers/${s.id}?v=${encodeURIComponent(s.photo_key)}" alt="" loading="lazy">`
  : `<span class="spk-ph ini ${size}">${esc(spkInitials(s?.name || ""))}</span>`);
function spkInitials(name) {
  const w = String(name).replace(/^(mr|mrs|ms|dr|shri|smt|prof)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase() || "?";
}
const spkChip = (p, speakers) => {
  const s = speakerOf(p.name, speakers);
  return `<button type="button" class="spk-chip" data-spk="${esc(p.name)}" title="${esc(p.role || "View speaker")}">${spkPhoto(s || { name: p.name }, "xs")}<span>${esc(p.name)}</span></button>`;
};
// Unique people across sessions, with their sessions.
function speakerIndex(list, speakers) {
  const map = new Map();
  for (const r of list) {
    const { people } = sessionPeople(r);
    const add = (name, role, as) => {
      const key = normName(name);
      if (!key) return;
      if (!map.has(key)) map.set(key, { name, role, rec: speakerOf(name, speakers), sessions: [] });
      const e = map.get(key);
      if (!e.role && role) e.role = role;
      if (!e.sessions.some((x) => x.r.id === r.id)) e.sessions.push({ r, as });
    };
    people.forEach((p) => add(p.name, p.role, r.venue === "Panel discussion" ? "Panelist" : "Speaker"));
    if (r.moderator) for (const p of parsePeople(r.moderator)) add(p.name, p.role, r.venue === "Panel discussion" ? "Moderator" : "In charge");
  }
  return [...map.values()].sort((a, b) => normName(a.name).localeCompare(normName(b.name)));
}
function bindSpeakerChips(root, sessions, speakers) {
  $$("[data-spk]", root).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); speakerProfile(b.dataset.spk, sessions, speakers); }));
}

function speakerProfile(name, sessions, speakers) {
  const entry = speakerIndex(sessions, speakers).find((e) => normName(e.name) === normName(name)) || { name, role: "", rec: speakerOf(name, speakers), sessions: [] };
  const s = entry.rec;
  const role = s ? [s.designation, s.organisation].filter(Boolean).join(", ") : entry.role;
  const list = [...entry.sessions].sort((a, b) => byStart(a.r, b.r));
  const dlg = aprDialog(`
    <header class="dialog-head"><h2>Speaker</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="ses-detail">
      <div class="spk-hero">${spkPhoto(s || { name }, "lg")}
        <div><h3>${esc(s?.name || entry.name)}</h3>${role ? `<p class="muted">${esc(role)}</p>` : ""}
          <div class="ses-chips">${s?.status ? pill(s.status) : ""}${s?.day ? `<span class="pill gray">${esc(s.day)}</span>` : ""}${s?.panel ? `<span class="pill blue">${esc(s.panel)}</span>` : ""}</div></div>
      </div>
      ${s && (s.phone || s.email) ? `<div class="ses-block"><h4>Contact</h4><p>${[s.phone ? `<a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>` : "", s.email ? `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ""].filter(Boolean).join(" · ")}</p></div>` : ""}
      <div class="ses-block"><h4>Sessions${list.length ? ` · ${list.length}` : ""}</h4>
        ${list.length ? `<div class="spk-sessions">${list.map(({ r, as }) => {
          const { title, noTopic } = sessionPeople(r);
          return `<button type="button" class="spk-ses" data-open="${r.id}"><span class="t">${noTopic ? "Topic not added yet" : esc(title)}</span>
            <span class="m">${venueTag(r.venue)}<span>${esc(r.day)} · ${timeRange(r)}</span><span class="pill gray">${as}</span></span></button>`;
        }).join("")}</div>` : '<p class="muted small">Not in any session yet.</p>'}</div>
      ${s?.notes ? `<div class="ses-block"><h4>Notes</h4><p class="ses-notes">${esc(s.notes)}</p></div>` : ""}
      ${!s ? `<p class="banner small">${esc(entry.name)} isn't in the Panel speakers list yet, so there's no photo or contact.${can("bre26", "create") ? " Add them to keep their details in one place." : ""}</p>` : ""}
    </div>
    <footer class="dialog-foot">
      <span class="spacer"></span><button type="button" class="btn" data-x>Close</button>
      ${!s && can("bre26", "create") ? `<button type="button" class="btn btn-primary" id="spk-add">${icon("plus")}Add to Panel speakers</button>` : ""}
      ${s && can("bre26", "edit") ? `<button type="button" class="btn btn-primary" id="spk-edit">${icon("edit")}Edit speaker</button>` : ""}
    </footer>`, true);
  $$("[data-open]", dlg).forEach((b) => b.addEventListener("click", () => viewSession(sessions.find((r) => r.id === Number(b.dataset.open)), sessions, speakers)));
  $("#spk-edit")?.addEventListener("click", () => { dlg.close(); openModuleForm("bre_speakers", s); });
  $("#spk-add")?.addEventListener("click", () => {
    dlg.close();
    const [designation, ...org] = String(entry.role || "").split(/\s*,\s*/);
    openModuleForm("bre_speakers", null, { name: entry.name, designation: designation || "", organisation: org.join(", "), status: "Confirmed",
      day: list[0]?.r.day || "", panel: list.find((x) => x.r.venue === "Panel discussion") ? sessionPeople(list.find((x) => x.r.venue === "Panel discussion").r).title : "" });
  });
}

function speakerDirectory(people, sessions, speakers, scope) {
  const ui = { q: "" };
  const dlg = aprDialog(`
    <header class="dialog-head"><h2>Speakers · ${esc(scope)}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="ses-detail">
      <div class="search-box">${icon("search")}<input class="search-input" id="sd-q" type="search" placeholder="Search name, company, topic…"></div>
      <p class="muted small" id="sd-sum"></p>
      <div id="sd-list" class="spk-dir"></div>
    </div>
    <footer class="dialog-foot"><span class="spacer"></span><button type="button" class="btn" data-x>Close</button></footer>`, true);
  const draw = () => {
    const q = ui.q.toLowerCase();
    const rows = people.filter((e) => !q || [e.name, e.role, e.rec?.designation, e.rec?.organisation, ...e.sessions.map((x) => x.r.title + " " + x.r.venue)].join(" ").toLowerCase().includes(q));
    $("#sd-sum", dlg).textContent = `${rows.length} ${rows.length === 1 ? "person" : "people"}`;
    $("#sd-list", dlg).innerHTML = rows.length ? rows.map((e) => {
      const role = e.rec ? [e.rec.designation, e.rec.organisation].filter(Boolean).join(", ") : e.role;
      const halls = [...new Set(e.sessions.map((x) => x.r.venue))];
      return `<button type="button" class="spk-card" data-spk="${esc(e.name)}">${spkPhoto(e.rec || { name: e.name }, "md")}
        <span class="b"><b>${esc(e.rec?.name || e.name)}</b>${role ? `<small>${esc(role)}</small>` : ""}
        <span class="m">${halls.map(venueTag).join("")}<span>${e.sessions.length} ${e.sessions.length === 1 ? "session" : "sessions"}</span></span></span></button>`;
    }).join("") : '<div class="empty small">No one matches.</div>';
    bindSpeakerChips($("#sd-list", dlg), sessions, speakers);
  };
  $("#sd-q", dlg).addEventListener("input", (e) => { ui.q = e.target.value; draw(); });
  draw();
}

function viewSession(r, sessions = [], speakers = [], hideSpeakers = false) {
  if (!r) return;
  const isPanel = r.venue === "Panel discussion";
  const { title, people, noTopic } = sessionPeople(r);
  const mods = r.moderator ? parsePeople(r.moderator) : [];
  const personBtn = (p) => {
    const s = speakerOf(p.name, speakers);
    const role = s ? [s.designation, s.organisation].filter(Boolean).join(", ") || p.role : p.role;
    return `<li><button type="button" class="ppl-btn" data-spk="${esc(p.name)}">${spkPhoto(s || { name: p.name }, "sm")}<span><span class="pn">${esc(p.name)}</span>${role ? `<span class="pr">${esc(role)}</span>` : ""}</span><span class="ag-go" aria-hidden="true">›</span></button></li>`;
  };
  const dlg = aprDialog(`
    <header class="dialog-head"><h2>${noTopic ? "Topic not added yet" : esc(title)}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="ses-detail">
      <div class="ses-chips"><span class="pill">${esc(r.day)}</span><span class="pill gray">${icon("clock")}${timeRange(r)}</span>${venueTag(r.venue)}</div>
      ${noTopic ? '<p class="banner small">The speakers were typed in the topic box. Click Edit, put the topic in Topic and pick the speakers below it.</p>' : ""}
      ${mods.length && !hideSpeakers ? `<div class="ses-block"><h4>${isPanel ? "Moderator" : "In charge"}</h4><ul class="ppl-list btns">${mods.map(personBtn).join("")}</ul></div>` : ""}
      ${hideSpeakers ? "" : `<div class="ses-block"><h4>${isPanel ? "Panelists" : "Speakers"}${people.length ? ` · ${people.length}` : ""}</h4>
        ${people.length ? `<ol class="ppl-list btns">${people.map(personBtn).join("")}</ol>` : '<p class="muted small">No speakers added yet.</p>'}</div>`}
      ${r.notes ? `<div class="ses-block"><h4>Notes</h4><p class="ses-notes">${esc(r.notes)}</p></div>` : ""}
    </div>
    <footer class="dialog-foot">
      ${can("bre26", "delete") ? `<button type="button" class="btn btn-danger" id="ses-del">${icon("trash")}Delete</button>` : ""}
      <span class="spacer"></span><button type="button" class="btn" data-x>Close</button>
      ${can("bre26", "edit") ? `<button type="button" class="btn btn-primary" id="ses-edit">${icon("edit")}Edit</button>` : ""}
    </footer>`, true);
  bindSpeakerChips(dlg, sessions.length ? sessions : [r], speakers);
  $("#ses-edit")?.addEventListener("click", () => editSession(r));
  $("#ses-del")?.addEventListener("click", async () => {
    if (!confirm(`Delete “${noTopic ? "this session" : title}”? This can't be undone.`)) return;
    try { await api(`bre_sessions/${r.id}`, { method: "DELETE" }); dlg.close(); toast("Session deleted"); render(); } catch (e) { toast(e.message, true); }
  });
}

// Add / edit a session. Topic and speakers can be picked from the Panel speakers list.
const normName = (s) => String(s || "").toLowerCase().replace(/^(mr|mrs|ms|dr|shri|smt|prof)\.?\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
const speakerLine = (s) => [s.name, s.designation, s.organisation].map((x) => String(x || "").trim()).filter(Boolean).join(", ");

async function editSession(row = null, prefill = {}) {
  let speakers = [];
  try { speakers = can("bre26") ? await api("bre_speakers") : []; } catch {}
  speakers.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const v = { ...prefill, ...(row || {}) };
  const panels = [...new Set(speakers.map((s) => String(s.panel || "").trim()).filter(Boolean))].sort();
  // Which of the saved speakers are in the Panel speakers list; the rest stay as typed.
  const chosen = [];
  const others = [];
  for (const p of parsePeople(v.speakers)) {
    const m = speakers.find((s) => normName(s.name) === normName(p.name));
    if (m && !chosen.includes(m.id)) chosen.push(m.id); else others.push(p.role ? `${p.name}, ${p.role}` : p.name);
  }
  const opt = (list, cur) => list.map((o) => `<option ${o === cur ? "selected" : ""}>${esc(o)}</option>`).join("");
  const dlg = aprDialog(`<form id="ses-form" novalidate>
    <header class="dialog-head"><h2>${row ? "Edit session" : "Add session"}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="form-grid">
      ${panels.length ? `<div class="field full ses-fill"><label for="s-panel">${icon("mic")}Fill from a panel</label>
        <select id="s-panel"><option value="">Choose a panel from Panel speakers…</option>${opt(panels, "")}</select>
        <span class="hint">Fills the topic and ticks every speaker of that panel. You can change both after.</span></div>` : ""}
      <div class="field full"><label for="s-title">Topic / activity <span class="req">*</span></label>
        <input id="s-title" list="s-panels" value="${esc(v.title || "")}" autocomplete="off"><datalist id="s-panels">${panels.map((p) => `<option value="${esc(p)}">`).join("")}</datalist></div>
      <div class="field"><label for="s-venue">Venue <span class="req">*</span></label><select id="s-venue">${opt(Object.values(BRE_VENUES), v.venue || "Panel discussion")}</select></div>
      <div class="field"><label for="s-day">Day <span class="req">*</span></label><select id="s-day">${opt(BRE_DAYS, v.day || "Day 1")}</select></div>
      <div class="field"><label for="s-start">Starts</label><input id="s-start" type="time" value="${esc(v.start_time || "")}"></div>
      <div class="field"><label for="s-end">Ends</label><input id="s-end" type="time" value="${esc(v.end_time || "")}"></div>
      <div class="field full"><label for="s-mod">Moderator / in charge</label>
        <input id="s-mod" list="s-names" value="${esc(v.moderator || "")}" autocomplete="off" placeholder="Type or pick a name"><datalist id="s-names">${speakers.map((s) => `<option value="${esc(s.name)}">${esc([s.designation, s.organisation].filter(Boolean).join(", "))}</option>`).join("")}</datalist></div>
      <div class="field full"><label>Speakers / panelists <span class="muted small" id="s-count"></span></label>
        ${speakers.length ? `<div class="spk-pick">
          <div class="spk-tools"><div class="search-box">${icon("search")}<input class="search-input" id="s-find" type="search" placeholder="Search speakers…"></div>
            <label class="check-row small"><input type="checkbox" id="s-only"> Ticked only</label></div>
          <div class="spk-list" id="s-list">${speakers.map((s) => `<label class="spk-item" data-name="${esc(normName([s.name, s.designation, s.organisation, s.panel].join(" ")))}">
            <input type="checkbox" value="${s.id}" ${chosen.includes(s.id) ? "checked" : ""}>
            <span class="spk-text"><b>${esc(s.name)}</b><span>${esc([s.designation, s.organisation].filter(Boolean).join(", ") || "—")}</span></span>
            ${s.panel ? `<span class="spk-panel" title="${esc(s.panel)}">${esc(s.panel)}</span>` : ""}</label>`).join("")}</div></div>`
          : `<p class="muted small">Add people on the <a href="#/bre26/speakers">Panel speakers</a> tab to pick them here, or type them below.</p>`}
      </div>
      <div class="field full"><label for="s-others">${speakers.length ? "Other speakers (not in the list)" : "Speakers"}</label>
        <textarea id="s-others" placeholder="One per line: Name, Designation, Organisation">${esc(others.join("\n"))}</textarea></div>
      <div class="field full"><label for="s-notes">Notes</label><textarea id="s-notes">${esc(v.notes || "")}</textarea></div>
    </div>
    <p class="form-error" id="s-error" role="alert"></p>
    <footer class="dialog-foot"><span class="spacer"></span><button type="button" class="btn" data-x>Cancel</button><button type="submit" class="btn btn-primary" id="s-save">${icon("save")}Save</button></footer>
  </form>`, true);
  const order = [...chosen]; // keeps the speakers in the order they were ticked
  const boxes = () => $$("#s-list input[type=checkbox]");
  const sync = () => {
    const n = order.length + $("#s-others").value.split("\n").filter((l) => l.trim()).length;
    $("#s-count").textContent = n ? `· ${n} selected` : "";
  };
  const filter = () => {
    const q = normName($("#s-find")?.value || "");
    const only = $("#s-only")?.checked;
    $$("#s-list .spk-item").forEach((el) => { el.hidden = (q && !el.dataset.name.includes(q)) || (only && !el.querySelector("input").checked); });
  };
  boxes().forEach((b) => b.addEventListener("change", () => {
    const id = Number(b.value);
    const i = order.indexOf(id);
    if (b.checked && i < 0) order.push(id);
    if (!b.checked && i >= 0) order.splice(i, 1);
    sync();
  }));
  $("#s-find")?.addEventListener("input", filter);
  $("#s-only")?.addEventListener("change", filter);
  $("#s-others").addEventListener("input", sync);
  $("#s-panel")?.addEventListener("change", (e) => {
    const panel = e.target.value;
    if (!panel) return;
    $("#s-title").value = panel;
    const members = speakers.filter((s) => String(s.panel || "").trim() === panel);
    for (const s of members) if (!order.includes(s.id)) order.push(s.id);
    boxes().forEach((b) => (b.checked = order.includes(Number(b.value))));
    const day = members.map((s) => s.day).find(Boolean);
    if (day && BRE_DAYS.includes(day)) $("#s-day").value = day;
    sync();
  });
  sync();
  $("#ses-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = $("#s-title").value.trim();
    if (!title) { $("#s-error").textContent = "Enter the topic or activity."; return $("#s-title").focus(); }
    const lines = [...order.map((id) => speakerLine(speakers.find((s) => s.id === id))), ...$("#s-others").value.split("\n").map((l) => l.trim()).filter(Boolean)];
    const body = { title, venue: $("#s-venue").value, day: $("#s-day").value, start_time: $("#s-start").value || null, end_time: $("#s-end").value || null,
      moderator: $("#s-mod").value.trim() || null, speakers: lines.join("\n") || null, notes: $("#s-notes").value.trim() || null };
    const btn = $("#s-save");
    btn.disabled = true;
    try {
      if (row) await api(`bre_sessions/${row.id}`, { method: "PUT", body });
      else await api("bre_sessions", { method: "POST", body });
      dlg.close();
      toast(row ? "Session saved" : "Session added");
      render();
    } catch (err) { $("#s-error").textContent = err.message; }
    finally { btn.disabled = false; }
  });
  $("#s-title").focus();
}

// ---- Section navigation: one row of tabs (the original layout).
function sectionNav(tabs, active, base, ariaLabel) {
  return `<nav class="tabs bre-tabs" aria-label="${esc(ariaLabel)}">${tabs.map(([k, l, ic]) =>
    `<a href="#/${base}/${k}" class="${k === active ? "active" : ""}" ${k === active ? 'aria-current="page"' : ""}>${icon(ic)}${esc(l)}</a>`).join("")}</nav>`;
}

function fmtTime(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t);
  if (!m) return esc(t);
  const h = Number(m[1]);
  return `${((h + 11) % 12) + 1}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

// Photo cards: panel speakers and lamp lighting guests.
async function brePeople(body, key) {
  const mod = MODULES[key];
  const ui = (state.ui[key] ||= { q: "" });
  const guests = key === "bre_guests";
  const [rows, sessions] = await Promise.all([api(key), guests ? [] : api("bre_sessions").catch(() => [])]);
  if (!body.isConnected) return;
  if (!guests) {
    // Panel / topic suggests the panels already used and the panel discussion topics.
    MODULES.bre_speakers.fields.find((f) => f.key === "panel").list = [...new Set([
      ...rows.map((r) => String(r.panel || "").trim()),
      ...sessions.filter((x) => x.venue === "Panel discussion").map((x) => String(x.title || "").trim()).filter((t) => t.length <= 200),
    ].filter(Boolean))].sort();
  }
  body.innerHTML = `
    <div class="toolbar no-print">
      <div class="search-box">${icon("search")}<input class="search-input" id="people-search" type="search" placeholder="Search ${mod.label.toLowerCase()}…" value="${esc(ui.q)}"></div>
      <span class="summary">${rows.length ? `<b>${rows.length}</b> ${rows.length === 1 ? mod.singular : mod.singular + "s"}${guests ? "" : ` · ${rows.filter((r) => r.status === "Confirmed").length} confirmed`}` : ""}</span>
      <span class="spacer"></span>
      ${can("bre26", "export") && rows.length ? `<button class="btn" id="people-csv">${icon("download")}Download Excel</button>` : ""}
      ${can("bre26", "create") ? `<button class="btn btn-primary" id="bre-add">${icon("plus")}Add ${mod.singular}</button>` : ""}
    </div>
    <input type="file" id="photo-pick" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
    <div id="people"></div>`;
  $("#bre-add")?.addEventListener("click", () => openModuleForm(key, null, guests ? { sort_order: rows.length + 1 } : {}));
  $("#people-csv")?.addEventListener("click", () => {
    const fields = mod.fields.filter((f) => f.type !== "files");
    const list = guests ? [...rows].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      : [...rows].sort((a, b) => String(a.panel || "~").localeCompare(String(b.panel || "~")) || String(a.name).localeCompare(String(b.name)));
    downloadCsv(`bre26-${guests ? "lamp-lighting-guests" : "panel-speakers"}-${todayISO()}.csv`,
      [fields.map((f) => f.label), ...list.map((r) => fields.map((f) => r[f.key] ?? ""))]);
  });
  const editPhotos = can("bre26", "edit");
  let photoFor = null;
  $("#photo-pick").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || !photoFor) return;
    if (!PHOTO_OK.includes(file.type)) return toast("Use a JPG, PNG, WEBP or GIF photo.", true);
    if (file.size > PHOTO_MAX) return toast("Photos can be up to 5 MB.", true);
    try {
      const res = await fetch(`/api/bre-photo/${key}/${photoFor}?type=${encodeURIComponent(file.type)}`, {
        method: "PUT", credentials: "same-origin", headers: { "content-type": "application/octet-stream" }, body: file,
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Upload failed.");
      toast("Photo saved");
      brePeople(body, key);
    } catch (err) { toast(err.message, true); }
  });
  const draw = () => {
    const q = ui.q.trim().toLowerCase();
    const list = q ? rows.filter((r) => mod.fields.some((f) => String(r[f.key] ?? "").toLowerCase().includes(q))) : rows;
    const box = $("#people");
    if (!rows.length) {
      box.innerHTML = `<div class="empty"><b>No ${mod.label.toLowerCase()} yet.</b><br>${guests ? "Add each guest with name and designation, then add a photo." : "Add speakers with their panel topic and photo."}</div>`;
      return;
    }
    if (!list.length) { box.innerHTML = `<div class="empty">Nothing matches “${esc(ui.q)}”.</div>`; return; }
    box.innerHTML = `<div class="people-grid ${guests ? "guests" : ""}">${list.map((r, i) => `
      <article class="card person" data-person="${r.id}">
        <button type="button" class="photo ${r.photo_key ? "has" : ""}" ${editPhotos ? `data-photo="${r.id}" title="${r.photo_key ? "Change photo" : "Add photo"}"` : "disabled"}>
          ${r.photo_key ? `<img src="/api/bre-photo/${key}/${r.id}?v=${encodeURIComponent(r.photo_key)}" alt="Photo of ${esc(r.name)}" loading="lazy">` : `<span class="ph">${icon("camera")}<span>${editPhotos ? "Add photo" : "Photo"}</span></span>`}
        </button>
        <div class="person-body">
          ${guests ? `<span class="order">${r.sort_order ?? i + 1}</span>` : ""}
          <h4>${esc(r.name)}</h4>
          <div class="desig">${esc(r.designation || "")}</div>
          ${r.organisation ? `<div class="muted small">${esc(r.organisation)}</div>` : ""}
          ${!guests && (r.panel || r.day) ? `<div class="small panel-line">${icon("chat")}${esc([r.panel, r.day].filter(Boolean).join(" · "))}</div>` : ""}
          <div class="person-foot no-print">${pill(r.status)}
            <span class="spacer"></span>
            ${r.photo_key && editPhotos ? `<button class="icon-btn" data-unphoto="${r.id}" title="Remove photo">${icon("trash")}</button>` : ""}
            <button class="icon-btn" data-edit="${r.id}" title="${editPhotos ? "Edit" : "Details"}">${icon(editPhotos ? "edit" : "eye")}</button></div>
        </div>
      </article>`).join("")}</div>`;
    $$("[data-photo]").forEach((b) => b.addEventListener("click", () => { photoFor = Number(b.dataset.photo); $("#photo-pick").click(); }));
    $$("[data-edit]").forEach((b) => b.addEventListener("click", () => openModuleForm(key, rows.find((r) => r.id === Number(b.dataset.edit)))));
    $$("[data-unphoto]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Remove this photo?")) return;
      try { await api(`bre-photo/${key}/${b.dataset.unphoto}`, { method: "DELETE" }); toast("Photo removed"); brePeople(body, key); } catch (err) { toast(err.message, true); }
    }));
  };
  $("#people-search").addEventListener("input", (e) => { ui.q = e.target.value; draw(); });
  draw();
}

/* =========================================================== Department Review */
const REVIEW_TABS = [["summary", "Review Summary", "clipboard"], ["reports", "Department Reports", "file"], ["departments", "Departments", "users"]];
const DEPT_COLORS = { Orange: "#ea580c", Blue: "#2563eb", Green: "#16a34a", Purple: "#7c3aed", Teal: "#0d9488", Amber: "#d97706", Pink: "#db2777", Gray: "#6b7280" };
const deptDot = (d) => `<i class="dept-dot" style="background:${DEPT_COLORS[d?.color] || DEPT_COLORS.Gray}"></i>`;
const isoDay = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const longDate = (iso) => (iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const reportHealth = (r) => (!r ? "Not filed" : r.status !== "Submitted" ? "Draft" : r.health || "Submitted");

// Super Admin and roles with the review "approve" right see every department and set them up;
// everyone else sees only the departments they belong to.
const reviewAll = () => isAdmin() || can("review", "approve");

async function reviewPage(view, tab) {
  const tabs = reviewAll() ? REVIEW_TABS : REVIEW_TABS.filter(([k]) => k !== "departments");
  if (!tabs.some(([k]) => k === tab)) tab = "summary";
  const ui = (state.ui.review ||= { date: isoDay(), compare: "", mode: "day", month: isoDay().slice(0, 7) });
  const title = lbl("review", "Department Review");
  view.innerHTML = `
    ${pageHead({ icon: "clipboard", title: esc(title), lede: "One report per department per day: its updates, health, open issues and the head's remarks.",
      actions: tab === "departments" || !can("review", "export") ? "" : `<button class="btn" id="rv-print">${icon("printer")}Print / PDF</button>${tab === "summary" ? `<button class="btn" id="rv-csv">${icon("download")}Download Excel</button>` : ""}` })}
    ${sectionNav(tabs, tab, "review", `${title} sections`)}
    <div id="rv-body" class="tab-body" data-print-title="${esc(title)} · ${esc(REVIEW_TABS.find(([k]) => k === tab)[1])}"><div class="muted">Loading…</div></div>`;
  $("#rv-print")?.addEventListener("click", () => window.print());
  const body = $("#rv-body");
  const [depts, employees] = await Promise.all([api("review_departments"), can("employees") ? api("employees").catch(() => []) : []]);
  if (!body.isConnected) return;
  MODULES.review_departments.fields.find((f) => f.key === "head").options = employees.filter((e) => e.status !== "Left").map((e) => e.name);
  if (tab === "departments") {
    await breTable(body, "review_departments");
    body.insertAdjacentHTML("beforeend", `<p class="hint">Employees see only the departments they belong to. Add people to a department in <a href="#/access">Users &amp; access</a> (Edit → Departments).</p>`);
    return;
  }
  const active = depts.filter((d) => d.active !== "No");
  if (!active.length) {
    body.innerHTML = reviewAll()
      ? `<div class="empty"><b>No departments yet.</b><br><a href="#/review/departments">Add departments</a> first.</div>`
      : `<div class="empty"><b>You haven't been added to a department yet.</b><br>Ask the Super Admin to add you to your department in Users &amp; access.</div>`;
    return;
  }
  if (tab === "reports") return reviewReports(body, active, ui);
  return reviewSummary(body, active, ui);
}

async function reviewSummary(body, depts, ui) {
  const load = (date) => (date ? api(`review/reports?date=${date}`) : Promise.resolve([]));
  const [today, other] = await Promise.all([load(ui.date), load(ui.compare)]);
  if (!body.isConnected) return;
  const byDept = (list) => new Map(list.map((r) => [r.department_id, r]));
  const t = byDept(today), o = byDept(other);
  const submitted = today.filter((r) => r.status === "Submitted" && depts.some((d) => d.id === r.department_id));
  const updates = (r) => (r?.items || []).filter((x) => x.value || x.info)
    .map((x) => `<li><b>${esc(x.label || "Update")}</b>${x.value ? `: ${esc(x.value)}` : ""}${x.info ? ` <span class="muted">· ${esc(x.info)}</span>` : ""}</li>`).join("");
  const cell = (r) => `${pill(reportHealth(r))}`;
  body.innerHTML = `
    <div class="stats">
      ${stat("clipboard", "Reported", `${submitted.length} / ${depts.length}`, `${today.filter((r) => r.status === "Draft").length} draft${today.filter((r) => r.status === "Draft").length === 1 ? "" : "s"}`)}
      ${stat("check", "On track", num(submitted.filter((r) => r.health === "On track").length, 0), "", "good")}
      ${stat("alert", "Need attention", num(submitted.filter((r) => r.health === "Needs attention").length, 0))}
      ${stat("chat", "With open issues", num(today.filter((r) => (r.open_issues || "").trim()).length, 0))}
    </div>
    <div class="seg no-print" role="tablist">
      <button type="button" class="${ui.mode === "day" ? "on" : ""}" data-mode="day">Day comparison</button>
      <button type="button" class="${ui.mode === "month" ? "on" : ""}" data-mode="month">Month</button>
    </div>
    <div id="rv-mode"></div>`;
  $$("[data-mode]").forEach((b) => b.addEventListener("click", () => { ui.mode = b.dataset.mode; reviewSummary(body, depts, ui); }));
  if ($("#rv-csv")) $("#rv-csv").onclick = () => (ui.mode === "month" ? monthCsv() : dayCsv());

  const dayCsv = () => downloadCsv(`department-review-${ui.date}.csv`, [
    ["Department", "Head", "Date", "Status", "Health", "Updates", "Open issues", "Head's remarks"],
    ...depts.map((d) => { const r = t.get(d.id); return [d.name, d.head || "", ui.date, r ? r.status : "Not filed", r?.health || "",
      (r?.items || []).filter((x) => x.value || x.info).map((x) => `${x.label}: ${x.value}${x.info ? ` (${x.info})` : ""}`).join("\n"), r?.open_issues || "", r?.remarks || ""]; }),
  ]);
  let monthRows = [];
  const monthCsv = () => {
    const days = daysIn(ui.month);
    downloadCsv(`department-review-${ui.month}.csv`, [
      ["Department", ...days.map((d) => d.slice(8))],
      ...depts.map((d) => [d.name, ...days.map((day) => { const r = monthRows.find((x) => x.department_id === d.id && x.report_date === day); return r ? reportHealth(r) : ""; })]),
    ]);
  };

  const box = $("#rv-mode");
  if (ui.mode === "day") {
    box.innerHTML = `<div class="card">
      <div class="rv-head"><div><h3>${esc(longDate(ui.date))}</h3><p class="sub">${ui.compare ? `Compared with ${esc(longDate(ui.compare))}` : "Choose a Compare with date to see another day side by side."}</p></div>
        <div class="rv-dates no-print">
          <label class="field"><span>Date</span><input type="date" id="rv-date" value="${ui.date}"></label>
          <label class="field"><span>Compare with</span><input type="date" id="rv-compare" value="${ui.compare}"></label>
          ${ui.compare ? `<button class="btn btn-sm" id="rv-clear">Clear</button>` : ""}
        </div></div>
      <div class="table-wrap"><table class="rv-table">
        <thead><tr><th>Department</th><th>Health</th><th>Department updates</th><th>Open issues</th><th>Head's remarks</th>${ui.compare ? `<th class="cmp">${esc(longDate(ui.compare))}</th>` : ""}</tr></thead>
        <tbody>${depts.map((d) => { const r = t.get(d.id), c = o.get(d.id); return `<tr data-dept="${d.id}" title="Open the report">
          <td class="nowrap"><div class="dept-name">${deptDot(d)}<div><b>${esc(d.name)}</b>${d.head ? `<div class="s">${esc(d.head)}</div>` : ""}</div></div></td>
          <td>${cell(r)}</td>
          <td class="wrap">${updates(r) ? `<ul class="rv-updates">${updates(r)}</ul>` : dash}</td>
          <td class="wrap">${r?.open_issues ? esc(r.open_issues) : dash}</td>
          <td class="wrap">${r?.remarks ? esc(r.remarks) : dash}</td>
          ${ui.compare ? `<td class="wrap cmp">${cell(c)}${updates(c) ? `<ul class="rv-updates small">${updates(c)}</ul>` : ""}</td>` : ""}</tr>`; }).join("")}</tbody>
      </table></div></div>`;
    $("#rv-date").addEventListener("change", (e) => { if (e.target.value) { ui.date = e.target.value; reviewSummary(body, depts, ui); } });
    $("#rv-compare").addEventListener("change", (e) => { ui.compare = e.target.value; reviewSummary(body, depts, ui); });
    $("#rv-clear")?.addEventListener("click", () => { ui.compare = ""; reviewSummary(body, depts, ui); });
    $$("[data-dept]").forEach((tr) => tr.addEventListener("click", () => (t.get(Number(tr.dataset.dept)) || can("review", "create")) && openReport(depts.find((d) => d.id === Number(tr.dataset.dept)), ui.date, t.get(Number(tr.dataset.dept)), () => reviewSummary(body, depts, ui))));
    return;
  }

  const days = daysIn(ui.month);
  box.innerHTML = '<div class="muted">Loading…</div>';
  monthRows = await api(`review/reports?from=${days[0]}&to=${days.at(-1)}`);
  if (!box.isConnected) return;
  const today0 = isoDay();
  box.innerHTML = `<div class="card">
    <div class="rv-head"><div><h3>${esc(new Date(ui.month + "-01T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" }))}</h3>
      <p class="sub">Each square is one day. Click a square to open that day's report.</p></div>
      <div class="rv-dates no-print"><label class="field"><span>Month</span><input type="month" id="rv-month" value="${ui.month}"></label></div></div>
    <div class="legend rv-legend"><span><i class="sw rv-on"></i>On track</span><span><i class="sw rv-att"></i>Needs attention</span><span><i class="sw rv-draft"></i>Draft</span><span><i class="sw rv-none"></i>Not filed</span></div>
    <div class="table-wrap"><table class="rv-month">
      <thead><tr><th>Department</th>${days.map((d) => `<th class="${d === today0 ? "today" : ""}">${Number(d.slice(8))}</th>`).join("")}<th class="num">Filed</th></tr></thead>
      <tbody>${depts.map((d) => {
        const mine = monthRows.filter((r) => r.department_id === d.id);
        return `<tr><td class="nowrap"><div class="dept-name">${deptDot(d)}<b>${esc(d.name)}</b></div></td>${days.map((day) => {
          const r = mine.find((x) => x.report_date === day);
          const cls = !r ? "rv-none" : r.status !== "Submitted" ? "rv-draft" : r.health === "Needs attention" ? "rv-att" : "rv-on";
          return `<td><button type="button" class="rv-cell ${cls}${r?.has_issues ? " issues" : ""}" data-day="${day}" data-d="${d.id}" title="${esc(d.name)} · ${esc(longDate(day))}: ${esc(reportHealth(r))}${r?.has_issues ? " · open issues" : ""}"></button></td>`;
        }).join("")}<td class="num"><b>${mine.filter((r) => r.status === "Submitted").length}</b></td></tr>`;
      }).join("")}</tbody></table></div></div>`;
  $("#rv-month").addEventListener("change", (e) => { if (e.target.value) { ui.month = e.target.value; reviewSummary(body, depts, ui); } });
  $$(".rv-cell").forEach((b) => b.addEventListener("click", async () => {
    const dept = depts.find((d) => d.id === Number(b.dataset.d));
    const rep = (await api(`review/reports?date=${b.dataset.day}`)).find((r) => r.department_id === dept.id);
    openReport(dept, b.dataset.day, rep, () => reviewSummary(body, depts, ui));
  }));
}

function daysIn(month) {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

function downloadCsv(name, rows) {
  const csv = "\ufeff" + rows.map((r) => r.map((v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formulas
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function reviewReports(body, depts, ui) {
  const list = await api(`review/reports?date=${ui.date}`);
  if (!body.isConnected) return;
  const byDept = new Map(list.map((r) => [r.department_id, r]));
  body.innerHTML = `
    <div class="card card-pad rv-datebar no-print"><label class="field"><span>Date</span><input type="date" id="rr-date" value="${ui.date}"></label>
      <span class="muted small">${list.filter((r) => r.status === "Submitted").length} of ${depts.length} submitted · ${list.filter((r) => r.status === "Draft").length} draft</span></div>
    <div class="dept-grid">${depts.map((d) => {
      const r = byDept.get(d.id);
      const filled = (r?.items || []).filter((x) => x.value || x.info);
      return `<article class="card dept-card">
        <header><div class="dept-name">${deptDot(d)}<div><h3>${esc(d.name)}</h3><div class="s">Head: ${esc(d.head || "not set")}</div></div></div>${pill(reportHealth(r))}</header>
        ${r ? `${filled.length ? `<ul class="rv-updates">${filled.slice(0, 4).map((x) => `<li><b>${esc(x.label)}</b>${x.value ? `: ${esc(x.value)}` : ""}</li>`).join("")}${filled.length > 4 ? `<li class="muted">+${filled.length - 4} more</li>` : ""}</ul>` : '<p class="muted small">No updates entered.</p>'}
          ${r.open_issues ? `<p class="small issue">${icon("alert")}${esc(r.open_issues)}</p>` : ""}
          <p class="muted small">${r.status === "Submitted" ? `Submitted${r.submitted_at ? " " + esc(fmtDate(r.submitted_at.slice(0, 10))) : ""}` : "Draft saved"}${r.filed_by ? ` by ${esc(r.filed_by)}` : ""}</p>`
          : '<p class="muted small">No report filed for this day.</p>'}
        ${r || can("review", "create") ? `<button class="btn ${r ? "" : "btn-primary"} btn-block no-print" data-file="${d.id}">${icon(r ? (can("review", "edit") ? "edit" : "eye") : "plus")}${r ? (!can("review", "edit") ? "View report" : r.status === "Submitted" ? "View / edit report" : "Continue draft") : "File report"}</button>` : ""}
      </article>`;
    }).join("")}</div>`;
  $("#rr-date").addEventListener("change", (e) => { if (e.target.value) { ui.date = e.target.value; reviewReports(body, depts, ui); } });
  $$("[data-file]").forEach((b) => b.addEventListener("click", () => {
    const d = depts.find((x) => x.id === Number(b.dataset.file));
    openReport(d, ui.date, byDept.get(d.id), () => reviewReports(body, depts, ui));
  }));
}

// The daily report dialog: update lines (label, value, extra info), health, open issues, head's remarks.
function openReport(dept, date, report, onDone) {
  let dlg = $("#report-dialog");
  if (!dlg) {
    dlg = Object.assign(document.createElement("dialog"), { id: "report-dialog", className: "dialog report-modal" });
    document.body.append(dlg);
  }
  const canSave = report ? can("review", "edit") : can("review", "create") || can("review", "edit");
  const defaults = String(dept.items || "").split("\n").map((x) => x.trim()).filter(Boolean).map((label) => ({ label, value: "", info: "" }));
  let items = report?.items?.length ? report.items.map((x) => ({ ...x })) : defaults;
  if (!items.length) items = [{ label: "", value: "", info: "" }];
  const row = (x, i) => `<div class="rp-item" data-i="${i}">
      <input class="rp-label" value="${esc(x.label)}" placeholder="Update / responsibility" aria-label="Update ${i + 1}">
      <input class="rp-value" value="${esc(x.value)}" placeholder="Value / status" aria-label="Value ${i + 1}">
      <button type="button" class="icon-btn danger" data-del="${i}" title="Remove line">${icon("trash")}</button>
      <input class="rp-info" value="${esc(x.info)}" placeholder="Additional information (optional)" aria-label="Additional information ${i + 1}"></div>`;
  const collect = () => $$("#report-dialog .rp-item").map((el) => ({
    label: el.querySelector(".rp-label").value, value: el.querySelector(".rp-value").value, info: el.querySelector(".rp-info").value }));
  dlg.innerHTML = `<form method="dialog" class="rp-form">
    <header class="dialog-head rp-head"><div><h2>${deptDot(dept)}${esc(dept.name)} · ${esc(longDate(date))}</h2>
      <p class="muted small">${report ? (report.status === "Submitted" ? `Submitted report${report.filed_by ? ` · by ${esc(report.filed_by)}` : ""}` : "Draft report") : "New daily report"}</p></div>
      <button type="button" class="icon-btn" data-rp-close aria-label="Close">${icon("x")}</button></header>
    <div class="rp-body">
      <h4>Department updates</h4>
      <div id="rp-items">${items.map(row).join("")}</div>
      <button type="button" class="btn btn-sm" id="rp-add">${icon("plus")}Add line</button>
      <div class="form-grid rp-grid">
        <div class="field"><label for="rp-health">Health <span class="req">*</span></label><select id="rp-health"><option value="">—</option>${["On track", "Needs attention"].map((h) => `<option ${report?.health === h ? "selected" : ""}>${h}</option>`).join("")}</select></div>
        <div class="field full"><label for="rp-issues">Open issues</label><textarea id="rp-issues" placeholder="Anything blocked or needing a decision">${esc(report?.open_issues || "")}</textarea></div>
        <div class="field full"><label for="rp-remarks">Department Head's Remarks${dept.head ? ` (${esc(dept.head)})` : ""}</label><textarea id="rp-remarks">${esc(report?.remarks || "")}</textarea></div>
      </div>
      <p class="form-error" id="rp-error"></p>
    </div>
    <footer class="dialog-foot rp-foot">
      ${report && can("review", "delete") ? `<button type="button" class="btn danger" id="rp-delete">${icon("trash")}Delete</button><span class="spacer"></span>` : '<span class="spacer"></span>'}
      <button type="button" class="btn" data-rp-close>${canSave ? "Cancel" : "Close"}</button>
      ${canSave ? `<button type="button" class="btn" id="rp-draft">${icon("file")}Save draft</button>
      <button type="button" class="btn btn-primary" id="rp-submit">${icon("check")}Submit</button>` : ""}
    </footer></form>`;
  if (!canSave) $$("#report-dialog input, #report-dialog select, #report-dialog textarea").forEach((el) => (el.disabled = true));
  if (!canSave) $$("#report-dialog [data-del], #rp-add").forEach((el) => el.remove());
  const redraw = (list) => { $("#rp-items").innerHTML = list.map(row).join(""); bindDel(); };
  const bindDel = () => $$("#report-dialog [data-del]").forEach((b) => b.addEventListener("click", () => {
    const list = collect(); list.splice(Number(b.dataset.del), 1); redraw(list.length ? list : [{ label: "", value: "", info: "" }]);
  }));
  bindDel();
  $("#rp-add")?.addEventListener("click", () => { redraw([...collect(), { label: "", value: "", info: "" }]); $$("#report-dialog .rp-label").at(-1).focus(); });
  $$("#report-dialog [data-rp-close]").forEach((b) => b.addEventListener("click", () => dlg.close()));
  const save = async (status, btn) => {
    $("#rp-error").textContent = "";
    if (status === "Submitted" && !$("#rp-health").value) { $("#rp-error").textContent = "Choose the health (On track or Needs attention) before submitting."; $("#rp-health").focus(); return; }
    btn.disabled = true;
    try {
      await api("review/reports", { method: "PUT", body: { department_id: dept.id, report_date: date, status, health: $("#rp-health").value || null,
        items: collect(), open_issues: $("#rp-issues").value, remarks: $("#rp-remarks").value } });
      toast(status === "Submitted" ? "Report submitted" : "Draft saved");
      dlg.close();
      onDone();
    } catch (e) { $("#rp-error").textContent = e.message; } finally { btn.disabled = false; }
  };
  $("#rp-draft")?.addEventListener("click", (e) => save("Draft", e.currentTarget));
  $("#rp-submit")?.addEventListener("click", (e) => save("Submitted", e.currentTarget));
  $("#rp-delete")?.addEventListener("click", async () => {
    if (!confirm(`Delete the ${dept.name} report for ${longDate(date)}?`)) return;
    try { await api(`review/reports/${report.id}`, { method: "DELETE" }); toast("Report deleted"); dlg.close(); onDone(); } catch (e) { $("#rp-error").textContent = e.message; }
  });
  dlg.showModal();
}

/* =========================================================== expense bills */
function uploadAttachment(expenseId, file) {
  return fetch(`/api/expense-files/${expenseId}?name=${encodeURIComponent(file.name)}`, {
    method: "POST", credentials: "same-origin", headers: { "content-type": "application/octet-stream" }, body: file,
  }).then(async (res) => {
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || `Upload failed (${res.status})`);
    return out;
  });
}

async function drawAttachments(expenseId, editable = true) {
  const box = $("#att-list");
  if (!box) return;
  box.innerHTML = '<span class="muted small">Loading files…</span>';
  let files = [];
  try { files = await api(`expense-files/${expenseId}`); } catch (e) { box.innerHTML = `<span class="small" style="color:var(--red)">${esc(e.message)}</span>`; return; }
  if (!$("#att-list")) return;
  box.innerHTML = files.length ? files.map((f) => `<div class="att-item">${icon("file")}
      <a href="/api/expense-files/${expenseId}/${f.id}" target="_blank" rel="noopener">${esc(f.file_name)}</a>
      <span class="muted small">${fmtSize(f.size_bytes || 0)}</span>
      <a class="icon-btn" href="/api/expense-files/${expenseId}/${f.id}?download=1" title="Download">${icon("download")}</a>
      ${editable ? `<button type="button" class="icon-btn" data-att-del="${f.id}" title="Delete file">${icon("trash")}</button>` : ""}</div>`).join("")
    : '<span class="muted small">No files attached yet.</span>';
  box.querySelectorAll("[data-att-del]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Delete this file?")) return;
    try { await api(`expense-files/${expenseId}/${b.dataset.attDel}`, { method: "DELETE" }); toast("File deleted"); drawAttachments(expenseId); render(); }
    catch (e) { toast(e.message, true); }
  }));
}

/* =========================================================== form dialog */
let formCtx = null;

function fieldHtml(f, value) {
  const id = "f-" + f.key;
  const req = f.required ? ' <span class="req">*</span>' : "";
  let v = value ?? "";
  if (f.type === "date" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) v = /^\d{4}$/.test(v) ? `${v}-01-01` : "";
  let input;
  if (f.type === "select") {
    const opts = [...f.options];
    if (v && !opts.includes(v)) opts.push(v);
    input = `<select id="${id}" name="${f.key}"><option value="">—</option>${opts.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  } else if (f.type === "member") {
    input = `<select id="${id}" name="${f.key}"><option value="">—</option>${state.members.map((m) => `<option value="${m.id}" ${m.id === Number(v) ? "selected" : ""}>${esc(m.name)}${m.status === "Inactive" ? " (inactive)" : ""}</option>`).join("")}</select>`;
  } else if (f.type === "docfolder") {
    input = `<select id="${id}" name="${f.key}"><option value="">Documents (top level)</option>${f.options.map((o) => `<option value="${o.id}" ${o.id === Number(v) ? "selected" : ""}>${esc(o.title)}</option>`).join("")}</select>`;
  } else if (f.type === "files") {
    input = `<div class="att-box"><div class="att-list" id="att-list"></div>
      <label class="btn btn-sm att-pick">${icon("upload")}Choose files<input type="file" id="${id}" multiple hidden></label>
      <span class="muted small" id="att-chosen">No new files chosen</span></div>`;
  } else if (f.type === "textarea") {
    input = `<textarea id="${id}" name="${f.key}">${esc(v)}</textarea>`;
  } else {
    const type = f.type === "number" ? "number" : f.type || "text";
    input = `<input id="${id}" name="${f.key}" type="${type}" value="${esc(v)}" ${f.step ? `step="${f.step}" min="0"` : ""} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""} ${f.list?.length ? `list="${id}-list"` : ""} autocomplete="off" />`
      + (f.list?.length ? `<datalist id="${id}-list">${f.list.map((o) => `<option value="${esc(o)}">`).join("")}</datalist>` : "");
  }
  return `<div class="field ${f.full ? "full" : ""}"><label for="${id}">${esc(f.label)}${req}</label>${input}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ""}</div>`;
}

function openForm({ title, fields, values = {}, onSave, onDelete = null, saveLabel = "Save", readOnly = false }) {
  formCtx = { fields, onSave, onDelete, readOnly };
  $("#dialog-title").textContent = title;
  $("#form-fields").innerHTML = fields.map((f) => {
    const def = typeof f.default === "function" ? f.default() : f.default;
    return fieldHtml(f, values[f.key] ?? (Object.keys(values).length && values.id ? null : def));
  }).join("");
  $("#form-error").textContent = "";
  $("#delete-btn").hidden = !onDelete;
  $("#save-btn").textContent = saveLabel;
  $("#save-btn").hidden = readOnly;
  $$("#form-fields input, #form-fields select, #form-fields textarea").forEach((el) => {
    const f = fields.find((x) => "f-" + x.key === el.id);
    if (readOnly || f?.disabled) el.disabled = true;
  });
  $("#dialog").showModal();
  $("#form-fields input, #form-fields select, #form-fields textarea")?.focus();
}

$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { fields, onSave, readOnly } = formCtx;
  if (readOnly) return;
  const data = {};
  for (const f of fields) {
    if (f.type === "files" || f.disabled) continue;
    const el = $("#form").elements[f.key];
    let v = el.value.trim();
    if (f.required && !v) { $("#form-error").textContent = `${f.label} is required.`; el.focus(); return; }
    if ((f.type === "number" || f.type === "member" || f.type === "docfolder") && v !== "") v = Number(v);
    data[f.key] = v === "" ? null : v;
  }
  $("#save-btn").disabled = true;
  try {
    await onSave(data);
    $("#dialog").close();
    await afterChange();
  } catch (err) {
    $("#form-error").textContent = err.message;
  } finally {
    $("#save-btn").disabled = false;
  }
});
$("#delete-btn").addEventListener("click", async () => {
  try {
    if ((await formCtx.onDelete()) === false) return;
    $("#dialog").close();
    await afterChange();
  } catch (err) { $("#form-error").textContent = err.message; }
});
$$("[data-close]").forEach((b) => b.addEventListener("click", () => $("#dialog").close()));

function openInfo(title, html) {
  $("#info-title").innerHTML = title;
  $("#info-body").innerHTML = html;
  $("#info-dialog").showModal();
}
$("[data-close-info]").addEventListener("click", () => $("#info-dialog").close());

async function afterChange() {
  state.membersLoaded = false;
  refreshCounts();
  render();
}

/* =========================================================== approvals (multi-level) */
const APR_STATUS_PILL = { Draft: "gray", Pending: "amber", Approved: "green", Rejected: "red", Returned: "blue", Withdrawn: "gray" };
const PRIORITY_PILL = { Urgent: "red", High: "amber", Normal: "gray", Low: "gray" };
const aprStatus = (r) => (r.deleted_at ? '<span class="pill gray">In Trash</span>' : `<span class="pill ${APR_STATUS_PILL[r.status] || ""}">${esc(r.status)}</span>`);
const aprPriority = (p) => `<span class="pill ${PRIORITY_PILL[p] || "gray"}">${esc(p || "Normal")}</span>`;
const aprDay = (r) => String(r.submitted_at || r.created_at || "").slice(0, 10);
const APR_EMPTY_UI = { status: "", type: "", priority: "", department: "", requester: "", approver: "", from: "", to: "" };

function aprDialog(html, wide = false) {
  let d = $("#appr-dialog");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "appr-dialog";
    document.body.append(d);
    d.addEventListener("click", (e) => { if (e.target.closest("[data-x]")) d.close(); });
  }
  d.className = "dialog appr-dialog" + (wide ? " wide" : "");
  d.innerHTML = html;
  if (!d.open) d.showModal();
  return d;
}

async function approvalsPage(view, openId) {
  const ui = (state.ui.approvals ||= { tab: "all", q: "", ...APR_EMPTY_UI });
  view.innerHTML = '<div class="muted">Loading…</div>';
  const data = await api("approvals");
  if (!view.isConnected) return;
  state.appr = data;
  const live = data.requests.filter((r) => !r.deleted_at);
  const trash = data.requests.filter((r) => r.deleted_at);
  const mineToAct = live.filter((r) => r.mine_to_act);
  const n = (f) => live.filter(f).length;
  const people = [...new Set(data.requests.map((r) => r.requester_name).filter(Boolean))].sort();
  const approvers = [...new Set(data.requests.map((r) => r.current_approver).filter(Boolean))].sort();
  const sel = (key, label, opts) => `<select class="filter" data-f="${key}" aria-label="${label}"><option value="">${label}</option>${opts.map((o) => `<option ${ui[key] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  const tab = (k, l, c) => `<a href="#/approvals" data-tab="${k}" class="${ui.tab === k ? "active" : ""}">${esc(l)}${c === undefined ? "" : ` <span class="tab-count">${c}</span>`}</a>`;
  view.innerHTML = `
    ${pageHead({ icon: "check", title: esc(lbl("approvals", "Approvals")), lede: "Purchase, payment, travel, leave and other requests, approved level by level.",
      actions: `${isAdmin() ? `<button class="btn" id="apr-flow">${icon("key")}Workflow settings</button>` : ""}
        ${can("approvals", "export") ? `<button class="btn" id="apr-export">${icon("download")}Export</button>` : ""}
        ${can("approvals", "create") ? `<button class="btn btn-primary" id="apr-new">${icon("plus")}New request</button>` : ""}
        ${can("documents") ? `<a class="btn" href="#/documents">${icon("folder")}Documents</a>` : ""}` })}
    <div class="stats apr-stats">
      ${stat("clipboard", "Total requests", num(live.length, 0))}
      ${stat("clock", "Pending", num(n((r) => r.status === "Pending"), 0))}
      ${stat("user", "My approvals", num(mineToAct.length, 0), mineToAct.length ? "Waiting for you" : "Nothing waiting", mineToAct.length ? "hl" : "")}
      ${stat("check", "Approved", num(n((r) => r.status === "Approved"), 0))}
      ${stat("x", "Rejected", num(n((r) => r.status === "Rejected"), 0))}
      ${stat("back", "Returned", num(n((r) => r.status === "Returned"), 0))}
      ${stat("alert", "Urgent", num(n((r) => r.priority === "Urgent" && r.status === "Pending"), 0), "Pending")}
    </div>
    <nav class="tabs bre-tabs apr-tabs" aria-label="Request lists">
      ${tab("all", "All requests")}${tab("mine_to_act", "My approvals", mineToAct.length)}${tab("mine", "My requests")}${tab("trash", "Trash", trash.length)}
    </nav>
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="apr-q" placeholder="Search ID, title, requester..." value="${esc(ui.q)}"></div>
      <span class="summary" id="apr-summary"></span>
    </div>
    <div class="toolbar apr-filters">
      ${sel("status", "Any status", data.statuses)}${sel("type", "Any type", data.types)}${sel("priority", "Any priority", data.priorities)}
      ${sel("department", "Any department", data.departments)}${sel("requester", "Any requester", people)}${sel("approver", "Any approver", approvers)}
      <label class="date-filter">From <input type="date" data-f="from" value="${esc(ui.from)}"></label>
      <label class="date-filter">To <input type="date" data-f="to" value="${esc(ui.to)}"></label>
      <button class="btn btn-sm" id="apr-clear">Clear</button>
    </div>
    <div id="apr-list"></div>`;
  $$("[data-tab]", view).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); ui.tab = a.dataset.tab; approvalsPage(view); }));
  $("#apr-q").addEventListener("input", (e) => { ui.q = e.target.value; drawApprovals(); });
  $$("[data-f]", view).forEach((el) => el.addEventListener("change", () => { ui[el.dataset.f] = el.value; drawApprovals(); }));
  $("#apr-clear").addEventListener("click", () => { Object.assign(ui, APR_EMPTY_UI, { q: "" }); approvalsPage(view); });
  $("#apr-new")?.addEventListener("click", () => editRequest());
  $("#apr-flow")?.addEventListener("click", workflowSettings);
  $("#apr-export")?.addEventListener("click", () => {
    const rows = filteredApprovals();
    downloadCsv(`approvals-${todayISO()}.csv`, [
      ["Request ID", "Title", "Type", "Requester", "Department", "Amount", "Priority", "Status", "Current level", "Current approver", "Submitted", "Needed by", "Decided"],
      ...rows.map((r) => [r.code, r.title, r.type, r.requester_name, r.department, r.amount ?? "", r.priority, r.deleted_at ? "In Trash" : r.status, r.current_label, r.current_approver, aprDay(r), r.needed_by || "", String(r.decided_at || "").slice(0, 10)]),
    ]);
  });
  drawApprovals();
  if (openId) openRequest(openId);
}

function filteredApprovals() {
  const ui = state.ui.approvals;
  const q = ui.q.trim().toLowerCase();
  return state.appr.requests.filter((r) => {
    if (ui.tab === "trash" ? !r.deleted_at : r.deleted_at) return false;
    if (ui.tab === "mine_to_act" && !r.mine_to_act) return false;
    if (ui.tab === "mine" && !r.is_mine) return false;
    if (ui.status && r.status !== ui.status) return false;
    if (ui.type && r.type !== ui.type) return false;
    if (ui.priority && r.priority !== ui.priority) return false;
    if (ui.department && r.department !== ui.department) return false;
    if (ui.requester && r.requester_name !== ui.requester) return false;
    if (ui.approver && r.current_approver !== ui.approver) return false;
    if (ui.from && aprDay(r) < ui.from) return false;
    if (ui.to && aprDay(r) > ui.to) return false;
    return !q || [r.code, r.title, r.requester_name, r.type, r.department, r.description].some((v) => String(v || "").toLowerCase().includes(q));
  });
}

function drawApprovals() {
  const list = $("#apr-list");
  if (!list) return;
  const ui = state.ui.approvals;
  const rows = filteredApprovals();
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  $("#apr-summary").innerHTML = `<b>${rows.length}</b> request${rows.length === 1 ? "" : "s"}${total ? ` · <b>${inr(total)}</b>` : ""}`;
  if (!rows.length) {
    const msg = { mine_to_act: "Nothing is waiting for your approval.", mine: "You haven't raised any requests yet.", trash: "Trash is empty." }[ui.tab] || "No requests yet.";
    list.innerHTML = `<div class="empty"><b>${ui.q || Object.keys(APR_EMPTY_UI).some((k) => ui[k]) ? "Nothing matches these filters." : msg}</b>
      ${ui.tab !== "trash" && can("approvals", "create") ? `<div class="row-actions" style="justify-content:center"><button class="btn btn-primary" id="apr-empty-new">${icon("plus")}New request</button></div>` : ""}</div>`;
    $("#apr-empty-new")?.addEventListener("click", () => editRequest());
    return;
  }
  list.innerHTML = `<div class="card table-card"><div class="table-wrap"><table class="apr-table stack">
    <thead><tr><th>Request ID</th><th>Title</th><th>Type</th><th>Requester</th><th>Department</th><th class="num">Amount (₹)</th><th>Priority</th>
      <th>Current level</th><th>Current approver</th><th>Status</th><th>Submitted</th><th>Needed by</th></tr></thead>
    <tbody>${rows.map((r) => `<tr data-id="${r.id}" class="${r.mine_to_act ? "apr-mine" : ""}">
      <td data-label="Request ID" class="nowrap lead"><b class="apr-code">${esc(r.code)}</b></td>
      <td data-label="Title" class="wrap lead"><div class="t">${esc(r.title)}</div></td>
      <td data-label="Type" class="nowrap">${esc(r.type)}</td>
      <td data-label="Requester" class="nowrap">${esc(r.requester_name || "")}</td>
      <td data-label="Department" class="nowrap">${r.department ? esc(r.department) : dash}</td>
      <td data-label="Amount (₹)" class="num">${r.amount == null ? dash : num(r.amount, 0)}</td>
      <td data-label="Priority" class="">${aprPriority(r.priority)}</td>
      <td data-label="Current level" class="nowrap">${r.current_label ? esc(r.current_label) : dash}</td>
      <td data-label="Current approver" class="nowrap">${r.current_approver ? `${esc(r.current_approver)}${r.mine_to_act ? ' <span class="pill amber">You</span>' : ""}` : dash}</td>
      <td data-label="Status" class="">${aprStatus(r)}</td>
      <td data-label="Submitted" class="nowrap">${aprDay(r) ? fmtDate(aprDay(r)) : dash}</td>
      <td data-label="Needed by" class="nowrap">${r.needed_by ? fmtDate(r.needed_by) : dash}</td></tr>`).join("")}</tbody>
  </table></div></div>`;
  $$("#apr-list tbody tr").forEach((tr) => tr.addEventListener("click", () => openRequest(Number(tr.dataset.id))));
}

// Who approves each level of a workflow, for previews.
function levelText(l, wf) {
  if (l.label) return l.label;
  if (l.approver_type === "admin") return "Super Admin";
  if (l.approver_type === "role") return `${wf.roles.find((r) => r.id === Number(l.approver_id))?.name || "Role"} (any)`;
  return wf.users.find((u) => u.id === Number(l.approver_id))?.name || "Choose a person";
}
function chainPreview(levels, wf, amount) {
  const use = levels.filter((l) => l.min_amount == null || (Number(amount) || 0) >= l.min_amount);
  const list = use.length ? use : [{ name: "Management", approver_type: "admin" }];
  return `<ol class="apr-chain">${list.map((l, i) => `<li><span class="lvl">L${i + 1}</span><span><b>${esc(l.name)}</b><span class="s">${esc(levelText(l, wf))}</span></span></li>`).join("")}</ol>`;
}

async function editRequest(row = null) {
  let wf;
  try { wf = await api("approvals/workflows"); } catch (e) { return toast(e.message, true); }
  const d = state.appr || {};
  const v = row || { priority: "Normal", type: "" };
  const opts = (list, cur, blank = "—") => `<option value="">${blank}</option>${list.map((o) => `<option ${o === cur ? "selected" : ""}>${esc(o)}</option>`).join("")}`;
  const dlg = aprDialog(`<form id="apr-form" novalidate>
    <header class="dialog-head"><h2>${row ? `Edit ${esc(row.code)}` : "New request"}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="form-grid">
      <div class="field full"><label for="a-title">Title <span class="req">*</span></label><input id="a-title" value="${esc(v.title || "")}" maxlength="160" placeholder="What is this request for?" autocomplete="off"></div>
      <div class="field"><label for="a-type">Type <span class="req">*</span></label><select id="a-type">${opts(d.types || wf.types, v.type)}</select></div>
      <div class="field"><label for="a-priority">Priority</label><select id="a-priority">${(d.priorities || ["Low", "Normal", "High", "Urgent"]).map((p) => `<option ${p === v.priority ? "selected" : ""}>${p}</option>`).join("")}</select></div>
      <div class="field"><label for="a-amount">Amount (₹)</label><input id="a-amount" type="number" min="0" step="1" value="${v.amount ?? ""}"></div>
      <div class="field"><label for="a-dept">Department</label><select id="a-dept">${opts(d.departments || [], v.department)}</select></div>
      <div class="field"><label for="a-needed">Needed by</label><input id="a-needed" type="date" value="${esc(v.needed_by || "")}"></div>
      <div class="field full"><label for="a-desc">Details</label><textarea id="a-desc" placeholder="Vendor, purpose, dates, anything the approvers need to know">${esc(v.description || "")}</textarea></div>
      <div class="field full"><label>Attachments</label><div class="att-box"><div class="att-list" id="apr-att"></div>
        <label class="btn btn-sm att-pick">${icon("upload")}Choose files<input type="file" id="a-files" multiple hidden></label>
        <span class="muted small" id="a-chosen">Quotations, bills or other papers (optional)</span></div></div>
      <div class="field full"><label>Approval chain</label><div id="a-chain"></div></div>
    </div>
    <p class="form-error" id="a-error" role="alert"></p>
    <footer class="dialog-foot"><span class="spacer"></span>
      <button type="button" class="btn" data-x>Cancel</button>
      <button type="button" class="btn" id="a-draft">Save draft</button>
      <button type="submit" class="btn btn-primary" id="a-submit">${row?.status === "Returned" ? "Resubmit" : "Submit for approval"}</button></footer>
  </form>`, true);
  const chain = () => {
    const t = $("#a-type").value;
    $("#a-chain").innerHTML = t ? chainPreview(wf.workflows[t] || [], wf, $("#a-amount").value) : '<span class="muted small">Choose a type to see who will approve it.</span>';
  };
  $("#a-type").addEventListener("change", chain);
  $("#a-amount").addEventListener("input", chain);
  chain();
  const input = $("#a-files");
  input.addEventListener("change", () => {
    const big = [...input.files].filter((f) => f.size > MAX_UPLOAD);
    if (big.length) { input.value = ""; $("#a-chosen").textContent = `Too large (over 95 MB): ${big.map((f) => f.name).join(", ")}`; return; }
    $("#a-chosen").textContent = input.files.length ? [...input.files].map((f) => f.name).join(", ") : "No files chosen";
  });
  if (row) drawRequestFiles(row, $("#apr-att"), true);
  const save = async (submit, btn) => {
    const body = { title: $("#a-title").value, type: $("#a-type").value, priority: $("#a-priority").value, amount: $("#a-amount").value,
      department: $("#a-dept").value, needed_by: $("#a-needed").value, description: $("#a-desc").value, submit };
    if (!body.title.trim()) { $("#a-error").textContent = "Enter a title."; return $("#a-title").focus(); }
    if (!body.type) { $("#a-error").textContent = "Choose the request type."; return $("#a-type").focus(); }
    btn.disabled = true;
    $("#a-error").textContent = "";
    try {
      const saved = row ? await api(`approvals/${row.id}`, { method: "PUT", body }) : await api("approvals", { method: "POST", body });
      row = saved;
      const failed = [];
      for (const file of [...input.files]) {
        $("#a-chosen").textContent = `Uploading ${file.name}…`;
        try { await uploadRequestFile(saved.id, file); } catch (e) { failed.push(`${file.name}: ${e.message}`); }
      }
      if (failed.length) {
        input.value = "";
        drawRequestFiles(saved, $("#apr-att"), true);
        $("#a-error").textContent = `Saved, but some files didn't upload: ${failed.join("; ")}`;
        return;
      }
      dlg.close();
      toast(submit ? `${saved.code} sent for approval` : `${saved.code} saved as draft`);
      await refreshCounts();
      render();
    } catch (e) { $("#a-error").textContent = e.message; }
    finally { btn.disabled = false; }
  };
  $("#apr-form").addEventListener("submit", (e) => { e.preventDefault(); save(true, $("#a-submit")); });
  $("#a-draft").addEventListener("click", (e) => save(false, e.currentTarget));
  $("#a-title").focus();
}

function uploadRequestFile(id, file) {
  return fetch(`/api/approval-files/${id}?name=${encodeURIComponent(file.name)}`, {
    method: "POST", credentials: "same-origin", headers: { "content-type": "application/octet-stream" }, body: file,
  }).then(async (res) => {
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || `Upload failed (${res.status})`);
    return out;
  });
}

async function drawRequestFiles(r, box, editable) {
  box.innerHTML = '<span class="muted small">Loading files…</span>';
  let files;
  try { files = await api(`approval-files/${r.id}`); } catch (e) { box.innerHTML = `<span class="small" style="color:var(--red)">${esc(e.message)}</span>`; return; }
  box.innerHTML = files.length ? files.map((f) => `<div class="att-item">${icon("file")}
      <a href="/api/approval-files/${r.id}/${f.id}" target="_blank" rel="noopener">${esc(f.file_name)}</a>
      <span class="muted small">${fmtSize(f.size_bytes || 0)} · ${esc(f.uploaded_by || "")}</span>
      <a class="icon-btn" href="/api/approval-files/${r.id}/${f.id}?download=1" title="Download">${icon("download")}</a>
      ${editable ? `<button type="button" class="icon-btn" data-del="${f.id}" title="Delete file">${icon("trash")}</button>` : ""}</div>`).join("")
    : '<span class="muted small">No files attached.</span>';
  box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("Delete this file?")) return;
    try { await api(`approval-files/${r.id}/${b.dataset.del}`, { method: "DELETE" }); drawRequestFiles(r, box, editable); } catch (e) { toast(e.message, true); }
  }));
}

// State of each level, from the request's status and history since it was last submitted.
function levelStates(r) {
  const h = r.history || [];
  let start = 0;
  h.forEach((x, i) => { if (x.action === "Submitted" || x.action === "Resubmitted") start = i; });
  const recent = h.slice(start);
  return r.levels.map((l, i) => {
    const act = [...recent].reverse().find((x) => x.level === i && ["Approved", "Rejected", "Returned"].includes(x.action));
    if (r.status === "Approved" || (i < r.current_level && act?.action === "Approved")) return { cls: "done", text: "Approved", act };
    if (i === r.current_level && ["Rejected", "Returned"].includes(r.status)) return { cls: r.status === "Rejected" ? "bad" : "ret", text: r.status, act };
    if (i === r.current_level && r.status === "Pending") return { cls: "now", text: "Waiting" };
    if (i === r.current_level && r.status === "Withdrawn") return { cls: "skip", text: "Withdrawn" };
    return { cls: "next", text: r.status === "Draft" ? "Not submitted" : i < r.current_level ? "Approved" : "Not reached" };
  });
}

async function openRequest(id) {
  let r;
  try { r = await api(`approvals/${id}`); } catch (e) { return toast(e.message, true); }
  const states = levelStates(r);
  const editable = r.is_mine && ["Draft", "Returned"].includes(r.status) && !r.deleted_at;
  const canTrash = !r.deleted_at && (isAdmin() || can("approvals", "delete") || (r.is_mine && ["Draft", "Withdrawn", "Rejected", "Returned"].includes(r.status)));
  const canFiles = !r.deleted_at && (isAdmin() || (r.is_mine && ["Draft", "Returned", "Pending"].includes(r.status)));
  const row = (k, v) => `<div><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const dlg = aprDialog(`
    <header class="dialog-head"><h2>${esc(r.code)} · ${esc(r.title)}</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="apr-detail">
      <div class="apr-badges">${aprStatus(r)} ${aprPriority(r.priority)} <span class="pill blue">${esc(r.type)}</span>${r.current_label ? ` <span class="muted small">${esc(r.current_label)}</span>` : ""}</div>
      <div class="apr-facts">
        ${row("Requester", esc(r.requester_name || ""))}
        ${row("Department", r.department ? esc(r.department) : dash)}
        ${row("Amount", r.amount == null ? dash : inr(r.amount))}
        ${row("Needed by", r.needed_by ? fmtDate(r.needed_by) : dash)}
        ${row("Submitted", r.submitted_at ? fmtDateTime(r.submitted_at) : dash)}
        ${row("Decided", r.decided_at ? fmtDateTime(r.decided_at) : dash)}
      </div>
      ${r.description ? `<div class="apr-desc">${esc(r.description)}</div>` : ""}
      <h4>Approval levels</h4>
      ${r.levels.length ? `<ol class="apr-levels">${r.levels.map((l, i) => { const s = states[i]; return `<li class="${s.cls}">
        <span class="dot">${s.cls === "done" ? icon("check") : i + 1}</span>
        <div><b>L${i + 1} · ${esc(l.name)}</b><span class="s">${esc(l.label)}</span>
          ${s.act ? `<span class="s">${esc(s.act.action)} by ${esc(s.act.user_name)} · ${fmtDateTime(s.act.created_at)}${s.act.comment ? `<br>“${esc(s.act.comment)}”` : ""}</span>` : ""}</div>
        <span class="pill ${{ done: "green", bad: "red", ret: "blue", now: "amber" }[s.cls] || "gray"}">${s.text}</span></li>`; }).join("")}</ol>`
        : '<p class="muted small">The approval levels are set when the request is submitted.</p>'}
      <h4>Attachments</h4><div class="att-list" id="apr-files"></div>
      ${canFiles ? `<label class="btn btn-sm att-pick">${icon("upload")}Add files<input type="file" id="apr-add-files" multiple hidden></label>` : ""}
      <h4>History</h4>
      <ul class="apr-history">${r.history.map((x) => `<li><b>${esc(x.action)}</b>${x.level != null ? ` <span class="muted">at L${x.level + 1}</span>` : ""} · ${esc(x.user_name || "")}
        <span class="muted small">${fmtDateTime(x.created_at)}</span>${x.comment ? `<div class="c">${esc(x.comment)}</div>` : ""}</li>`).reverse().join("")}</ul>
      ${r.deleted_at ? "" : `<div class="field full"><label for="apr-comment">Comment${r.can_act ? " (required to return or reject)" : ""}</label><textarea id="apr-comment" placeholder="Add a note"></textarea></div>`}
      <p class="form-error" id="apr-error" role="alert"></p>
    </div>
    <footer class="dialog-foot apr-actions">
      ${canTrash ? `<button class="btn btn-danger" data-act="trash">${icon("trash")}Move to Trash</button>` : ""}
      ${r.deleted_at && (isAdmin() || can("approvals", "delete") || r.is_mine) ? `<button class="btn" data-act="restore">Restore</button>` : ""}
      ${r.deleted_at && isAdmin() ? `<button class="btn btn-danger" data-act="purge">Delete forever</button>` : ""}
      <span class="spacer"></span>
      ${!r.deleted_at ? `<button class="btn" data-act="comment">${icon("chat")}Comment</button>` : ""}
      ${r.is_mine && r.status === "Pending" && !r.deleted_at ? `<button class="btn" data-act="withdraw">Withdraw</button>` : ""}
      ${editable ? `<button class="btn btn-soft" data-act="edit">${icon("edit")}${r.status === "Returned" ? "Edit & resubmit" : "Edit draft"}</button>` : ""}
      ${r.can_act ? `<button class="btn" data-act="return">${icon("back")}Return</button>
        <button class="btn danger" data-act="reject">${icon("x")}Reject</button>
        <button class="btn btn-primary" data-act="approve">${icon("check")}${r.mine_to_act ? "Approve" : "Approve as Super Admin"}</button>` : ""}
    </footer>`, true);
  drawRequestFiles(r, $("#apr-files"), canFiles);
  $("#apr-add-files")?.addEventListener("change", async (e) => {
    const input = e.currentTarget;
    for (const f of [...input.files]) {
      if (f.size > MAX_UPLOAD) { toast(`${f.name} is over 95 MB`, true); continue; }
      try { await uploadRequestFile(r.id, f); } catch (err) { toast(`${f.name}: ${err.message}`, true); }
    }
    input.value = "";
    drawRequestFiles(r, $("#apr-files"), canFiles);
  });
  dlg.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", async () => {
    const act = b.dataset.act;
    const comment = $("#apr-comment")?.value.trim() || "";
    if (act === "edit") return editRequest(r);
    if ((act === "reject" || act === "return") && !comment) { $("#apr-error").textContent = `Add a comment saying why you ${act} it.`; return $("#apr-comment").focus(); }
    if (act === "comment" && !comment) { $("#apr-error").textContent = "Write a comment first."; return $("#apr-comment").focus(); }
    if (act === "purge" && !confirm(`Delete ${r.code} and its files for good? This can't be undone.`)) return;
    if (act === "reject" && !confirm(`Reject ${r.code}?`)) return;
    b.disabled = true;
    try {
      if (act === "purge") await api(`approvals/${r.id}`, { method: "DELETE" });
      else await api(`approvals/${r.id}/${act}`, { method: "POST", body: { comment } });
      toast({ approve: "Approved", reject: "Rejected", return: "Returned to the requester", withdraw: "Withdrawn", comment: "Comment added", trash: "Moved to Trash", restore: "Restored", purge: "Deleted" }[act]);
      await refreshCounts();
      if (["trash", "purge"].includes(act)) dlg.close();
      else openRequest(r.id);
      if (location.hash.startsWith("#/approvals/")) history.replaceState(null, "", "#/approvals");
      if (parseRoute().page === "approvals") render();
    } catch (e) { $("#apr-error").textContent = e.message; b.disabled = false; }
  }));
}

async function workflowSettings() {
  let wf;
  try { wf = await api("approvals/workflows"); } catch (e) { return toast(e.message, true); }
  const flows = JSON.parse(JSON.stringify(wf.workflows));
  let cur = wf.types[0];
  const dlg = aprDialog(`
    <header class="dialog-head"><h2>Workflow settings</h2><button type="button" class="icon-btn" data-x aria-label="Close">${icon("x")}</button></header>
    <div class="wf-body">
      <nav class="wf-types" id="wf-types"></nav>
      <div class="wf-main">
        <p class="muted small">Requests go through these levels in order. A level with a minimum amount is skipped for smaller requests. The Super Admin can always approve any level.</p>
        <div id="wf-levels"></div>
        <div class="row-actions"><button type="button" class="btn btn-sm" id="wf-add">${icon("plus")}Add level</button>
          <button type="button" class="btn btn-sm" id="wf-copy">${icon("copy")}Use these levels for all types</button></div>
      </div>
    </div>
    <p class="form-error" id="wf-error" role="alert"></p>
    <footer class="dialog-foot"><span class="spacer"></span><button class="btn" data-x>Cancel</button><button class="btn btn-primary" id="wf-save">Save workflows</button></footer>`, true);
  const draw = () => {
    $("#wf-types").innerHTML = wf.types.map((t) => `<button type="button" class="${t === cur ? "on" : ""}" data-t="${esc(t)}">${esc(t)}<span>${flows[t]?.length || 0} level${flows[t]?.length === 1 ? "" : "s"}</span></button>`).join("");
    $$("#wf-types [data-t]").forEach((b) => b.addEventListener("click", () => { cur = b.dataset.t; draw(); }));
    const levels = (flows[cur] ||= []);
    $("#wf-levels").innerHTML = levels.length ? levels.map((l, i) => `<div class="wf-level" data-i="${i}">
        <span class="lvl">L${i + 1}</span>
        <input data-k="name" value="${esc(l.name)}" placeholder="Level name, e.g. Head of department" aria-label="Level name">
        <select data-k="approver_type" aria-label="Approved by">
          <option value="admin" ${l.approver_type === "admin" ? "selected" : ""}>Super Admin</option>
          <option value="user" ${l.approver_type === "user" ? "selected" : ""}>A person</option>
          <option value="role" ${l.approver_type === "role" ? "selected" : ""}>Anyone in a role</option></select>
        ${l.approver_type === "user" ? `<select data-k="approver_id" aria-label="Person"><option value="">Choose…</option>${wf.users.filter((u) => u.active).map((u) => `<option value="${u.id}" ${u.id === Number(l.approver_id) ? "selected" : ""}>${esc(u.name || u.email)}</option>`).join("")}</select>`
          : l.approver_type === "role" ? `<select data-k="approver_id" aria-label="Role"><option value="">Choose…</option>${wf.roles.map((r) => `<option value="${r.id}" ${r.id === Number(l.approver_id) ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select>` : "<span></span>"}
        <input data-k="min_amount" type="number" min="0" step="1" value="${l.min_amount ?? ""}" placeholder="From ₹ (any)" aria-label="Only from amount">
        <span class="wf-btns"><button type="button" class="icon-btn" data-mv="-1" title="Move up" ${i ? "" : "disabled"}>↑</button><button type="button" class="icon-btn" data-mv="1" title="Move down" ${i < levels.length - 1 ? "" : "disabled"}>↓</button>
        <button type="button" class="icon-btn" data-rm title="Remove level">${icon("trash")}</button></span></div>`).join("")
      : '<div class="empty small">No levels. Requests of this type will go to the Super Admin.</div>';
    $$("#wf-levels .wf-level").forEach((rowEl) => {
      const l = levels[Number(rowEl.dataset.i)];
      rowEl.querySelectorAll("[data-k]").forEach((el) => el.addEventListener("change", () => {
        const k = el.dataset.k;
        l[k] = k === "approver_id" ? Number(el.value) || null : k === "min_amount" ? (el.value === "" ? null : Number(el.value)) : el.value;
        if (k === "approver_type") { l.approver_id = null; draw(); }
      }));
      rowEl.querySelector("[data-rm]").addEventListener("click", () => { levels.splice(Number(rowEl.dataset.i), 1); draw(); });
      rowEl.querySelectorAll("[data-mv]").forEach((b) => b.addEventListener("click", () => {
        const i = Number(rowEl.dataset.i), j = i + Number(b.dataset.mv);
        [levels[i], levels[j]] = [levels[j], levels[i]];
        draw();
      }));
    });
  };
  draw();
  $("#wf-add").addEventListener("click", () => { (flows[cur] ||= []).push({ name: "", approver_type: "admin", approver_id: null, min_amount: null }); draw(); $("#wf-levels .wf-level:last-child input")?.focus(); });
  $("#wf-copy").addEventListener("click", () => {
    if (!confirm(`Give every request type the same levels as ${cur}?`)) return;
    for (const t of wf.types) flows[t] = JSON.parse(JSON.stringify(flows[cur]));
    draw();
  });
  $("#wf-save").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    for (const t of wf.types) {
      const bad = (flows[t] || []).findIndex((l) => l.approver_type !== "admin" && !l.approver_id);
      if (bad >= 0) { cur = t; draw(); $("#wf-error").textContent = `${t}: choose who approves level ${bad + 1}.`; return; }
    }
    btn.disabled = true;
    try {
      await api("approvals/workflows", { method: "PUT", body: { workflows: flows } });
      dlg.close();
      toast("Workflows saved. New submissions use them.");
    } catch (err) { $("#wf-error").textContent = err.message; }
    finally { btn.disabled = false; }
  });
}

/* =========================================================== users & access */
const avatarHtml = (u, cls = "") => u.has_photo
  ? `<span class="avatar ${cls}"><img src="/api/profile/photo?user=${u.id}" alt="" loading="lazy"></span>`
  : `<span class="avatar ${cls}">${esc(initials(u.name || u.email))}</span>`;

async function accessPage(view) {
  const ui = (state.ui.access ||= { q: "", filter: "All" });
  view.innerHTML = `
    ${pageHead({ icon: "shield", title: esc(lbl("access", "Users & access")),
      lede: "RSA admins and employees who can sign in. What each employee can do comes from their roles. Member-company logins are switched off for now.",
      actions: `<a class="btn" href="#/roles">${icon("key")}Role management</a><button class="btn btn-primary" id="add-user">${icon("plus")}Add user</button>` })}
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="u-search" type="search" placeholder="Search name, email, employee ID…" value="${esc(ui.q)}"></div>
      <div class="chips" id="u-chips"></div><span class="summary" id="u-summary"></span>
    </div>
    <div id="u-list"><div class="muted">Loading…</div></div>`;
  const [users, rolesData, depts] = await Promise.all([api("users"), api("roles"), api("review_departments").catch(() => [])]);
  if (!$("#u-list")) return;
  const roles = rolesData.roles;
  roles.departments = depts;
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const roleName = new Map(roles.map((r) => [r.id, r.name]));
  const statusOf = (u) => (!u.active ? "Disabled" : u.must_change_password ? "Default password" : "Active");
  const draw = () => {
    const q = ui.q.toLowerCase();
    const base = users.filter((u) => !q || [u.name, u.email, u.employee_code, u.phone].join(" ").toLowerCase().includes(q));
    const groups = {
      All: base,
      "Super Admin": base.filter((u) => u.role === "admin"),
      Employees: base.filter((u) => u.role === "staff"),
      "On default password": base.filter((u) => u.active && u.must_change_password),
      Disabled: base.filter((u) => !u.active),
    };
    if (!groups[ui.filter]) ui.filter = "All";
    $("#u-chips").innerHTML = Object.keys(groups).map((g) => `<button class="chip ${ui.filter === g ? "on" : ""}" data-g="${g}">${g}<span>${groups[g].length}</span></button>`).join("");
    $$("#u-chips .chip").forEach((b) => b.addEventListener("click", () => { ui.filter = b.dataset.g; draw(); }));
    const rows = groups[ui.filter];
    $("#u-summary").innerHTML = `<b>${rows.length}</b> user${rows.length === 1 ? "" : "s"}`;
    if (!rows.length) { $("#u-list").innerHTML = '<div class="empty">No users match.</div>'; return; }
    $("#u-list").innerHTML = `<div class="card table-card"><div class="table-wrap"><table class="users-table">
      <thead><tr><th>Name</th><th>Email</th><th>Roles</th><th>Status</th><th>Last sign-in</th><th class="num">Actions</th></tr></thead>
      <tbody>${rows.map((u) => `<tr data-id="${u.id}">
        <td><div class="user-cell">${avatarHtml(u, "sm")}<div><span class="t">${esc(u.name || "—")}</span>${u.employee_code ? `<div class="s">${esc(u.employee_code)}</div>` : ""}</div></div></td>
        <td><div>${esc(u.email || "")}</div>${u.phone ? `<div class="s">${esc(u.phone)}</div>` : ""}</td>
        <td class="wrap">${u.role === "admin" ? `<span class="pill">${icon("lock")}Super Admin</span>` : ""}${u.role_ids.map((id) => `<span class="pill gray">${esc(roleName.get(id) || "")}</span>`).join(" ")}${u.role !== "admin" && !u.role_ids.length ? '<span class="muted small">No role: sees only their profile</span>' : ""}${(u.department_ids || []).filter((id) => deptName.has(id)).length ? `<div class="s">Dept: ${u.department_ids.filter((id) => deptName.has(id)).map((id) => esc(deptName.get(id))).join(", ")}</div>` : ""}</td>
        <td>${statusOf(u) === "Active" ? pill("Active") : statusOf(u) === "Disabled" ? '<span class="pill gray">Disabled</span>' : '<span class="pill amber">Default password</span>'}</td>
        <td class="nowrap">${u.last_login_at ? fmtDate(u.last_login_at) : '<span class="muted small">Never</span>'}</td>
        <td class="num nowrap"><div class="doc-actions">
          <button class="btn btn-sm" data-edit="${u.id}">${icon("edit")}Edit</button>
          ${u.id === state.user.id ? '<span class="muted small you">You</span>' : `
          <button class="btn btn-sm icon-only" data-pw="${u.id}" title="Reset password" aria-label="Reset password">${icon("key")}</button>
          <button class="btn btn-sm" data-toggle="${u.id}">${u.active ? "Disable" : "Enable"}</button>`}
        </div></td>
      </tr>`).join("")}</tbody></table></div></div>`;
    $$("#u-list tbody tr").forEach((tr) => tr.addEventListener("click", (e) => { if (!e.target.closest("button,a")) editUser(users.find((u) => u.id === Number(tr.dataset.id)), roles); }));
    $$("[data-edit]").forEach((b) => b.addEventListener("click", () => editUser(users.find((u) => u.id === Number(b.dataset.edit)), roles)));
    $$("[data-pw]").forEach((b) => b.addEventListener("click", () => resetUserPassword(users.find((u) => u.id === Number(b.dataset.pw)))));
    $$("[data-toggle]").forEach((b) => b.addEventListener("click", async () => {
      const u = users.find((x) => x.id === Number(b.dataset.toggle));
      if (u.active && !confirm(`Disable ${u.name || u.email}? They're signed out and can't sign in until you enable the login again.`)) return;
      try { await api(`users/${u.id}`, { method: "PUT", body: { active: !u.active } }); toast(u.active ? "Login disabled" : "Login enabled"); render(); } catch (e) { toast(e.message, true); }
    }));
  };
  $("#u-search").addEventListener("input", (e) => { ui.q = e.target.value; draw(); });
  $("#add-user").addEventListener("click", () => editUser(null, roles));
  draw();
}

// Add or edit a user: details, Super Admin, roles.
function editUser(u, roles) {
  const isNew = !u;
  const self = u && u.id === state.user.id;
  const employee = roles.find((r) => r.name === "Employee");
  const chosen = new Set(u ? u.role_ids : employee ? [employee.id] : []);
  const depts = roles.departments || [];
  const inDept = new Set(u?.department_ids || []);
  openInfo(isNew ? "Add user" : `Edit ${esc(u.name || u.email)}`, `
    <form id="user-form" class="form-grid user-form" novalidate>
      <div class="field"><label for="uf-name">Full name <span class="req">*</span></label><input id="uf-name" value="${esc(u?.name || "")}" required></div>
      <div class="field"><label for="uf-email">Email (used to sign in) <span class="req">*</span></label><input id="uf-email" type="email" value="${esc(u?.email || "")}" required></div>
      <div class="field"><label for="uf-phone">Phone</label><input id="uf-phone" type="tel" value="${esc(u?.phone || "")}"></div>
      <div class="field"><label for="uf-code">Employee ID</label><input id="uf-code" value="${esc(u?.employee_code || "")}" placeholder="e.g. RSA-1001"></div>
      ${isNew ? `<div class="field full"><label for="uf-pw">Password</label><input id="uf-pw" value="RSA@123" autocomplete="off"><span class="hint">Share it with them. They're asked to change it in My profile after signing in.</span></div>` : ""}
      <div class="field full">
        <label>Access</label>
        <label class="check-row"><input type="checkbox" id="uf-super" ${u?.role === "admin" ? "checked" : ""} ${self ? "disabled" : ""}><span><b>Super Admin</b> <span class="muted">· full access to everything, including users and roles</span></span></label>
        <div id="uf-roles" class="role-checks">${roles.length ? roles.map((r) => `<label class="check-row"><input type="checkbox" value="${r.id}" ${chosen.has(r.id) ? "checked" : ""}><span><b>${esc(r.name)}</b>${r.description ? ` <span class="muted">· ${esc(r.description)}</span>` : ""}</span></label>`).join("")
          : '<p class="muted small">No roles yet. <a href="#/roles">Create a role</a> first.</p>'}</div>
        <span class="hint">An employee's access is the combination of all their roles. Everyone can open My profile.</span>
      </div>
      ${depts.length ? `<div class="field full">
        <label>Departments</label>
        <div id="uf-depts" class="role-checks dept-checks">${depts.map((d) => `<label class="check-row"><input type="checkbox" value="${d.id}" ${inDept.has(d.id) ? "checked" : ""}><span><b>${esc(d.name)}</b>${d.active === "No" ? ' <span class="muted">· inactive</span>' : ""}</span></label>`).join("")}</div>
        <span class="hint">In Department Review they see and file reports only for these departments.</span>
      </div>` : ""}
      <p class="form-error full" id="uf-error"></p>
      <div class="row-actions full">
        ${!isNew && !self ? `<button type="button" class="btn btn-danger" id="uf-delete">${icon("trash")}Delete login</button><span class="spacer"></span>` : '<span class="spacer"></span>'}
        <button type="button" class="btn" data-uf-cancel>Cancel</button>
        <button type="submit" class="btn btn-primary">${isNew ? "Create user" : "Save"}</button>
      </div>
    </form>`);
  const syncRoles = () => { $("#uf-roles").classList.toggle("dim", $("#uf-super").checked); };
  $("#uf-super").addEventListener("change", syncRoles);
  syncRoles();
  $("[data-uf-cancel]").addEventListener("click", () => $("#info-dialog").close());
  $("#uf-delete")?.addEventListener("click", async () => {
    if (!confirm(`Delete the login of ${u.name || u.email}? They can't sign in any more. Their work in RSA Portal stays.`)) return;
    try { await api(`users/${u.id}`, { method: "DELETE" }); $("#info-dialog").close(); toast("Login deleted"); refreshCounts(); render(); } catch (e) { $("#uf-error").textContent = e.message; }
  });
  $("#user-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {
      name: $("#uf-name").value.trim(), email: $("#uf-email").value.trim(), phone: $("#uf-phone").value.trim(),
      employee_code: $("#uf-code").value.trim(), super_admin: $("#uf-super").checked,
      role_ids: $$("#uf-roles input:checked").map((x) => Number(x.value)),
    };
    if ($("#uf-depts")) body.department_ids = $$("#uf-depts input:checked").map((x) => Number(x.value));
    if (!body.name) return ($("#uf-error").textContent = "Enter the full name.");
    if (!body.email) return ($("#uf-error").textContent = "Enter the email.");
    if (self) delete body.super_admin;
    const btn = e.submitter;
    btn.disabled = true;
    try {
      if (isNew) {
        const r = await api("users", { method: "POST", body: { ...body, password: $("#uf-pw").value } });
        $("#info-dialog").close();
        showSignInDetails(body.name, r.email, r.password);
        refreshCounts();
      } else {
        await api(`users/${u.id}`, { method: "PUT", body });
        $("#info-dialog").close();
        toast("Saved");
      }
      if (self) state.user.name = body.name, paintUser();
      render();
    } catch (ex) { $("#uf-error").textContent = ex.message; } finally { btn.disabled = false; }
  });
}

function resetUserPassword(u) {
  openInfo(`Reset password · ${esc(u.name || u.email)}`, `
    <form id="pw-reset-form" novalidate>
      <p class="muted" style="margin-top:0">Set a new password and share it with ${esc(u.name || "them")}, or email them a link to choose their own.</p>
      <div class="field"><label for="pr-pw">New password</label><input id="pr-pw" value="RSA@123" autocomplete="off"><span class="hint">They're signed out everywhere and asked to change it after signing in.</span></div>
      <p class="form-error" id="pr-error"></p>
      <div class="row-actions">
        <button type="submit" class="btn btn-primary">${icon("key")}Set password</button>
        <button type="button" class="btn" id="pr-email">${icon("mail")}Email a reset link</button>
        <button type="button" class="btn" data-pr-cancel>Cancel</button>
      </div>
    </form>`);
  $("[data-pr-cancel]").addEventListener("click", () => $("#info-dialog").close());
  $("#pr-email").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await api("auth/forgot", { method: "POST", body: { email: u.email } }); $("#info-dialog").close(); toast(`Reset link sent to ${u.email}`); }
    catch (ex) { $("#pr-error").textContent = ex.message; } finally { btn.disabled = false; }
  });
  $("#pw-reset-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const r = await api(`users/${u.id}/password`, { method: "POST", body: { password: $("#pr-pw").value } });
      $("#info-dialog").close();
      showSignInDetails(u.name, r.email, r.password);
      render();
    } catch (ex) { $("#pr-error").textContent = ex.message; }
  });
}

function showSignInDetails(name, email, password) {
  const msg = `Hello ${name || ""},

Your RSA Portal login is ready.

Website: ${location.origin}
Email: ${email}
Password: ${password}

Please change the password after signing in: My profile → Change password.
If you forget it, use "Forgot password?" on the sign-in page.

Regards,
Rajasthan Solar Association`;
  openInfo("Sign-in details", `
    <p class="muted" style="margin-top:0">Share these with ${esc(name || "them")}.</p>
    <dl class="kv"><dt>Email</dt><dd>${esc(email)}</dd><dt>Password</dt><dd><code>${esc(password)}</code></dd></dl>
    <textarea class="message-box" readonly>${esc(msg)}</textarea>
    <div class="row-actions">
      <button class="btn btn-primary" id="copy-msg">${icon("copy")}Copy message</button>
      <a class="btn" href="mailto:${esc(email)}?subject=${encodeURIComponent("Your RSA Portal login")}&body=${encodeURIComponent(msg)}">${icon("mail")}Email</a>
    </div>`);
  $("#copy-msg").addEventListener("click", () => copyText(msg));
}

/* =========================================================== role management */
const ACTION_LABELS = { view: "View", create: "Create", edit: "Edit", delete: "Delete", export: "Export", approve: "Approve" };

async function rolesPage(view, selectedId) {
  const data = await api("roles");
  const users = await api("users").catch(() => []);
  const { modules, actions, roles } = data;
  const ui = (state.ui.roles ||= {});
  const sel = selectedId === 0 || selectedId ? selectedId : ui.sel ?? 0; // 0 = Super Admin
  ui.sel = roles.some((r) => r.id === sel) ? sel : 0;
  const role = roles.find((r) => r.id === ui.sel) || null;
  let perms = JSON.parse(JSON.stringify(role?.permissions || {}));
  let dirty = false;
  const members = role ? users.filter((u) => u.role === "staff" && u.role_ids.includes(role.id)) : users.filter((u) => u.role === "admin");

  view.innerHTML = `
    ${pageHead({ icon: "shield", title: esc(lbl("roles", "Role Management")), lede: "Define what each role can see and do. A user's access is the combination of all their roles.",
      actions: `<button class="btn btn-primary" id="new-role">${icon("plus")}Create role</button><a class="btn" href="#/access">${icon("users")}Users & access</a>` })}
    <div class="roles-layout">
      <aside class="card roles-list">
        <div class="roles-list-head">Roles</div>
        <a href="#/roles/0" class="role-item ${!role ? "on" : ""}"><div><b>Super Admin</b><span>${icon("users")}${data.super_admin_users} user${data.super_admin_users === 1 ? "" : "s"}</span></div>${icon("lock")}</a>
        ${roles.map((r) => `<a href="#/roles/${r.id}" class="role-item ${role?.id === r.id ? "on" : ""}"><div><b>${esc(r.name)}</b><span>${icon("users")}${r.users} user${r.users === 1 ? "" : "s"}</span></div></a>`).join("")}
      </aside>
      <section class="card role-detail">
        <header class="role-head">
          <div><h2>${role ? esc(role.name) : "Super Admin"} ${role ? "" : `<span class="pill">${icon("lock")}System role</span>`}</h2>
            <p class="muted">${role ? esc(role.description || "Custom role") : "Full, irrevocable access to everything"} · ${members.length} user${members.length === 1 ? "" : "s"}</p></div>
          ${role ? `<div class="head-actions"><button class="btn btn-sm" id="role-rename">${icon("edit")}Rename</button><button class="btn btn-sm danger" id="role-delete">${icon("trash")}Delete</button></div>` : ""}
        </header>
        ${role ? "" : `<div class="role-banner">${icon("lock")}Super Admin always has full access to every section, including users and roles. These permissions can't be changed.</div>`}
        <div class="table-wrap"><table class="perm-table">
          <thead><tr><th>Section</th>${actions.map((a) => `<th class="c">${ACTION_LABELS[a]}</th>`).join("")}</tr></thead>
          <tbody>${[...new Set(modules.map((m) => m.group))].map((g) => `<tr class="grp"><td colspan="${actions.length + 1}">${esc(g)}</td></tr>` + modules.filter((m) => m.group === g).map((m) => `<tr>
            <td><b>${esc(lbl(m.key, m.label))}</b><div class="s">${esc(m.note || m.key)}</div></td>
            ${actions.map((a) => `<td class="c">${m.actions.includes(a)
              ? `<input type="checkbox" class="perm" data-m="${m.key}" data-a="${a}" aria-label="${esc(m.label)}: ${ACTION_LABELS[a]}" ${!role || (perms[m.key] || []).includes(a) ? "checked" : ""} ${role ? "" : "disabled"}>`
              : '<span class="na">–</span>'}</td>`).join("")}
          </tr>`).join("")).join("")}
          <tr class="grp"><td colspan="${actions.length + 1}">Always available</td></tr>
          <tr><td><b>${esc(lbl("profile", "My profile"))}</b><div class="s">Own details, photo and password</div></td>${actions.map((a) => `<td class="c">${a === "view" || a === "edit" ? '<input type="checkbox" checked disabled aria-label="My profile">' : '<span class="na">–</span>'}</td>`).join("")}</tr>
          ${role ? "" : `<tr><td><b>Users, roles, import, section names</b><div class="s">Super Admin only</div></td>${actions.map((a) => `<td class="c">${a === "approve" ? '<span class="na">–</span>' : '<input type="checkbox" checked disabled aria-label="Administration">'}</td>`).join("")}</tr>`}
          </tbody></table></div>
        ${role ? `<footer class="role-foot"><span class="muted small" id="role-state">Tick what this role can do. Create, edit, delete, export and approve include view.</span><span class="spacer"></span>
          <button class="btn" id="role-discard" disabled>Discard</button><button class="btn btn-primary" id="role-save" disabled>${icon("save")}Save changes</button></footer>` : ""}
        <div class="role-users"><h3>Users with this role</h3>${members.length ? members.map((u) => `<span class="user-chip">${avatarHtml(u, "xs")}${esc(u.name || u.email)}</span>`).join("")
          : `<p class="muted small">Nobody yet. Give this role to people on <a href="#/access">Users & access</a>.</p>`}</div>
      </section>
    </div>`;

  const setDirty = (v) => {
    dirty = v;
    if ($("#role-save")) { $("#role-save").disabled = !v; $("#role-discard").disabled = !v; }
    if ($("#role-state")) $("#role-state").textContent = v ? "Unsaved changes" : "Tick what this role can do. Create, edit, delete, export and approve include view.";
  };
  $$(".perm").forEach((cb) => cb.addEventListener("change", () => {
    const m = cb.dataset.m, a = cb.dataset.a;
    const set = new Set(perms[m] || []);
    if (cb.checked) { set.add(a); set.add("view"); } else { set.delete(a); if (a === "view") set.clear(); }
    perms[m] = [...set];
    // Keep the boxes in line with the rule "every other right needs view".
    $$(`.perm[data-m="${m}"]`).forEach((x) => (x.checked = set.has(x.dataset.a)));
    setDirty(true);
  }));
  $("#role-discard")?.addEventListener("click", () => rolesPage(view, role.id));
  $("#role-save")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await api(`roles/${role.id}`, { method: "PUT", body: { name: role.name, description: role.description, permissions: perms } });
      toast("Role saved. Changes apply the next time each user opens a page.");
      rolesPage(view, role.id);
    } catch (ex) { toast(ex.message, true); btn.disabled = false; }
  });
  const roleForm = (r) => openForm({
    title: r ? "Rename role" : "Create role",
    fields: [{ key: "name", label: "Role name", required: true, full: true, placeholder: "e.g. Accountant" },
      { key: "description", label: "Description", type: "textarea", full: true, placeholder: "What this role is for" }],
    values: r ? { id: r.id, name: r.name, description: r.description } : {},
    saveLabel: r ? "Save" : "Create role",
    onSave: async (d) => {
      if (r) { await api(`roles/${r.id}`, { method: "PUT", body: { ...d, permissions: perms } }); toast("Saved"); }
      else { const row = await api("roles", { method: "POST", body: { ...d, permissions: { dashboard: ["view"] } } }); ui.sel = row.id; location.hash = `#/roles/${row.id}`; toast("Role created. Now tick what it can do."); }
    },
  });
  $("#new-role").addEventListener("click", () => {
    if (dirty && !confirm("Discard your unsaved changes to this role?")) return;
    roleForm(null);
  });
  $("#role-rename")?.addEventListener("click", () => roleForm(role));
  $("#role-delete")?.addEventListener("click", async () => {
    if (!confirm(`Delete the role “${role.name}”?${members.length ? ` ${members.length} user${members.length > 1 ? "s" : ""} lose${members.length > 1 ? "" : "s"} what it gives them.` : ""}`)) return;
    try { await api(`roles/${role.id}`, { method: "DELETE" }); ui.sel = 0; toast("Role deleted"); location.hash = "#/roles/0"; } catch (ex) { toast(ex.message, true); }
  });
}

/* =========================================================== my profile */
async function profilePage(view) {
  const me = await api("profile");
  if (!view.isConnected) return;
  const allowed = me.modules.filter((m) => (me.perms[m.key] || []).length);
  view.innerHTML = `
    ${pageHead({ icon: "user", title: esc(lbl("profile", "My profile")), lede: "Your personal details, access and password." })}
    <div class="profile-layout">
      <section class="card card-pad">
        <h3 class="card-title">Personal details</h3>
        <div class="me-head">
          <div class="me-avatar">${me.has_photo ? `<img src="/api/profile/photo?v=${Date.now()}" alt="Your photo">` : `<span>${esc(initials(me.name || me.email))}</span>`}
            <button type="button" class="me-cam" id="me-cam" title="${me.has_photo ? "Change photo" : "Add photo"}" aria-label="Change photo">${icon("camera")}</button></div>
          <div><b class="me-name">${esc(me.name || "")}</b><div class="muted">${esc(me.email)}</div>
            <div class="muted small">${me.last_login_at ? `Last sign-in ${esc(fmtDateTime(me.last_login_at))}` : ""}</div>
            ${me.has_photo ? `<button type="button" class="link-btn small" id="me-unphoto">Remove photo</button>` : ""}</div>
          <input type="file" id="me-photo" accept="image/jpeg,image/png,image/webp" hidden>
        </div>
        <form id="me-form" class="form-grid me-form" novalidate>
          <div class="field"><label for="me-name">Full name <span class="req">*</span></label><input id="me-name" value="${esc(me.name || "")}" maxlength="80" required></div>
          <div class="field"><label for="me-phone">Phone</label><input id="me-phone" type="tel" value="${esc(me.phone || "")}"></div>
          <div class="field"><label for="me-email">Email</label><input id="me-email" value="${esc(me.email)}" disabled><span class="hint">Contact your administrator to change your email.</span></div>
          <div class="field"><label for="me-code">Employee ID</label><input id="me-code" value="${esc(me.employee_code || "")}" placeholder="—" disabled></div>
          <p class="form-error full" id="me-error"></p>
          <div class="full"><button class="btn btn-primary" type="submit">${icon("save")}Save</button></div>
        </form>
      </section>
      <div class="stack">
        <section class="card card-pad">
          <h3 class="card-title">${icon("shield")}Access</h3>
          <p class="muted small" style="margin:2px 0 12px">Managed by your administrator</p>
          <div class="pill-row">${me.role === "admin" ? '<span class="pill">Super Admin</span>' : me.roles.length ? me.roles.map((r) => `<span class="pill">${esc(r.name)}</span>`).join("") : '<span class="pill gray">No role yet</span>'}</div>
          <h4 class="mini-head">${icon("grid")}Sections</h4>
          <div class="pill-row">${me.role === "admin" ? '<span class="pill blue">All sections</span>'
            : allowed.length ? allowed.map((m) => `<span class="pill blue" title="${esc((me.perms[m.key] || []).map((a) => ACTION_LABELS[a]).join(", "))}">${esc(lbl(m.key, m.label))}</span>`).join("") : '<span class="muted small">Only this profile</span>'}</div>
        </section>
        <section class="card card-pad">
          <h3 class="card-title">${icon("key")}Change password</h3>
          <form id="me-pw" novalidate class="me-pw">
            <label for="pw-cur">Current password</label><input id="pw-cur" type="password" autocomplete="current-password">
            <label for="pw-new">New password</label><input id="pw-new" type="password" autocomplete="new-password" minlength="8">
            <label for="pw-new2">Confirm</label><input id="pw-new2" type="password" autocomplete="new-password" minlength="8">
            <p class="form-error" id="pw-error"></p>
            <button class="btn btn-block" type="submit" id="pw-save">Update password</button>
            <p class="muted small" style="margin:8px 0 0">At least 8 characters. Forgot it? Sign out and use <b>Forgot password?</b></p>
          </form>
        </section>
      </div>
    </div>`;

  $("#me-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#me-error").textContent = "";
    try {
      const r = await api("profile", { method: "PUT", body: { name: $("#me-name").value, phone: $("#me-phone").value } });
      state.user.name = r.name;
      paintUser();
      toast("Profile saved");
      profilePage(view);
    } catch (ex) { $("#me-error").textContent = ex.message; }
  });
  const pwInputs = ["#pw-cur", "#pw-new", "#pw-new2"];
  const pwReady = () => { $("#pw-save").classList.toggle("btn-primary", pwInputs.every((s) => $(s).value)); };
  pwInputs.forEach((s) => $(s).addEventListener("input", pwReady));
  $("#me-pw").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#pw-error");
    err.textContent = "";
    const [cur, a, b] = pwInputs.map((s) => $(s).value);
    if (!cur) return (err.textContent = "Enter your current password.");
    if (a.length < 8) return (err.textContent = "Use at least 8 characters for the new password.");
    if (a !== b) return (err.textContent = "The new passwords don't match.");
    try {
      await api("auth/password", { method: "POST", body: { current: cur, password: a } });
      state.user.must_change_password = false;
      paintUser();
      toast("Password changed");
      profilePage(view);
    } catch (ex) { err.textContent = ex.message; }
  });
  $("#me-cam").addEventListener("click", () => $("#me-photo").click());
  $("#me-photo").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast("Use a JPG, PNG or WEBP photo.", true);
    if (file.size > 5 * 1024 * 1024) return toast("Photos can be up to 5 MB.", true);
    try {
      const res = await fetch(`/api/profile/photo?type=${encodeURIComponent(file.type)}`, { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/octet-stream" }, body: file });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Upload failed.");
      state.user.has_photo = true;
      paintUser();
      toast("Photo saved");
      profilePage(view);
    } catch (ex) { toast(ex.message, true); }
  });
  $("#me-unphoto")?.addEventListener("click", async () => {
    if (!confirm("Remove your photo?")) return;
    try { await api("profile/photo", { method: "DELETE" }); state.user.has_photo = false; paintUser(); toast("Photo removed"); profilePage(view); } catch (ex) { toast(ex.message, true); }
  });
}

const fmtDateTime = (s) => {
  const d = new Date(String(s).replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? "" : "Z"));
  return isNaN(d) ? fmtDate(s) : d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};

/* =========================================================== import */
function importPage(view) {
  view.innerHTML = `
    ${pageHead({ icon: "upload", title: esc(lbl("import", "Import members")), lede: "Upload the RSA members Excel sheet (.xlsx). Members are matched by registration number, so you can re-import an updated sheet at any time." })}
    <div class="layout">
      <div class="stack">
        <label class="drop" id="drop">
          <div class="head-icon">${icon("sheet")}</div>
          <b>Choose the members sheet</b><div class="muted">or drop it here · .xlsx</div>
          <input type="file" id="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        </label>
        <div id="import-preview"></div>
      </div>
      <div class="stack">
        <div class="card">
          <div class="card-head"><div><h3>What gets imported</h3></div></div>
          <dl class="kv" style="grid-template-columns:1fr auto">
            <dt>Company, address, business area</dt><dd>✓</dd>
            <dt>Authorised person, mobile, email</dt><dd>✓</dd>
            <dt>Fee structure, tenure, fee received, due date</dt><dd>✓</dd>
            <dt>Status (INACTIVE → Inactive)</dt><dd>✓</dd>
            <dt>Remarks</dt><dd>✓</dd>
          </dl>
          <p class="small muted" style="padding:0 20px 18px;margin:0">The sheet is read in your browser. Only the member data is sent to the RSA database, and the file itself is not stored. Capacity (MW) isn't in the sheet: add it on each member, or let members fill it in themselves.</p>
        </div>
      </div>
    </div>`;
  const input = $("#file");
  const drop = $("#drop");
  input.addEventListener("change", () => input.files[0] && previewImport(input.files[0]));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); e.dataTransfer.files[0] && previewImport(e.dataTransfer.files[0]); });
}

async function previewImport(file) {
  const out = $("#import-preview");
  out.innerHTML = '<div class="muted">Reading…</div>';
  let parsed;
  try { parsed = rowsToMembers(await readFirstSheet(file)); } catch (e) { out.innerHTML = `<div class="banner">${esc(e.message)}</div>`; return; }
  const ms = parsed.members;
  const c = (st) => ms.filter((m) => m.status === st).length;
  out.innerHTML = `
    <div class="card">
      <div class="card-head"><div><h3>${esc(file.name)}</h3><p class="sub">${ms.length} members found${parsed.skipped.length ? ` · ${parsed.skipped.length} skipped (no registration no.)` : ""}</p></div></div>
      <div class="stats" style="padding:0 20px 16px">
        <div class="card stat"><div class="lbl">Active</div><div class="val">${c("Active")}</div></div>
        <div class="card stat"><div class="lbl">Pending</div><div class="val">${c("Pending")}</div></div>
        <div class="card stat"><div class="lbl">Inactive</div><div class="val">${c("Inactive")}</div></div>
        <div class="card stat"><div class="lbl">With email</div><div class="val">${ms.filter((m) => m.email).length}</div></div>
      </div>
      <div class="table-wrap" style="max-height:340px;overflow:auto;border-top:1px solid var(--line-soft)"><table>
        <thead><tr><th>Reg. no</th><th>Company</th><th>Authorised person</th><th>Business area</th><th class="num">Fee</th><th>Valid till</th><th>Status</th></tr></thead>
        <tbody>${ms.map((m) => `<tr style="cursor:default"><td class="nowrap s">${esc(m.registration_no)}</td><td class="wrap"><span class="t">${esc(m.name)}</span></td><td class="wrap">${esc(m.contact_person || "—")}</td><td>${esc(m.business_area || "—")}</td><td class="num">${inr(m.fee_amount)}</td><td class="nowrap">${fmtDate(m.valid_till)}</td><td>${pill(m.status)}</td></tr>`).join("")}</tbody>
      </table></div>
      <div class="checks" style="padding-top:16px">
        <label><input type="checkbox" id="opt-fees" checked><span><b>Record received fees in Revenue</b> (Membership stream), using the fee amount and the “Fees received” date. Re-importing won't add duplicates.</span></label>
      </div>
      <div class="contact-actions"><button class="btn btn-primary" id="do-import">${icon("upload")}Import ${ms.length} members</button></div>
    </div>`;
  $("#do-import").addEventListener("click", async (e) => {
    e.target.disabled = true;
    e.target.textContent = "Importing…";
    try {
      const res = await api("import/members", { method: "POST", body: { rows: ms, recordFees: $("#opt-fees").checked } });
      showImportResult(res);
      state.membersLoaded = false;
      refreshCounts();
    } catch (err) {
      toast(err.message, true);
      e.target.disabled = false;
      e.target.textContent = `Import ${ms.length} members`;
    }
  });
}

function showImportResult(res) {
  $("#import-preview").innerHTML = `
    <div class="card">
      <div class="card-head"><div><h3>Import complete</h3><p class="sub">${res.created} new · ${res.updated} updated · ${res.feesRecorded} fee payments recorded</p></div><span class="pill green">Done</span></div>
      <div class="contact-actions"><a class="btn btn-primary" href="#/members">Go to members</a></div>
    </div>`;
}

/* =========================================================== documents */
// Who can see a document. Employees can't choose "Admin only".
const DOC_VIS = ["Admin only", "Employees", "All members"];
const docVisOptions = () => (isAdmin() ? DOC_VIS : DOC_VIS.slice(1));
const visPill = (v) => `<span class="pill ${v === "All members" ? "green" : v === "Employees" ? "blue" : "gray"}">${esc(v || "Admin only")}</span>`;
const DOC_CATEGORIES = ["Circular", "Minutes", "Policy", "Agreement", "Certificate", "Invoice", "Legal", "Event", "Other"];
const MAX_UPLOAD = 95 * 1024 * 1024;
const extOf = (name) => (String(name || "").match(/\.([a-z0-9]{1,8})$/i) || [])[1]?.toLowerCase() || "";
const fmtSize = (b) => (!b ? "" : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const fileUrl = (d, download = false) => `/api/documents/${d.id}/file${download ? "?download=1" : ""}`;
const PREVIEW = { image: ["png", "jpg", "jpeg", "gif", "webp", "bmp"], frame: ["pdf", "txt", "csv"], video: ["mp4", "webm"], audio: ["mp3", "wav", "m4a"] };
const previewKind = (ext) => Object.keys(PREVIEW).find((k) => PREVIEW[k].includes(ext)) || null;
const typeLabel = (d) => (d.is_folder ? "Folder" : (extOf(d.file_name) || "file").toUpperCase());
function docIcon(d) {
  if (d.is_folder) return `<span class="doc-icon folder">${icon("folder")}</span>`;
  const ext = extOf(d.file_name);
  const cls = ext === "pdf" ? "pdf" : PREVIEW.image.includes(ext) ? "img" : ["xls", "xlsx", "csv"].includes(ext) ? "xls" : ["doc", "docx"].includes(ext) ? "doc" : "";
  return `<span class="doc-icon ${cls}">${icon(PREVIEW.image.includes(ext) ? "image" : "file")}<em>${esc(ext.slice(0, 4))}</em></span>`;
}
function docLinkAttrs(o, mod) {
  if (mod === "bre26") return `href="#/bre26/${o.tab || "participants"}"`;
  if (mod !== "documents") return `href="#/${mod}"`;
  if (o.is_folder) return `href="#/documents/${o.id}"`;
  if (o.id) return `href="/api/documents/${o.id}/file" target="_blank" rel="noopener"`;
  return `href="#/documents"`;
}

async function docsPage(view, folderId) {
  const admin = isStaff() && can("documents", "create");
  const canEdit = isStaff() && can("documents", "edit");
  const canDel = isStaff() && can("documents", "delete");
  const ui = (state.ui.docs ||= { q: "" });
  view.innerHTML = '<div class="muted">Loading…</div>';
  const docs = await api("documents");
  state.docs = docs;
  const byId = new Map(docs.map((d) => [d.id, d]));
  const folder = folderId ? byId.get(folderId) : null;
  if (folderId && (!folder || !folder.is_folder)) { location.hash = "#/documents"; return; }

  const trail = [];
  for (let f = folder; f; f = f.parent_id ? byId.get(f.parent_id) : null) trail.unshift(f);
  const crumbs = `<nav class="crumbs"><a href="#/documents">${icon("folder")}Documents</a>${trail.map((f, i) =>
    `<span>/</span>${i === trail.length - 1 ? `<b>${esc(f.title)}</b>` : `<a href="#/documents/${f.id}">${esc(f.title)}</a>`}`).join("")}</nav>`;

  view.innerHTML = `
    ${pageHead({
      icon: "folder", title: esc(lbl("documents", "Documents")),
      lede: isAdmin() ? "Upload files and folders from your computer. Choose who can see each one: admins only, employees, or all members."
        : isStaff() ? "Documents shared with RSA employees and members." : "Documents the RSA secretariat has shared with members.",
      actions: admin ? `<button class="btn" id="new-folder">${icon("folderPlus")}New folder</button>
        <button class="btn" id="up-folder">${icon("folder")}Upload folder</button>
        <button class="btn btn-primary" id="up-files">${icon("upload")}Upload files</button>` : "",
    })}
    ${crumbs}
    <div class="toolbar">
      <div class="search-box">${icon("search")}<input class="search-input" id="doc-search" type="search" placeholder="Search all documents…" value="${esc(ui.q)}"></div>
      ${folder && isStaff() ? visPill(folder.visibility) : ""}
      <select class="filter" id="doc-sort" aria-label="Sort documents">
        <option value="name" ${!ui.sort || ui.sort === "name" ? "selected" : ""}>Sort: Name</option>
        <option value="release" ${ui.sort === "release" ? "selected" : ""}>Sort: Release date (newest)</option>
        <option value="added" ${ui.sort === "added" ? "selected" : ""}>Sort: Recently added</option>
      </select>
      <span class="summary" id="doc-summary"></span>
    </div>
    <div id="doc-drop" class="doc-drop-wrap">
      <div id="doc-list"></div>
      ${admin ? `<div class="drop-hint">${icon("upload")}Drop files or folders here to upload${folder ? ` to <b>${esc(folder.title)}</b>` : ""}</div>` : ""}
    </div>
    <input type="file" id="pick-files" multiple hidden>
    <input type="file" id="pick-folder" webkitdirectory multiple hidden>`;

  const pathOf = (d) => { const parts = []; for (let p = d.parent_id ? byId.get(d.parent_id) : null; p; p = p.parent_id ? byId.get(p.parent_id) : null) parts.unshift(p.title); return parts.join(" / "); };

  const draw = () => {
    const q = ui.q.trim().toLowerCase();
    let rows = q ? docs.filter((d) => d.title.toLowerCase().includes(q) || String(d.category || "").toLowerCase().includes(q))
                   : docs.filter((d) => (d.parent_id || null) === (folder?.id || null));
    if (ui.sort && ui.sort !== "name") {
      const k = ui.sort === "release" ? "doc_date" : "created_at";
      rows = [...rows].sort((a, b) => (b.is_folder - a.is_folder) || String(b[k] || "").localeCompare(String(a[k] || "")));
    }
    const files = rows.filter((d) => !d.is_folder);
    $("#doc-summary").innerHTML = rows.length ? `<b>${rows.filter((d) => d.is_folder).length}</b> folders · <b>${files.length}</b> files${files.length ? ` · ${fmtSize(files.reduce((s, d) => s + (d.size_bytes || 0), 0))}` : ""}` : "";
    const list = $("#doc-list");
    if (!rows.length) {
      list.innerHTML = q ? `<div class="empty">Nothing matches “${esc(ui.q)}”.</div>`
        : `<div class="empty"><b>${folder ? "This folder is empty." : admin ? "No documents yet." : "Nothing has been shared yet."}</b>${admin ? `<br>Upload files or a whole folder from your computer, or drag them here.<div class="row-actions" style="justify-content:center"><button class="btn btn-primary" id="empty-up">${icon("upload")}Upload files</button></div>` : ""}</div>`;
      $("#empty-up")?.addEventListener("click", () => $("#pick-files").click());
      return;
    }
    list.innerHTML = `<div class="card table-card"><div class="table-wrap"><table class="doc-table">
      <thead><tr><th>Name</th><th>Type</th><th>Release date</th>${isStaff() ? "<th>Who can see it</th>" : ""}<th>Added</th><th class="num">Actions</th></tr></thead>
      <tbody>${rows.map((d) => `<tr data-id="${d.id}">
        <td class="wrap"><div class="doc-name">${docIcon(d)}<div><span class="t">${esc(d.title)}</span>
          ${q && pathOf(d) ? `<div class="s">in ${esc(pathOf(d))}</div>` : d.category ? `<div class="s">${esc(d.category)}</div>` : ""}</div></div></td>
        <td class="nowrap"><span class="s">${typeLabel(d)}${d.size_bytes ? " · " + fmtSize(d.size_bytes) : ""}</span></td>
        <td class="nowrap">${d.is_folder ? "" : d.doc_date ? esc(fmtDate(d.doc_date)) : canEdit ? `<button class="link-btn" data-act="release">${icon("calendar")}Add date</button>` : dash}</td>
        ${isStaff() ? `<td>${visPill(d.visibility)}</td>` : ""}
        <td class="nowrap"><div>${fmtDate(d.created_at)}</div>${isStaff() && d.uploaded_by ? `<div class="s">${esc(d.uploaded_by)}</div>` : ""}</td>
        <td class="num nowrap"><div class="doc-actions">
          ${d.is_folder ? `<a class="btn btn-sm" href="#/documents/${d.id}">Open</a>`
            : `<button class="btn btn-sm" data-act="view">${icon("eye")}View</button><a class="btn btn-sm icon-only" href="${fileUrl(d, true)}" title="Download" aria-label="Download">${icon("download")}</a>`}
          ${canEdit ? `<button class="btn btn-sm icon-only" data-act="rename" title="Rename" aria-label="Rename">${icon("edit")}</button>
            <button class="btn btn-sm icon-only" data-act="details" title="Details & sharing" aria-label="Details and sharing">${icon("shield")}</button>` : ""}
          ${canDel ? `<button class="btn btn-sm icon-only danger" data-act="delete" title="Delete" aria-label="Delete">${icon("trash")}</button>` : ""}
        </div></td></tr>`).join("")}</tbody></table></div></div>`;

    $$("#doc-list tbody tr").forEach((tr) => {
      const d = byId.get(Number(tr.dataset.id));
      tr.addEventListener("click", (e) => {
        if (e.target.closest("a,button")) return;
        if (d.is_folder) location.hash = `#/documents/${d.id}`; else viewDoc(d);
      });
      tr.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", (e) => {
        e.stopPropagation();
        ({ view: () => viewDoc(d), rename: () => renameDoc(d), release: () => renameDoc(d), details: () => editDocDetails(d), delete: () => deleteDoc(d) })[b.dataset.act]();
      }));
    });
  };
  $("#doc-search").addEventListener("input", (e) => { ui.q = e.target.value; draw(); });
  $("#doc-sort").addEventListener("change", (e) => { ui.sort = e.target.value; draw(); });
  draw();

  if (!admin) return;
  $("#new-folder").addEventListener("click", () => openForm({
    title: folder ? `New folder in “${folder.title}”` : "New folder",
    fields: [
      { key: "title", label: "Folder name", required: true, full: true },
      { key: "visibility", label: "Who can see it", type: "select", options: docVisOptions(), default: folder?.visibility && docVisOptions().includes(folder.visibility) ? folder.visibility : docVisOptions()[0] },
      { key: "category", label: "Category", type: "select", options: DOC_CATEGORIES },
    ],
    saveLabel: "Create folder",
    onSave: async (d) => { await api("documents", { method: "POST", body: { ...d, parent_id: folder?.id || null } }); toast("Folder created"); },
  }));
  $("#up-files").addEventListener("click", () => $("#pick-files").click());
  $("#up-folder").addEventListener("click", () => $("#pick-folder").click());
  $("#pick-files").addEventListener("change", (e) => { const f = [...e.target.files].map((file) => ({ file, path: "" })); e.target.value = ""; f.length && startUpload(f, folder); });
  $("#pick-folder").addEventListener("change", (e) => {
    const f = [...e.target.files].map((file) => ({ file, path: (file.webkitRelativePath || "").split("/").slice(0, -1).join("/") }));
    e.target.value = "";
    f.length && startUpload(f, folder);
  });
  const zone = $("#doc-drop");
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("over"); });
  zone.addEventListener("dragleave", (e) => { if (!zone.contains(e.relatedTarget)) zone.classList.remove("over"); });
  zone.addEventListener("drop", async (e) => {
    e.preventDefault();
    zone.classList.remove("over");
    const items = await filesFromDrop(e.dataTransfer);
    items.length && startUpload(items, folder);
  });
}

// Reads dropped files and folders (keeping the folder structure).
async function filesFromDrop(dt) {
  const entries = [...(dt.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.length) return [...dt.files].map((file) => ({ file, path: "" }));
  const out = [];
  const walk = async (entry, path) => {
    if (entry.isFile) {
      out.push({ file: await new Promise((res, rej) => entry.file(res, rej)), path });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const sub = path ? `${path}/${entry.name}` : entry.name;
      let batch;
      do {
        batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        for (const child of batch) await walk(child, sub);
      } while (batch.length);
    }
  };
  for (const entry of entries) await walk(entry, "");
  return out;
}

function startUpload(items, folder) {
  const skip = (n) => /^(\.ds_store|thumbs\.db|desktop\.ini)$/i.test(n) || n.startsWith("~$");
  items = items.filter((i) => !skip(i.file.name));
  const tooBig = items.filter((i) => i.file.size > MAX_UPLOAD);
  const ok = items.filter((i) => i.file.size <= MAX_UPLOAD && i.file.size > 0);
  const total = ok.reduce((s, i) => s + i.file.size, 0);
  const folders = new Set(ok.map((i) => i.path).filter(Boolean));
  openInfo(`Upload ${ok.length} file${ok.length === 1 ? "" : "s"}`, `
    <p class="muted" style="margin-top:0">${fmtSize(total)} to <b>${esc(folder ? folder.title : "Documents")}</b>${folders.size ? ` · keeps ${new Set([...folders].map((p) => p.split("/")[0])).size} folder${folders.size > 1 ? "s" : ""} and their subfolders` : ""}.</p>
    ${tooBig.length ? `<div class="callout" style="margin-bottom:12px">${tooBig.length} file${tooBig.length > 1 ? "s are" : " is"} over 95 MB and will be skipped: ${esc(tooBig.map((i) => i.file.name).join(", "))}</div>` : ""}
    <div class="form-grid" style="padding:0 0 8px">
      <div class="field"><label for="up-vis">Who can see these</label><select id="up-vis">${docVisOptions().map((v) => `<option ${v === (folder?.visibility || docVisOptions()[0]) ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      <div class="field"><label for="up-cat">Category</label><select id="up-cat"><option value="">—</option>${DOC_CATEGORIES.map((c) => `<option>${c}</option>`).join("")}</select></div>
      <div class="field"><label for="up-date">Release date</label><input type="date" id="up-date"><span class="hint">Date the document was issued or released. Optional.</span></div>
    </div>
    ${ok.length ? `<div class="up-head"><span>File name <span class="muted">(click to edit)</span></span><span>Size</span></div>` : ""}
    <div class="up-list" id="up-list">${ok.slice(0, 200).map((i, n) => `<div class="up-row" id="up-${n}">
      <span class="up-name-wrap">${i.path ? `<span class="up-path" title="${esc(i.path)}">${esc(i.path)}/</span>` : ""}<input class="up-name-input" data-up-name="${n}" value="${esc(i.file.name)}" aria-label="File name for ${esc(i.file.name)}" maxlength="200"></span>
      <span class="up-size">${fmtSize(i.file.size)}</span><div class="bar-track"><div class="bar-fill" style="width:0"></div></div></div>`).join("")}
      ${ok.length > 200 ? `<div class="muted small">…and ${ok.length - 200} more</div>` : ""}</div>
    <div class="row-actions"><button class="btn btn-primary" id="up-start" ${ok.length ? "" : "disabled"}>${icon("upload")}Start upload</button><button class="btn" data-up-cancel>Cancel</button></div>`);
  $("[data-up-cancel]").addEventListener("click", () => $("#info-dialog").close());
  $("#up-start").addEventListener("click", async (e) => {
    e.target.disabled = true;
    e.target.textContent = "Uploading…";
    $("[data-up-cancel]").hidden = true;
    const visibility = $("#up-vis").value, category = $("#up-cat").value, released = $("#up-date").value;
    $$("[data-up-name]").forEach((el) => (el.disabled = true));
    const folderIds = new Map([["", folder?.id || null]]);
    const ensureFolder = async (path) => {
      if (folderIds.has(path)) return folderIds.get(path);
      const parts = path.split("/");
      const parentId = await ensureFolder(parts.slice(0, -1).join("/"));
      const name = parts.at(-1);
      const existing = (state.docs || []).find((d) => d.is_folder && d.title === name && (d.parent_id || null) === parentId);
      const id = existing ? existing.id : (await api("documents", { method: "POST", body: { title: name, parent_id: parentId, visibility, category: category || null } })).id;
      folderIds.set(path, id);
      return id;
    };
    let done = 0, failed = 0;
    for (const [n, item] of ok.entries()) {
      const row = $(`#up-${n}`);
      try {
        const parentId = await ensureFolder(item.path);
        const title = (document.querySelector(`[data-up-name="${n}"]`)?.value || "").trim() || item.file.name;
        await uploadOne(item.file, { parentId, visibility, category, title, released }, (p) => row && (row.querySelector(".bar-fill").style.width = `${p * 100}%`));
        row?.classList.add("ok");
        done++;
      } catch (err) {
        failed++;
        if (row) { row.classList.add("fail"); row.querySelector(".up-size").textContent = err.message; }
      }
    }
    e.target.textContent = failed ? `${done} uploaded, ${failed} failed` : "All uploaded";
    toast(failed ? `${failed} file${failed > 1 ? "s" : ""} failed to upload` : `${done} file${done > 1 ? "s" : ""} uploaded`, !!failed);
    refreshCounts();
    if (!failed) setTimeout(() => $("#info-dialog").close(), 700);
    render();
  });
}

function uploadOne(file, { parentId, visibility, category, title, released }, onProgress) {
  const qs = new URLSearchParams({ name: file.name, visibility });
  if (title && title !== file.name) qs.set("title", title);
  if (released) qs.set("doc_date", released);
  if (parentId) qs.set("parent_id", parentId);
  if (category) qs.set("category", category);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/documents/upload?" + qs);
    xhr.addEventListener("loadend", clearApiCache);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      xhr.status < 300 ? resolve(data) : reject(new Error(data.error || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error"));
    xhr.send(file);
  });
}

function viewDoc(d) {
  const ext = extOf(d.file_name);
  const kind = previewKind(ext);
  const src = fileUrl(d);
  let body;
  if (kind === "image") body = `<img src="${src}" alt="${esc(d.title)}">`;
  else if (kind === "frame") body = `<iframe src="${src}" title="${esc(d.title)}"></iframe>`;
  else if (kind === "video") body = `<video src="${src}" controls></video>`;
  else if (kind === "audio") body = `<audio src="${src}" controls></audio>`;
  else body = `<div class="no-preview">${docIcon(d)}<p><b>${esc(d.title)}</b></p><p class="muted">${ext ? `.${esc(ext)} files` : "This file type"} can't be previewed in the browser. Download it to open it on your computer.</p><a class="btn btn-primary" href="${fileUrl(d, true)}">${icon("download")}Download</a></div>`;
  const dlg = $("#viewer");
  $("#viewer-title").textContent = d.title;
  $("#viewer-meta").textContent = [typeLabel(d), fmtSize(d.size_bytes), d.category, fmtDate(d.created_at)].filter(Boolean).join(" · ");
  $("#viewer-download").href = fileUrl(d, true);
  $("#viewer-open").href = src;
  $("#viewer-open").hidden = !kind;
  $("#viewer-rename").hidden = !(isStaff() && can("documents", "edit"));
  $("#viewer-rename").onclick = () => { dlg.close(); renameDoc(d); };
  $("#viewer-body").innerHTML = body;
  dlg.showModal();
}
$("#viewer-close").addEventListener("click", () => $("#viewer").close());
$("#viewer").addEventListener("close", () => ($("#viewer-body").innerHTML = ""));

function renameDoc(d) {
  const ext = extOf(d.file_name);
  openForm({
    title: d.is_folder ? "Rename folder" : "Edit file name & release date",
    fields: [{ key: "title", label: d.is_folder ? "Folder name" : "File name", required: true, full: true,
      hint: !d.is_folder && ext ? `The .${ext} extension is kept when the file is downloaded.` : "" },
      ...(d.is_folder ? [] : [{ key: "doc_date", label: "Release date", type: "date", hint: "Date the document was issued or released." }])],
    values: { id: d.id, title: d.title, doc_date: d.doc_date },
    saveLabel: "Save",
    onSave: async (data) => {
      await api(`documents/${d.id}`, { method: "PUT", body: d.is_folder ? { title: data.title } : { title: data.title, doc_date: data.doc_date } });
      toast("Saved");
    },
  });
}

async function editDocDetails(d) {
  if (can("members")) await loadMembers().catch(() => {});
  const folders = (state.docs || []).filter((f) => f.is_folder && f.id !== d.id);
  openForm({
    title: d.is_folder ? "Folder details & sharing" : "File details & sharing",
    fields: [
      { key: "title", label: "Name", required: true, full: true },
      { key: "visibility", label: "Who can see it", type: "select", options: docVisOptions(), hint: d.is_folder ? "Applies to everything inside this folder." : "" },
      { key: "category", label: "Category", type: "select", options: DOC_CATEGORIES },
      { key: "parent_id", label: "Folder", type: "docfolder", options: folders },
      { key: "doc_date", label: "Release date", type: "date" },
      { key: "member_id", label: "Related member", type: "member" },
      { key: "notes", label: "Notes", type: "textarea", full: true },
    ],
    values: d,
    onSave: async (data) => { await api(`documents/${d.id}`, { method: "PUT", body: data }); toast("Saved"); },
    onDelete: can("documents", "delete") ? async () => deleteDoc(d, true) : null,
  });
}

async function deleteDoc(d, fromForm = false) {
  const inside = d.is_folder ? (state.docs || []).filter((x) => x.parent_id === d.id).length : 0;
  const msg = d.is_folder ? `Delete the folder “${d.title}”${inside ? " and everything inside it" : ""}? This can't be undone.` : `Delete “${d.title}”? This can't be undone.`;
  if (!confirm(msg)) return false;
  try {
    await api(`documents/${d.id}`, { method: "DELETE" });
    toast("Deleted");
    if (!fromForm) { refreshCounts(); render(); }
  } catch (e) {
    if (fromForm) throw e;
    toast(e.message, true);
  }
}

/* =========================================================== global search */
let searchTimer = null, searchSel = -1;
const gs = $("#global-search");
function closeSearch() { $("#search-results").hidden = true; searchSel = -1; }
gs.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const q = gs.value.trim();
  if (q.length < 2) return closeSearch();
  searchTimer = setTimeout(async () => {
    try {
      const r = await api("search?q=" + encodeURIComponent(q));
      const box = $("#search-results");
      const LABELS = { employees: lbl("employees", "Employees"), bre26: lbl("bre26", "BRE 26"), documents: lbl("documents", "Documents") };
      let html = "";
      if (r.members.length) {
        html += `<div class="grp">Members</div>` + r.members.map((m) => `<a href="#/members/${m.id}"><span><b>${esc(m.name)}</b><div class="sub">${esc([splitList(m.contact_person)[0], m.business_area].filter(Boolean).join(" · "))}</div></span><span class="sub">${esc(m.registration_no || splitList(m.mobile)[0] || "")}</span></a>`).join("");
      }
      const groups = {};
      r.other.forEach((o) => (groups[o.module] ||= []).push(o));
      for (const [mod, items] of Object.entries(groups)) {
        html += `<div class="grp">${esc(LABELS[mod])}</div>` + items.map((o) => `<a ${docLinkAttrs(o, mod)}><span><b>${esc(o.title)}</b></span><span class="sub">${esc(o.sub || "")}</span></a>`).join("");
      }
      box.innerHTML = html || `<div class="none">No results for “${esc(q)}”.</div>`;
      box.hidden = false;
      searchSel = -1;
    } catch {}
  }, 180);
});
gs.addEventListener("keydown", (e) => {
  const links = $$("#search-results a");
  if (e.key === "Escape") { closeSearch(); gs.blur(); }
  if (!links.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    searchSel = (searchSel + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
    links.forEach((l, i) => l.classList.toggle("sel", i === searchSel));
  }
  if (e.key === "Enter") { (links[searchSel] || links[0]).click(); closeSearch(); gs.value = ""; }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".global-search")) closeSearch();
  else if (e.target.closest("#search-results a")) { closeSearch(); gs.value = ""; }
  if (!e.target.closest(".user-menu")) { $("#user-dropdown").hidden = true; $("#user-btn").setAttribute("aria-expanded", "false"); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$("#app-shell").hidden) { e.preventDefault(); gs.focus(); }
});

/* =========================================================== top bar */
$("#user-btn").addEventListener("click", () => {
  const dd = $("#user-dropdown");
  dd.hidden = !dd.hidden;
  $("#user-btn").setAttribute("aria-expanded", String(!dd.hidden));
});
$("#menu-password").addEventListener("click", () => {
  $("#user-dropdown").hidden = true;
  location.hash = "#/profile";
});
$("#collapse-btn").addEventListener("click", () => {
  const shell = $("#app-shell");
  if (window.matchMedia("(max-width: 760px)").matches) shell.classList.toggle("mobile-open");
  else shell.classList.toggle("collapsed");
});

/* =========================================================== boot */
$("#today").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
$$(".year").forEach((el) => (el.textContent = new Date().getFullYear()));
hydrateIcons();

(async () => {
  const resetToken = resetTokenFromUrl();
  if (resetToken) return showReset(resetToken);
  try {
    const { user } = await api("auth/me");
    await startSession(user);
  } catch {
    showLogin();
  }
})();

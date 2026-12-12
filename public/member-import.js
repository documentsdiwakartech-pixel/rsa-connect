// Turns rows from the RSA members Excel sheet into member records for /api/import/members.
// Matches columns by their header text, so column order can change.

const COLUMN_RULES = [
  ["registration_no", /registration|reg\.?\s*no/i],
  ["name", /company\s*name/i],
  ["address", /address/i],
  ["contact_person", /name of member|contact person|authori[sz]ed/i],
  ["mobile", /mobile|phone|contact no/i],
  ["email", /e-?mail/i],
  ["business_area", /business/i],
  ["fee_amount", /fee\s*structure|fee amount|membership fee/i],
  ["tenure_start", /tenure|start date/i],
  ["fee_received_on", /fees?\s*received/i],
  ["valid_till", /due|valid/i],
  ["status_raw", /^\s*status\s*$/i],
  ["remarks_raw", /remark/i],
];

const ACRONYMS = new Set(["EPC", "IPP", "O&M", "BESS", "PV", "RE", "C&I"]);
const titleCase = (s) =>
  s.toLowerCase().replace(/\b[\w&]+/g, (w) => (ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));

const clean = (v) =>
  v === undefined || v === null ? "" : String(v).replace(/\r/g, "").split("\n").map((s) => s.trim().replace(/,+$/, "").trim()).filter(Boolean).join(", ").replace(/\s+/g, " ").replace(/[,\s]+$/, "").trim();

function excelDate(v) {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "number") {
    if (v >= 1900 && v <= 2200) return String(v);           // a bare year, e.g. 2019
    if (v > 20000 && v < 80000) {                            // Excel serial date
      const d = new Date(Math.round((v - 25569) * 864e5));
      return d.toISOString().slice(0, 10);
    }
    return String(v);
  }
  const s = String(v).trim();
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return s || null;
}

export function rowsToMembers(rows) {
  const headerIdx = rows.findIndex((r) => r.some((c) => /company\s*name/i.test(String(c ?? ""))));
  if (headerIdx < 0) throw new Error("Couldn't find a header row with a “COMPANY NAME” column.");
  const header = rows[headerIdx].map((h) => String(h ?? ""));
  const map = {};
  for (const [field, re] of COLUMN_RULES) {
    const i = header.findIndex((h, idx) => re.test(h) && !Object.values(map).includes(idx));
    if (i >= 0) map[field] = i;
  }
  if (map.name === undefined) throw new Error("No “COMPANY NAME” column found.");

  const members = [];
  const skipped = [];
  for (const r of rows.slice(headerIdx + 1)) {
    const get = (f) => (map[f] === undefined ? undefined : r[map[f]]);
    const name = clean(get("name"));
    const reg = clean(get("registration_no")).toUpperCase().replace(/\s+/g, "");
    if (!name) continue;
    if (!reg) { skipped.push(name); continue; }

    const statusRaw = clean(get("status_raw")).toUpperCase();
    const remarksRaw = clean(get("remarks_raw"));
    let status = "Active";
    let feeStatus = null;
    if (statusRaw === "INACTIVE" || /^inactive$/i.test(remarksRaw)) status = "Inactive";
    else if (statusRaw === "RECEIVED") feeStatus = "Received";
    else if (statusRaw === "PENDING") { feeStatus = "Pending"; status = "Pending"; }
    else if (statusRaw === "IN PROCESS") { feeStatus = "In process"; status = "Pending"; }
    // Rows whose remarks say ACTIVE but fee is still pending are active members awaiting renewal.
    if (feeStatus && /^active$/i.test(remarksRaw)) status = "Active";

    const area = clean(get("business_area"));
    const mobile = get("mobile");
    members.push({
      registration_no: reg,
      name,
      address: clean(get("address")) || null,
      contact_person: clean(get("contact_person")) || null,
      mobile: mobile === undefined ? null : clean(typeof mobile === "number" ? String(mobile) : mobile) || null,
      email: clean(get("email")).toLowerCase() || null,
      business_area: area ? titleCase(area) : null,
      fee_amount: Number(get("fee_amount")) || 0,
      tenure_start: excelDate(get("tenure_start")),
      fee_received_on: excelDate(get("fee_received_on")),
      valid_till: excelDate(get("valid_till")),
      fee_status: feeStatus,
      status,
      remarks: remarksRaw && !/^active$/i.test(remarksRaw) ? remarksRaw : null,
    });
  }
  return { members, skipped, columns: Object.keys(map) };
}

// Every /api request except sign-in needs a valid session cookie.
// The signed-in user is passed to the API as context.data.user.
import { sessionFromRequest } from "../src/auth.js";
import { ensureSchema } from "../src/schema-upgrade.js";
import { mergePermissions } from "../src/access.js";

const PUBLIC_API = new Set(["/api/auth/login", "/api/auth/logout", "/api/auth/forgot", "/api/auth/reset"]);

export async function onRequest(context) {
  const { request, env, next, data } = context;
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/")) return next();

  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (!env.DB) return new Response(JSON.stringify({ error: "D1 binding 'DB' is not configured." }), { status: 500, headers });

  // Writes must be JSON (or raw file bytes for uploads). Browsers can't send these types
  // cross-site without a CORS preflight, which blocks CSRF on top of SameSite cookies.
  // DELETE carries no body and, like PUT, always needs a CORS preflight cross-site.
  if (["POST", "PUT", "PATCH"].includes(request.method)) {
    const type = request.headers.get("content-type") || "";
    const isUpload = (url.pathname === "/api/documents/upload" || url.pathname.startsWith("/api/bre-photo/") || url.pathname.startsWith("/api/expense-files/") || url.pathname.startsWith("/api/approval-files/") || url.pathname === "/api/profile/photo")
      && type.startsWith("application/octet-stream");
    if (!type.includes("application/json") && !isUpload) {
      return new Response(JSON.stringify({ error: "Expected JSON" }), { status: 415, headers });
    }
  }

  if (PUBLIC_API.has(url.pathname)) {
    await ensureSchema(env.DB).catch(() => {});
    return next();
  }

  let user = null;
  try {
    await ensureSchema(env.DB);
    const s = await sessionFromRequest(env.DB, request);
    user = s.user;
    // Member-company logins are switched off for now.
    if (user && user.role === "member") user = null;
    if (user) user.perms = mergePermissions(user, s.roles);
  } catch (err) {
    const msg = String(err?.message || err);
    const hint = /no such table/i.test(msg) ? "Database tables are missing. Run schema.sql (see README)." : msg;
    return new Response(JSON.stringify({ error: hint }), { status: 500, headers });
  }
  if (!user) return new Response(JSON.stringify({ error: "Please sign in." }), { status: 401, headers });
  data.user = user;
  return next();
}

// Password hashing, access codes and sessions (Web Crypto only, no dependencies).

const enc = new TextEncoder();
const SESSION_DAYS = 14;
export const SESSION_COOKIE = "rsa_session";

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));

export function randomHex(bytes = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(text) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

// Stored as pbkdf2$<iterations>$<saltHex>$<hashHex>
export async function hashPassword(password, iterations = 100000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, iterations);
  return `pbkdf2$${iterations}$${toHex(salt)}$${hash}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith("pbkdf2$")) return false;
  const [, iter, saltHex, hashHex] = stored.split("$");
  const hash = await pbkdf2(password, fromHex(saltHex), Number(iter));
  return timingSafeEqual(hash, hashHex);
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return toHex(bits);
}

export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// One-time access code, e.g. "K7QP-M3XD-9F". No look-alike characters.
export function newAccessCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}
export const normaliseCode = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashAccessCode = (code) => sha256("rsa-access:" + normaliseCode(code));

// A new session, as a statement to run inside a caller's batch.
export async function newSession(db, userId) {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  return { token, expires, stmt: db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, expires) };
}

export async function createSession(db, userId) {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(token), userId, expires)
    .run();
  return { token, expires };
}

export function sessionCookie(token, request, maxAgeSeconds = SESSION_DAYS * 86400) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

// The signed-in user and the permissions of their roles, in one database round trip.
export async function sessionFromRequest(db, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return { user: null, roles: [] };
  const hash = await sha256(token);
  const [u, r] = await db.batch([
    db.prepare(
      `SELECT u.id, u.name, u.email, u.role, u.member_id, u.active, (u.password_hash IS NULL) AS must_set_password,
              u.must_change_password, u.photo_key, s.token_hash, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).bind(hash),
    db.prepare(`SELECT r.permissions FROM sessions s JOIN user_roles ur ON ur.user_id = s.user_id
       JOIN roles r ON r.id = ur.role_id WHERE s.token_hash = ?`).bind(hash),
  ]);
  const row = u.results[0];
  if (!row || !row.active || row.expires_at < new Date().toISOString()) return { user: null, roles: [] };
  return { user: row, roles: r.results };
}

export async function userFromRequest(db, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.member_id, u.active, (u.password_hash IS NULL) AS must_set_password,
              u.must_change_password, u.photo_key,
              s.token_hash, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
    )
    .bind(await sha256(token))
    .first();
  if (!row || !row.active || row.expires_at < new Date().toISOString()) return null;
  return row;
}

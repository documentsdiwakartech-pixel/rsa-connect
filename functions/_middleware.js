// Password-protects the whole site (pages + API) with HTTP Basic Auth.
// Set a secret named APP_PASSWORD in Cloudflare Pages → Settings → Variables and Secrets.
// Any username works; only the password is checked. If APP_PASSWORD is not set,
// the site is open — fine for local development, not for production.

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function onRequest({ request, env, next }) {
  const password = env.APP_PASSWORD;
  if (!password) return next();

  const header = request.headers.get("authorization") || "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const supplied = decoded.slice(decoded.indexOf(":") + 1);
      if (safeEqual(supplied, password)) return next();
    } catch (_) {
      /* fall through to challenge */
    }
  }
  return new Response("Authentication required", {
    status: 401,
    headers: { "www-authenticate": 'Basic realm="Rajasthan Solar Association", charset="UTF-8"' },
  });
}

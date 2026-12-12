// Cloudflare Worker entry point.
// /api/* runs the sign-in check and the API; everything else is a static file from public/.
import { onRequest as authCheck } from "../functions/_middleware.js";
import { onRequest as apiHandler } from "../functions/api/[[path]].js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const path = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
      const context = { request, env, params: { path }, data: {}, waitUntil: (p) => ctx.waitUntil(p) };
      context.next = () => apiHandler(context);
      return authCheck(context);
    }
    return env.ASSETS.fetch(request);
  },
};

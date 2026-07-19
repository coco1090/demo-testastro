/**
 * Runs on every request (this site uses `output: 'server'`, see
 * astro.config.mjs, precisely so this middleware — and the security headers
 * it sets — applies to every page, not just API routes). Two jobs:
 *
 *  1. Gate `/admin` and `/api/admin` behind a valid session cookie, except
 *     the login page/endpoint themselves (PUBLIC_ADMIN_PATHS).
 *  2. Attach a strict Content-Security-Policy and the usual hardening
 *     headers to every response, admin or public.
 */
import { defineMiddleware } from "astro:middleware";
import { randomBytes } from "node:crypto";
import { SESSION_COOKIE_NAME, isValidSession } from "./lib/auth";

const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/api/admin/login"]);

export const onRequest = defineMiddleware(async (context, next) => {
  // A fresh nonce per request, exposed via `Astro.locals.cspNonce` so pages
  // can tag their few genuinely-inline <script> tags (JSON-LD, the theme
  // FOUC-prevention snippet) with a value that matches the CSP header below.
  const nonce = randomBytes(16).toString("base64");
  context.locals.cspNonce = nonce;

  const { pathname } = context.url;
  const isAdminArea = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");

  if (isAdminArea && !PUBLIC_ADMIN_PATHS.has(pathname)) {
    const token = context.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!isValidSession(token)) {
      // API calls get a JSON 401 (the caller is `fetch`, not a browser
      // navigation); page requests get redirected to the login form.
      if (pathname.startsWith("/api/admin")) {
        return new Response(JSON.stringify({ ok: false, error: "Non authentifié." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return context.redirect(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }

  const response = await next();

  const headers = response.headers;
  if (isAdminArea) {
    // Keep the dashboard out of search results and out of any shared/browser cache.
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Cache-Control", "no-store");
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), interest-cohort=()");
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      // Le hash couvre le script interne de prefetch injecté par Astro (astro:transitions).
      `script-src 'self' 'nonce-${nonce}' 'sha256-KKNZPgDAMxl6MSToBEZmFDQMHkIwD4pkVfMvwcATIbI='`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "object-src 'none'",
    ].join("; "),
  );

  return response;
});

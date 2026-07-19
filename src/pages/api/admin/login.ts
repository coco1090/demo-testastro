/**
 * POST /api/admin/login — the only public (unauthenticated) admin endpoint,
 * explicitly allow-listed in src/middleware.ts. Checks the single admin
 * password (src/lib/auth.ts) and, on success, issues a session cookie.
 */
import type { APIRoute } from "astro";
import { checkPassword, createSession, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from "../../../lib/auth";

export const prerender = false;

const RATE_LIMIT = { windowMs: 10 * 60 * 1000, maxAttempts: 8 };
const attemptLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (attemptLog.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  timestamps.push(now);
  attemptLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT.maxAttempts;
}

export const POST: APIRoute = async ({ request, clientAddress, cookies, url }) => {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== url.host) {
    return new Response(JSON.stringify({ ok: false, error: "Origine non autorisée." }), { status: 403 });
  }

  const ip = clientAddress ?? "unknown";
  if (isRateLimited(ip)) {
    return new Response(JSON.stringify({ ok: false, error: "Trop de tentatives, réessayez plus tard." }), {
      status: 429,
    });
  }

  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Requête invalide." }), { status: 400 });
  }

  if (!checkPassword(body.password ?? "")) {
    return new Response(JSON.stringify({ ok: false, error: "Mot de passe incorrect." }), { status: 401 });
  }

  const token = createSession();
  cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    // `Secure` uniquement si la connexion est réellement en HTTPS : un cookie Secure
    // posé en dur ne survit pas sur un accès HTTP (127.0.0.1, IP locale, tunnel de
    // prévisualisation...), ce qui faisait échouer silencieusement la redirection après connexion.
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

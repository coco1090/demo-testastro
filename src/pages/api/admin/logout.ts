/** POST /api/admin/logout — invalidates the session server-side and clears the cookie. */
import type { APIRoute } from "astro";
import { destroySession, SESSION_COOKIE_NAME } from "../../../lib/auth";

export const prerender = false;

export const POST: APIRoute = async ({ cookies }) => {
  const token = cookies.get(SESSION_COOKIE_NAME)?.value;
  destroySession(token);
  cookies.delete(SESSION_COOKIE_NAME, { path: "/" });
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

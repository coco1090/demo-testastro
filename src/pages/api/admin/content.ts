/**
 * POST /api/admin/content — saves the mini-CMS form from
 * src/pages/admin/content.astro (protected by src/middleware.ts). Any key
 * not in CONTENT_FIELDS is silently ignored, so the request body can't be
 * used to write arbitrary rows into `site_content`.
 */
import type { APIRoute } from "astro";
import { contentRepo } from "../../../lib/db";
import { CONTENT_FIELDS } from "../../../lib/content-fields";

export const prerender = false;

const VALID_KEYS = new Set(CONTENT_FIELDS.map((f) => f.key));
const MAX_LEN = 2000;

export const POST: APIRoute = async ({ request }) => {
  let body: { locale?: string; values?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Requête invalide." }), { status: 400 });
  }

  const locale = body.locale === "en" ? "en" : body.locale === "fr" ? "fr" : null;
  if (!locale || !body.values || typeof body.values !== "object") {
    return new Response(JSON.stringify({ ok: false, error: "Données invalides." }), { status: 400 });
  }

  for (const [key, value] of Object.entries(body.values)) {
    if (!VALID_KEYS.has(key)) continue;
    const trimmed = String(value ?? "").trim().slice(0, MAX_LEN);
    contentRepo.set(key, locale, trimmed);
  }

  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
};

/** PATCH /api/admin/appointments/:id — confirm/cancel actions from /admin/appointments. */
import type { APIRoute } from "astro";
import { appointmentsRepo } from "../../../../lib/db";

export const prerender = false;

const VALID_STATUSES = new Set(["pending", "confirmed", "cancelled"]);

export const PATCH: APIRoute = async ({ params, request }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return new Response(JSON.stringify({ ok: false }), { status: 400 });

  let body: { status?: string };
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false }), { status: 400 });
  }

  if (!body.status || !VALID_STATUSES.has(body.status)) {
    return new Response(JSON.stringify({ ok: false, error: "Statut invalide." }), { status: 400 });
  }

  appointmentsRepo.setStatus(id, body.status as "pending" | "confirmed" | "cancelled");
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
};

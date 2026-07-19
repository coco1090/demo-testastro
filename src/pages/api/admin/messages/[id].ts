/** PATCH/DELETE /api/admin/messages/:id — mark-as-read and delete actions from /admin/messages. */
import type { APIRoute } from "astro";
import { messagesRepo } from "../../../../lib/db";

export const prerender = false;

export const PATCH: APIRoute = async ({ params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return new Response(JSON.stringify({ ok: false }), { status: 400 });
  messagesRepo.markRead(id);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) return new Response(JSON.stringify({ ok: false }), { status: 400 });
  messagesRepo.delete(id);
  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
};

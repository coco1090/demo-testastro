/**
 * GET /api/appointments/availability?date=YYYY-MM-DD — read-only lookup used
 * by the booking calendar to gray out already-taken slots as soon as a date
 * is picked, before the visitor fills in their details.
 */
import type { APIRoute } from "astro";
import { appointmentsRepo } from "../../../lib/db";
import { BUSINESS_HOURS, isValidDateString } from "../../../lib/scheduling";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const date = url.searchParams.get("date") ?? "";
  if (!isValidDateString(date)) {
    return new Response(JSON.stringify({ ok: false, error: "Date invalide." }), { status: 400 });
  }

  const booked = appointmentsRepo.bookedSlots(date);
  const available = BUSINESS_HOURS.filter((slot) => !booked.includes(slot));

  return new Response(JSON.stringify({ ok: true, slots: BUSINESS_HOURS, available }), {
    headers: { "Content-Type": "application/json" },
  });
};

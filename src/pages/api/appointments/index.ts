/**
 * POST /api/appointments — creates a booking from the calendar picker on
 * src/pages/rendez-vous.astro. Re-validates everything the client already
 * checked (date/weekday/slot rules from lib/scheduling.ts) since the client
 * is never trusted, then re-checks slot availability right before insert to
 * close the race window against a second booking for the same slot.
 */
import type { APIRoute } from "astro";
import { appointmentsRepo } from "../../../lib/db";
import { isValidDateString, isWeekday, isFutureDate, isValidSlot } from "../../../lib/scheduling";

export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LEN = { name: 100, subject: 150 };
const RATE_LIMIT = { windowMs: 10 * 60 * 1000, maxRequests: 5 };
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT.maxRequests;
}

function json(data: unknown, status: number) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

export const POST: APIRoute = async ({ request, clientAddress, url }) => {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== url.host) {
    return json({ ok: false, error: "Origine non autorisée." }, 403);
  }

  const ip = clientAddress ?? "unknown";
  if (isRateLimited(ip)) {
    return json({ ok: false, error: "Trop de requêtes, réessayez plus tard." }, 429);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const subject = String(body.subject ?? "").trim();
  const date = String(body.date ?? "").trim();
  const time = String(body.time ?? "").trim();
  const honeypot = String(body.website ?? "").trim();

  if (honeypot) return json({ ok: true }, 200);

  if (!name || name.length > MAX_LEN.name) return json({ ok: false, error: "Nom invalide." }, 400);
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) return json({ ok: false, error: "Email invalide." }, 400);
  if (subject.length > MAX_LEN.subject) return json({ ok: false, error: "Objet trop long." }, 400);
  if (!isValidDateString(date)) return json({ ok: false, error: "Date invalide." }, 400);
  if (!isFutureDate(date)) return json({ ok: false, error: "Cette date est passée." }, 400);
  if (!isWeekday(date)) return json({ ok: false, error: "Le cabinet est fermé ce jour-là." }, 400);
  if (!isValidSlot(time)) return json({ ok: false, error: "Créneau invalide." }, 400);

  const booked = appointmentsRepo.bookedSlots(date);
  if (booked.includes(time)) {
    return json({ ok: false, error: "Ce créneau vient d'être réservé, choisissez-en un autre." }, 409);
  }

  const id = appointmentsRepo.create({ name, email, subject, date, time });
  return json({ ok: true, id }, 200);
};

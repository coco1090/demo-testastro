/**
 * Business rules for the appointment booking system, shared by the public
 * booking page (src/pages/rendez-vous.astro) and the booking API
 * (src/pages/api/appointments/*): fixed weekday office hours, no weekends,
 * no past dates. Kept framework-agnostic (plain functions, no DB access) so
 * it's trivial to unit test in isolation.
 */
export const BUSINESS_HOURS = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00"];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Strict "YYYY-MM-DD" check, rejecting things like "2026-02-30" that `Date` would silently roll over. */
export function isValidDateString(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export function isWeekday(date: string): boolean {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day >= 1 && day <= 5;
}

export function isFutureDate(date: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return date >= today;
}

export function isValidSlot(time: string): boolean {
  return BUSINESS_HOURS.includes(time);
}

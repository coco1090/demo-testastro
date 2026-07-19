/**
 * Single-admin authentication for the /admin dashboard.
 *
 * There is deliberately no user table or password hashing: the whole app has
 * exactly one admin account, whose password lives in the ADMIN_PASSWORD env
 * var (never in the database). A successful login just creates a random
 * session token in the `sessions` table and hands it back as a cookie; see
 * src/middleware.ts for where that cookie is checked on every /admin request.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { sessionsRepo } from "./db";

export const SESSION_COOKIE_NAME = "admin_session";
const SESSION_TTL_HOURS = 12;
export const SESSION_TTL_SECONDS = SESSION_TTL_HOURS * 3600;

/**
 * Constant-time comparison against ADMIN_PASSWORD so a wrong guess can't be
 * timed to leak how many leading characters matched. Returns false (rather
 * than throwing) when ADMIN_PASSWORD isn't set, which disables login entirely.
 */
export function checkPassword(input: string): boolean {
  const expected = import.meta.env.ADMIN_PASSWORD;
  if (!expected || !input) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Creates a new session row and returns the token to store in a cookie. */
export function createSession(): string {
  const token = randomBytes(32).toString("hex");
  sessionsRepo.create(token, SESSION_TTL_HOURS);
  return token;
}

export function isValidSession(token: string | undefined): boolean {
  if (!token) return false;
  return sessionsRepo.isValid(token);
}

export function destroySession(token: string | undefined) {
  if (token) sessionsRepo.destroy(token);
}

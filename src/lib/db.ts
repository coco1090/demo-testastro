/**
 * SQLite data layer for the whole site (contact messages, appointments,
 * editable site content, admin sessions and shop orders).
 *
 * A single `better-sqlite3` connection is opened once per process and reused
 * everywhere (synchronous driver, no connection pool needed for this scale).
 * The schema is created idempotently on boot via `CREATE TABLE IF NOT EXISTS`,
 * so there is no separate migration step to run.
 */
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

// Resolved from the process's working directory, not from this file's build
// location: a path derived from `import.meta.url` points somewhere different
// in `astro dev` (runs from src/) vs the production build (nested under
// dist/server/...), which silently split data across multiple db files and
// meant a `rm -rf dist` before a rebuild could wipe production data entirely.
const dataDir = path.resolve(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "cabinet.db"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Key/locale/value store backing the mini-CMS (see lib/content.ts and
  -- lib/content-fields.ts): one row per editable field, per language.
  CREATE TABLE IF NOT EXISTS site_content (
    key TEXT NOT NULL,
    locale TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (key, locale)
  );

  -- Admin login sessions. A random token is stored here (see lib/auth.ts)
  -- and mirrored to the browser as an HttpOnly cookie; expired rows are
  -- simply ignored by sessionsRepo.isValid rather than swept proactively.
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );

  -- Shop orders created from the cart/checkout flow. items_json is a
  -- serialized snapshot of what was purchased (name + unit price at the time
  -- of purchase), so later catalog price changes never rewrite history.
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stripe_session_id TEXT UNIQUE,
    customer_email TEXT,
    customer_name TEXT,
    items_json TEXT NOT NULL,
    amount_total INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'eur',
    status TEXT NOT NULL DEFAULT 'pending',
    simulated INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export interface Message {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: "new" | "read";
  created_at: string;
}

export interface Appointment {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  date: string;
  time: string;
  status: "pending" | "confirmed" | "cancelled";
  created_at: string;
}

/** Contact form submissions (src/pages/api/contact.ts), reviewed in /admin/messages. */
export const messagesRepo = {
  create: (data: { name: string; email: string; subject: string; message: string }): number => {
    const stmt = db.prepare(
      "INSERT INTO messages (name, email, subject, message) VALUES (@name, @email, @subject, @message)",
    );
    return Number(stmt.run(data).lastInsertRowid);
  },
  all: (): Message[] => db.prepare("SELECT * FROM messages ORDER BY created_at DESC").all() as Message[],
  markRead: (id: number) => db.prepare("UPDATE messages SET status = 'read' WHERE id = ?").run(id),
  delete: (id: number) => db.prepare("DELETE FROM messages WHERE id = ?").run(id),
  countNew: (): number =>
    (db.prepare("SELECT COUNT(*) as c FROM messages WHERE status = 'new'").get() as { c: number }).c,
};

/** Booking-page appointments (src/pages/rendez-vous.astro), managed from /admin/appointments. */
export const appointmentsRepo = {
  create: (data: { name: string; email: string; subject: string; date: string; time: string }): number => {
    const stmt = db.prepare(
      "INSERT INTO appointments (name, email, subject, date, time) VALUES (@name, @email, @subject, @date, @time)",
    );
    return Number(stmt.run(data).lastInsertRowid);
  },
  all: (): Appointment[] => db.prepare("SELECT * FROM appointments ORDER BY date, time").all() as Appointment[],
  /** Appointments for a given "YYYY-MM" month, used by the admin calendar view. */
  forMonth: (yearMonth: string): Appointment[] =>
    db
      .prepare("SELECT * FROM appointments WHERE date LIKE ? AND status != 'cancelled' ORDER BY date, time")
      .all(`${yearMonth}%`) as Appointment[],
  /** Time slots already taken on a given day, used to gray out unavailable slots on the booking page. */
  bookedSlots: (date: string): string[] =>
    (
      db
        .prepare("SELECT time FROM appointments WHERE date = ? AND status != 'cancelled'")
        .all(date) as { time: string }[]
    ).map((r) => r.time),
  setStatus: (id: number, status: Appointment["status"]) =>
    db.prepare("UPDATE appointments SET status = ? WHERE id = ?").run(status, id),
  upcomingCount: (): number =>
    (
      db
        .prepare("SELECT COUNT(*) as c FROM appointments WHERE date >= date('now') AND status != 'cancelled'")
        .get() as { c: number }
    ).c,
};

/**
 * Mini-CMS storage: editable copy for the public site (hero title, about
 * paragraphs, contact details...), keyed by field name and language. See
 * lib/content-fields.ts for the list of editable fields and their defaults,
 * and lib/content.ts for the helper that merges DB overrides with defaults.
 */
export const contentRepo = {
  get: (key: string, locale: string): string | null => {
    const row = db.prepare("SELECT value FROM site_content WHERE key = ? AND locale = ?").get(key, locale) as
      | { value: string }
      | undefined;
    return row?.value ?? null;
  },
  getAllForLocale: (locale: string): Record<string, string> => {
    const rows = db.prepare("SELECT key, value FROM site_content WHERE locale = ?").all(locale) as {
      key: string;
      value: string;
    }[];
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  },
  set: (key: string, locale: string, value: string) => {
    db.prepare(
      "INSERT INTO site_content (key, locale, value) VALUES (?, ?, ?) ON CONFLICT(key, locale) DO UPDATE SET value = excluded.value",
    ).run(key, locale, value);
  },
};

/** A single purchased line, snapshotted at order time (see src/lib/products.ts for the live catalog). */
export interface OrderItem {
  id: string;
  name: string;
  priceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  stripe_session_id: string | null;
  customer_email: string | null;
  customer_name: string | null;
  items_json: string;
  amount_total: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  simulated: number;
  created_at: string;
}

/**
 * Shop orders created by src/pages/api/checkout.ts and updated to "paid" by
 * the Stripe webhook (src/pages/api/stripe/webhook.ts) or, in simulation
 * mode (no Stripe key configured), marked "paid" immediately at creation.
 */
export const ordersRepo = {
  create: (data: {
    stripeSessionId: string | null;
    customerEmail: string | null;
    customerName: string | null;
    items: OrderItem[];
    amountTotal: number;
    currency: string;
    status: Order["status"];
    simulated: boolean;
  }): number => {
    const stmt = db.prepare(
      `INSERT INTO orders (stripe_session_id, customer_email, customer_name, items_json, amount_total, currency, status, simulated)
       VALUES (@stripeSessionId, @customerEmail, @customerName, @itemsJson, @amountTotal, @currency, @status, @simulated)`,
    );
    return Number(
      stmt.run({
        stripeSessionId: data.stripeSessionId,
        customerEmail: data.customerEmail,
        customerName: data.customerName,
        itemsJson: JSON.stringify(data.items),
        amountTotal: data.amountTotal,
        currency: data.currency,
        status: data.status,
        simulated: data.simulated ? 1 : 0,
      }).lastInsertRowid,
    );
  },
  all: (): Order[] => db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all() as Order[],
  getById: (id: number): Order | undefined =>
    db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as Order | undefined,
  getByStripeSessionId: (sessionId: string): Order | undefined =>
    db.prepare("SELECT * FROM orders WHERE stripe_session_id = ?").get(sessionId) as Order | undefined,
  setStatus: (id: number, status: Order["status"]) =>
    db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id),
  setStatusByStripeSessionId: (sessionId: string, status: Order["status"]) =>
    db.prepare("UPDATE orders SET status = ? WHERE stripe_session_id = ?").run(status, sessionId),
};

/** Opaque-token admin sessions; see src/lib/auth.ts for creation/validation logic. */
export const sessionsRepo = {
  create: (token: string, ttlHours: number) => {
    db.prepare("INSERT INTO sessions (token, expires_at) VALUES (?, datetime('now', '+' || ? || ' hours'))").run(
      token,
      ttlHours,
    );
  },
  isValid: (token: string): boolean => {
    const row = db.prepare("SELECT 1 FROM sessions WHERE token = ? AND expires_at > datetime('now')").get(token);
    return Boolean(row);
  },
  destroy: (token: string) => db.prepare("DELETE FROM sessions WHERE token = ?").run(token),
  pruneExpired: () => db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run(),
};

export default db;

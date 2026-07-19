/**
 * POST /api/contact — the site-wide contact form handler
 * (src/pages/contact.astro and src/pages/en/contact.astro both post here).
 * Validates + rate-limits + saves to the `messages` table (visible in
 * /admin/messages), then tries to email it via Resend if RESEND_API_KEY is
 * set, or logs it and reports success in "simulated" mode otherwise.
 */
import type { APIRoute } from "astro";
import { messagesRepo } from "../../lib/db";

// Cette route doit être rendue à la demande (pas de pré-rendu statique).
export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LEN = { name: 100, subject: 150, message: 5000 };
const RATE_LIMIT = { windowMs: 10 * 60 * 1000, maxRequests: 5 };

// Limiteur de débit en mémoire : suffisant pour une seule instance de démo.
// En production multi-instance, remplacer par un store partagé (Redis, KV...).
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT.maxRequests;
}

function json(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const POST: APIRoute = async ({ request, clientAddress, url }) => {
  // Protection CSRF basique : refuse les requêtes cross-origin.
  // Comparaison à l'hôte réel de la requête (pas à `site`, qui ne reflète pas
  // forcément l'hôte servi en dev, en préproduction ou derrière un proxy).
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
  const message = String(body.message ?? "").trim();
  // Champ piège anti-spam : les bots le remplissent, les humains ne le voient jamais (CSS).
  const honeypot = String(body.website ?? "").trim();

  if (honeypot) {
    // On répond succès pour ne pas indiquer au bot qu'il a été détecté.
    return json({ ok: true }, 200);
  }

  if (!name || name.length > MAX_LEN.name) {
    return json({ ok: false, error: "Nom invalide." }, 400);
  }
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Email invalide." }, 400);
  }
  if (subject.length > MAX_LEN.subject) {
    return json({ ok: false, error: "Objet trop long." }, 400);
  }
  if (!message || message.length > MAX_LEN.message) {
    return json({ ok: false, error: "Message invalide." }, 400);
  }

  messagesRepo.create({ name, email, subject, message });

  const apiKey = import.meta.env.RESEND_API_KEY;
  const contactInbox = import.meta.env.CONTACT_INBOX_EMAIL || "contact@cabinet-dupont.example.com";

  if (!apiKey) {
    // Mode simulation : aucune clé API configurée. On journalise et on répond succès
    // pour que le formulaire reste testable de bout en bout avant le branchement réel.
    console.warn(
      "[contact] RESEND_API_KEY absent — email simulé, non envoyé.",
      { name, email, subject, messageLength: message.length },
    );
    return json({ ok: true, simulated: true }, 200);
  }

  try {
    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Cabinet Dupont <contact@cabinet-dupont.example.com>",
        to: [contactInbox],
        reply_to: email,
        subject: subject ? `[Contact site] ${subject}` : "[Contact site] Nouveau message",
        text: `Nom: ${name}\nEmail: ${email}\n\n${message}`,
      }),
    });

    if (!emailRes.ok) {
      console.error("[contact] Échec envoi email", await emailRes.text());
      return json({ ok: false, error: "Échec de l'envoi, réessayez plus tard." }, 502);
    }

    return json({ ok: true }, 200);
  } catch (err) {
    console.error("[contact] Erreur envoi email", err);
    return json({ ok: false, error: "Erreur serveur, réessayez plus tard." }, 500);
  }
};

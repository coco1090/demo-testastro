/**
 * POST /api/checkout — turns a client-side cart (src/scripts/cart.ts,
 * posted from src/pages/panier.astro) into either a real Stripe Checkout
 * Session or, in simulation mode, an immediately-"paid" order.
 *
 * Security note: the request body only ever supplies product ids and
 * quantities. Every price is re-read from the server catalog
 * (src/lib/products.ts) below — a tampered/forged price in the request is
 * simply never looked at, so it can't affect the amount charged or stored.
 */
import type { APIRoute } from "astro";
import { getProduct } from "../../lib/products";
import { ordersRepo, type OrderItem } from "../../lib/db";
import { getStripe, isStripeConfigured } from "../../lib/stripe";

export const prerender = false;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT = { windowMs: 10 * 60 * 1000, maxRequests: 10 };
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

  let body: { items?: { id?: string; quantity?: number }[]; email?: string; name?: string; locale?: string };
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Requête invalide." }, 400);
  }

  const locale = body.locale === "en" ? "en" : "fr";
  const prefix = locale === "en" ? "/en" : "";

  const email = String(body.email ?? "").trim();
  const name = String(body.name ?? "").trim();
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "Email invalide." }, 400);
  }
  if (!name || name.length > 100) {
    return json({ ok: false, error: "Nom invalide." }, 400);
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return json({ ok: false, error: "Panier vide." }, 400);
  }
  if (body.items.length > 20) {
    return json({ ok: false, error: "Trop d'articles dans le panier." }, 400);
  }

  // Le panier envoyé par le client ne fournit que des identifiants et des quantités.
  // Chaque prix est relu ici depuis notre catalogue serveur : un client ne peut
  // jamais définir lui-même le montant facturé.
  const orderItems: OrderItem[] = [];
  for (const raw of body.items) {
    const product = getProduct(String(raw?.id ?? ""));
    const quantity = Number(raw?.quantity);
    if (!product) return json({ ok: false, error: "Article inconnu dans le panier." }, 400);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return json({ ok: false, error: "Quantité invalide." }, 400);
    }
    orderItems.push({ id: product.id, name: product.name[locale], priceCents: product.priceCents, quantity });
  }

  const amountTotal = orderItems.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const stripe = getStripe();

  if (!stripe || !isStripeConfigured()) {
    // Mode simulation : aucune clé Stripe configurée. La commande est enregistrée
    // comme payée directement, pour que le parcours complet reste testable de bout
    // en bout avant le branchement réel.
    const orderId = ordersRepo.create({
      stripeSessionId: null,
      customerEmail: email,
      customerName: name,
      items: orderItems,
      amountTotal,
      currency: "eur",
      status: "paid",
      simulated: true,
    });
    return json({ ok: true, url: `${prefix}/commande/succes?order_id=${orderId}&simulated=1` }, 200);
  }

  try {
    // Real Stripe path: the order row is created with status "pending" and
    // only flipped to "paid" once we hear back — either from the webhook
    // (src/pages/api/stripe/webhook.ts) or, as a fallback, when the success
    // page re-checks the session directly (src/pages/commande/succes.astro).
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email,
      line_items: orderItems.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: "eur",
          unit_amount: item.priceCents,
          product_data: { name: item.name },
        },
      })),
      success_url: `${url.origin}${prefix}/commande/succes?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${url.origin}${prefix}/commande/annulee`,
    });

    ordersRepo.create({
      stripeSessionId: session.id,
      customerEmail: email,
      customerName: name,
      items: orderItems,
      amountTotal,
      currency: "eur",
      status: "pending",
      simulated: false,
    });

    return json({ ok: true, url: session.url }, 200);
  } catch (err) {
    console.error("[checkout] Erreur Stripe", err);
    return json({ ok: false, error: "Impossible de créer la session de paiement." }, 500);
  }
};

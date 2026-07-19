import type { APIRoute } from "astro";
import { ordersRepo } from "../../../lib/db";
import { getStripe } from "../../../lib/stripe";

export const prerender = false;

// Endpoint appelé par Stripe lui-même (pas par le navigateur) : la confirmation
// de paiement fiable passe par ce webhook signé, jamais par la simple redirection
// de succès (l'utilisateur pourrait fermer l'onglet avant d'y arriver).
//
// Local testing: `stripe listen --forward-to localhost:4321/api/stripe/webhook`
// prints the whsec_... value to put in STRIPE_WEBHOOK_SECRET.
export const POST: APIRoute = async ({ request }) => {
  const stripe = getStripe();
  const webhookSecret = import.meta.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    return new Response("Stripe not configured", { status: 501 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Missing signature", { status: 400 });
  }

  // Must be the exact raw bytes Stripe signed — reading via `.json()` first
  // would re-serialize the body and break signature verification below.
  const payload = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (err) {
    console.error("[stripe webhook] Signature invalide", err);
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as { id: string };
    ordersRepo.setStatusByStripeSessionId(session.id, "paid");
  } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    const session = event.data.object as { id: string };
    ordersRepo.setStatusByStripeSessionId(session.id, "failed");
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

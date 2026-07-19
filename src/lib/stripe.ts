/**
 * Lazily-initialized Stripe client. Kept in its own module (rather than
 * instantiated inline in every API route) so `getStripe()` and
 * `isStripeConfigured()` share one cached client and one definition of what
 * "configured" means — see src/pages/api/checkout.ts and
 * src/pages/api/stripe/webhook.ts for the two places that read it.
 */
import Stripe from "stripe";

let client: Stripe | null | undefined;

/** Returns null when no Stripe key is configured, so callers can fall back to simulation mode. */
export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = import.meta.env.STRIPE_SECRET_KEY;
  client = key ? new Stripe(key) : null;
  return client;
}

export function isStripeConfigured(): boolean {
  return Boolean(import.meta.env.STRIPE_SECRET_KEY);
}

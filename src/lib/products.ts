/**
 * The shop catalog (src/pages/tarifs.astro, src/pages/panier.astro,
 * src/pages/api/checkout.ts). Fictional services for this demo, priced in
 * whole cents to avoid floating-point rounding on money.
 */
export interface Product {
  id: string;
  name: { fr: string; en: string };
  description: { fr: string; en: string };
  priceCents: number;
  currency: "eur";
}

// Prix faisant autorité, uniquement côté serveur : le panier envoyé par le
// client ne transporte que des identifiants de produit, jamais de prix.
// Toute création de session de paiement doit relire ces valeurs ici.
export const PRODUCTS: Product[] = [
  {
    id: "consultation-initiale",
    name: { fr: "Consultation initiale", en: "Initial consultation" },
    description: { fr: "Un rendez-vous d'1h pour faire le point sur votre situation.", en: "A 1-hour session to review your situation." },
    priceCents: 15000,
    currency: "eur",
  },
  {
    id: "conformite-rgpd",
    name: { fr: "Forfait Conformité RGPD", en: "GDPR Compliance Package" },
    description: { fr: "Audit complet, registre des traitements et 3 mois d'accompagnement.", en: "Full audit, processing records and 3 months of support." },
    priceCents: 120000,
    currency: "eur",
  },
  {
    id: "cgu-cgv",
    name: { fr: "Rédaction CGU/CGV", en: "Terms of Service drafting" },
    description: { fr: "Conditions générales rédigées et adaptées à votre activité.", en: "Terms and conditions drafted for your business." },
    priceCents: 49000,
    currency: "eur",
  },
  {
    id: "mentions-legales",
    name: { fr: "Pack mentions légales", en: "Legal notice pack" },
    description: { fr: "Mentions légales et politique de confidentialité conformes.", en: "Compliant legal notice and privacy policy." },
    priceCents: 19000,
    currency: "eur",
  },
  {
    id: "audit-propriete",
    name: { fr: "Audit propriété intellectuelle", en: "IP audit" },
    description: { fr: "État des lieux de vos marques, créations et actifs numériques.", en: "Review of your trademarks, creations and digital assets." },
    priceCents: 69000,
    currency: "eur",
  },
];

/** Server-side lookup by id — the only trusted source of truth for a product's price. */
export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

/** Formats a cent amount as a localized EUR string, e.g. `formatPrice(15000)` -> "150,00 €". */
export function formatPrice(cents: number, locale: "fr" | "en" = "fr"): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
}

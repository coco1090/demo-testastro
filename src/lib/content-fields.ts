/**
 * Registry of every text field the admin "Contenu du site" page can edit.
 * Adding a new editable field means adding one entry here (with its FR/EN
 * defaults) and reading it via `getContent(locale)[key]` on the page that
 * displays it — the admin form (src/pages/admin/content.astro) and the save
 * endpoint (src/pages/api/admin/content.ts) both iterate this same list, so
 * nothing else needs to change.
 */
export interface ContentField {
  key: string;
  label: string;
  type: "text" | "textarea";
  defaults: { fr: string; en: string };
}

export const CONTENT_FIELDS: ContentField[] = [
  {
    key: "hero_title",
    label: "Titre du hero (accueil)",
    type: "text",
    defaults: {
      fr: "Sécurisez votre activité numérique, en toute confiance.",
      en: "Secure your digital business, with total confidence.",
    },
  },
  {
    key: "hero_subtitle",
    label: "Sous-titre du hero (accueil)",
    type: "textarea",
    defaults: {
      fr: "Un accompagnement juridique clair pour les entreprises et créateurs : conformité RGPD, contrats et protection de vos actifs numériques.",
      en: "Clear legal guidance for businesses and creators: GDPR compliance, contracts, and protection of your digital assets.",
    },
  },
  {
    key: "about_intro_1",
    label: "À propos — premier paragraphe",
    type: "textarea",
    defaults: {
      fr: "Le Cabinet Dupont accompagne depuis plus de dix ans les entreprises et créateurs confrontés aux enjeux juridiques du numérique : protection des données, contrats, propriété intellectuelle et cybersécurité.",
      en: "For over ten years, Cabinet Dupont has supported businesses and creators facing the legal challenges of the digital world: data protection, contracts, intellectual property and cybersecurity.",
    },
  },
  {
    key: "about_intro_2",
    label: "À propos — second paragraphe",
    type: "textarea",
    defaults: {
      fr: "Notre conviction : le meilleur litige est celui qu'on évite. Nous intervenons en amont pour sécuriser vos pratiques avant qu'elles ne posent problème.",
      en: "Our belief: the best dispute is the one you avoid. We step in early to secure your practices before they become a problem.",
    },
  },
  {
    key: "contact_email",
    label: "Email de contact",
    type: "text",
    defaults: { fr: "contact@cabinet-dupont.example.com", en: "contact@cabinet-dupont.example.com" },
  },
  {
    key: "contact_phone",
    label: "Téléphone de contact",
    type: "text",
    defaults: { fr: "01 23 45 67 89", en: "+33 1 23 45 67 89" },
  },
  {
    key: "contact_address",
    label: "Adresse",
    type: "text",
    defaults: { fr: "12 rue de la Paix, 75002 Paris", en: "12 rue de la Paix, 75002 Paris, France" },
  },
];

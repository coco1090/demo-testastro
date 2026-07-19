export type Locale = "fr" | "en";

const dictionaries = {
  fr: {
    skipToContent: "Aller au contenu",
    openMenu: "Ouvrir le menu",
    toggleDarkMode: "Basculer le mode sombre",
    otherLocaleLabel: "English",
    cartLabel: "Voir le panier",
    nav: {
      domaines: "Domaines",
      aPropos: "À propos",
      tarifs: "Tarifs",
      contact: "Contact",
    },
    ctaBooking: "Rendez-vous",
    footer: {
      tagline: "Avocat en droit du numérique, RGPD et propriété intellectuelle.",
      navTitle: "Navigation",
      accueil: "Accueil",
      domaines: "Domaines d'intervention",
      aPropos: "À propos",
      tarifs: "Tarifs",
      contact: "Contact",
      legalTitle: "Informations légales",
      mentions: "Mentions légales",
      confidentialite: "Politique de confidentialité",
      contactTitle: "Contact",
      copyright: "Site démo, données fictives.",
    },
  },
  en: {
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    toggleDarkMode: "Toggle dark mode",
    otherLocaleLabel: "Français",
    cartLabel: "View cart",
    nav: {
      domaines: "Practice areas",
      aPropos: "About",
      tarifs: "Pricing",
      contact: "Contact",
    },
    ctaBooking: "Book a consultation",
    footer: {
      tagline: "Attorney specialized in digital law, GDPR and intellectual property.",
      navTitle: "Navigation",
      accueil: "Home",
      domaines: "Practice areas",
      aPropos: "About",
      tarifs: "Pricing",
      contact: "Contact",
      legalTitle: "Legal",
      mentions: "Legal notice",
      confidentialite: "Privacy policy",
      contactTitle: "Contact",
      copyright: "Demo site, fictitious data.",
    },
  },
} as const;

export function t(locale: Locale) {
  return dictionaries[locale];
}

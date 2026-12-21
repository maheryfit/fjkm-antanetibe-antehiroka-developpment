/** Adresses de Google Analytics 4 : ouvertes dans la politique de contenu seulement quand une mesure est configurée. */
export const GTAG_SCRIPT_URL = 'https://www.googletagmanager.com/gtag/js';

/** Chargeur d'un conteneur Google Tag Manager (`?id=GTM-…`). */
export const GTM_SCRIPT_URL = 'https://www.googletagmanager.com/gtm.js';

/** Cookies posés par GA4 (`_ga`, `_ga_<ID>`, `_gid`, `_gat…`) : ceux que le retrait de l'accord efface. */
export const MEASUREMENT_COOKIE_PATTERN = /^(_ga|_gid|_gat)(_|$)/;

export const GOOGLE_TAG_ORIGINS = {
  script: ['https://*.googletagmanager.com'],
  connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com'],
  image: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
} as const;

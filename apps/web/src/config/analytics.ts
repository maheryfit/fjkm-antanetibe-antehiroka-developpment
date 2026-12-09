/** Adresses de Google Analytics 4 : ouvertes dans la politique de contenu seulement quand une mesure est configurée. */
export const GTAG_SCRIPT_URL = 'https://www.googletagmanager.com/gtag/js';

export const GOOGLE_TAG_ORIGINS = {
  script: ['https://*.googletagmanager.com'],
  connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com'],
  image: ['https://*.google-analytics.com', 'https://*.googletagmanager.com'],
} as const;

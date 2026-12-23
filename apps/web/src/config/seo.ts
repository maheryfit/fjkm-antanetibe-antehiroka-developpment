/** Vocabulaire des données structurées. */
export const SCHEMA_CONTEXT = 'https://schema.org';
/** Longueur des descriptions tirées d'un texte (moteurs de recherche et aperçus de partage). */
export const DESCRIPTION_LENGTH = 160;
/** Image de partage (Open Graph, Twitter), dans `public/` : 1200×630, la taille des aperçus de lien. */
export const SHARE_IMAGE = { path: '/og.png', width: 1200, height: 630 } as const;
/** Logo carré pour les données structurées (Google demande au moins 112×112 px), dans `public/`. */
export const LOGO_PATH = '/logo.png';
/** L'Église FJKM, dont la paroisse dépend (données structurées `parentOrganization`). Identifiant Wikidata vérifié le 2026-12-23. */
export const PARENT_CHURCH = {
  name: "Fiangonan'i Jesosy Kristy eto Madagasikara",
  url: 'https://www.fjkm.mg',
  sameAs: 'https://www.wikidata.org/entity/Q5116920',
} as const;
/** La commune d'Antehiroka (données structurées `containedInPlace`). Identifiant Wikidata vérifié le 2026-12-23. */
export const AREA = { name: 'Antehiroka', sameAs: 'https://www.wikidata.org/entity/Q21538639' } as const;

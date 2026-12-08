const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG = 120;

/** Un segment d'adresse qui peut désigner une fiche ; tout le reste est introuvable sans interroger l'API. */
export const isSlug = (value: string): boolean => value.length <= MAX_SLUG && SLUG.test(value);

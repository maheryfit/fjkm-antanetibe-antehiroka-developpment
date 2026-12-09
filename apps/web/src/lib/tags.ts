import { CONTENT_TAGS, tagsFor } from '@fjkm/contracts';

/** Étiquettes de cache de la landing : celles du contenu viennent des contrats, comme côté API. */
export const LANDING_TAGS = { ...CONTENT_TAGS, languages: 'languages', site: 'site' } as const;

/** Une lecture est invalidée par l'étiquette générale ou par celle de sa langue. */
export const tagsOf = (tag: string, locale: string): string[] => tagsFor(tag, [locale]);

/** Forme acceptée par le webhook de revalidation (`persons`, `persons:fr`, `timeline:town-church`). */
export const TAG_PATTERN = /^[a-z]+(?:-[a-z]+)*(?::[a-z]+(?:-[a-z]+)*)*$/;

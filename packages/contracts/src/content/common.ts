import { z } from 'zod';
import type { MediaDto } from '../media.js';


export const CONTENT_STATUSES = ['draft', 'published'] as const;

/** Texte optionnel, effaçable en modification (`null`). */
export const optionalText = (max: number) => z.string().trim().max(max).nullish();
export const requiredText = (max: number) => z.string().trim().min(1).max(max);

/** Au moins un champ à modifier. */
export const atLeastOne = <T extends z.ZodType<object>>(schema: T) =>
  schema.refine((patch) => Object.keys(patch).length > 0, 'at least one field');

export const FACTS_MAX_ITEMS = 30;
export const FACTS_MAX_ITEM = 1000;
export const FACTS_MAX_TOTAL = 4000;
/** Liste de paragraphes : bornée en nombre, en taille et au total. */
export const factsSchema = z
  .array(z.string().trim().min(1).max(FACTS_MAX_ITEM))
  .max(FACTS_MAX_ITEMS)
  .refine((facts) => facts.reduce((total, fact) => total + fact.length, 0) <= FACTS_MAX_TOTAL, 'facts too long');

export const contentListQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
  sort: z.string().max(60).optional(),
  /** `true` : la corbeille (éléments supprimés, restaurables). */
  deleted: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

/** Années acceptées pour une personne, un pasteur, une période : le formulaire du back office en reprend les bornes. */
export const YEAR_MIN = 1500;
export const YEAR_MAX = 2100;
export const yearSchema = z.number().int().min(YEAR_MIN).max(YEAR_MAX);

export interface ContentMeta {
  id: string;
  status: (typeof CONTENT_STATUSES)[number];
  version: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string } | null;
  deletedAt: string | null;
}

export type PhotoDto = MediaDto;

/** Étiquettes de revalidation de la landing, une par ressource publique. */
export const CONTENT_TAGS = {
  persons: 'persons',
  pastors: 'pastors',
  musicians: 'musicians',
  departments: 'departments',
  jubilees: 'jubilees',
  places: 'places',
  timeline: (key: 'town-church' | 'building') => `timeline:${key}` as const,
} as const;

/** Une étiquette et ses variantes par langue (`persons`, `persons:fr`) : l'approbation d'une traduction ne rafraîchit que sa langue. */
export const tagsFor = (tag: string, locales: readonly string[] = []): string[] => [tag, ...locales.map((locale) => `${tag}:${locale}`)];


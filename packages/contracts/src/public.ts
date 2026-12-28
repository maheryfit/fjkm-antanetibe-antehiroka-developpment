import { z } from 'zod';
import { blockSchema } from './content/departments.js';

/** Langue publique : ce que le sélecteur de la landing a besoin de savoir. */
export interface PublicLanguage {
  code: string;
  nameNative: string;
  direction: 'ltr' | 'rtl';
  isSource: boolean;
  fallbackCode: string | null;
}

export interface PublicMeta {
  requestedLocale: string;
  locale: string;
  fallback: boolean;
  /** Langues dans lesquelles cette page existe vraiment : alimente `hreflang` et le sélecteur. */
  availableLocales: string[];
}

/** Une fiche publique porte sa propre langue : une liste peut mêler fiches traduites et fiches en repli. */
export type Localized<T> = T & { locale: string; fallback: boolean };

export interface SitemapEntry {
  /** Chemin de la page de la landing, sans segment de langue. */
  path: string;
  lastModified: string;
  languages: string[];
}

/** `lang` est lu comme `unknown` : une valeur répétée ou hostile est refusée par le résolveur, jamais renvoyée. */
export const publicQuerySchema = z.strictObject({ lang: z.unknown().optional() });

export { PUBLIC_PATHS } from './paths.js';

const verse = z.looseObject({ text: z.string(), ref: z.string() });
export const siteProfileSchema = z.looseObject({
  name: z.string(),
  place: z.string(),
  jubilee: z.string(),
  years: z.string(),
  verse,
  sendoff: verse,
});
export const siteNarrativeSchema = z.looseObject({
  stages: z.array(z.looseObject({ year: z.string(), label: z.string() })),
  village: z.looseObject({ intro: z.string(), move: z.string(), settle: z.string(), faith: z.string(), facts: z.array(z.looseObject({ big: z.string(), small: z.string() })) }),
  chantier: z.looseObject({ intro: z.string(), figures: z.array(z.looseObject({ big: z.string(), title: z.string(), text: z.string() })), bell: z.string() }),
  daughters: z.looseObject({
    lead: z.string().optional(),
    near: z.array(z.string()),
    built: z.array(z.looseObject({ name: z.string(), by: z.string(), alt: z.string().optional() })),
    together: z.array(z.string()),
    regions: z.array(z.string()),
  }),
  jubilee: z.looseObject({ message: z.looseObject({ text: z.string(), by: z.string(), role: z.string() }), thanks: z.string().optional() }),
});
/** Textes des groupes d'olona du livre, y compris les listes sans fiches (`kind: 'list'`). */
export const siteOlonaSchema = z.array(
  z.looseObject({ id: z.string(), title: z.string(), lead: z.string().optional(), kind: z.string().optional(), items: z.array(z.tuple([z.string(), z.string()])).optional() }),
);
/** Compléments des jobily (comité, message, verset, titres de la galerie), indexés par numéro. */
export const siteJubileesSchema = z.record(
  z.string(),
  z.looseObject({
    committee: z.array(z.string()).optional(),
    message: z.string().optional(),
    verse: verse.optional(),
    galleries: z.array(z.object({ h: z.string(), photos: z.number().int().min(0) })).optional(),
  }),
);
/** Passages du livre absents des prototypes (avant-propos, mot de l'auteur, orgue). */
export const siteBookSchema = z.looseObject({
  foreword: z.looseObject({ paragraphs: z.array(z.string()), verses: z.array(verse), by: z.string(), role: z.string() }),
  authorNote: z.looseObject({ paragraphs: z.array(z.string()), elders: z.array(z.string()), closing: z.array(z.string()), by: z.string(), role: z.string() }),
  organ: z.looseObject({ verse, paragraphs: z.array(z.string()) }),
});
export const publicSiteSchema = z.object({
  profile: siteProfileSchema,
  narrative: siteNarrativeSchema,
  olona: siteOlonaSchema.optional(),
  jubilees: siteJubileesSchema.optional(),
  book: siteBookSchema.optional(),
});
export type PublicSite = z.infer<typeof publicSiteSchema>;

// ---------------------------------------------------------------------------------------------
// Réponses de lecture : une seule définition pour l'API (types) et la landing (validation).
// ---------------------------------------------------------------------------------------------

export const publicMetaSchema = z.object({
  requestedLocale: z.string(),
  locale: z.string(),
  fallback: z.boolean(),
  availableLocales: z.array(z.string()),
});

const localized = { locale: z.string(), fallback: z.boolean() };
const nullableText = z.string().nullable();

export const publicPhotoSchema = z.object({
  url: z.string(),
  variants: z.array(z.object({ width: z.number(), url: z.string() })),
  width: z.number(),
  height: z.number(),
  alt: nullableText,
  caption: nullableText,
});

export const publicPersonSchema = z.object({
  slug: z.string(),
  name: z.string(),
  roleLabel: nullableText,
  yearsLabel: nullableText,
  note: nullableText,
  /** Première photo de la fiche, pour les listes (le détail donne toutes les photos). */
  photo: publicPhotoSchema.nullish(),
  ...localized,
});
export const publicPersonDetailSchema = publicPersonSchema.extend({
  groupSlug: z.string(),
  photos: z.array(publicPhotoSchema),
  /** Entrées de frise publiées qui parlent de cette personne. */
  entries: z.array(z.object({ timeline: z.enum(['town-church', 'building']), id: z.string(), label: z.string() })),
});
export const publicPersonGroupSchema = z.object({ slug: z.string(), title: z.string(), ...localized, persons: z.array(publicPersonSchema) });

export const publicPastorSchema = z.object({
  name: z.string(),
  yearsLabel: nullableText,
  startYear: z.number().nullable(),
  endYear: z.number().nullable(),
  isCurrent: z.boolean(),
  photos: z.array(publicPhotoSchema),
});

export const publicMusicianSchema = z.object({
  name: z.string(),
  yearsLabel: nullableText,
  startYear: z.number().nullable(),
  photos: z.array(publicPhotoSchema),
});

export const publicEntrySchema = z.object({
  id: z.string(),
  label: z.string(),
  sortYear: z.number().nullable(),
  categorySlug: nullableText,
  text: z.string(),
  facts: z.array(z.string()),
  persons: z.array(z.object({ slug: z.string(), name: z.string() })),
  ...localized,
});
const entryRef = z.object({ id: z.string(), label: z.string() }).nullable();
export const publicEntryDetailSchema = publicEntrySchema.extend({ photos: z.array(publicPhotoSchema), previous: entryRef, next: entryRef });
export const publicTimelineSchema = z.object({
  key: z.enum(['town-church', 'building']),
  title: z.string(),
  categoryLabel: z.string(),
  categories: z.array(z.object({ slug: z.string(), label: z.string() })),
  ...localized,
});
export const publicTimelineWithEntriesSchema = publicTimelineSchema.extend({ entries: z.array(publicEntrySchema) });

export const publicDepartmentSchema = z.object({
  slug: z.string(),
  code: z.string(),
  name: nullableText,
  title: z.string(),
  foundedYear: z.number().nullable(),
  foundedText: nullableText,
  info: nullableText,
  ...localized,
});
export const publicDepartmentDetailSchema = publicDepartmentSchema.extend({
  verses: z.array(z.object({ text: z.string(), ref: z.string().optional() })),
  blocks: z.array(z.looseObject(blockSchema.shape)),
  photos: z.array(publicPhotoSchema),
});

export const publicJubileeSchema = z.object({
  n: z.number(),
  title: z.string(),
  whenLabel: nullableText,
  leadText: nullableText,
  facts: z.array(z.string()),
  photos: z.array(publicPhotoSchema),
  ...localized,
});

export const publicPlaceSchema = z.object({
  name: z.string(),
  type: z.enum(['church', 'parking', 'meeting', 'other']),
  address: nullableText,
  lat: z.number(),
  lng: z.number(),
  hours: nullableText,
  notes: nullableText,
  isMain: z.boolean(),
  coordinatesConfirmed: z.boolean(),
  ...localized,
});

/** Enveloppe `{ data, meta }` d'une lecture publique, validée par la landing. */
export const publicResponse = <T extends z.ZodType>(data: T) => z.object({ data, meta: publicMetaSchema });

export type PublicPhoto = z.infer<typeof publicPhotoSchema>;
export type PublicPerson = z.infer<typeof publicPersonSchema>;
export type PublicPersonDetail = z.infer<typeof publicPersonDetailSchema>;
export type PublicPersonGroup = z.infer<typeof publicPersonGroupSchema>;
export type PublicPastor = z.infer<typeof publicPastorSchema>;
export type PublicMusician = z.infer<typeof publicMusicianSchema>;
export type PublicEntry = z.infer<typeof publicEntrySchema>;
export type PublicEntryDetail = z.infer<typeof publicEntryDetailSchema>;
export type PublicTimeline = z.infer<typeof publicTimelineSchema>;
export type PublicTimelineWithEntries = z.infer<typeof publicTimelineWithEntriesSchema>;
export type PublicDepartment = z.infer<typeof publicDepartmentSchema>;
export type PublicDepartmentDetail = z.infer<typeof publicDepartmentDetailSchema>;
export type PublicJubilee = z.infer<typeof publicJubileeSchema>;
export type PublicPlace = z.infer<typeof publicPlaceSchema>;

export const publicLanguageSchema = z.object({
  code: z.string(),
  nameNative: z.string(),
  direction: z.enum(['ltr', 'rtl']),
  isSource: z.boolean(),
  fallbackCode: z.string().nullable(),
});
export const sitemapEntrySchema = z.object({ path: z.string(), lastModified: z.string(), languages: z.array(z.string()) });

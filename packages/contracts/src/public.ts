import { z } from 'zod';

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

/** Chemins de la landing, sans segment de langue (une seule liste pour l'API, le sitemap et les pages). */
export const PUBLIC_PATHS = {
  home: '/',
  timelines: { 'town-church': '/fiainana', building: '/fiangonana' },
  persons: '/olona',
  pastors: '/mpitandrina',
  departments: '/sampana',
  jubilees: '/jobily',
  place: '/toerana',
} as const;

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
  village: z.looseObject({ intro: z.string(), move: z.string(), settle: z.string(), faith: z.string(), facts: z.array(z.looseObject({ big: z.string(), small: z.string() })) }),
  chantier: z.looseObject({ intro: z.string(), figures: z.array(z.looseObject({ big: z.string(), title: z.string(), text: z.string() })), bell: z.string() }),
  daughters: z.looseObject({
    near: z.array(z.string()),
    built: z.array(z.looseObject({ name: z.string(), by: z.string(), alt: z.string().optional() })),
    together: z.array(z.string()),
    regions: z.array(z.string()),
  }),
  jubilee: z.looseObject({ message: z.looseObject({ text: z.string(), by: z.string(), role: z.string() }), thanks: z.string().optional() }),
});
export const publicSiteSchema = z.object({ profile: siteProfileSchema, narrative: siteNarrativeSchema });
export type PublicSite = z.infer<typeof publicSiteSchema>;

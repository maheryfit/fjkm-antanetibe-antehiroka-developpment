import type { Metadata } from 'next';
import { webEnv } from '../config/env';
import { DESCRIPTION_LENGTH } from '../config/seo';
import { paragraphs } from './text';

export const pageUrl = (locale: string, path: string): string => `${webEnv().siteUrl.replace(/[/]+$/, '')}/${locale}${path === '/' ? '' : path}`;

/** `hreflang` : une adresse par langue où la page existe, plus `x-default` vers la langue source. */
export function alternates(path: string, available: readonly string[], source: string): Record<string, string> {
  return { ...Object.fromEntries(available.map((code) => [code, pageUrl(code, path)])), 'x-default': pageUrl(source, path) };
}

const openGraphLocale = (code: string): string => {
  const { language, region } = new Intl.Locale(code).maximize();
  return region ? `${language}_${region}` : language;
};

export interface PageSeo {
  title: string;
  description: string;
  locale: string;
  /** Chemin sans segment de langue. */
  path: string;
  available: readonly string[];
  source: string;
  /** La page montre une autre langue que celle demandée : non indexée, canonique vers la source. */
  fallback: boolean;
}

export function metadataFor({ title, description, locale, path, available, source, fallback }: PageSeo): Metadata {
  const canonical = pageUrl(fallback ? source : locale, path);
  return {
    title,
    description,
    alternates: { canonical, languages: alternates(path, available, source) },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      locale: openGraphLocale(locale),
      alternateLocale: available.filter((code) => code !== locale).map(openGraphLocale),
    },
    ...(fallback && { robots: { index: false, follow: true } }),
  };
}

/** Premier paragraphe, coupé entre deux mots. */
export function excerpt(text: string): string {
  const first = paragraphs(text)[0] ?? '';
  if (first.length <= DESCRIPTION_LENGTH) return first;
  const cut = first.slice(0, DESCRIPTION_LENGTH + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`;
}

const BACKSLASH = String.fromCharCode(92);
const UNSAFE = new RegExp(`[<>&${String.fromCharCode(0x2028)}${String.fromCharCode(0x2029)}]`, 'g');

/** JSON d'un `<script type="application/ld+json">` : rien dans les données ne peut fermer le script. */
export const jsonLdText = (data: unknown): string =>
  JSON.stringify(data).replace(UNSAFE, (char) => `${BACKSLASH}u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

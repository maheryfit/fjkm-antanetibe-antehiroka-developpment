import type { Metadata } from 'next';
import { webEnv } from '../config/env';
import { DESCRIPTION_LENGTH, SCHEMA_CONTEXT, SHARE_IMAGE } from '../config/seo';
import { paragraphs } from './text';

/** Adresse absolue d'un fichier de `public/` (les aperçus de lien et les moteurs refusent les adresses relatives). */
export const assetUrl = (path: string): string => `${webEnv().siteUrl.replace(/[/]+$/, '')}${path}`;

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
  /** Nom du site, repris par les aperçus de partage (`og:site_name`). */
  siteName?: string;
}

export function metadataFor({ title, description, locale, path, available, source, fallback, siteName }: PageSeo): Metadata {
  const canonical = pageUrl(fallback ? source : locale, path);
  const image = { url: assetUrl(SHARE_IMAGE.path), width: SHARE_IMAGE.width, height: SHARE_IMAGE.height, alt: siteName ?? title };
  return {
    title,
    description,
    // Une page en repli (contenu de la langue source) est en noindex avec sa canonique vers la source : lui donner des hreflang
    // ferait pointer la canonique vers « une autre langue » de la même liste, ce que les moteurs lisent comme une erreur.
    alternates: fallback ? { canonical } : { canonical, languages: alternates(path, available, source) },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      ...(siteName && { siteName }),
      images: [image],
      locale: openGraphLocale(locale),
      alternateLocale: available.filter((code) => code !== locale).map(openGraphLocale),
    },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
    ...(fallback && { robots: { index: false, follow: true } }),
  };
}

export interface Crumb {
  name: string;
  /** Chemin sans segment de langue. */
  path: string;
}

/** Fil d'Ariane pour les moteurs de recherche : une adresse absolue par niveau, dans la langue de la page. */
export const breadcrumbLd = (locale: string, crumbs: readonly Crumb[]) => ({
  '@context': SCHEMA_CONTEXT,
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map(({ name, path }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: pageUrl(locale, path) })),
});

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

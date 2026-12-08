import type { PublicMeta } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { siteLocales } from './locales';
import { metadataFor } from './seo';

/** Métadonnées d'une page de contenu, à partir de la `meta` de l'API (langue servie, langues disponibles). */
export async function pageMetadata(
  locale: string,
  path: string,
  title: string,
  meta: Pick<PublicMeta, 'availableLocales' | 'fallback'>,
  description?: string,
): Promise<Metadata> {
  const { source, languages } = await siteLocales();
  const t = await getTranslations({ locale, namespace: 'landing.seo' });
  const known = new Set(languages.map((language) => language.code));
  return metadataFor({
    title,
    description: description || t('description'),
    locale,
    path,
    available: meta.availableLocales.filter((code) => known.has(code)),
    source,
    fallback: meta.fallback,
  });
}

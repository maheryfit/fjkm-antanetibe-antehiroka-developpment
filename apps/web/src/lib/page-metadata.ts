import { PUBLIC_PATHS, type PublicMeta } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { siteLocales } from './locales';
import { metadataFor } from './seo';

/** Clé de `landing.seo.pages` de chaque page de section : une description propre à chacune, jamais la même pour tout le site. */
const SECTION_KEYS: Record<string, 'home' | 'pastors' | 'people' | 'departments' | 'jubilees' | 'places' | 'fiainana' | 'fiangonana'> = {
  [PUBLIC_PATHS.home]: 'home',
  [PUBLIC_PATHS.pastors]: 'pastors',
  [PUBLIC_PATHS.persons]: 'people',
  [PUBLIC_PATHS.departments]: 'departments',
  [PUBLIC_PATHS.jubilees]: 'jubilees',
  [PUBLIC_PATHS.place]: 'places',
  [PUBLIC_PATHS.timelines['town-church']]: 'fiainana',
  [PUBLIC_PATHS.timelines.building]: 'fiangonana',
};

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
  const common = await getTranslations({ locale, namespace: 'common' });
  const known = new Set(languages.map((language) => language.code));
  return metadataFor({
    title,
    // Une page de détail passe son propre extrait ; une page de section a sa description ; le reste, la description du site.
    description: description || (SECTION_KEYS[path] ? t(`pages.${SECTION_KEYS[path]}`) : t('description')),
    locale,
    path,
    available: meta.availableLocales.filter((code) => known.has(code)),
    source,
    fallback: meta.fallback,
    siteName: common('appName'),
  });
}

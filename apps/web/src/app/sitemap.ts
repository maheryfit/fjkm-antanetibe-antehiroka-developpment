import { CONTENT_TAGS, sitemapEntrySchema } from '@fjkm/contracts';
import type { MetadataRoute } from 'next';
import { z } from 'zod';
import { publicGetData } from '../lib/api';
import { siteLocales } from '../lib/locales';
import { pageUrl } from '../lib/seo';

// Produit à la demande : la lecture de l'API reste en cache et suit les mêmes étiquettes que les pages.
export const dynamic = 'force-dynamic';

const TAGS = [
  CONTENT_TAGS.persons,
  CONTENT_TAGS.pastors,
  CONTENT_TAGS.departments,
  CONTENT_TAGS.jubilees,
  CONTENT_TAGS.places,
  CONTENT_TAGS.timeline('town-church'),
  CONTENT_TAGS.timeline('building'),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { languages } = await siteLocales();
  const known = new Set(languages.map((language) => language.code));
  const entries = await publicGetData('/sitemap', z.array(sitemapEntrySchema), { tags: TAGS }).catch(() => []);
  return entries.flatMap(({ path, lastModified, languages: available }) => {
    const codes = available.filter((code) => known.has(code));
    const links = Object.fromEntries(codes.map((code) => [code, pageUrl(code, path)]));
    return codes.map((code) => ({ url: pageUrl(code, path), lastModified, alternates: { languages: links } }));
  });
}

import { CONTENT_TAGS, publicJubileeSchema } from '@fjkm/contracts';
import { cache } from 'react';
import { z } from 'zod';
import { JubileeList } from '../components/JubileeList';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { tagsOf } from '../lib/tags';
import { readSite } from './site';

const listSchema = z.array(publicJubileeSchema);
export const readJubilees = cache((locale: string) => load(() => publicGet('/jubilees', listSchema, { locale, tags: tagsOf(CONTENT_TAGS.jubilees, locale) })));

export async function JubileesView({ locale }: { locale: string }) {
  const { data, meta } = await readJubilees(locale);
  const { source } = await siteLocales();
  // Les compléments sont un plus : la liste reste lisible sans eux.
  const extras = await readSite(locale).then(
    (site) => site.data.jubilees,
    () => undefined,
  );
  return <JubileeList jubilees={data} {...(extras && { extras })} meta={meta} locale={locale} sourceLocale={source} />;
}

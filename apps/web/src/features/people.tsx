import { CONTENT_TAGS, publicPastorSchema, publicPersonDetailSchema, publicPersonGroupSchema } from '@fjkm/contracts';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';
import { PastorList } from '../components/PastorList';
import { PersonDetail } from '../components/PersonDetail';
import { PersonGroupList } from '../components/PersonGroupList';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { readSite } from './site';
import { tagsOf } from '../lib/tags';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG = 120;
const groupsSchema = z.array(publicPersonGroupSchema);
const pastorsSchema = z.array(publicPastorSchema);

// Le détail d'une personne cite des entrées de frise : une frise modifiée rafraîchit aussi la fiche.
const personTags = (locale: string) => [
  ...tagsOf(CONTENT_TAGS.persons, locale),
  ...tagsOf(CONTENT_TAGS.timeline('town-church'), locale),
  ...tagsOf(CONTENT_TAGS.timeline('building'), locale),
];

export const readPersons = cache((locale: string) => load(() => publicGet('/persons', groupsSchema, { locale, tags: tagsOf(CONTENT_TAGS.persons, locale) })));
export const readPerson = cache((locale: string, slug: string) => {
  if (slug.length > MAX_SLUG || !SLUG.test(slug)) notFound();
  return load(() => publicGet(`/persons/${slug}`, publicPersonDetailSchema, { locale, tags: personTags(locale) }));
});
export const readPastors = cache((locale: string) => load(() => publicGet('/pastors', pastorsSchema, { locale, tags: tagsOf(CONTENT_TAGS.pastors, locale) })));

export async function PersonsView({ locale }: { locale: string }) {
  const { data, meta } = await readPersons(locale);
  const { source } = await siteLocales();
  // Les textes du livre sont un plus : la liste des personnes reste lisible sans eux.
  const texts = await readSite(locale).then(
    (site) => site.data.olona,
    () => undefined,
  );
  return <PersonGroupList groups={data} meta={meta} locale={locale} {...(texts && { texts })} sourceLocale={source} />;
}

export async function PersonView({ locale, slug }: { locale: string; slug: string }) {
  const { data, meta } = await readPerson(locale, slug);
  return <PersonDetail person={data} meta={meta} locale={locale} />;
}

export async function PastorsView({ locale }: { locale: string }) {
  const { data, meta } = await readPastors(locale);
  return <PastorList pastors={data} meta={meta} />;
}

/** Fiches à préparer au build ; l'API arrêtée donne une liste vide (pages rendues à la demande). */
export async function personStaticParams(locale: string): Promise<{ slug: string }[]> {
  try {
    const { data } = await publicGet('/persons', groupsSchema, { locale, tags: tagsOf(CONTENT_TAGS.persons, locale) });
    return data.flatMap((group) => group.persons.map((person) => ({ slug: person.slug })));
  } catch {
    return [];
  }
}

import { PUBLIC_PATHS } from '@fjkm/contracts';
import { pageMetadata } from '../../../../../lib/page-metadata';
import { excerpt } from '../../../../../lib/seo';
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { PersonView, readPerson } from '../../../../../features/people';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const { data, meta } = await readPerson(locale, slug);
  return pageMetadata(locale, `${PUBLIC_PATHS.persons}/${slug}`, data.name, meta, excerpt(data.note ?? data.roleLabel ?? ''));
}

export default async function PersonPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <PersonView locale={locale} slug={slug} />;
}

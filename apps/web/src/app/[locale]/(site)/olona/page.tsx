import { PUBLIC_PATHS } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PersonsView, readPersons } from '../../../../features/people';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  const { meta } = await readPersons(locale);
  return pageMetadata(locale, PUBLIC_PATHS.persons, t('olona'), meta);
}

export default async function PersonsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PersonsView locale={locale} />;
}

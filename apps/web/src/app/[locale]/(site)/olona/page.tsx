import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PersonsView } from '../../../../features/people';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  return { title: t('olona') };
}

export default async function PersonsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PersonsView locale={locale} />;
}

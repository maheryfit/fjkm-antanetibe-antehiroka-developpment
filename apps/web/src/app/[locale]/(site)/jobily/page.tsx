import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { JubileesView } from '../../../../features/jubilees';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  return { title: t('jobily') };
}

export default async function JubileesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JubileesView locale={locale} />;
}

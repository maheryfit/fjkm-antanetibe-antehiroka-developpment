import { PUBLIC_PATHS } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { JubileesView, readJubilees } from '../../../../features/jubilees';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  const { meta } = await readJubilees(locale);
  return pageMetadata(locale, PUBLIC_PATHS.jubilees, t('jobily'), meta);
}

export default async function JubileesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <JubileesView locale={locale} />;
}

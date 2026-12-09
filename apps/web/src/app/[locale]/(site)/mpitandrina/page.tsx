import { PUBLIC_PATHS } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PastorsView, readPastors } from '../../../../features/people';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  const { meta } = await readPastors(locale);
  return pageMetadata(locale, PUBLIC_PATHS.pastors, t('mpitandrina'), meta);
}

export default async function PastorsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PastorsView locale={locale} />;
}

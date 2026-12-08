import { PUBLIC_PATHS } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DepartmentsView, readDepartments } from '../../../../features/departments';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  const { meta } = await readDepartments(locale);
  return pageMetadata(locale, PUBLIC_PATHS.departments, t('sampana'), meta);
}

export default async function DepartmentsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <DepartmentsView locale={locale} />;
}

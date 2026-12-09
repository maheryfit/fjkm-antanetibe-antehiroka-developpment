import { PUBLIC_PATHS } from '@fjkm/contracts';
import { pageMetadata } from '../../../../../lib/page-metadata';
import { excerpt } from '../../../../../lib/seo';
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { DepartmentView, readDepartment } from '../../../../../features/departments';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const { data, meta } = await readDepartment(locale, slug);
  return pageMetadata(locale, `${PUBLIC_PATHS.departments}/${slug}`, data.title, meta, excerpt(data.info ?? ''));
}

export default async function DepartmentPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <DepartmentView locale={locale} slug={slug} />;
}

import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { DepartmentView, departmentStaticParams, readDepartment } from '../../../../../features/departments';

interface Props {
  params: Promise<{ locale: string; slug: string }>;
}

// Les paramètres des segments parents (ici la langue) arrivent tels quels, sans promesse.
export const generateStaticParams = ({ params }: { params: { locale: string } }) => departmentStaticParams(params.locale);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const { data } = await readDepartment(locale, slug);
  return { title: data.title };
}

export default async function DepartmentPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return <DepartmentView locale={locale} slug={slug} />;
}

import { CONTENT_TAGS, publicDepartmentDetailSchema, publicDepartmentSchema } from '@fjkm/contracts';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { z } from 'zod';
import { DepartmentDetail } from '../components/DepartmentDetail';
import { DepartmentList } from '../components/DepartmentList';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { isSlug } from '../lib/slug';
import { tagsOf } from '../lib/tags';

const listSchema = z.array(publicDepartmentSchema);
const options = (locale: string) => ({ locale, tags: tagsOf(CONTENT_TAGS.departments, locale) });

export const readDepartments = cache((locale: string) => load(() => publicGet('/departments', listSchema, options(locale))));
export const readDepartment = cache((locale: string, slug: string) => {
  if (!isSlug(slug)) notFound();
  return load(() => publicGet(`/departments/${slug}`, publicDepartmentDetailSchema, options(locale)));
});

export async function DepartmentsView({ locale }: { locale: string }) {
  const { data, meta } = await readDepartments(locale);
  return <DepartmentList departments={data} meta={meta} locale={locale} />;
}

export async function DepartmentView({ locale, slug }: { locale: string; slug: string }) {
  const { data, meta } = await readDepartment(locale, slug);
  const { source } = await siteLocales();
  return <DepartmentDetail department={data} meta={meta} locale={locale} verseLang={source} />;
}

export async function departmentStaticParams(locale: string): Promise<{ slug: string }[]> {
  try {
    const { data } = await publicGet('/departments', listSchema, options(locale));
    return data.map((department) => ({ slug: department.slug }));
  } catch {
    return [];
  }
}

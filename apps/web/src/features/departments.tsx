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
  // The pager is an extra: without the list the page stays complete.
  const all = await readDepartments(locale).then(
    (result) => result.data,
    () => [],
  );
  const index = all.findIndex((department) => department.slug === slug);
  const previous = all[(index - 1 + all.length) % all.length];
  const next = all[(index + 1) % all.length];
  const around = index >= 0 && all.length > 1 && previous && next ? { previous, next } : undefined;
  return <DepartmentDetail department={data} meta={meta} locale={locale} verseLang={source} around={around} />;
}

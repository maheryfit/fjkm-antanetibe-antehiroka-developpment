import { PUBLIC_PATHS } from '@fjkm/contracts';
import { pageMetadata } from '../../../../../lib/page-metadata';
import { excerpt } from '../../../../../lib/seo';
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { EntryView, entryStaticParams, readEntry } from '../../../../../features/timeline';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

// Les paramètres des segments parents (ici la langue) arrivent tels quels, sans promesse.
export const generateStaticParams = ({ params }: { params: { locale: string } }) => entryStaticParams(params.locale, 'building');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const { data, meta } = await readEntry(locale, 'building', id);
  return pageMetadata(locale, `${PUBLIC_PATHS.timelines.building}/${id}`, data.label, meta, excerpt(data.text));
}

export default async function EntryPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  return <EntryView locale={locale} timeline="building" id={id} />;
}

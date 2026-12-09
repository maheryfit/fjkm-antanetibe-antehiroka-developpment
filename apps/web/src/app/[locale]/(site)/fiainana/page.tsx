import { PUBLIC_PATHS } from '@fjkm/contracts';
import { pageMetadata } from '../../../../lib/page-metadata';
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { TimelineView, readTimeline } from '../../../../features/timeline';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { data, meta } = await readTimeline(locale, 'town-church');
  return pageMetadata(locale, PUBLIC_PATHS.timelines['town-church'], data.title, meta);
}

export default async function TimelinePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TimelineView locale={locale} timeline="town-church" />;
}

import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { TimelineView, readTimeline } from '../../../../features/timeline';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { data } = await readTimeline(locale, 'town-church');
  return { title: data.title };
}

export default async function TimelinePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <TimelineView locale={locale} timeline="town-church" />;
}

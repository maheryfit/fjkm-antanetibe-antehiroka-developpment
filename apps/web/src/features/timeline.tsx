import {
  CONTENT_TAGS,
  PUBLIC_PATHS,
  publicEntryDetailSchema,
  publicTimelineWithEntriesSchema,
  type PublicEntryDetail,
  type PublicTimelineWithEntries,
} from '@fjkm/contracts';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { EntryDetail } from '../components/EntryDetail';
import { TimelineList } from '../components/TimelineList';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { tagsOf } from '../lib/tags';
import { readSite } from './site';

export type TimelineKey = keyof typeof PUBLIC_PATHS.timelines;
const SECTION = { 'town-church': 'fiainana', building: 'fiangonana' } as const;
const ENTRY_ID = /^[1-9][0-9]{0,9}$/;

const tagsFor = (key: TimelineKey, locale: string) => [
  ...tagsOf(CONTENT_TAGS.timeline(key), locale),
  ...tagsOf(CONTENT_TAGS.persons, locale),
];

/** Mémorisées le temps d'un rendu : `generateMetadata` et la page lisent la même réponse. */
export const readTimeline = cache((locale: string, key: TimelineKey) =>
  load(() => publicGet(`/timelines/${key}`, publicTimelineWithEntriesSchema, { locale, tags: tagsFor(key, locale) })),
);
export const readEntry = cache((locale: string, key: TimelineKey, id: string) => {
  if (!ENTRY_ID.test(id)) notFound();
  return load(() =>
    publicGet(`/timelines/${key}/entries/${id}`, publicEntryDetailSchema, { locale, tags: tagsFor(key, locale) }),
  );
});

export async function TimelineView({ locale, timeline }: { locale: string; timeline: TimelineKey }) {
  const { data, meta } = await readTimeline(locale, timeline);
  // Les étapes du temple (années) viennent du récit du site ; sans elles la frise reste lisible, la maquette seulement vide.
  const stages =
    timeline === 'building'
      ? await readSite(locale).then(
          (site) => site.data.narrative.stages,
          () => [],
        )
      : [];
  return (
    <TimelineList
      timeline={data as PublicTimelineWithEntries}
      meta={meta}
      base={PUBLIC_PATHS.timelines[timeline]}
      locale={locale}
      stages={stages}
    />
  );
}

export async function EntryView({ locale, timeline, id }: { locale: string; timeline: TimelineKey; id: string }) {
  const { data, meta } = await readEntry(locale, timeline, id);
  const { source } = await siteLocales();
  return (
    <EntryDetail
      entry={data as PublicEntryDetail}
      meta={meta}
      base={PUBLIC_PATHS.timelines[timeline]}
      section={SECTION[timeline]}
      locale={locale}
      enhanced={locale === source}
    />
  );
}

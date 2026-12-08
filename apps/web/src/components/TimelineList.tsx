import type { PublicMeta, PublicTimelineWithEntries } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { paragraphs } from '../lib/text';
import { TimelineScene } from '../motion/TimelineScene';
import { FallbackNotice } from './FallbackNotice';
import styles from './TimelineList.module.css';

interface Props {
  timeline: PublicTimelineWithEntries;
  meta: PublicMeta;
  /** Chemin de la frise sans langue (`/fiainana`) : les entrées sont à `<base>/<id>`. */
  base: string;
  locale: string;
}

/** Frise triée telle que l'API la rend (année croissante). Jamais de photo ici : elles sont dans le détail. */
export function TimelineList({ timeline, meta, base, locale }: Props) {
  const t = useTranslations('landing.timeline');
  const labels = new Map(timeline.categories.map((category) => [category.slug, category.label]));
  return (
    <main id="contenu" className={styles.page}>
      <h1>{timeline.title}</h1>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      {timeline.key === 'building' && <TimelineScene target="frise-liste" />}
      <ol id="frise-liste" className={styles.list}>
        {timeline.entries.map((entry) => {
          const category = entry.categorySlug ? labels.get(entry.categorySlug) : undefined;
          return (
            <li key={entry.id} className={styles.item} lang={entry.locale === locale ? undefined : entry.locale}>
              <h2 className={styles.year}>{entry.label}</h2>
              {category && <p className={styles.category}>{t('category', { label: timeline.categoryLabel, value: category })}</p>}
              <p className={styles.excerpt}>{paragraphs(entry.text)[0]}</p>
              <Link href={`${base}/${entry.id}`} data-loader-title={entry.label}>
                {t('view')}
              </Link>
            </li>
          );
        })}
      </ol>
    </main>
  );
}

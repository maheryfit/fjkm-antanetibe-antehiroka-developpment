import type { PublicMeta, PublicTimelineWithEntries } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { stageAt } from '../lib/stage';
import { paragraphs } from '../lib/text';
import { TimelineScene } from '../motion/TimelineScene';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';

interface Props {
  timeline: PublicTimelineWithEntries;
  meta: PublicMeta;
  /** Chemin de la frise sans langue (`/fiainana`) : les entrées sont à `<base>/<id>`. */
  base: string;
  locale: string;
  /** Étapes de la maquette du temple (frise de la construction) : l'année de chacune. */
  stages?: readonly { year: string }[];
}

/** Frise triée telle que l'API la rend (année croissante). Jamais de photo ici : elles sont dans le détail. */
export function TimelineList({ timeline, meta, base, locale, stages = [] }: Props) {
  const t = useTranslations('landing.timeline');
  const labels = new Map(timeline.categories.map((category) => [category.slug, category.label]));
  const list = (
    <ol id="frise-liste" className="hist__list">
      {timeline.entries.map((entry) => {
        const category = entry.categorySlug ? labels.get(entry.categorySlug) : undefined;
        return (
          <li key={entry.id} className="hs" lang={entry.locale === locale ? undefined : entry.locale}>
            <h2 className="hs__year">{entry.label}</h2>
            <div>
              {category && <p className="hs__tag">{t('category', { label: timeline.categoryLabel, value: category })}</p>}
              <p className="hs__text">{paragraphs(entry.text)[0]}</p>
              <Link className="hs__more" href={`${base}/${entry.id}`} data-loader-title={entry.label}>
                {t('view')}
                <span className="vh"> {entry.label}</span>
              </Link>
            </div>
          </li>
        );
      })}
    </ol>
  );
  return (
    <DetailPage title={timeline.title} notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}>
      {timeline.key === 'building' ? (
        // Le temple qui se construit accompagne la liste : à côté sur grand écran, épinglé sous le menu sur mobile.
        <div className="hist__layout">
          {list}
          <TimelineScene target="frise-liste" stages={timeline.entries.map((entry) => stageAt(stages, entry.sortYear))} />
        </div>
      ) : (
        list
      )}
    </DetailPage>
  );
}

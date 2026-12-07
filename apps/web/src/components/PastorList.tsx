import type { PublicMeta, PublicPastor } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { FallbackNotice } from './FallbackNotice';
import { PhotoFigure } from './PhotoFigure';
import styles from './PastorList.module.css';

const PHOTO_SIZES = '(min-width: 960px) 20vw, 50vw';

/** Mpitandrina dans l'ordre de l'API (le pasteur actuel en tête). « Actuel » est écrit, jamais signalé par la seule couleur. */
export function PastorList({ pastors, meta }: { pastors: PublicPastor[]; meta: PublicMeta }) {
  const nav = useTranslations('landing.nav');
  const t = useTranslations('landing.pastors');
  return (
    <main id="contenu" className={styles.page}>
      <h1>{nav('mpitandrina')}</h1>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      <ul className={styles.list}>
        {pastors.map((pastor) => (
          <li key={`${pastor.name}-${pastor.startYear ?? ''}`} className={styles.item} data-current={pastor.isCurrent ? 'true' : undefined}>
            {pastor.photos[0] && <PhotoFigure photo={pastor.photos[0]} sizes={PHOTO_SIZES} />}
            <h2 className={styles.name}>{pastor.name}</h2>
            {pastor.isCurrent && <span className={styles.badge}>{t('current')}</span>}
            {pastor.yearsLabel && <p className={styles.years}>{pastor.yearsLabel}</p>}
          </li>
        ))}
      </ul>
    </main>
  );
}

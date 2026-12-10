import type { PublicMeta, PublicPastor } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { PhotoFigure } from './PhotoFigure';

/** Mpitandrina dans l'ordre de l'API (le pasteur actuel en tête). « Actuel » est écrit, jamais signalé par la seule couleur. */
export function PastorList({ pastors, meta }: { pastors: PublicPastor[]; meta: PublicMeta }) {
  const nav = useTranslations('landing.nav');
  const t = useTranslations('landing.pastors');
  return (
    <DetailPage title={nav('mpitandrina')} notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}>
      <ul className="pastors">
        {pastors.map((pastor, index) => (
          <li key={`${pastor.name}-${pastor.startYear ?? ''}`} className={pastor.isCurrent ? 'pastor pastor--current' : 'pastor'} data-current={pastor.isCurrent ? 'true' : undefined}>
            {pastor.photos[0] ? <PhotoFigure photo={pastor.photos[0]} sizes="88px" /> : <span className="pastor__num">{pastors.length - index}</span>}
            <h2 className="pastor__name">{pastor.name}</h2>
            {pastor.isCurrent && <span className="pastor__years">{t('current')}</span>}
            {pastor.yearsLabel && <p className="pastor__years">{pastor.yearsLabel}</p>}
          </li>
        ))}
      </ul>
    </DetailPage>
  );
}

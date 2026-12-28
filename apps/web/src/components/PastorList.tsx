import type { PublicMeta, PublicPastor } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { PASTORS_PAGE_VISIBLE } from '../config/display';
import { foldList } from '../lib/fold';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { PastorGrid } from './PastorGrid';
import { PhotoFigure } from './PhotoFigure';

interface Props {
  pastors: PublicPastor[];
  meta: PublicMeta;
  /** Les plus anciens pasteurs sont repliés (pour l'instant dans la langue source seulement). */
  enhanced?: boolean | undefined;
}

/** Mpitandrina dans l'ordre de l'API (le pasteur actuel en tête). « Actuel » est écrit, jamais signalé par la seule couleur. */
export function PastorList({ pastors, meta, enhanced = false }: Props) {
  const nav = useTranslations('landing.nav');
  const t = useTranslations('landing.pastors');
  const home = useTranslations('landing.home');
  const hiddenFrom = enhanced ? foldList(pastors, PASTORS_PAGE_VISIBLE).shown.length : pastors.length;
  const item = (pastor: PublicPastor, index: number) => (
    <li
      key={`${pastor.name}-${pastor.startYear ?? ''}`}
      className={pastor.isCurrent ? 'pastor pastor--current' : 'pastor'}
      data-current={pastor.isCurrent ? 'true' : undefined}
      {...(index >= hiddenFrom && { hidden: true, 'data-older': '' })}
    >
      {pastor.photos[0] ? (
        <PhotoFigure photo={pastor.photos[0]} sizes="88px" />
      ) : (
        <span className="pastor__num">{pastors.length - index}</span>
      )}
      <h2 className="pastor__name">{pastor.name}</h2>
      {pastor.isCurrent && <span className="pastor__years">{t('current')}</span>}
      {pastor.yearsLabel && <p className="pastor__years">{pastor.yearsLabel}</p>}
    </li>
  );
  return (
    <DetailPage
      title={nav('mpitandrina')}
      notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
    >
      {hiddenFrom < pastors.length ? (
        <PastorGrid label={home('pastorsOlder', { count: pastors.length - hiddenFrom })} button="after">
          {pastors.map(item)}
        </PastorGrid>
      ) : (
        <ul className="pastors">{pastors.map(item)}</ul>
      )}
    </DetailPage>
  );
}

import { PUBLIC_PATHS, type PublicMeta, type PublicPersonDetail } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { FallbackNotice } from './FallbackNotice';
import { PhotoFigure } from './PhotoFigure';
import styles from './PersonDetail.module.css';

interface Props {
  person: PublicPersonDetail;
  meta: PublicMeta;
  locale: string;
}

const PHOTO_SIZES = '(min-width: 960px) 30vw, 100vw';

export function PersonDetail({ person, meta, locale }: Props) {
  const t = useTranslations('landing.person');
  const nav = useTranslations('landing.nav');
  return (
    <main id="contenu" className={styles.page}>
      <Link href={PUBLIC_PATHS.persons}>{t('back', { section: nav('olona') })}</Link>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      <article className={styles.article} lang={person.locale === locale ? undefined : person.locale}>
        <h1>{person.name}</h1>
        {person.roleLabel && <p className={styles.role}>{person.roleLabel}</p>}
        {person.yearsLabel && <p className={styles.years}>{person.yearsLabel}</p>}
        {person.note && <p>{person.note}</p>}
        {person.entries.length > 0 && (
          <section>
            <h2>{t('entries')}</h2>
            <ul className={styles.entries}>
              {person.entries.map((entry) => (
                <li key={entry.id}>
                  <Link href={`${PUBLIC_PATHS.timelines[entry.timeline]}/${entry.id}`} data-loader-title={entry.label}>
                    {entry.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
      {person.photos.length > 0 && (
        <section aria-label={t('photos')} className={styles.photos}>
          {person.photos.map((photo) => (
            <PhotoFigure key={photo.url} photo={photo} sizes={PHOTO_SIZES} />
          ))}
        </section>
      )}
    </main>
  );
}

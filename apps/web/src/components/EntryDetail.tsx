import { PUBLIC_PATHS, type PublicEntryDetail, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { paragraphs } from '../lib/text';
import { FallbackNotice } from './FallbackNotice';
import { PhotoFigure } from './PhotoFigure';
import styles from './EntryDetail.module.css';

interface Props {
  entry: PublicEntryDetail;
  meta: PublicMeta;
  /** Chemin de la frise sans langue (`/fiainana`). */
  base: string;
  /** Clé de rubrique (`landing.nav.*`) pour le lien de retour. */
  section: 'fiainana' | 'fiangonana';
  locale: string;
}

const PHOTO_SIZES = '(min-width: 960px) 40vw, 100vw';

export function EntryDetail({ entry, meta, base, section, locale }: Props) {
  const t = useTranslations('landing.entry');
  const nav = useTranslations('landing.nav');
  return (
    <main id="contenu" className={styles.page}>
      <Link href={base}>{t('back', { section: nav(section) })}</Link>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      <article className={styles.article} lang={entry.locale === locale ? undefined : entry.locale}>
        <h1>{entry.label}</h1>
        <div className={styles.text}>
          {paragraphs(entry.text).map((text, index) => (
            <p key={index}>{text}</p>
          ))}
        </div>
        {entry.facts.length > 0 && (
          <section>
            <h2>{t('facts')}</h2>
            <ul>
              {entry.facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </section>
        )}
        {entry.persons.length > 0 && (
          <section>
            <h2>{t('people')}</h2>
            <ul>
              {entry.persons.map((person) => (
                <li key={person.slug}>
                  <Link href={`${PUBLIC_PATHS.persons}/${person.slug}`}>{person.name}</Link>
                </li>
              ))}
            </ul>
            <p>
              <Link href={PUBLIC_PATHS.persons}>{t('allPeople')}</Link>
            </p>
          </section>
        )}
      </article>
      {entry.photos.length > 0 && (
        <section aria-label={t('photos')} className={styles.photos}>
          {entry.photos.map((photo) => (
            <PhotoFigure key={photo.url} photo={photo} sizes={PHOTO_SIZES} />
          ))}
        </section>
      )}
      {(entry.previous || entry.next) && (
        <nav aria-label={t('pager')} className={styles.pager}>
          {entry.previous && (
            <Link href={`${base}/${entry.previous.id}`} rel="prev" data-loader-title={entry.previous.label}>
              <span>{t('previous')}</span> <strong>{entry.previous.label}</strong>
            </Link>
          )}
          {entry.next && (
            <Link href={`${base}/${entry.next.id}`} rel="next" className={styles.next} data-loader-title={entry.next.label}>
              <span>{t('next')}</span> <strong>{entry.next.label}</strong>
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}

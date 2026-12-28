import { PUBLIC_PATHS, type PublicEntryDetail, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { LIST_PEOPLE_VISIBLE } from '../config/display';
import { Link } from '../i18n/navigation';
import { foldList } from '../lib/fold';
import { paragraphs } from '../lib/text';
import { DetailPage, PersonMark } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { Fold } from './Fold';
import { Gallery } from './home/HomeClient';

interface Props {
  entry: PublicEntryDetail;
  meta: PublicMeta;
  /** Chemin de la frise sans langue (`/fiainana`). */
  base: string;
  /** Clé de rubrique (`landing.nav.*`) pour le lien de retour. */
  section: 'fiainana' | 'fiangonana';
  locale: string;
  /** Les personnes de l'époque au-delà de quelques-unes sont repliées (pour l'instant dans la langue source seulement). */
  enhanced?: boolean | undefined;
}

const PHOTO_SIZES = '(min-width: 960px) 40vw, 100vw';

export function EntryDetail({ entry, meta, base, section, locale, enhanced = false }: Props) {
  const t = useTranslations('landing.entry');
  const nav = useTranslations('landing.nav');
  const home = useTranslations('landing.home');
  const { shown, rest } = enhanced
    ? foldList(entry.persons, LIST_PEOPLE_VISIBLE)
    : { shown: entry.persons, rest: [] as typeof entry.persons };
  const personItem = (person: (typeof entry.persons)[number]) => (
    <li className="pmini" key={person.slug}>
      <PersonMark />
      <Link className="dlink" href={`${PUBLIC_PATHS.persons}/${person.slug}`}>
        {person.name}
      </Link>
    </li>
  );
  const lang = entry.locale === locale ? undefined : entry.locale;
  return (
    <DetailPage
      back={{ href: base, label: t('back', { section: nav(section) }) }}
      crumbs={[
        { name: nav(section), path: base },
        { name: entry.label, path: `${base}/${entry.id}` },
      ]}
      when={nav(section)}
      title={entry.label}
      lang={lang}
      notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
    >
      <div className={entry.photos.length ? 'dgrid' : 'dgrid dgrid--solo'}>
        <article className="dtext" lang={lang}>
          <section className="dblock">
            {paragraphs(entry.text).map((text, index) => (
              <p key={index} className={index === 0 ? 'dlead' : undefined}>
                {text}
              </p>
            ))}
          </section>
          {entry.facts.length > 0 && (
            <section className="dblock">
              <h2 className="h3">{t('facts')}</h2>
              <ul className="dlist2">
                {entry.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            </section>
          )}
          {entry.persons.length > 0 && (
            <section className="dblock">
              <h2 className="h3">{t('people')}</h2>
              <ul className="dpeople">{shown.map(personItem)}</ul>
              {rest.length > 0 && (
                <Fold label={home('foldOthers', { count: rest.length })}>
                  <ul className="dpeople">{rest.map(personItem)}</ul>
                </Fold>
              )}
              <p className="dafter">
                <Link className="dlink" href={PUBLIC_PATHS.persons}>
                  {t('allPeople')}
                </Link>
              </p>
            </section>
          )}
        </article>
        <Gallery photos={entry.photos} label={t('photos')} zoom={t('zoom')} sizes={PHOTO_SIZES} />
      </div>
      {(entry.previous || entry.next) && (
        <nav aria-label={t('pager')} className="dpager">
          {entry.previous && (
            <Link
              className="dpager__a"
              href={`${base}/${entry.previous.id}`}
              rel="prev"
              data-loader-title={entry.previous.label}
            >
              <span className="cap">{t('previous')}</span>
              <strong>{entry.previous.label}</strong>
            </Link>
          )}
          {entry.next && (
            <Link
              className="dpager__a dpager__a--next"
              href={`${base}/${entry.next.id}`}
              rel="next"
              data-loader-title={entry.next.label}
            >
              <span className="cap">{t('next')}</span>
              <strong>{entry.next.label}</strong>
            </Link>
          )}
        </nav>
      )}
    </DetailPage>
  );
}

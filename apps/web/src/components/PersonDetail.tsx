import { PUBLIC_PATHS, type PublicMeta, type PublicPersonDetail } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { Gallery } from './home/HomeClient';

interface Props {
  person: PublicPersonDetail;
  meta: PublicMeta;
  locale: string;
}

const PHOTO_SIZES = '(min-width: 960px) 30vw, 100vw';

export function PersonDetail({ person, meta, locale }: Props) {
  const t = useTranslations('landing.person');
  const entryText = useTranslations('landing.entry');
  const nav = useTranslations('landing.nav');
  const lang = person.locale === locale ? undefined : person.locale;
  return (
    <DetailPage
      back={{ href: PUBLIC_PATHS.persons, label: t('back', { section: nav('olona') }) }}
      crumbs={[{ name: nav('olona'), path: PUBLIC_PATHS.persons }, { name: person.name, path: `${PUBLIC_PATHS.persons}/${person.slug}` }]}
      when={nav('olona')}
      title={person.name}
      lang={lang}
      notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      subtitle={person.roleLabel && <p className="dfounded">{person.roleLabel}</p>}
    >
      <div className={person.photos.length ? 'dgrid' : 'dgrid dgrid--solo'}>
        <article className="dtext" lang={lang}>
          <section className="dblock">
            {person.yearsLabel && <p className="pcard__when">{person.yearsLabel}</p>}
            {person.note && <p className="dlead">{person.note}</p>}
          </section>
          {person.entries.length > 0 && (
            <section className="dblock">
              <h2 className="h3">{t('entries')}</h2>
              <ul className="pcard__years">
                {person.entries.map((entry) => (
                  <li key={entry.id}>
                    <Link className="ychip" href={`${PUBLIC_PATHS.timelines[entry.timeline]}/${entry.id}`} data-loader-title={entry.label}>
                      {entry.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
        <Gallery photos={person.photos} label={t('photos')} zoom={entryText('zoom')} sizes={PHOTO_SIZES} />
      </div>
    </DetailPage>
  );
}

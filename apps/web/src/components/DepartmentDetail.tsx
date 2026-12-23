import { PUBLIC_PATHS, type PublicDepartment, type PublicDepartmentDetail, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { paragraphs } from '../lib/text';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { Gallery } from './home/HomeClient';

interface Props {
  department: PublicDepartmentDetail;
  meta: PublicMeta;
  locale: string;
  /** Les versets ne sont jamais traduits : ils restent dans la langue source. */
  verseLang: string;
  /** Neighbouring departments for the pager, when the list could be read. */
  around?: { previous: PublicDepartment; next: PublicDepartment } | undefined;
}

/** From this number of photos the prototype shows them in columns under the text. */
const WIDE_GALLERY = 6;

const Text = ({ value, className }: { value: string | undefined; className?: string }) =>
  paragraphs(value ?? '').map((text, index) => (
    <p key={index} className={className}>
      {text}
    </p>
  ));

export function DepartmentDetail({ department, meta, locale, verseLang, around }: Props) {
  const t = useTranslations('landing.department');
  const entryText = useTranslations('landing.entry');
  const nav = useTranslations('landing.nav');
  const lang = department.locale === locale ? undefined : department.locale;
  const photos = department.photos.length;
  const shape = !photos ? 'dgrid dgrid--solo' : photos >= WIDE_GALLERY ? 'dgrid dgrid--wide' : 'dgrid';
  return (
    <DetailPage
      back={{ href: PUBLIC_PATHS.departments, label: t('back', { section: nav('sampana') }) }}
      crumbs={[{ name: nav('sampana'), path: PUBLIC_PATHS.departments }, { name: department.title, path: `${PUBLIC_PATHS.departments}/${department.slug}` }]}
      when={[department.code, department.foundedYear].filter(Boolean).join(' · ')}
      title={department.title}
      lang={lang}
      notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      subtitle={
        department.foundedText && (
          <p className="dfounded">
            <span>{t('founded')}</span> {department.foundedText}
          </p>
        )
      }
    >
      <div className={shape}>
        <article className="dtext" lang={lang}>
          {department.info && (
            <section className="dblock">
              <p className="dlead">{department.info}</p>
            </section>
          )}
          {department.blocks.map((block) => (
            <section className="dblock" key={block.h}>
              <h2 className="h3">{block.h}</h2>
              <Text value={block.p} />
              {block.kv && (
                <dl className="kv">
                  {block.kv.map(([key, value]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {block.ul && (
                <ul className="dlist2">
                  {block.ul.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <Text value={block.after} className="dafter" />
            </section>
          ))}
          {department.verses.length > 0 && (
            <aside className="dverse" aria-labelledby="versets">
              <h2 className="h3" id="versets">
                {t('verses')}
              </h2>
              {department.verses.map((verse) => (
                <figure key={verse.text}>
                  <blockquote lang={verseLang}>
                    <p>{verse.text}</p>
                  </blockquote>
                  {verse.ref && <figcaption className="cap">{verse.ref}</figcaption>}
                </figure>
              ))}
            </aside>
          )}
        </article>
        <Gallery photos={department.photos} label={t('photos')} zoom={entryText('zoom')} sizes="(min-width: 960px) 40vw, 100vw" />
      </div>
      {around && (
        <nav aria-label={t('pager')} className="dpager">
          {(
            [
              ['previous', around.previous, 'dpager__a'],
              ['next', around.next, 'dpager__a dpager__a--next'],
            ] as const
          ).map(([key, other, className]) => (
            <Link key={key} className={className} href={`${PUBLIC_PATHS.departments}/${other.slug}`} data-loader-title={other.code}>
              <span className="cap">{entryText(key)}</span>
              <strong>{other.title}</strong>
              <span className="dpager__code">{[other.code, other.foundedYear].filter(Boolean).join(' · ')}</span>
            </Link>
          ))}
        </nav>
      )}
    </DetailPage>
  );
}

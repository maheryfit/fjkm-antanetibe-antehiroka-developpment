import type { PublicJubilee, PublicMeta, PublicSite } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { Gallery } from './home/HomeClient';

interface Props {
  jubilees: PublicJubilee[];
  /** Compléments du livre (comité, message, verset, titres de la galerie), en langue source. */
  extras?: PublicSite['jubilees'];
  meta: PublicMeta;
  locale: string;
  sourceLocale: string;
}

type Extra = NonNullable<PublicSite['jubilees']>[string];

const PHOTO_SIZES = '(min-width: 960px) 30vw, 100vw';

/** Photos regroupées sous les titres du livre, tant que leur nombre correspond ; sinon, toutes sans titre. */
function Photographs({ jubilee, extra, label, zoom, sourceLang }: { jubilee: PublicJubilee; extra: Extra | undefined; label: string; zoom: string; sourceLang: string | undefined }) {
  const galleries = extra?.galleries ?? [];
  const matches = galleries.length > 0 && galleries.reduce((sum, group) => sum + group.photos, 0) === jubilee.photos.length;
  if (!matches) {
    return (
      <div className="jb__gal jb__photos">
        <Gallery photos={jubilee.photos} label={label} zoom={zoom} sizes={PHOTO_SIZES} />
      </div>
    );
  }
  let from = 0;
  return galleries.map((group, index) => {
    const photos = jubilee.photos.slice(from, from + group.photos);
    from += group.photos;
    return (
      <div key={index} className="jb__gal">
        {group.h && (
          <h3 className="h3" lang={sourceLang}>
            {group.h}
          </h3>
        )}
        <div className="jb__photos">
          <Gallery photos={photos} label={group.h || label} zoom={zoom} sizes={PHOTO_SIZES} />
        </div>
      </div>
    );
  });
}

export function JubileeList({ jubilees, extras, meta, locale, sourceLocale }: Props) {
  const nav = useTranslations('landing.nav');
  const t = useTranslations('landing.jubilee');
  const entryText = useTranslations('landing.entry');
  const sourceLang = sourceLocale === locale ? undefined : sourceLocale;
  return (
    <DetailPage className="dwrap--jobily" title={nav('jobily')} notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}>
      <nav className="jb__jump" aria-label={nav('jobily')}>
        {jubilees.map((jubilee) => (
          <a key={jubilee.n} className="chip" href={`#jobily-${jubilee.n}`}>
            {jubilee.n}
          </a>
        ))}
      </nav>
      {jubilees.map((jubilee) => {
        const extra = extras?.[String(jubilee.n)];
        return (
          <section key={jubilee.n} id={`jobily-${jubilee.n}`} className="jb" lang={jubilee.locale === locale ? undefined : jubilee.locale}>
            <header className="jb__head">
              <p className="jb__num" aria-hidden="true">
                <span data-count={jubilee.n}>{jubilee.n}</span>
              </p>
              <div>
                <h2 className="h2">{jubilee.title}</h2>
                {jubilee.whenLabel && <p className="when">{jubilee.whenLabel}</p>}
              </div>
            </header>
            <span className="jb__rule" aria-hidden="true" />
            <div className="jb__body">
              {jubilee.leadText && <p className="dlead">{jubilee.leadText}</p>}
              {extra?.verse && (
                <figure className="jb__verse">
                  <blockquote lang={sourceLang}>
                    <p>{extra.verse.text}</p>
                  </blockquote>
                  <figcaption className="cap">
                    {t('verse')} · {extra.verse.ref}
                  </figcaption>
                </figure>
              )}
              {jubilee.facts.length > 0 && (
                <ul className="jb__facts">
                  {jubilee.facts.map((fact) => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              )}
              {extra?.message && (
                <figure className="jb__verse">
                  <figcaption className="cap">{t('message')}</figcaption>
                  <blockquote lang={sourceLang}>
                    <p>{extra.message}</p>
                  </blockquote>
                </figure>
              )}
              {extra?.committee && (
                <>
                  <h3 className="h3 jb__sub">{t('committee')}</h3>
                  <ul className="dpeople" lang={sourceLang}>
                    {extra.committee.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <Photographs jubilee={jubilee} extra={extra} label={t('photos')} zoom={entryText('zoom')} sourceLang={sourceLang} />
          </section>
        );
      })}
    </DetailPage>
  );
}

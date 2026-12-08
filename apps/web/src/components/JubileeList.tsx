import type { PublicJubilee, PublicMeta, PublicSite } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { FallbackNotice } from './FallbackNotice';
import { Photos } from './Photos';
import styles from './Blocks.module.css';

interface Props {
  jubilees: PublicJubilee[];
  /** Compléments du livre (comité, message, verset, titres de la galerie), en langue source. */
  extras?: PublicSite['jubilees'];
  meta: PublicMeta;
  locale: string;
  sourceLocale: string;
}

type Extra = NonNullable<PublicSite['jubilees']>[string];

/** Photos regroupées sous les titres du livre, tant que leur nombre correspond ; sinon, toutes sans titre. */
function Gallery({ jubilee, extra, label, sourceLang }: { jubilee: PublicJubilee; extra: Extra | undefined; label: string; sourceLang: string | undefined }) {
  const galleries = extra?.galleries ?? [];
  const matches = galleries.length > 0 && galleries.reduce((sum, group) => sum + group.photos, 0) === jubilee.photos.length;
  if (!matches) return <Photos photos={jubilee.photos} label={label} />;
  let from = 0;
  return galleries.map((group, index) => {
    const photos = jubilee.photos.slice(from, from + group.photos);
    from += group.photos;
    return (
      <div key={index} className={styles.section}>
        {group.h && <h3 lang={sourceLang}>{group.h}</h3>}
        <Photos photos={photos} label={group.h || label} />
      </div>
    );
  });
}

export function JubileeList({ jubilees, extras, meta, locale, sourceLocale }: Props) {
  const nav = useTranslations('landing.nav');
  const t = useTranslations('landing.jubilee');
  const sourceLang = sourceLocale === locale ? undefined : sourceLocale;
  return (
    <main id="contenu" className={styles.page}>
      <h1>{nav('jobily')}</h1>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      {jubilees.map((jubilee) => {
        const extra = extras?.[String(jubilee.n)];
        return (
          <section key={jubilee.n} id={`jobily-${jubilee.n}`} className={styles.section} lang={jubilee.locale === locale ? undefined : jubilee.locale}>
            <h2>{jubilee.title}</h2>
            {jubilee.whenLabel && <p className={styles.muted}>{jubilee.whenLabel}</p>}
            {jubilee.leadText && <p>{jubilee.leadText}</p>}
            {jubilee.facts.length > 0 && (
              <ul>
                {jubilee.facts.map((fact) => (
                  <li key={fact}>{fact}</li>
                ))}
              </ul>
            )}
            {extra?.committee && (
              <div className={styles.section}>
                <h3>{t('committee')}</h3>
                <ul lang={sourceLang}>
                  {extra.committee.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </div>
            )}
            {extra?.message && (
              <figure className={styles.quote}>
                <figcaption className={styles.muted}>{t('message')}</figcaption>
                <blockquote lang={sourceLang}>
                  <p>{extra.message}</p>
                </blockquote>
              </figure>
            )}
            {extra?.verse && (
              <figure className={styles.quote}>
                <figcaption className={styles.muted}>
                  {t('verse')} · {extra.verse.ref}
                </figcaption>
                <blockquote lang={sourceLang}>
                  <p>{extra.verse.text}</p>
                </blockquote>
              </figure>
            )}
            <Gallery jubilee={jubilee} extra={extra} label={t('photos')} sourceLang={sourceLang} />
          </section>
        );
      })}
    </main>
  );
}

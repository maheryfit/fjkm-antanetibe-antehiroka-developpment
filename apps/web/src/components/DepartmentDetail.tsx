import { PUBLIC_PATHS, type PublicDepartmentDetail, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { paragraphs } from '../lib/text';
import { FallbackNotice } from './FallbackNotice';
import { Photos } from './Photos';
import styles from './Blocks.module.css';

interface Props {
  department: PublicDepartmentDetail;
  meta: PublicMeta;
  locale: string;
  /** Les versets ne sont jamais traduits : ils restent dans la langue source. */
  verseLang: string;
}

const Text = ({ value }: { value: string | undefined }) => paragraphs(value ?? '').map((text, index) => <p key={index}>{text}</p>);

export function DepartmentDetail({ department, meta, locale, verseLang }: Props) {
  const t = useTranslations('landing.department');
  const nav = useTranslations('landing.nav');
  return (
    <main id="contenu" className={styles.page}>
      <Link href={PUBLIC_PATHS.departments}>{t('back', { section: nav('sampana') })}</Link>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      <article className={styles.page} lang={department.locale === locale ? undefined : department.locale}>
        <header className={styles.section}>
          <h1>{department.title}</h1>
          <p className={styles.muted}>{[department.code, department.foundedYear].filter(Boolean).join(' · ')}</p>
          {department.foundedText && (
            <p>
              <span className={styles.muted}>{t('founded')}</span> {department.foundedText}
            </p>
          )}
          {department.info && <p>{department.info}</p>}
        </header>
        {department.blocks.map((block) => (
          <section key={block.h} className={styles.section}>
            <h2>{block.h}</h2>
            <Text value={block.p} />
            {block.kv && (
              <dl className={styles.pairs}>
                {block.kv.map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {block.ul && (
              <ul>
                {block.ul.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            <Text value={block.after} />
          </section>
        ))}
      </article>
      {department.verses.length > 0 && (
        <aside className={styles.section} aria-labelledby="versets">
          <h2 id="versets">{t('verses')}</h2>
          {department.verses.map((verse) => (
            <figure key={verse.text} className={styles.quote}>
              <blockquote lang={verseLang}>
                <p>{verse.text}</p>
              </blockquote>
              {verse.ref && <figcaption className={styles.muted}>{verse.ref}</figcaption>}
            </figure>
          ))}
        </aside>
      )}
      <Photos photos={department.photos} label={t('photos')} />
    </main>
  );
}

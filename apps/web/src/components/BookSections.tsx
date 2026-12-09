import type { PublicSite } from '@fjkm/contracts';
import { useLocale, useTranslations } from 'next-intl';
import styles from './Blocks.module.css';

type Book = NonNullable<PublicSite['book']>;
type Group = NonNullable<PublicSite['olona']>[number];

const Quote = ({ text, cite }: { text: string; cite: string }) => (
  <figure className={styles.quote}>
    <blockquote>
      <p>{text}</p>
    </blockquote>
    <figcaption className={styles.muted}>{cite}</figcaption>
  </figure>
);

const Paragraphs = ({ items }: { items: readonly string[] }) => items.map((text) => <p key={text}>{text}</p>);

/** Passages du livre, en langue source : avant-propos, mot de l'auteur, histoire de l'orgue et ses musiciens. */
export function BookSections({ book, musicians, sourceLocale }: { book: Book; musicians?: Group | undefined; sourceLocale: string }) {
  const t = useTranslations('landing.home');
  const lang = sourceLocale === useLocale() ? undefined : sourceLocale;
  const { foreword, authorNote, organ } = book;
  return (
    <>
      <section className={styles.section} id="teny-fanolorana" aria-labelledby="t-foreword">
        <h2 id="t-foreword">{t('foreword')}</h2>
        <div className={styles.section} lang={lang}>
          <Paragraphs items={foreword.paragraphs} />
          {foreword.verses.map((verse) => (
            <Quote key={verse.ref} text={verse.text} cite={verse.ref} />
          ))}
          <p className={styles.muted}>
            {foreword.role} · {foreword.by}
          </p>
        </div>
      </section>
      <section className={styles.section} id="mpanoratra" aria-labelledby="t-author">
        <h2 id="t-author">{t('authorNote')}</h2>
        <div className={styles.section} lang={lang}>
          <Paragraphs items={authorNote.paragraphs} />
          <ul>
            {authorNote.elders.map((elder) => (
              <li key={elder}>{elder}</li>
            ))}
          </ul>
          <Paragraphs items={authorNote.closing} />
          <p className={styles.muted}>
            {authorNote.role} · {authorNote.by}
          </p>
        </div>
      </section>
      <section className={styles.section} id="zava-maneno" aria-labelledby="t-organ">
        <h2 id="t-organ">{t('organ')}</h2>
        <div className={styles.section} lang={lang}>
          <Quote text={organ.verse.text} cite={organ.verse.ref} />
          <Paragraphs items={organ.paragraphs} />
          {musicians?.items && (
            <dl className={styles.pairs}>
              {musicians.items.map(([year, name]) => (
                <div key={`${year}-${name}`}>
                  <dt>{year}</dt>
                  <dd>{name}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>
    </>
  );
}

import type { PublicSite } from '@fjkm/contracts';
import { useLocale, useTranslations } from 'next-intl';

type Book = NonNullable<PublicSite['book']>;
type Group = NonNullable<PublicSite['olona']>[number];

const Quote = ({ text, cite }: { text: string; cite: string }) => (
  <figure className="dverse">
    <blockquote>
      <p>{text}</p>
    </blockquote>
    <figcaption>{cite}</figcaption>
  </figure>
);

/** En-tête commun des sections de l'accueil : titre, puis la marge et le filet de `sec-head`. */
const Head = ({ id, title }: { id: string; title: string }) => (
  <header className="sec-head">
    <h2 className="h1" id={id}>
      {title}
    </h2>
    <span className="rule" />
  </header>
);

const Paragraphs =({ items }: { items: readonly string[] }) => items.map((text) => <p key={text}>{text}</p>);

/** Passages du livre, en langue source : avant-propos, mot de l'auteur, histoire de l'orgue et ses musiciens. */
export function BookSections({ book, musicians, sourceLocale }: { book: Book; musicians?: Group | undefined; sourceLocale: string }) {
  const t = useTranslations('landing.home');
  const lang = sourceLocale === useLocale() ? undefined : sourceLocale;
  const { foreword, authorNote, organ } = book;
  return (
    <>
      <section className="sec" id="teny-fanolorana" aria-labelledby="t-foreword">
        <div className="wrap">
        <Head id="t-foreword" title={t('foreword')} />
        <div className="prose" lang={lang}>
          <Paragraphs items={foreword.paragraphs} />
          {foreword.verses.map((verse) => (
            <Quote key={verse.ref} text={verse.text} cite={verse.ref} />
          ))}
          <p className="cap">
            {foreword.role} · {foreword.by}
          </p>
        </div>
        </div>
      </section>
      <section className="sec sec--stone" id="mpanoratra" aria-labelledby="t-author">
        <div className="wrap">
        <Head id="t-author" title={t('authorNote')} />
        <div className="prose" lang={lang}>
          <Paragraphs items={authorNote.paragraphs} />
          <ul>
            {authorNote.elders.map((elder) => (
              <li key={elder}>{elder}</li>
            ))}
          </ul>
          <Paragraphs items={authorNote.closing} />
          <p className="cap">
            {authorNote.role} · {authorNote.by}
          </p>
        </div>
        </div>
      </section>
      <section className="sec" id="zava-maneno" aria-labelledby="t-organ">
        <div className="wrap">
        <Head id="t-organ" title={t('organ')} />
        <div className="prose" lang={lang}>
          <Quote text={organ.verse.text} cite={organ.verse.ref} />
          <Paragraphs items={organ.paragraphs} />
          {musicians?.items && (
            <dl className="kv kv--wide">
              {musicians.items.map(([year, name]) => (
                <div key={`${year}-${name}`}>
                  <dt>{year}</dt>
                  <dd>{name}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        </div>
      </section>
    </>
  );
}

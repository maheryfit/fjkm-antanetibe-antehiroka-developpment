import type { PublicMusician, PublicSite } from '@fjkm/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { HOME_MUSICIANS_VISIBLE } from '../config/display';
import { foldList } from '../lib/fold';
import { Fold } from './Fold';
import { PhotoFigure } from './PhotoFigure';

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

const Paragraphs = ({ items }: { items: readonly string[] }) => items.map((text) => <p key={text}>{text}</p>);

/** Passages du livre, en langue source : avant-propos, mot de l'auteur, histoire de l'orgue et ses musiciens. */
export function BookSections({
  book,
  musicians,
  portraits = [],
  sourceLocale,
  enhanced = false,
}: {
  book: Book;
  musicians?: Group | undefined;
  /** Les musiciens qui ont une photo : leurs portraits sous la liste (dans la langue source seulement pour l'instant). */
  portraits?: readonly PublicMusician[] | undefined;
  sourceLocale: string;
  enhanced?: boolean | undefined;
}) {
  const t = useTranslations('landing.home');
  // Dans la langue source, les plus anciens musiciens sont repliés : la liste ne grandit pas à chaque ajout (au moins deux lignes repliées).
  const total = musicians?.items?.length ?? 0;
  const olderCount = enhanced && total - HOME_MUSICIANS_VISIBLE >= 2 ? total - HOME_MUSICIANS_VISIBLE : 0;
  const musicianList = (items: readonly (readonly [string, string])[]) => (
    <dl className="kv kv--wide">
      {items.map(([year, name]) => (
        <div key={`${year}-${name}`}>
          <dt>{year}</dt>
          <dd>{name}</dd>
        </div>
      ))}
    </dl>
  );
  const { shown: faces, rest: moreFaces } = foldList(portraits, HOME_MUSICIANS_VISIBLE);
  const portrait = (musician: PublicMusician) => (
    <li key={`${musician.name}-${musician.startYear ?? ''}`} className="pastor">
      {musician.photos[0] && <PhotoFigure photo={musician.photos[0]} sizes="88px" />}
      <span className="pastor__name">{musician.name}</span>
      <span className="pastor__years">{musician.yearsLabel ?? musician.startYear}</span>
    </li>
  );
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
            {musicians?.items && musicians.items.length > 0 && (
              <>
                {olderCount > 0 && (
                  <Fold label={t('foldOthers', { count: olderCount })}>
                    {musicianList(musicians.items.slice(0, olderCount))}
                  </Fold>
                )}
                {musicianList(musicians.items.slice(olderCount))}
              </>
            )}
            {enhanced && portraits.length > 0 && (
              <>
                <h3 className="h3">{t('musiciansPhotos')}</h3>
                <ul className="pastors">{faces.map(portrait)}</ul>
                {moreFaces.length > 0 && (
                  <Fold label={t('foldOthers', { count: moreFaces.length })}>
                    <ul className="pastors">{moreFaces.map(portrait)}</ul>
                  </Fold>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

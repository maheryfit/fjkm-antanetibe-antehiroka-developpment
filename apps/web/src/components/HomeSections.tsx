import {
  PUBLIC_PATHS,
  type PublicDepartment,
  type PublicJubilee,
  type PublicMeta,
  type PublicMusician,
  type PublicPastor,
  type PublicPlace,
  type PublicSite,
  type PublicTimelineWithEntries,
} from '@fjkm/contracts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { directionsUrl, googleMapsUrl, mapEmbedUrl, osmPageUrl } from '../config/maps';
import { HOME_PASTORS_VISIBLE } from '../config/display';
import { Link } from '../i18n/navigation';
import { musicianRows } from '../lib/musicians';
import { stageAt } from '../lib/stage';
import { paragraphs } from '../lib/text';
import { HeroScene } from '../motion/HeroScene';
import { JubileeScene } from '../motion/JubileeScene';
import { BookSections } from './BookSections';
import { FallbackNotice } from './FallbackNotice';
import { Fold } from './Fold';
import { Frise, History, HomeMotion, type HomeEntry } from './home/HomeClient';
import { Locator } from './Locator';
import { PastorGrid } from './PastorGrid';
import { PhotoFigure } from './PhotoFigure';

/** Photos of the churches founded from Antanetibe: fixed pictures of the prototype, in the order of the book. */
const BUILT_IMAGES = [['/images/tsangambato.jpg', '/images/boky/p25-a.jpg'], ['/images/ambatolahy.jpg']];
const COORDINATE_DIGITS = 5;

const Head = ({ id, title, when, children }: { id: string; title: string; when?: string; children?: ReactNode }) => (
  <header className="sec-head">
    {when && <p className="when">{when}</p>}
    <h2 className="h1" id={id}>
      {title}
    </h2>
    {children}
    <span className="rule" />
  </header>
);

interface Props {
  site: PublicSite;
  meta: PublicMeta;
  locale: string;
  place?: PublicPlace | undefined;
  building?: PublicTimelineWithEntries | undefined;
  life?: PublicTimelineWithEntries | undefined;
  pastors?: PublicPastor[] | undefined;
  /** Les musiciens gérés dans le back office ; absents (API en panne) : les lignes du livre servent de repli. */
  musicians?: PublicMusician[] | undefined;
  departments?: PublicDepartment[] | undefined;
  jubilee?: PublicJubilee | undefined;
  /** Accès pratiques, sections repliées et navigation de la page : pour l'instant dans la langue source seulement. */
  enhanced?: boolean | undefined;
}

/**
 * Accueil, repris du prototype de la landing : tout le texte est dans le HTML, lisible sans script ni animation.
 * Les textes narratifs viennent de la base ; les titres de section sont ceux de l'interface.
 */
export function HomeSections({
  site,
  meta,
  locale,
  place,
  building,
  life,
  pastors,
  musicians,
  departments,
  jubilee: latest,
  enhanced = false,
}: Props) {
  const t = useTranslations('landing.home');
  const map = useTranslations('landing.map');
  const placeText = useTranslations('landing.place');
  const seo = useTranslations('landing.seo');
  const current = useLocale();
  const lang = meta.locale === locale ? undefined : meta.locale;
  const { profile, narrative } = site;
  const { village, chantier, daughters, jubilee, stages } = narrative;
  const other = (code: string) => (code === locale ? undefined : code);
  const entry = (item: PublicTimelineWithEntries['entries'][number]): HomeEntry => ({
    id: item.id,
    label: item.label,
    text: paragraphs(item.text).join(' '),
    lang: other(item.locale),
  });
  const split = profile.name.lastIndexOf(' ');
  const degrees = new Intl.NumberFormat(current, { maximumFractionDigits: COORDINATE_DIGITS });
  // The current pastor closes the list, as in the prototype.
  const villageText = [village.intro, village.move, village.settle, village.faith];
  const paragraphsOf = (texts: string[]) => texts.map((text) => <p key={text}>{text}</p>);
  const figures = (
    <div className="figures" lang={lang}>
      {chantier.figures.map((figure) => (
        <article className="fig" key={figure.title}>
          <p className="fig__big">{figure.big}</p>
          <h3 className="h3">{figure.title}</h3>
          <p>{figure.text}</p>
        </article>
      ))}
    </div>
  );
  const dlists = (
    <div className="dlists">
      {(
        [
          ['near', daughters.near],
          ['together', daughters.together],
          ['regions', daughters.regions],
        ] as const
      ).map(([key, items]) => (
        <div className="dlist" key={key}>
          <h3 className="h3">{t(key)}</h3>
          <ul lang={lang}>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
  const ordered =
    pastors &&
    [...pastors].sort((a, b) => Number(a.isCurrent) - Number(b.isCurrent) || (a.startYear ?? 0) - (b.startYear ?? 0));

  // Dans la langue source, les plus anciens pasteurs sont repliés : la section ne grandit pas à chaque ajout.
  const olderCount =
    enhanced && ordered && ordered.length - HOME_PASTORS_VISIBLE >= 2 ? ordered.length - HOME_PASTORS_VISIBLE : 0;
  const pastorItem = (pastor: NonNullable<typeof ordered>[number], index: number) => (
    <li
      key={`${pastor.name}-${pastor.startYear ?? ''}`}
      className={pastor.isCurrent ? 'pastor pastor--current' : 'pastor'}
      {...(index < olderCount && { hidden: true, 'data-older': '' })}
    >
      {pastor.photos[0] ? (
        <PhotoFigure photo={pastor.photos[0]} sizes="88px" />
      ) : (
        <span className="pastor__num">{index + 1}</span>
      )}
      <span className="pastor__name">{pastor.name}</span>
      <span className="pastor__years">{pastor.yearsLabel}</span>
      {pastor.isCurrent && <span className="vh-current">{t('current')}</span>}
    </li>
  );
  return (
    <main id="contenu" className="home">
      <HomeMotion />
      <HeroScene>
        <p className="hero__place in in-1">{profile.place}</p>
        <h1 className="hero__title">
          <span className="ln">
            <span>{profile.name.slice(0, split + 1)}</span>
          </span>
          <span className="ln">
            <span>{profile.name.slice(split + 1)}</span>
          </span>
          {/* Complément lu par les moteurs et les lecteurs d'écran : ce qu'est le site, et où. Hors des lignes animées. */}
          <span className="vh"> — {seo('homeHeading')}</span>
        </h1>
        <p className="hero__years in in-3">
          <span className="display">{/\d+/.exec(profile.jubilee)?.[0]}</span>
          <span className="hero__sub" lang={lang}>
            {profile.jubilee}
            <br />
            {profile.years}
          </span>
        </p>
        <figure className="hero__verse in in-4">
          <blockquote lang={lang}>
            <p>{profile.verse.text}</p>
          </blockquote>
          <figcaption>{profile.verse.ref}</figcaption>
        </figure>
        {enhanced ? (
          <p className="in in-5 hero__cta">
            {place && (
              <>
                <a className="btn" href="#visite">
                  {t('ctaVisit')}
                </a>
                <a
                  className="btn btn--ghost"
                  href={directionsUrl(place.lat, place.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-track="directions"
                >
                  {t('ctaDirections')}
                </a>
              </>
            )}
            <a className={place ? 'btn btn--ghost' : 'btn'} href="#tanana">
              {t('ctaHistory')}
            </a>
            {departments && departments.length > 0 && (
              <a className="btn btn--ghost" href="#sampana">
                {t('ctaDepartments')}
              </a>
            )}
          </p>
        ) : (
          <p className="in in-5">
            <a className="btn" href="#tanana">
              {t('read')}
            </a>
          </p>
        )}
      </HeroScene>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}

      {enhanced && place && (
        <section className="sec visit" id="visite" aria-labelledby="t-visite">
          <div className="wrap">
            <Head id="t-visite" title={t('visitTitle')} />
            {(place.address || place.hours) && (
              <dl className="map__dl" lang={other(place.locale)}>
                {place.address && (
                  <div>
                    <dt>{map('address')}</dt>
                    <dd>{place.address}</dd>
                  </div>
                )}
                {place.hours && (
                  <div>
                    <dt>{map('hours')}</dt>
                    <dd>{place.hours}</dd>
                  </div>
                )}
              </dl>
            )}
            <p className="map__links">
              <a
                className="btn"
                href={directionsUrl(place.lat, place.lng)}
                target="_blank"
                rel="noopener noreferrer"
                data-track="directions"
              >
                {t('ctaDirections')}
              </a>
              <a className="btn btn--ghost" href="#carte">
                {map('title')}
              </a>
            </p>
          </div>
        </section>
      )}

      {enhanced && (
        <nav className="toc" aria-label={t('onThisPage')}>
          <ul className="wrap toc__list">
            {(
              [
                ['tanana', t('village')],
                ['frise', t('church')],
                ['tantara', t('life')],
                ['chantier', t('chantier')],
                ...(ordered && ordered.length > 0 ? [['mpitandrina', t('pastorsTitle')]] : []),
                ...(departments && departments.length > 0 ? [['sampana', t('departmentsTitle')]] : []),
                ['fiangonana-manodidina', t('daughters')],
                ...(place ? [['carte', map('title')]] : []),
                ['jobily', t('jubilee')],
              ] as [string, string][]
            ).map(([id, label]) => (
              <li key={id}>
                <a className="toc__link" href={`#${id}`}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <section className="sec sec--stone" id="tanana" aria-labelledby="t-tanana">
        <div className="wrap">
          <Head id="t-tanana" title={t('village')} when={t('villageWhen')} />
          <div className="village">
            <div className="prose" lang={lang}>
              {paragraphsOf(enhanced ? villageText.slice(0, 1) : villageText)}
              {enhanced && <Fold label={t('foldMore')}>{paragraphsOf(villageText.slice(1))}</Fold>}
            </div>
            <figure className="village__fig">
              <img
                src="/images/sketch-zozoro-full.jpg"
                alt={t('villageSketchAlt')}
                loading="lazy"
                width="1239"
                height="879"
              />
            </figure>
          </div>
          <ul className="facts" lang={lang}>
            {village.facts.map((fact) => (
              <li key={fact.small}>
                <strong>{fact.big}</strong>
                <span>{fact.small}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sec frise" id="frise" aria-labelledby="t-frise">
        <div className="wrap">
          <Head id="t-frise" title={t('church')} when={t('churchWhen')} />
        </div>
        {building && (
          <Frise
            items={building.entries.map((item) => ({ ...entry(item), stage: stageAt(stages, item.sortYear) }))}
            stages={stages}
            base={PUBLIC_PATHS.timelines.building}
            more={t('readMore')}
            noChurch={t('noChurchYet')}
          />
        )}
      </section>

      <section className="sec hist" id="tantara" aria-labelledby="t-tantara">
        <div className="wrap">
          <Head id="t-tantara" title={t('life')} when={t('lifeWhen')}>
            <p className="hist__lead">{t('lifeLead')}</p>
          </Head>
          <p className="hist__more">
            <Link className="dlink" href={PUBLIC_PATHS.persons}>
              {t('persons')}
            </Link>
          </p>
          {life && (
            <History
              items={life.entries.map((item) => ({ ...entry(item), category: item.categorySlug }))}
              categories={life.categories}
              base={PUBLIC_PATHS.timelines['town-church']}
              more={t('readMore')}
              filter={t('filter')}
              all={t('all')}
            />
          )}
        </div>
      </section>

      <section className="sec sec--stone" id="chantier" aria-labelledby="t-chantier">
        <div className="wrap">
          <Head id="t-chantier" title={t('chantier')} when={t('chantierWhen')} />
          <p className="lead" lang={lang}>
            {chantier.intro}
          </p>
          {enhanced ? <Fold label={t('foldMore')}>{figures}</Fold> : figures}
          <figure className="bell">
            <blockquote lang={lang}>
              <p>{chantier.bell}</p>
            </blockquote>
          </figure>
        </div>
      </section>

      {ordered && ordered.length > 0 && (
        <section className="sec" id="mpitandrina" aria-labelledby="t-mpitandrina">
          <div className="wrap">
            <Head id="t-mpitandrina" title={t('pastorsTitle')} when={t('pastorsWhen')} />
            {olderCount > 0 ? (
              <PastorGrid id="pastors" label={t('pastorsOlder', { count: olderCount })} button="before">
                {ordered.map(pastorItem)}
              </PastorGrid>
            ) : (
              <ol className="pastors" id="pastors">
                {ordered.map(pastorItem)}
              </ol>
            )}
            {enhanced && (
              <p className="pastors__all">
                <Link className="dlink" href={PUBLIC_PATHS.pastors}>
                  {t('pastorsAll')}
                </Link>
              </p>
            )}
          </div>
        </section>
      )}

      {departments && departments.length > 0 && (
        <section className="sec sec--stone" id="sampana" aria-labelledby="t-sampana">
          <div className="wrap">
            <Head id="t-sampana" title={t('departmentsTitle')} />
            <ol className="ledger">
              {departments.map((department) => (
                <li className="led" key={department.slug} lang={other(department.locale)}>
                  <Link
                    className="led__link"
                    href={`${PUBLIC_PATHS.departments}/${department.slug}`}
                    data-loader-title={department.code}
                  >
                    <span className="led__year">{department.foundedYear}</span>
                    <div>
                      <h3 className="led__name">
                        {department.code} {department.name && <span>{department.name}</span>}
                      </h3>
                      {department.info && <p>{department.info}</p>}
                      <span className="led__more">{t('departmentRead')}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="sec" id="fiangonana-manodidina" aria-labelledby="t-daughters">
        <div className="wrap">
          <Head id="t-daughters" title={t('daughters')} />
          <p className="lead" lang={daughters.lead ? lang : undefined}>
            {daughters.lead ?? t('daughtersLead')}
          </p>
          <div className="daughters">
            <div>
              <h3 className="h3">{t('built')}</h3>
              <div className="dbuilt" lang={lang}>
                {daughters.built.map((church, index) => (
                  <figure key={church.name}>
                    <div className="dbuilt__imgs">
                      {(BUILT_IMAGES[index] ?? []).map((src) => (
                        <img key={src} src={src} alt={church.alt ?? ''} loading="lazy" decoding="async" />
                      ))}
                    </div>
                    <figcaption>
                      <strong>{church.name}</strong>
                      <span>{church.by}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
            {enhanced ? <Fold label={t('foldMore')}>{dlists}</Fold> : dlists}
          </div>
        </div>
      </section>

      {place && (
        <section className="sec sec--stone" id="carte" aria-labelledby="t-carte">
          <div className="wrap">
            <Head id="t-carte" title={map('title')} />
            <div className="map">
              <div className="map__info">
                {place.notes && (
                  <p className="lead" lang={other(place.locale)}>
                    {place.notes}
                  </p>
                )}
                <dl className="map__dl">
                  {place.address && (
                    <div>
                      <dt>{map('address')}</dt>
                      <dd lang={other(place.locale)}>{place.address}</dd>
                    </div>
                  )}
                  <div>
                    <dt>{map('position')}</dt>
                    <dd>
                      {map('coordinates', { lat: degrees.format(Math.abs(place.lat)), lng: degrees.format(place.lng) })}
                    </dd>
                  </div>
                  {place.hours && (
                    <div>
                      <dt>{map('hours')}</dt>
                      <dd lang={other(place.locale)}>{place.hours}</dd>
                    </div>
                  )}
                </dl>
                <p className="map__links">
                  <a className="btn" href={osmPageUrl(place.lat, place.lng)} target="_blank" rel="noopener noreferrer">
                    {map('osm')}
                  </a>
                  <a
                    className="btn btn--ghost"
                    href={googleMapsUrl(place.lat, place.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {map('google')}
                  </a>
                </p>
                {enhanced && !place.coordinatesConfirmed && <p className="cap">{placeText('unconfirmed')}</p>}
                <p className="cap">{enhanced ? map('mapNote') : map('note')}</p>
              </div>
              <figure className="map__fig">
                {enhanced ? (
                  // Carte OpenStreetMap (gratuite, sans clé ni dépendance) : chargée par le navigateur à l'approche de l'écran.
                  <iframe
                    className="map__frame"
                    src={mapEmbedUrl(place.lat, place.lng, undefined)}
                    title={map('frameTitle', { name: profile.name })}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                ) : (
                  <Locator name={profile.name} />
                )}
              </figure>
            </div>
          </div>
        </section>
      )}

      <section className="sec sec--night" id="jobily" aria-labelledby="t-jobily">
        <div className="wrap">
          <header className="sec-head sec-head--night">
            <p className="when">{t('jubileeWhen')}</p>
            <h2 className="h1" id="t-jobily">
              {t('jubilee')}
            </h2>
            <span className="rule" />
          </header>
          <JubileeScene />
          <figure className="jub__msg" lang={lang}>
            <blockquote>
              <p>{jubilee.message.text}</p>
            </blockquote>
            <figcaption>
              {jubilee.message.by}, {jubilee.message.role}
            </figcaption>
          </figure>
          {latest && latest.photos.length > 0 && (
            <div className="jub__photos" lang={other(latest.locale)}>
              {latest.photos.slice(0, 4).map((photo) => (
                <PhotoFigure key={photo.url} photo={photo} sizes="(min-width: 768px) 25vw, 50vw" />
              ))}
            </div>
          )}
          <p className="jub__more">
            <Link className="dlink dlink--night" href={PUBLIC_PATHS.jubilees}>
              {t('jubileeMore')}
            </Link>
          </p>
        </div>
      </section>

      {site.book && (
        <BookSections
          book={site.book}
          musicians={
            musicians
              ? { id: 'zava-maneno', title: '', kind: 'list', items: musicianRows(musicians) }
              : site.olona?.find((group) => group.id === 'zava-maneno')
          }
          portraits={enhanced ? musicians?.filter((musician) => musician.photos.length > 0) : undefined}
          enhanced={enhanced}
          sourceLocale={meta.locale}
        />
      )}
    </main>
  );
}

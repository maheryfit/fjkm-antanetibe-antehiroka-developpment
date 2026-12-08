import { PUBLIC_PATHS, type PublicMeta, type PublicSite } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { HeroScene } from '../motion/HeroScene';
import { JubileeScene } from '../motion/JubileeScene';
import { BookSections } from './BookSections';
import { FallbackNotice } from './FallbackNotice';
import styles from './Blocks.module.css';

const List = ({ title, items, lang }: { title: string; items: readonly string[]; lang: string | undefined }) => (
  <div className={styles.card}>
    <h3>{title}</h3>
    <ul lang={lang}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </div>
);

/**
 * Accueil : tout le texte est dans le HTML, lisible sans script ni animation. Les textes narratifs viennent de la base
 * (`GET /public/site`) et sont en langue source ; les titres de section sont ceux de l'interface.
 */
export function HomeSections({ site, meta, locale }: { site: PublicSite; meta: PublicMeta; locale: string }) {
  const t = useTranslations('landing.home');
  const lang = meta.locale === locale ? undefined : meta.locale;
  const { profile, narrative } = site;
  const { village, chantier, daughters, jubilee, stages } = narrative;
  return (
    <main id="contenu" className={styles.page}>
      <HeroScene>
        <header className={styles.section}>
        <h1>{profile.name}</h1>
        <p lang={lang}>
          {profile.jubilee} ({profile.years})
        </p>
        <figure className={styles.quote}>
          <blockquote lang={lang}>
            <p>{profile.verse.text}</p>
          </blockquote>
          <figcaption className={styles.muted}>{profile.verse.ref}</figcaption>
        </figure>
        </header>
      </HeroScene>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}

      <section className={styles.section} id="tanana" aria-labelledby="t-tanana">
        <h2 id="t-tanana">{t('village')}</h2>
        <div className={styles.section} lang={lang}>
          {[village.intro, village.move, village.settle, village.faith].map((text) => (
            <p key={text}>{text}</p>
          ))}
          <ul className={styles.grid}>
            {village.facts.map((fact) => (
              <li key={fact.small} className={styles.card}>
                <strong>{fact.big}</strong>
                <span>{fact.small}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} id="frise" aria-labelledby="t-frise">
        <h2 id="t-frise">{t('church')}</h2>
        <ol className={styles.grid} lang={lang}>
          {stages.map((stage) => (
            <li key={stage.year} className={styles.card}>
              <strong>{stage.year}</strong>
              <span>{stage.label}</span>
            </li>
          ))}
        </ol>
        <Link className={styles.button} href={PUBLIC_PATHS.timelines.building}>
          {t('read')}
        </Link>
      </section>

      <section className={styles.section} id="tantara" aria-labelledby="t-tantara">
        <h2 id="t-tantara">{t('life')}</h2>
        <Link className={styles.button} href={PUBLIC_PATHS.timelines['town-church']}>
          {t('read')}
        </Link>
      </section>

      <section className={styles.section} id="chantier" aria-labelledby="t-chantier">
        <h2 id="t-chantier">{t('chantier')}</h2>
        <div className={styles.section} lang={lang}>
          <p>{chantier.intro}</p>
          <ul className={styles.grid}>
            {chantier.figures.map((figure) => (
              <li key={figure.title} className={styles.card}>
                <strong>{figure.big}</strong>
                <h3>{figure.title}</h3>
                <p>{figure.text}</p>
              </li>
            ))}
          </ul>
          <blockquote className={styles.quote}>
            <p>{chantier.bell}</p>
          </blockquote>
        </div>
      </section>

      <section className={styles.section} id="fiangonana-manodidina" aria-labelledby="t-daughters">
        <h2 id="t-daughters">{t('daughters')}</h2>
        {daughters.lead && <p lang={lang}>{daughters.lead}</p>}
        <div className={styles.grid}>
          <div className={styles.card}>
            <h3>{t('built')}</h3>
            <ul lang={lang}>
              {daughters.built.map((church) => (
                <li key={church.name}>
                  <strong>{church.name}</strong> <span>{church.by}</span>
                </li>
              ))}
            </ul>
          </div>
          <List title={t('near')} items={daughters.near} lang={lang} />
          <List title={t('together')} items={daughters.together} lang={lang} />
          <List title={t('regions')} items={daughters.regions} lang={lang} />
        </div>
      </section>

      <section className={styles.section} id="jobily" aria-labelledby="t-jobily">
        <h2 id="t-jobily">{t('jubilee')}</h2>
        <JubileeScene />
        <div className={styles.section} lang={lang}>
          <figure className={styles.quote}>
            <blockquote>
              <p>{jubilee.message.text}</p>
            </blockquote>
            <figcaption className={styles.muted}>
              {jubilee.message.by}, {jubilee.message.role}
            </figcaption>
          </figure>
          {jubilee.thanks && <p>{jubilee.thanks}</p>}
        </div>
      </section>

      {site.book && <BookSections book={site.book} musicians={site.olona?.find((group) => group.id === 'zava-maneno')} sourceLocale={meta.locale} />}
    </main>
  );
}

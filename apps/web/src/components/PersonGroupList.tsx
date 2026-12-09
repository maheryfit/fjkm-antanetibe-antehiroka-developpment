import { PUBLIC_PATHS, type PublicMeta, type PublicPersonGroup, type PublicSite } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { FallbackNotice } from './FallbackNotice';
import { LanguageTag } from './LanguageTag';
import styles from './PersonGroupList.module.css';

interface Props {
  groups: PublicPersonGroup[];
  meta: PublicMeta;
  locale: string;
  /** Textes du livre sur les groupes (chapeaux, listes sans fiches), en langue source. */
  texts?: PublicSite['olona'];
  sourceLocale?: string;
}

/** Olona par groupe, dans l'ordre de l'API. Chaque fiche porte sa propre langue : une liste peut mêler traductions et replis. */
export function PersonGroupList({ groups, meta, locale, texts, sourceLocale }: Props) {
  const nav = useTranslations('landing.nav');
  const langOf = (own: string) => (own === locale ? undefined : own);
  const textLang = sourceLocale && langOf(sourceLocale);
  // Les musiciens accompagnent l'histoire de l'orgue sur l'accueil.
  const lists = texts?.filter((text) => text.kind === 'list' && text.id !== 'zava-maneno') ?? [];
  return (
    <main id="contenu" className={styles.page}>
      <h1>{nav('olona')}</h1>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      {groups.map((group) => (
        <section key={group.slug} aria-labelledby={`g-${group.slug}`}>
          <h2 id={`g-${group.slug}`} lang={langOf(group.locale)}>
            {group.title}
          </h2>
          {texts?.find((text) => text.id === group.slug)?.lead && <p lang={textLang}>{texts.find((text) => text.id === group.slug)?.lead}</p>}
          <ul className={styles.grid}>
            {group.persons.map((person) => (
              <li key={person.slug} className={styles.card} lang={langOf(person.locale)}>
                <h3 className={styles.name}>
                  <Link href={`${PUBLIC_PATHS.persons}/${person.slug}`}>{person.name}</Link>
                </h3>
                {person.roleLabel && <p className={styles.role}>{person.roleLabel}</p>}
                {person.yearsLabel && <p className={styles.years}>{person.yearsLabel}</p>}
                {person.locale !== locale && <LanguageTag shown={person.locale} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {lists.map((list) => (
        <section key={list.id} aria-labelledby={`g-${list.id}`} lang={textLang}>
          <h2 id={`g-${list.id}`}>{list.title}</h2>
          {list.lead && <p>{list.lead}</p>}
          <dl>
            {list.items?.map(([key, value]) => (
              <div key={`${key}-${value}`}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </main>
  );
}

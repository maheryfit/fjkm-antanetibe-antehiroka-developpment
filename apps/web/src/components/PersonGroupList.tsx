import { PUBLIC_PATHS, type PublicMeta, type PublicPersonGroup, type PublicSite } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { LIST_PEOPLE_VISIBLE } from '../config/display';
import { Link } from '../i18n/navigation';
import { foldList } from '../lib/fold';
import { DetailPage, PersonMark } from './Detail';
import { PhotoImage } from './PhotoFigure';
import { FallbackNotice } from './FallbackNotice';
import { Fold } from './Fold';
import { LanguageTag } from './LanguageTag';

interface Props {
  groups: PublicPersonGroup[];
  meta: PublicMeta;
  locale: string;
  /** Textes du livre sur les groupes (chapeaux, listes sans fiches), en langue source. */
  texts?: PublicSite['olona'];
  sourceLocale?: string;
  /** Les groupes trop longs sont repliés au-delà de quelques personnes (pour l'instant dans la langue source seulement). */
  enhanced?: boolean | undefined;
}

/** Olona par groupe, dans l'ordre de l'API. Chaque fiche porte sa propre langue : une liste peut mêler traductions et replis. */
export function PersonGroupList({ groups, meta, locale, texts, sourceLocale, enhanced = false }: Props) {
  const nav = useTranslations('landing.nav');
  const home = useTranslations('landing.home');
  const langOf = (own: string) => (own === locale ? undefined : own);
  const textLang = sourceLocale && langOf(sourceLocale);
  // Les musiciens accompagnent l'histoire de l'orgue sur l'accueil.
  const lists = texts?.filter((text) => text.kind === 'list' && text.id !== 'zava-maneno') ?? [];
  const personCard = (person: PublicPersonGroup['persons'][number]) => (
    <li key={person.slug} className="pcard" lang={langOf(person.locale)}>
      {enhanced && person.photo ? (
        <span className="pcard__ph">
          <PhotoImage photo={person.photo} sizes="72px" />
        </span>
      ) : (
        <PersonMark />
      )}
      <div>
        <h3 className="pcard__name">
          <Link href={`${PUBLIC_PATHS.persons}/${person.slug}`}>{person.name}</Link>
        </h3>
        {person.roleLabel && <p className="pcard__role">{person.roleLabel}</p>}
        {person.yearsLabel && <p className="pcard__when">{person.yearsLabel}</p>}
        {person.locale !== locale && <LanguageTag shown={person.locale} />}
      </div>
    </li>
  );
  const peopleOf = (group: PublicPersonGroup) => {
    const { shown, rest } = enhanced
      ? foldList(group.persons, LIST_PEOPLE_VISIBLE)
      : { shown: group.persons, rest: [] as PublicPersonGroup['persons'] };
    return (
      <>
        <ul className="pgrid">{shown.map(personCard)}</ul>
        {rest.length > 0 && (
          <Fold label={home('foldOthers', { count: rest.length })}>
            <ul className="pgrid">{rest.map(personCard)}</ul>
          </Fold>
        )}
      </>
    );
  };
  return (
    <DetailPage
      className="dwrap--olona"
      title={nav('olona')}
      notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
    >
      {groups.map((group) => (
        <section className="ogroup" key={group.slug} aria-labelledby={`g-${group.slug}`}>
          <h2 className="h2" id={`g-${group.slug}`} lang={langOf(group.locale)}>
            {group.title}
          </h2>
          {texts?.find((text) => text.id === group.slug)?.lead && (
            <p className="olead" lang={textLang}>
              {texts.find((text) => text.id === group.slug)?.lead}
            </p>
          )}
          {peopleOf(group)}
        </section>
      ))}
      {lists.map((list) => (
        <section className="ogroup" key={list.id} aria-labelledby={`g-${list.id}`} lang={textLang}>
          <h2 className="h2" id={`g-${list.id}`}>
            {list.title}
          </h2>
          {list.lead && <p className="olead">{list.lead}</p>}
          <dl className="kv kv--wide">
            {list.items?.map(([key, value]) => (
              <div key={`${key}-${value}`}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </DetailPage>
  );
}

'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef, type FocusEvent, type KeyboardEvent } from 'react';
import styles from './LanguageSwitcher.module.css';

export interface SwitcherLanguage {
  code: string;
  nameNative: string;
}

interface Props {
  current: string;
  languages: readonly SwitcherLanguage[];
  /** Page courante sans segment de langue (`/olona/rakotomanga-i`) ; `null` hors du routeur de Next. */
  path: string | null;
}

/** Flag then short code. The picture is `/flags/<code>.svg` : a language without one shows its code alone. */
const Mark = ({ code, name }: { code: string; name: string }) => (
  <>
    <img className={styles.flag} src={`/flags/${code}.svg`} alt="" width="24" height="16" />
    <span>{code.toUpperCase()}</span> <span className={styles.name}>{name}</span>
  </>
);

/**
 * Menu déroulant natif (`details`) : un lien par langue publique, vers la même page, présent dans le HTML même sans
 * script. Chaque nom est écrit dans sa propre langue, tel que la table des langues le donne.
 */
export function LanguageSwitcher({ current, languages, path }: Props) {
  const t = useTranslations('landing.language');
  const menu = useRef<HTMLDetailsElement>(null);
  if (languages.length < 2) return null;
  // Un chemin relatif à la racine seulement : jamais `//hôte`.
  const safe = path?.startsWith('/') && !path.startsWith('//') ? path : '/';
  const close = () => menu.current?.removeAttribute('open');
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !menu.current?.open) return;
    event.stopPropagation();
    close();
    menu.current.querySelector('summary')?.focus();
  };
  const onBlur = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
  };
  const shown = languages.find(({ code }) => code === current);
  return (
    <nav aria-label={t('label')} className={styles.nav}>
      <details ref={menu} onKeyDown={onKeyDown} onBlur={onBlur}>
        <summary className={styles.toggle}>
          <Mark code={current} name={shown?.nameNative ?? current} />
        </summary>
        <ul className={styles.list}>
          {languages.map(({ code, nameNative }) => (
            <li key={code}>
              <Link
                href={`/${code}${safe === '/' ? '' : safe}`}
                lang={code}
                hrefLang={code}
                title={nameNative}
                // Jamais préchargé : la requête d'une autre langue réécrirait le choix mémorisé (voir proxy.ts).
                prefetch={false}
                aria-current={code === current ? 'true' : undefined}
                className={styles.link}
                onClick={close}
              >
                <Mark code={code} name={nameNative} />
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}

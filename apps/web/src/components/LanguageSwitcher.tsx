import Link from 'next/link';
import { useTranslations } from 'next-intl';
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

/**
 * Un lien par langue publique, vers la même page. Chaque nom est écrit dans sa propre langue, tel que la table des
 * langues le donne : l’API Intl dépend du navigateur (Chromium ignore le malgache) et différerait du serveur.
 */
export function LanguageSwitcher({ current, languages, path }: Props) {
  const t = useTranslations('landing.language');
  if (languages.length < 2) return null;
  // Un chemin relatif à la racine seulement : jamais `//hôte`.
  const safe = path?.startsWith('/') && !path.startsWith('//') ? path : '/';
  return (
    <nav aria-label={t('label')} className={styles.nav}>
      <ul className={styles.list}>
        {languages.map(({ code, nameNative }) => (
          <li key={code}>
            <Link
              href={`/${code}${safe === '/' ? '' : safe}`}
              lang={code}
              hrefLang={code}
              // Jamais préchargé : la requête d'une autre langue réécrirait le choix mémorisé (voir proxy.ts).
              prefetch={false}
              aria-current={code === current ? 'true' : undefined}
              className={styles.link}
            >
              {nameNative}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

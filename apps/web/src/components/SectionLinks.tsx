import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { SECTIONS } from './sections';
import styles from './SectionLinks.module.css';

/** Les rubriques du site en liste de liens : entête, pages d'erreur. */
export function SectionLinks() {
  const t = useTranslations('landing.nav');
  return (
    <ul className={styles.list}>
      {SECTIONS.map(({ key, path }) => (
        <li key={key}>
          <Link href={path}>{t(key)}</Link>
        </li>
      ))}
    </ul>
  );
}

import { useTranslations } from 'next-intl';
import styles from './SkipLink.module.css';

/** Premier élément focalisable de chaque page : mène au contenu principal (`<main id="contenu">`). */
export function SkipLink() {
  const t = useTranslations('landing.nav');
  return (
    <a className={styles.skip} href="#contenu">
      {t('skip')}
    </a>
  );
}

import { useLocale } from 'next-intl';
import { languageName } from '../lib/language-names';
import styles from './LanguageTag.module.css';

/** Nom de la langue d'une fiche servie en repli : visible, pour qu'une carte en malgache ne passe pas pour une traduction. */
export function LanguageTag({ shown }: { shown: string }) {
  const locale = useLocale();
  return <span className={styles.tag}>{languageName(shown, locale, shown)}</span>;
}

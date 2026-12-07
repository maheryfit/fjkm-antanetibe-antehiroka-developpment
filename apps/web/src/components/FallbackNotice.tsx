import { useLocale, useTranslations } from 'next-intl';
import { languageName } from '../lib/language-names';
import styles from './FallbackNotice.module.css';

/** Contenu servi dans une autre langue que celle demandée : on le dit, sans le cacher. */
export function FallbackNotice({ requested, shown }: { requested: string; shown: string }) {
  const locale = useLocale();
  const t = useTranslations('landing.fallback');
  if (requested === shown) return null;
  return (
    <p role="status" className={styles.notice}>
      {t('notice', { requested: languageName(requested, locale, requested), shown: languageName(shown, locale, shown) })}
    </p>
  );
}

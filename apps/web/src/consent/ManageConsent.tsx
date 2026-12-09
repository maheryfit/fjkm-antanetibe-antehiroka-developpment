'use client';

import { useTranslations } from 'next-intl';
import styles from './Consent.module.css';
import { useConsent } from './ConsentProvider';

/** Pied de page : rouvre le choix de mesure à tout moment. */
export function ManageConsent() {
  const { required, ready, choice, reset } = useConsent();
  const t = useTranslations('landing.consent');
  if (!required || !ready || choice === 'unknown') return null;
  return (
    <button type="button" className={styles.manage} onClick={reset}>
      {t('manage')}
    </button>
  );
}

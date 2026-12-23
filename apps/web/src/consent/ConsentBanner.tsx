'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import styles from './Consent.module.css';
import { useConsent } from './ConsentProvider';

/** Demande l'accord de mesure : deux boutons de même poids, aucun masque, le contenu reste utilisable. */
export function ConsentBanner() {
  const { choice, ready, required, grant, deny } = useConsent();
  const t = useTranslations('landing.consent');
  const titleId = useId();
  if (!required || !ready || choice !== 'unknown') return null;
  return (
    <section role="dialog" aria-modal="false" aria-labelledby={titleId} className={styles.banner}>
      {/* Un paragraphe, pas un titre : une bannière n'est pas une section du plan de la page (elle passerait avant le H1). */}
      <p id={titleId} className={styles.title}>
        {t('title')}
      </p>
      <p className={styles.text}>{t('text')}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={grant}>
          {t('accept')}
        </button>
        <button type="button" className={styles.button} onClick={deny}>
          {t('refuse')}
        </button>
      </div>
    </section>
  );
}

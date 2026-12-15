import type { TranslationReviewStatus } from '@fjkm/contracts';
import { useTranslations } from 'use-intl';
import styles from './translations.module.css';

/** Le texte porte l'état ; la couleur ne fait que le souligner. */
const BADGE: Record<TranslationReviewStatus | 'missing', string> = {
  missing: 'badge badge--flat',
  draft: 'badge badge--draft',
  machine: 'badge badge--warn',
  approved: 'badge badge--ok',
};

/** État d'une traduction (« Manque », « Brouillon », « Machine », « Approuvé ») et, en plus, « Périmé ». */
export function StateBadges({ status, outdated }: { status: TranslationReviewStatus | 'missing'; outdated: boolean }) {
  const t = useTranslations('admin.translations');
  return (
    <span className={styles.state}>
      <span className={BADGE[status]}>{t(`state.${status}`)}</span>
      {outdated && <span className="badge badge--bad">{t('outdated')}</span>}
    </span>
  );
}

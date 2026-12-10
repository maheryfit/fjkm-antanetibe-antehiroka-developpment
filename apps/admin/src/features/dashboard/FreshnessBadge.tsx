import { MS_PER_HOUR, type SyncStatus } from '@fjkm/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { adminEnv, DISPLAY_TIMEZONE } from '../../config/env';
import styles from './dashboard.module.css';

/** Âge des données : icône + texte, jamais la couleur seule. */
export function FreshnessBadge({ status }: { status: SyncStatus }) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const date = status.syncedAt ? format.dateTime(new Date(status.syncedAt), { dateStyle: 'medium', timeStyle: 'short', timeZone: DISPLAY_TIMEZONE }) : null;
  const code = status.error ?? '';
  const outdated = status.syncedAt !== null && Date.now() - Date.parse(status.syncedAt) > adminEnv().analytics.outdatedHours * MS_PER_HOUR;

  let mark = '✓';
  let text: string;
  if (status.status === 'not_configured') [mark, text] = ['⚠', t('notConfigured')];
  else if (status.status === 'never') [mark, text] = ['⚠', t('never')];
  else if (status.status === 'failed') [mark, text] = ['⚠', date ? t('failed', { code, date }) : t('failedNoDate', { code })];
  else if (outdated) [mark, text] = ['⚠', t('outdated', { date: date ?? '' })];
  else text = t('dataOf', { date: date ?? '' });

  return (
    <p role="status" className={styles.freshness}>
      <span aria-hidden="true">{mark} </span>
      {text}
    </p>
  );
}

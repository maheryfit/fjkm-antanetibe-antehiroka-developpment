import { useTranslations } from 'use-intl';

const SECONDS_PER_MINUTE = 60;

/** Durée en secondes → « 1 min 35 s » (ou « 45 s » en dessous d'une minute), dans la langue de l'interface. */
export function useDuration(): (seconds: number) => string {
  const t = useTranslations('admin.dashboard');
  return (seconds) =>
    seconds >= SECONDS_PER_MINUTE
      ? t('durationMinutes', { minutes: Math.floor(seconds / SECONDS_PER_MINUTE), seconds: seconds % SECONDS_PER_MINUTE })
      : t('durationSeconds', { seconds });
}

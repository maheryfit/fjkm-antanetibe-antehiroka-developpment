import { useTranslations } from 'use-intl';
import { ApiError } from './client';

/** Texte affiché pour une erreur : choisi d'après son code, jamais d'après le message du serveur. */
export function useErrorText(): (error: unknown, seconds?: number) => string {
  const t = useTranslations('common');
  return (error, seconds) => {
    const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
    const text = t(`errors.${code}`, { seconds: seconds ?? (error instanceof ApiError ? (error.retryAfterSeconds ?? 0) : 0) });
    // Une panne du serveur se retrouve dans ses journaux et dans Sentry par cette référence.
    const reference = error instanceof ApiError && error.status >= 500 ? error.requestId : undefined;
    return reference ? `${text} ${t('errorReference', { id: reference })}` : text;
  };
}

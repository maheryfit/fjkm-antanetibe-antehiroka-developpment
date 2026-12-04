import { useTranslations } from 'use-intl';
import { ApiError } from './client';

/** Texte affiché pour une erreur : choisi d'après son code, jamais d'après le message du serveur. */
export function useErrorText(): (error: unknown, seconds?: number) => string {
  const t = useTranslations('common');
  return (error, seconds) => {
    const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR';
    return t(`errors.${code}`, { seconds: seconds ?? (error instanceof ApiError ? (error.retryAfterSeconds ?? 0) : 0) });
  };
}

import { isUiLocale, type UiLocale } from '@fjkm/i18n';

/** Première langue du navigateur qui a des messages ; la préférence du profil viendra en P1. */
export function pickLocale(preferred: readonly string[], fallback: UiLocale): UiLocale {
  for (const tag of preferred) {
    const base = tag.split('-')[0]?.toLowerCase() ?? '';
    if (isUiLocale(base)) return base;
  }
  return fallback;
}

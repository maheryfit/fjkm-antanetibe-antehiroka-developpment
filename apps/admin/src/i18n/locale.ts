import { isUiLocale, type UiLocale } from '@fjkm/i18n';

/** Première langue du navigateur qui a des messages . La préférence du profil passe avant (LocalizedIntl). */
export function pickLocale(preferred: readonly string[], fallback: UiLocale): UiLocale {
  for (const tag of preferred) {
    const base = tag.split('-')[0]?.toLowerCase() ?? '';
    if (isUiLocale(base)) return base;
  }
  return fallback;
}

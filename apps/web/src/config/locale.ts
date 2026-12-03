import { UI_LOCALES, isUiLocale, type UiLocale } from '@fjkm/i18n';

const configured = process.env.NEXT_PUBLIC_DEFAULT_LOCALE ?? '';

/** Nécessaire dès le build ; la validation complète a lieu au démarrage (instrumentation.ts). */
export const defaultLocale: UiLocale = isUiLocale(configured) ? configured : UI_LOCALES[0];

// Importé par le routage, donc par le navigateur : jamais `@fjkm/i18n` (catalogues) ni l'index des contrats (`zod`).
import { UI_LOCALES, type UiLocale } from '@fjkm/contracts/translations';

const configured = process.env.NEXT_PUBLIC_DEFAULT_LOCALE ?? '';

/** Nécessaire dès le build ; la validation complète a lieu au démarrage (instrumentation.ts). */
export const defaultLocale: UiLocale = UI_LOCALES.find((code) => code === configured) ?? UI_LOCALES[0];

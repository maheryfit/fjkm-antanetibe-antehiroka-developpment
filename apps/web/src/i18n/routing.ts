import { UI_LOCALES } from '@fjkm/i18n';
import { defineRouting } from 'next-intl/routing';
import { defaultLocale } from '../config/locale';

// La liste publique viendra de GET /public/languages et la détection (cookie, Accept-Language) en P3.
export const routing = defineRouting({
  locales: UI_LOCALES,
  defaultLocale,
  localePrefix: 'always',
  localeDetection: false,
});

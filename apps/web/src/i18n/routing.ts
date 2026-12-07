import { UI_LOCALES } from '@fjkm/i18n';
import { defineRouting } from 'next-intl/routing';
import { defaultLocale } from '../config/locale';

// Liste des langues d'interface livrées (types et liens). Les langues réellement servies viennent de
// GET /public/languages (lib/locales.ts) et la détection de proxy.ts.
export const routing = defineRouting({
  locales: UI_LOCALES,
  defaultLocale,
  localePrefix: 'always',
  localeDetection: false,
});

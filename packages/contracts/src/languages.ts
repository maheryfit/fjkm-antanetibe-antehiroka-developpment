import { z } from 'zod';
import { LOCALE_CODE } from './translations.js';

const localeCode = z.string().max(12).regex(LOCALE_CODE);

/** Étiquette de cache de la landing pour la liste des langues (webhook de revalidation). */
export const LANGUAGES_TAG = 'languages';

export const languageParamsSchema =z.strictObject({ code: localeCode });

/** Une langue du contenu, telle que la liste le back office (`GET /languages`). */
export interface LanguageDto {
  code: string;
  nameNative: string;
  nameEn: string;
  direction: 'ltr' | 'rtl';
  isSource: boolean;
  fallbackCode: string | null;
  translationEnabled: boolean;
  publicEnabled: boolean;
  sortOrder: number;
  /** Un fichier de textes d'interface existe pour cette langue : condition pour la rendre publique. */
  uiAvailable: boolean;
}

/** Réglages modifiables d'une langue ; `fallbackCode: null` retire la langue de repli. */
export const languagePatchSchema = z
  .strictObject({
    nameNative: z.string().trim().min(1).max(60),
    nameEn: z.string().trim().min(1).max(60),
    translationEnabled: z.boolean(),
    publicEnabled: z.boolean(),
    fallbackCode: localeCode.nullable(),
    sortOrder: z.number().int().min(0).max(32_767),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'empty patch');
export type LanguagePatch = z.output<typeof languagePatchSchema>;

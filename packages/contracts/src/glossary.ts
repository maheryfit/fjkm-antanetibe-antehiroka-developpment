import { z } from 'zod';
import { atLeastOne, optionalText, requiredText } from './content/common.js';
import { LOCALE_CODE } from './translations.js';

/** Un terme du glossaire (Rakibolana), écrit dans la langue source, et ses équivalents par langue. */
export interface GlossaryTermDto {
  id: string;
  term: string;
  /** Nom propre ou sigle : conservé tel quel dans toutes les langues, sans équivalent. */
  doNotTranslate: boolean;
  notes: string | null;
  /** Équivalent par code de langue ; vide quand `doNotTranslate`. */
  translations: Record<string, string>;
}

const targetTerm = z.string().trim().max(120);
const translations = z.record(z.string().max(12).regex(LOCALE_CODE), targetTerm);
const blank = (values: Record<string, string>) => Object.values(values).every((value) => value === '');
const noEquivalent = { message: 'a term that is not translated has no equivalent', path: ['translations'] };

const fields = {
  term: requiredText(120),
  doNotTranslate: z.boolean(),
  notes: optionalText(300),
  translations,
};

export const glossaryCreateSchema = z
  .strictObject({ ...fields, doNotTranslate: fields.doNotTranslate.default(false), translations: translations.default({}) })
  .refine((term) => !term.doNotTranslate || blank(term.translations), noEquivalent);
/** `translations` remplace l'ensemble des équivalents ; une valeur vide retire l'équivalent de cette langue. */
export const glossaryPatchSchema = atLeastOne(z.strictObject(fields).partial()).refine(
  (patch) => patch.doNotTranslate !== true || patch.translations === undefined || blank(patch.translations),
  noEquivalent,
);
export type GlossaryCreate = z.output<typeof glossaryCreateSchema>;
export type GlossaryPatch = z.output<typeof glossaryPatchSchema>;

export const glossaryQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  doNotTranslate: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
export type GlossaryQuery = z.output<typeof glossaryQuerySchema>;

import { z } from 'zod';
import { LOCALE_CODE, TRANSLATION_ENTITY_TYPES, TRANSLATION_QUEUE_STATUSES, TRANSLATION_VALUE_MAX } from './translations.js';
import { idSchema } from './users.js';

/**
 * Schémas de validation des routes de traduction. Ils vivent à part de `translations.ts` : ce fichier-là est aussi importé par
 * la landing (point d'entrée léger `@fjkm/contracts/translations`), qui ne doit pas embarquer `zod` dans le navigateur.
 */
const translationValueSchema = z
  .union([z.string(), z.array(z.unknown()).max(100), z.record(z.string(), z.unknown())])
  .refine((value) => JSON.stringify(value).length <= TRANSLATION_VALUE_MAX, 'value too long');

const entityTypeSchema = z.enum(TRANSLATION_ENTITY_TYPES);
const localeSchema = z.string().max(12).regex(LOCALE_CODE);

export const translationTargetParamsSchema = z.strictObject({ entityType: entityTypeSchema, entityId: idSchema });
export const translationLocaleParamsSchema = translationTargetParamsSchema.extend({ locale: localeSchema });
/** Les clés hors registre sont refusées par le service (`entityType` décide du registre). */
export const translationWriteSchema = z.strictObject({ fields: z.record(z.string().max(40), translationValueSchema) });

export const translationQueueQuerySchema = z.strictObject({
  locale: localeSchema,
  status: z.enum(TRANSLATION_QUEUE_STATUSES).optional(),
  outdated: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  entityType: entityTypeSchema.optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type TranslationQueueQuery = z.output<typeof translationQueueQuerySchema>;

/** Lot : les fiches publiées sans traduction dans `locale`, au plus `limit` (et jamais plus que `TRANSLATION_BATCH_MAX`). */
export const translationBatchSchema = z.strictObject({
  locale: localeSchema,
  entityType: entityTypeSchema.optional(),
  limit: z.number().int().min(1).max(500).optional(),
});
export type TranslationBatchInput = z.output<typeof translationBatchSchema>;

/** `fields` : champs à proposer (tous les champs traduisibles par défaut) ; `save` : enregistrer en état « Machine ». */
export const translationSuggestSchema = z.strictObject({
  fields: z.array(z.string().max(40)).max(20).optional(),
  save: z.boolean().optional(),
});
export type TranslationSuggestInput = z.output<typeof translationSuggestSchema>;

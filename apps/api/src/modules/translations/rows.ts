import type { FieldError, TranslationEntityType, TranslationEntry } from '@fjkm/contracts';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { contentTranslations } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';

export type Row = typeof contentTranslations.$inferSelect;
export type Fields = Record<string, unknown>;
export type Reader = Pick<Database, 'select'>;

/** Une valeur compte comme « présente » si elle a un contenu : texte non vide, liste ou objet non vides. */
export const present = (value: unknown): boolean => {
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && typeof value === 'object' && Object.keys(value).length > 0;
};

export const iso = (value: unknown): string | null => {
  if (!value) return null;
  return (value instanceof Date ? value : new Date(`${String(value).replace(' ', 'T')}Z`)).toISOString();
};


/** La traduction telle que l'API la rend ; sans ligne, l'état « manque ». */
export const entryOf = (locale: string, row?: Row): TranslationEntry =>
  row
    ? {
        locale,
        reviewStatus: row.reviewStatus,
        origin: row.origin,
        isOutdated: row.isOutdated,
        fields: row.fields as Fields,
        mtWarnings: (row.mtWarnings as unknown[] | null) ?? [],
        approvedBy: row.approvedBy ?? null,
        approvedAt: iso(row.approvedAt),
        updatedAt: iso(row.updatedAt),
        version: row.version,
      }
    : { locale, reviewStatus: 'missing', origin: null, isOutdated: false, fields: {}, mtWarnings: [], approvedBy: null, approvedAt: null, updatedAt: null, version: null };

/** La ligne de traduction d'une fiche dans une langue ; `lock` la verrouille pour la transaction en cours. */
export async function findTranslation(reader: Reader, type: TranslationEntityType, id: string, locale: string, lock = false): Promise<Row | undefined> {
  const query = reader
    .select()
    .from(contentTranslations)
    .where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id), eq(contentTranslations.locale, locale)));
  return (await (lock ? query.for('update') : query))[0];
}

/** Remplacer une traduction exige `If-Match` (version attendue) et refuse une version périmée ; créer n'exige rien. */
export function assertExpectedVersion(current: Row | undefined, expected: number | undefined): void {
  if (current && expected === undefined) throw new AppError('PRECONDITION_REQUIRED');
  if (current && current.version !== expected) throw new AppError('CONFLICT_VERSION');
}

/** Refuse les clés absentes du registre des champs traduisibles. */
export function assertKnownFields(keys: readonly string[], allowed: readonly string[]): void {
  const unknown = keys.filter((key) => !allowed.includes(key));
  if (unknown.length === 0) return;
  throw new AppError('TRANSLATION_FIELD_UNKNOWN', { errors: unknown.map((field): FieldError => ({ field, code: 'unknown', message: 'Unknown translatable field.' })) });
}

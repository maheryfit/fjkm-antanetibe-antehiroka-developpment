import { LANGUAGES_TAG, type FieldError, type LanguageDto, type LanguagePatch } from '@fjkm/contracts';
import { isUiLocale } from '@fjkm/i18n';
import { asc, eq } from 'drizzle-orm';
import { languages } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import { AppError } from '../../lib/errors.js';
import type { ContentDependencies } from '../content/service.js';
import type { Meta } from '../roles/service.js';

type Row = typeof languages.$inferSelect;

const dtoOf = (row: Row): LanguageDto => ({
  code: row.code,
  nameNative: row.nameNative,
  nameEn: row.nameEn,
  direction: row.direction,
  isSource: row.isSource,
  fallbackCode: row.fallbackCode ?? null,
  translationEnabled: row.translationEnabled,
  publicEnabled: row.publicEnabled,
  sortOrder: row.sortOrder,
  uiAvailable: isUiLocale(row.code),
});

const invalid = (field: string, code: string, message: string) => new AppError('VALIDATION_ERROR', { errors: [{ field, code, message } satisfies FieldError] });
const FIELDS = ['nameNative', 'nameEn', 'translationEnabled', 'publicEnabled', 'fallbackCode', 'sortOrder'] as const;

/** Langues du contenu (RF-12) : activer la traduction, ouvrir ou fermer la langue au public. Ajouter une langue = une ligne de plus. */
export function createLanguageService({ db, clock, logger, revalidator }: ContentDependencies) {
  return {
    async list(): Promise<LanguageDto[]> {
      return (await db.select().from(languages).orderBy(asc(languages.sortOrder), asc(languages.code))).map(dtoOf);
    },

    async update(auth: Auth, code: string, patch: LanguagePatch, meta: Meta): Promise<LanguageDto> {
      let changed = false;
      await db.transaction(
        async (tx) => {
          const [current] = await tx.select().from(languages).where(eq(languages.code, code)).for('update');
          if (!current) throw new AppError('NOT_FOUND');
          // La langue source reste publique, non traduisible et sans repli (contraintes de la table).
          if (current.isSource && (patch.translationEnabled === true || patch.publicEnabled === false || (patch.fallbackCode ?? null) !== null)) {
            throw new AppError('LANGUAGE_IS_SOURCE');
          }
          // Sans fichier de textes d'interface, la landing ne saurait pas afficher la langue.
          if (patch.publicEnabled === true && !isUiLocale(code)) throw new AppError('UI_LOCALE_UNAVAILABLE');
          if (patch.fallbackCode) {
            if (patch.fallbackCode === code) throw invalid('fallbackCode', 'invalid', 'A language cannot fall back to itself.');
            const [fallback] = await tx.select({ code: languages.code }).from(languages).where(eq(languages.code, patch.fallbackCode));
            if (!fallback) throw invalid('fallbackCode', 'unknown', 'Unknown language.');
          }
          const now = clock();
          const values = Object.fromEntries(FIELDS.filter((key) => patch[key] !== undefined).map((key) => [key, patch[key]]));
          // Seuls les champs de la requête comptent : un champ absent n'est pas un champ vidé.
          const changes = diff(current, values, Object.keys(values));
          if (Object.keys(changes).length === 0) return;
          changed = true;
          await tx.update(languages).set({ ...values, updatedAt: now }).where(eq(languages.code, code));
          await writeAudit(tx, { userId: auth.userId, action: 'update', entity: 'languages', entityId: null, ip: meta.ip, requestId: meta.requestId, changes: { code, ...changes } }, now);
        },
        { isolationLevel: 'read committed' },
      );
      // La landing relit la liste des langues : une langue ouverte ou fermée change ses routes et son sitemap.
      if (changed) void revalidator.revalidate([LANGUAGES_TAG]).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
      const [row] = await db.select().from(languages).where(eq(languages.code, code));
      if (!row) throw new AppError('NOT_FOUND');
      return dtoOf(row);
    },
  };
}
export type LanguageService = ReturnType<typeof createLanguageService>;

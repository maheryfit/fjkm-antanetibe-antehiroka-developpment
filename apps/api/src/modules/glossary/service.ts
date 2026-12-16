import type { GlossaryCreate, GlossaryPatch, GlossaryQuery, GlossaryTermDto } from '@fjkm/contracts';
import { and, asc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { insertedId, type Database } from '../../db/client.js';
import { glossaryTerms, glossaryTranslations, languages } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import { isDuplicate } from '../../lib/db-errors.js';
import { AppError } from '../../lib/errors.js';
import type { ContentDependencies } from '../content/service.js';
import type { Meta } from '../roles/service.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type Row = typeof glossaryTerms.$inferSelect;

const MAX_TERMS = 1000;
const taken = () => new AppError('CONFLICT_UNIQUE', { errors: [{ field: 'term', code: 'taken', message: 'Value already used.' }] });
const invalid = (field: string, code: string, message: string) => new AppError('VALIDATION_ERROR', { errors: [{ field, code, message }] });

const dtoOf = (row: Row, equivalents: Record<string, string>): GlossaryTermDto => ({
  id: row.id,
  term: row.term,
  doNotTranslate: row.doNotTranslate,
  notes: row.notes ?? null,
  translations: equivalents,
});

/** Glossaire (Rakibolana) : termes de la langue source, noms propres à ne pas traduire, équivalents imposés par langue. */
export function createGlossaryService({ db, clock }: ContentDependencies) {
  /** Les équivalents ne concernent que des langues traduisibles qui existent : jamais la langue source. */
  async function assertLocales(tx: Pick<Database, 'select'>, codes: string[]) {
    if (codes.length === 0) return;
    const found = await tx.select({ code: languages.code, isSource: languages.isSource }).from(languages).where(inArray(languages.code, codes));
    for (const code of codes) {
      const language = found.find((candidate) => candidate.code === code);
      if (!language || language.isSource) throw invalid(`translations.${code}`, 'locale', 'Not a language to translate into.');
    }
  }
  const equivalentsOf = async (reader: Pick<Database, 'select'>, ids: string[]): Promise<Map<string, Record<string, string>>> => {
    const byTerm = new Map<string, Record<string, string>>();
    if (ids.length === 0) return byTerm;
    for (const row of await reader.select().from(glossaryTranslations).where(inArray(glossaryTranslations.termId, ids))) {
      byTerm.set(row.termId, { ...byTerm.get(row.termId), [row.locale]: row.targetTerm });
    }
    return byTerm;
  };
  const writeEquivalents = async (tx: Tx, termId: string, values: Record<string, string>) => {
    await tx.delete(glossaryTranslations).where(eq(glossaryTranslations.termId, termId));
    const rows = Object.entries(values).filter(([, text]) => text !== '').map(([locale, targetTerm]) => ({ termId, locale, targetTerm }));
    if (rows.length > 0) await tx.insert(glossaryTranslations).values(rows);
  };
  const lock = async (tx: Tx, id: string) => {
    const [row] = await tx.select().from(glossaryTerms).where(eq(glossaryTerms.id, id)).for('update');
    if (!row) throw new AppError('NOT_FOUND');
    return row;
  };

  return {
    async list(query: GlossaryQuery): Promise<GlossaryTermDto[]> {
      const filters: (SQL | undefined)[] = [query.doNotTranslate === undefined ? undefined : eq(glossaryTerms.doNotTranslate, query.doNotTranslate)];
      // LOCATE suit la collation de la colonne et ne connaît pas de caractère joker.
      if (query.q) filters.push(or(sql`locate(${query.q}, ${glossaryTerms.term}) > 0`, sql`locate(${query.q}, ${glossaryTerms.notes}) > 0`));
      const rows = await db.select().from(glossaryTerms).where(and(...filters)).orderBy(asc(glossaryTerms.term)).limit(MAX_TERMS);
      const equivalents = await equivalentsOf(db, rows.map((row) => row.id));
      return rows.map((row) => dtoOf(row, equivalents.get(row.id) ?? {}));
    },

    async create(auth: Auth, input: GlossaryCreate, meta: Meta): Promise<GlossaryTermDto> {
      const values = Object.fromEntries(Object.entries(input.translations).filter(([, text]) => text !== ''));
      const created = await db
        .transaction(async (tx) => {
          const now = clock();
          await assertLocales(tx, Object.keys(values));
          const id = insertedId(await tx.insert(glossaryTerms).values({ term: input.term, doNotTranslate: input.doNotTranslate, notes: input.notes ?? null }));
          await writeEquivalents(tx, id, values);
          await writeAudit(tx, { userId: auth.userId, action: 'create', entity: 'glossary_terms', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: { term: [null, input.term], doNotTranslate: [null, input.doNotTranslate], translations: [null, values] } }, now);
          return id;
        })
        .catch((error: unknown) => {
          throw isDuplicate(error) ? taken() : error;
        });
      const [row] = await db.select().from(glossaryTerms).where(eq(glossaryTerms.id, created));
      if (!row) throw new AppError('NOT_FOUND');
      return dtoOf(row, values);
    },

    async update(auth: Auth, id: string, patch: GlossaryPatch, meta: Meta): Promise<GlossaryTermDto> {
      await db
        .transaction(async (tx) => {
          const now = clock();
          const current = await lock(tx, id);
          const before = (await equivalentsOf(tx, [id])).get(id) ?? {};
          const doNotTranslate = patch.doNotTranslate ?? current.doNotTranslate;
          const next = patch.translations ? Object.fromEntries(Object.entries(patch.translations).filter(([, text]) => text !== '')) : before;
          // Un terme conservé tel quel n'a pas d'équivalent : on le retire quand on le déclare « à ne pas traduire ».
          if (doNotTranslate && patch.translations && Object.keys(next).length > 0) throw invalid('translations', 'forbidden', 'A term that is not translated has no equivalent.');
          const equivalents = doNotTranslate ? {} : next;
          await assertLocales(tx, Object.keys(equivalents));
          const set = Object.fromEntries(
            (['term', 'doNotTranslate', 'notes'] as const)
              .filter((key) => patch[key] !== undefined)
              .map((key) => [key, key === 'notes' ? (patch.notes ?? null) : patch[key]]),
          );
          if (Object.keys(set).length > 0) await tx.update(glossaryTerms).set({ ...set, updatedAt: now }).where(eq(glossaryTerms.id, id));
          if (patch.translations !== undefined || (patch.doNotTranslate === true && Object.keys(before).length > 0)) await writeEquivalents(tx, id, equivalents);
          const changes: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(set)) if (JSON.stringify(current[key as keyof Row] ?? null) !== JSON.stringify(value ?? null)) changes[key] = [current[key as keyof Row] ?? null, value ?? null];
          if (JSON.stringify(before) !== JSON.stringify(equivalents)) changes.translations = [before, equivalents];
          if (Object.keys(changes).length > 0) await writeAudit(tx, { userId: auth.userId, action: 'update', entity: 'glossary_terms', entityId: id, ip: meta.ip, requestId: meta.requestId, changes }, now);
        })
        .catch((error: unknown) => {
          throw isDuplicate(error) ? taken() : error;
        });
      const [row] = await db.select().from(glossaryTerms).where(eq(glossaryTerms.id, id));
      if (!row) throw new AppError('NOT_FOUND');
      return dtoOf(row, (await equivalentsOf(db, [id])).get(id) ?? {});
    },

    async remove(auth: Auth, id: string, meta: Meta): Promise<void> {
      await db.transaction(async (tx) => {
        const now = clock();
        const current = await lock(tx, id);
        // Les équivalents partent avec le terme (clé étrangère en cascade).
        await tx.delete(glossaryTerms).where(eq(glossaryTerms.id, id));
        await writeAudit(tx, { userId: auth.userId, action: 'delete', entity: 'glossary_terms', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: { term: [current.term, null] } }, now);
      });
    },
  };
}
export type GlossaryService = ReturnType<typeof createGlossaryService>;

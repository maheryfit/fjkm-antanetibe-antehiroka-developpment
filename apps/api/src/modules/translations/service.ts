import {
  canDo,
  MACHINE_FORBIDDEN_FIELDS,
  tagsFor,
  TRANSLATABLE_FIELDS,
  TRANSLATION_ENTITY_TYPES,
  type ActionId,
  type FieldError,
  type ModuleId,
  type TranslationDetail,
  type TranslationEntityType,
  type TranslationEntry,
  type TranslationProviderStatus,
  type TranslationQueueQuery,
  type TranslationQueueRow,
  type TranslationSuggestInput,
  type TranslationSuggestion,
  type TranslationWarning,
} from '@fjkm/contracts';
import { and, asc, eq, getTableColumns, getTableName, gte, sql, type SQL } from 'drizzle-orm';
import { insertedId } from '../../db/client.js';
import { auditLog, contentTranslations, languages } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import { AppError } from '../../lib/errors.js';
import type { Meta } from '../roles/service.js';
import type { ContentDependencies } from '../content/service.js';
import { readSource, sourceHash, tableOf, type SourceRecord } from './sources.js';
import { checkTranslation } from './checks.js';
import { loadProtectedTerms, mask, unmask } from './glossary.js';
import { createTranslationProvider, type TranslationProvider } from './provider.js';

type Row = typeof contentTranslations.$inferSelect;
type Fields = Record<string, unknown>;

/** Une valeur compte comme « présente » si elle a un contenu : texte non vide, liste ou objet non vides. */
const present = (value: unknown): boolean => {
  if (typeof value === 'string') return value.trim() !== '';
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && typeof value === 'object' && Object.keys(value).length > 0;
};

const iso = (value: unknown): string | null => {
  if (!value) return null;
  return (value instanceof Date ? value : new Date(`${String(value).replace(' ', 'T')}Z`)).toISOString();
};

const entryOf = (locale: string, row?: Row): TranslationEntry =>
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

/** Fiches comptées dans la file de travail : publiées et non supprimées quand la fiche a un statut. */
const QUEUE_TITLES: Record<TranslationEntityType, { title: string; published: boolean }> = {
  person: { title: 'name', published: true },
  person_group: { title: 'title', published: false },
  timeline: { title: 'title', published: false },
  timeline_category: { title: 'label', published: false },
  timeline_entry: { title: 'label', published: true },
  department: { title: 'title', published: true },
  jubilee: { title: 'title', published: true },
  place: { title: 'name', published: true },
};

export function createTranslationService(
  { config, db, clock, logger, revalidator, permissions }: ContentDependencies,
  provider: TranslationProvider | undefined = createTranslationProvider(config, clock),
) {
  const tolerance = config.translation.lengthTolerance;
  const sourceLocale = config.i18n.defaultLocale;

  /** Caractères déjà envoyés au fournisseur aujourd'hui (jour UTC), lus dans le journal d'audit : aucune table de plus. */
  async function usedToday(reader: Pick<typeof db, 'select'> = db): Promise<number> {
    const now = clock();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const [row] = await reader
      .select({ chars: sql<string | null>`sum(json_extract(${auditLog.changes}, '$.chars'))` })
      .from(auditLog)
      .where(and(eq(auditLog.entity, 'translations'), eq(auditLog.action, 'suggest'), gte(auditLog.ts, dayStart)));
    return Number(row?.chars ?? 0);
  }

  /**
   * Réserve des caractères AVANT d'appeler le fournisseur : la vérification du plafond et l'écriture de la réservation (une ligne
   * `suggest` du journal d'audit) se font sous un verrou MySQL, donc des demandes simultanées ne dépassent jamais le plafond.
   * La réservation reste acquise si l'appel échoue : un fournisseur qui plante ne rouvre pas le quota.
   * Le verrou est celui de la ligne de la langue source, tenu jusqu'à la validation de la transaction : la demande suivante
   * lit donc la réservation précédente. (Un verrou `GET_LOCK` serait relâché avant la validation.)
   */
  async function reserveQuota(chars: number, entry: { userId: string; ip: string; requestId: string; changes: Record<string, unknown> }) {
    await db.transaction(async (tx) => {
      await tx.select({ code: languages.code }).from(languages).where(eq(languages.isSource, true)).for('update');
      if ((await usedToday(tx)) + chars > config.translation.dailyCharLimit) throw new AppError('TRANSLATION_QUOTA_EXCEEDED');
      await writeAudit(tx, { userId: entry.userId, action: 'suggest', entity: 'translations', entityId: null, ip: entry.ip, requestId: entry.requestId, changes: entry.changes }, clock());
    }, { isolationLevel: 'read committed' });
  }

  async function require(auth: Auth, module: ModuleId, action: ActionId) {
    if (!canDo(await permissions.forRole(auth.roleId), module, action)) throw new AppError('FORBIDDEN', { details: { required: `${module}:${action}` } });
  }

  /** La langue doit exister, être activée à la traduction et ne pas être la langue source. */
  async function assertTargetLocale(locale: string) {
    const [language] = await db.select().from(languages).where(eq(languages.code, locale));
    if (!language) throw new AppError('LOCALE_NOT_ENABLED');
    if (language.isSource) throw new AppError('LOCALE_IS_SOURCE');
    if (!language.translationEnabled) throw new AppError('LOCALE_NOT_ENABLED');
  }

  async function sourceOf(type: TranslationEntityType, id: string): Promise<SourceRecord> {
    const source = await readSource(db, type, id);
    if (!source) throw new AppError('NOT_FOUND');
    return source;
  }

  const refresh = (source: SourceRecord, locale: string) => {
    void revalidator.revalidate(tagsFor(source.tag, [locale])).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
  };

  /** Clés connues du registre ; un texte ne dépasse pas sa source de plus que la tolérance configurée. */
  function validate(source: SourceRecord, fields: Fields) {
    const allowed: readonly string[] = TRANSLATABLE_FIELDS[source.type];
    const unknown = Object.keys(fields).filter((key) => !allowed.includes(key));
    if (unknown.length > 0) {
      throw new AppError('TRANSLATION_FIELD_UNKNOWN', { errors: unknown.map((field): FieldError => ({ field, code: 'unknown', message: 'Unknown translatable field.' })) });
    }
    const tooLong = Object.entries(fields).flatMap(([field, value]): FieldError[] => {
      const original = source.fields[field];
      if (typeof value !== 'string' || typeof original !== 'string' || original === '') return [];
      return value.length > Math.ceil(original.length * tolerance) ? [{ field, code: 'too_long', message: 'Longer than the source allows.' }] : [];
    });
    if (tooLong.length > 0) throw new AppError('VALIDATION_ERROR', { errors: tooLong });
  }

  const find = async (tx: Pick<typeof db, 'select'>, type: TranslationEntityType, id: string, locale: string, lock = false) => {
    const query = tx
      .select()
      .from(contentTranslations)
      .where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id), eq(contentTranslations.locale, locale)));
    return (await (lock ? query.for('update') : query))[0];
  };

  return {
    /** Le texte source et l'état de chaque langue activée (« manque » quand aucune ligne n'existe). */
    async detail(auth: Auth, type: TranslationEntityType, id: string): Promise<TranslationDetail> {
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'view');
      const [locales, rows] = await Promise.all([
        db
          .select({ code: languages.code })
          .from(languages)
          .where(and(eq(languages.isSource, false), eq(languages.translationEnabled, true)))
          .orderBy(asc(languages.sortOrder), asc(languages.code)),
        db.select().from(contentTranslations).where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id))),
      ]);
      return { entityType: type, entityId: id, source: source.fields, translations: locales.map(({ code }) => entryOf(code, rows.find((row) => row.locale === code))) };
    },

    /** Crée ou remplace la traduction : brouillon, empreinte de la source à jour. Remplacer exige `If-Match`. */
    async save(auth: Auth, type: TranslationEntityType, id: string, locale: string, fields: Fields, expected: number | undefined, meta: Meta): Promise<TranslationEntry> {
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'translate');
      await assertTargetLocale(locale);
      validate(source, fields);
      const wasPublic = await db.transaction(
        async (tx) => {
          const now = clock();
          const current = await find(tx, type, id, locale, true);
          if (current && expected === undefined) throw new AppError('PRECONDITION_REQUIRED');
          if (current && current.version !== expected) throw new AppError('CONFLICT_VERSION');
          // Corriger une proposition machine la rend « mixte » ; la ligne garde alors le fournisseur qui l'a produite.
          const origin: Row['origin'] = current && current.origin !== 'human' ? 'mixed' : 'human';
          const values = { fields, reviewStatus: 'draft' as const, origin, sourceHash: sourceHash(source.fields), isOutdated: false, approvedBy: null, approvedAt: null, updatedBy: auth.userId, updatedAt: now };
          let rowId: string;
          if (current) {
            await tx.update(contentTranslations).set({ ...values, version: current.version + 1 }).where(eq(contentTranslations.id, current.id));
            rowId = current.id;
          } else {
            rowId = insertedId(await tx.insert(contentTranslations).values({ ...values, entityType: type, entityId: id, locale, version: 1, createdBy: auth.userId, createdAt: now }));
          }
          await writeAudit(
            tx,
            { userId: auth.userId, action: 'translate', entity: 'translations', entityId: rowId, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale, fields: Object.keys(fields), origin } },
            now,
          );
          return current?.reviewStatus === 'approved';
        },
        { isolationLevel: 'read committed' },
      );
      // Modifier une traduction approuvée la retire du site : la landing doit le savoir.
      if (wasPublic) refresh(source, locale);
      return entryOf(locale, await find(db, type, id, locale));
    },

    /** Approuve : refusé tant qu'un champ rempli dans la source n'a pas sa traduction. */
    async approve(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<TranslationEntry> {
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'publish');
      await db.transaction(
        async (tx) => {
          const now = clock();
          const current = await find(tx, type, id, locale, true);
          if (!current) throw new AppError('NOT_FOUND');
          const translated = current.fields as Fields;
          const missing = Object.entries(source.fields).filter(([field, value]) => present(value) && !present(translated[field]));
          if (missing.length > 0) {
            throw new AppError('TRANSLATION_INCOMPLETE', { errors: missing.map(([field]): FieldError => ({ field, code: 'required', message: 'Missing translation.' })) });
          }
          if (current.reviewStatus === 'approved') return;
          await tx
            .update(contentTranslations)
            .set({ reviewStatus: 'approved', approvedBy: auth.userId, approvedAt: now, version: current.version + 1, updatedBy: auth.userId, updatedAt: now })
            .where(eq(contentTranslations.id, current.id));
          await writeAudit(tx, { userId: auth.userId, action: 'approve', entity: 'translations', entityId: current.id, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale, origin: current.origin } }, now);
        },
        { isolationLevel: 'read committed' },
      );
      refresh(source, locale);
      return entryOf(locale, await find(db, type, id, locale));
    },

    /** Retire l'approbation : la traduction redevient un brouillon et quitte le site. */
    async unapprove(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<TranslationEntry> {
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'publish');
      await db.transaction(
        async (tx) => {
          const now = clock();
          const current = await find(tx, type, id, locale, true);
          if (!current) throw new AppError('NOT_FOUND');
          if (current.reviewStatus !== 'approved') return;
          await tx
            .update(contentTranslations)
            .set({ reviewStatus: 'draft', approvedBy: null, approvedAt: null, version: current.version + 1, updatedBy: auth.userId, updatedAt: now })
            .where(eq(contentTranslations.id, current.id));
          await writeAudit(tx, { userId: auth.userId, action: 'unapprove', entity: 'translations', entityId: current.id, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale } }, now);
        },
        { isolationLevel: 'read committed' },
      );
      refresh(source, locale);
      return entryOf(locale, await find(db, type, id, locale));
    },

    /** Supprime la traduction ; la fiche source n'est pas touchée. */
    async remove(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<void> {
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'translate');
      const wasPublic = await db.transaction(
        async (tx) => {
          const now = clock();
          const current = await find(tx, type, id, locale, true);
          if (!current) throw new AppError('NOT_FOUND');
          await tx.delete(contentTranslations).where(eq(contentTranslations.id, current.id));
          await writeAudit(tx, { userId: auth.userId, action: 'delete', entity: 'translations', entityId: current.id, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale } }, now);
          return current.reviewStatus === 'approved';
        },
        { isolationLevel: 'read committed' },
      );
      if (wasPublic) refresh(source, locale);
    },

    async providerStatus(): Promise<TranslationProviderStatus> {
      return { provider: config.translation.provider, enabled: provider !== undefined, dailyCharLimit: config.translation.dailyCharLimit, usedToday: await usedToday(), lengthTolerance: tolerance };
    },

    /**
     * Propose une traduction automatique. Les noms propres du glossaire sont masqués avant l'envoi, les versets ne partent jamais,
     * le plafond quotidien est vérifié, puis chaque résultat est contrôlé (termes, nombres, longueur). Avec `save`, la proposition
     * est enregistrée à l'état « Machine » : elle n'est jamais publique avant l'approbation d'une personne.
     */
    async suggest(auth: Auth, type: TranslationEntityType, id: string, locale: string, input: TranslationSuggestInput, expected: number | undefined, meta: Meta): Promise<TranslationSuggestion> {
      if (!provider) throw new AppError('TRANSLATION_PROVIDER_DISABLED');
      const source = await sourceOf(type, id);
      await require(auth, source.module, 'translate');
      await assertTargetLocale(locale);
      const registry: readonly string[] = TRANSLATABLE_FIELDS[type];
      const wanted = input.fields ?? [...registry];
      const unknown = wanted.filter((field) => !registry.includes(field));
      if (unknown.length > 0) {
        throw new AppError('TRANSLATION_FIELD_UNKNOWN', { errors: unknown.map((field): FieldError => ({ field, code: 'unknown', message: 'Unknown translatable field.' })) });
      }
      const forbidden: readonly string[] = MACHINE_FORBIDDEN_FIELDS[type] ?? [];
      const skipped: string[] = [];
      /** Un texte à traduire : un champ, ou un élément d'une liste de paragraphes (`facts`). */
      const items: { field: string; index?: number; text: string }[] = [];
      for (const field of wanted) {
        const value = source.fields[field];
        if (forbidden.includes(field)) skipped.push(field);
        else if (typeof value === 'string' && value.trim()) items.push({ field, text: value });
        else if (Array.isArray(value) && value.some((part) => typeof part === 'string' && part.trim())) {
          value.forEach((part, index) => typeof part === 'string' && part.trim() && items.push({ field, index, text: part }));
        } else skipped.push(field);
      }
      const result = { locale, fields: {} as Record<string, unknown>, warnings: [] as TranslationWarning[], skipped, provider: { name: provider.name } };
      if (items.length === 0) return result;

      const terms = await loadProtectedTerms(db);
      const masked = items.map((item) => mask(item.text, terms));
      const chars = masked.reduce((sum, { text }) => sum + text.length, 0);
      await reserveQuota(chars, { userId: auth.userId, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale, chars, provider: provider.name } });
      const translated = await provider.translate(masked.map(({ text }) => text), sourceLocale, locale);

      items.forEach((item, position) => {
        const back = unmask(translated[position] ?? '', masked[position]?.used ?? new Map());
        result.warnings.push(...checkTranslation(item.field, item.text, back.text, back.lost, tolerance));
        if (item.index === undefined) result.fields[item.field] = back.text;
        else {
          const list = (result.fields[item.field] ??= (source.fields[item.field] as unknown[]).map(() => '')) as string[];
          list[item.index] = back.text;
        }
      });
      if (!input.save) return result;

      await db.transaction(
        async (tx) => {
          const now = clock();
          const current = await find(tx, type, id, locale, true);
          // Une proposition machine ne remplace jamais le travail d'une personne, ni une traduction déjà approuvée.
          if (current && (current.origin !== 'machine' || current.reviewStatus === 'approved')) throw new AppError('CONFLICT_VERSION');
          if (current && expected === undefined) throw new AppError('PRECONDITION_REQUIRED');
          if (current && current.version !== expected) throw new AppError('CONFLICT_VERSION');
          const values = {
            fields: { ...(current?.fields as Fields | undefined), ...result.fields },
            reviewStatus: 'machine' as const,
            origin: 'machine' as const,
            mtProvider: provider.name,
            mtAt: now,
            mtWarnings: result.warnings,
            sourceHash: sourceHash(source.fields),
            isOutdated: false,
            approvedBy: null,
            approvedAt: null,
            updatedBy: auth.userId,
            updatedAt: now,
          };
          let rowId: string;
          if (current) {
            await tx.update(contentTranslations).set({ ...values, version: current.version + 1 }).where(eq(contentTranslations.id, current.id));
            rowId = current.id;
          } else {
            rowId = insertedId(await tx.insert(contentTranslations).values({ ...values, entityType: type, entityId: id, locale, version: 1, createdBy: auth.userId, createdAt: now }));
          }
          await writeAudit(
            tx,
            { userId: auth.userId, action: 'translate', entity: 'translations', entityId: rowId, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale, fields: Object.keys(result.fields), origin: 'machine' } },
            now,
          );
        },
        { isolationLevel: 'read committed' },
      );
      return { ...result, entry: entryOf(locale, await find(db, type, id, locale)) };
    },

    /** File de travail d'une langue : une ligne par fiche, avec l'état de sa traduction (« manque » compris). */
    async queue(query: TranslationQueueQuery) {
      await assertTargetLocale(query.locale);
      const parts = TRANSLATION_ENTITY_TYPES.map((type) => {
        const table = tableOf(type);
        const { title, published } = QUEUE_TITLES[type];
        const titleColumn = (getTableColumns(table) as Record<string, { name: string }>)[title]?.name ?? title;
        const name = sql.identifier(getTableName(table));
        // `type` vient de la liste fermée du registre : jamais d'une entrée utilisateur.
        const literal = sql.raw(`'${type}'`);
        return sql`SELECT ${literal} AS entity_type, t.id AS entity_id, t.${sql.identifier(titleColumn)} AS title, ct.review_status AS review_status, ct.is_outdated AS is_outdated, ct.updated_at AS updated_at
          FROM ${name} AS t
          LEFT JOIN content_translations ct ON ct.entity_type = ${literal} AND ct.entity_id = t.id AND ct.locale = ${query.locale}
          ${published ? sql`WHERE t.deleted_at IS NULL AND t.status = 'published'` : sql``}`;
      });
      const filters: SQL[] = [sql`1 = 1`];
      if (query.status === 'missing') filters.push(sql`review_status IS NULL`);
      else if (query.status) filters.push(sql`review_status = ${query.status}`);
      if (query.outdated !== undefined) filters.push(sql`COALESCE(is_outdated, 0) = ${query.outdated ? 1 : 0}`);
      if (query.entityType) filters.push(sql`entity_type = ${query.entityType}`);
      // LOCATE suit la collation (casse et accents ignorés) et ne connaît pas de caractère joker.
      if (query.q) filters.push(sql`LOCATE(${query.q}, title) > 0`);
      const from = sql`(${sql.join(parts, sql` UNION ALL `)}) AS q WHERE ${sql.join(filters, sql` AND `)}`;
      const [found] = (await db.execute(sql`SELECT * FROM ${from} ORDER BY title, entity_type, entity_id LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`)) as unknown as [Record<string, unknown>[]];
      const [counted] = (await db.execute(sql`SELECT COUNT(*) AS total FROM ${from}`)) as unknown as [{ total: number | string }[]];
      const total = Number(counted[0]?.total ?? 0);
      const data = found.map(
        (row): TranslationQueueRow => ({
          entityType: row.entity_type as TranslationEntityType,
          entityId: String(row.entity_id),
          title: String(row.title ?? ''),
          locale: query.locale,
          reviewStatus: (row.review_status as TranslationQueueRow['reviewStatus'] | null) ?? 'missing',
          isOutdated: Boolean(row.is_outdated),
          updatedAt: iso(row.updated_at),
        }),
      );
      return { data, meta: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.ceil(total / query.pageSize) } };
    },
  };
}
export type TranslationService = ReturnType<typeof createTranslationService>;

import {
  canDo,
  tagsFor,
  TRANSLATABLE_FIELDS,
  type ActionId,
  type FieldError,
  type ModuleId,
  type TranslationDetail,
  type TranslationEntityType,
  type TranslationEntry,
  type TranslationProviderStatus,
  type TranslationQueueQuery,
  type TranslationSuggestInput,
  type TranslationSuggestion,
} from '@fjkm/contracts';
import { and, asc, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { contentTranslations, languages } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';
import type { Meta } from '../roles/service.js';
import type { ContentDependencies } from '../content/service.js';
import { createTranslationProvider, type TranslationProvider } from './provider.js';
import { translationQueue } from './queue.js';
import { createQuota } from './quota.js';
import { assertExpectedVersion, assertKnownFields, entryOf, findTranslation, present, type Fields, type Row } from './rows.js';
import { readSource, sourceHash, type SourceRecord } from './sources.js';
import { auditTranslation, deleteRow, setReview, upsertTranslation, withLockedRow, type Values } from './store.js';
import { collectItems, requestedFields, saveSuggestion, translateItems, type Draft } from './suggest.js';

/** Un champ rempli dans la source doit avoir sa traduction avant l'approbation. */
function assertComplete(source: SourceRecord, row: Row): void {
  const translated = row.fields as Fields;
  const missing = Object.entries(source.fields).filter(([field, value]) => present(value) && !present(translated[field]));
  if (missing.length === 0) return;
  throw new AppError('TRANSLATION_INCOMPLETE', { errors: missing.map(([field]): FieldError => ({ field, code: 'required', message: 'Missing translation.' })) });
}

/** Les langues vers lesquelles on traduit : activées à la traduction, hors langue source. */
const enabledLocales = (db: Database) =>
  db
    .select({ code: languages.code })
    .from(languages)
    .where(and(eq(languages.isSource, false), eq(languages.translationEnabled, true)))
    .orderBy(asc(languages.sortOrder), asc(languages.code));

export function createTranslationService(
  deps: ContentDependencies,
  provider: TranslationProvider | undefined = createTranslationProvider(deps.config, deps.clock),
) {
  const { config, db, clock, logger, revalidator, permissions } = deps;
  const tolerance = config.translation.lengthTolerance;
  const sourceLocale = config.i18n.defaultLocale;
  const quota = createQuota(deps);

  async function require(auth: Auth, module: ModuleId, action: ActionId) {
    if (!canDo(await permissions.forRole(auth.roleId), module, action)) throw new AppError('FORBIDDEN', { details: { required: `${module}:${action}` } });
  }

  /** La fiche source (404 si elle n'existe pas), après vérification du droit demandé sur son module. */
  async function authorize(auth: Auth, type: TranslationEntityType, id: string, action: ActionId): Promise<SourceRecord> {
    const source = await readSource(db, type, id);
    if (!source) throw new AppError('NOT_FOUND');
    await require(auth, source.module, action);
    return source;
  }

  /** La langue doit exister, être activée à la traduction et ne pas être la langue source. */
  async function assertTargetLocale(locale: string) {
    const [language] = await db.select().from(languages).where(eq(languages.code, locale));
    if (!language) throw new AppError('LOCALE_NOT_ENABLED');
    if (language.isSource) throw new AppError('LOCALE_IS_SOURCE');
    if (!language.translationEnabled) throw new AppError('LOCALE_NOT_ENABLED');
  }

  const refresh = (source: SourceRecord, locale: string) => {
    void revalidator.revalidate(tagsFor(source.tag, [locale])).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
  };

  /** Clés connues du registre ; un texte ne dépasse pas sa source de plus que la tolérance configurée. */
  function validate(source: SourceRecord, fields: Fields) {
    assertKnownFields(Object.keys(fields), TRANSLATABLE_FIELDS[source.type]);
    const tooLong = Object.entries(fields).flatMap(([field, value]): FieldError[] => {
      const original = source.fields[field];
      if (typeof value !== 'string' || typeof original !== 'string' || original === '') return [];
      return tolerance > 0 && value.length > Math.ceil(original.length * tolerance) ? [{ field, code: 'too_long', message: 'Longer than the source allows.' }] : [];
    });
    if (tooLong.length > 0) throw new AppError('VALIDATION_ERROR', { errors: tooLong });
  }

  const reload = async (type: TranslationEntityType, id: string, locale: string) => entryOf(locale, await findTranslation(db, type, id, locale));

  return {
    /** Le texte source et l'état de chaque langue activée (« manque » quand aucune ligne n'existe). */
    async detail(auth: Auth, type: TranslationEntityType, id: string): Promise<TranslationDetail> {
      const source = await authorize(auth, type, id, 'view');
      const [locales, rows] = await Promise.all([
        enabledLocales(db),
        db.select().from(contentTranslations).where(and(eq(contentTranslations.entityType, type), eq(contentTranslations.entityId, id))),
      ]);
      return { entityType: type, entityId: id, source: source.fields, translations: locales.map(({ code }) => entryOf(code, rows.find((row) => row.locale === code))) };
    },

    /** Crée ou remplace la traduction : brouillon, empreinte de la source à jour. Remplacer exige `If-Match`. */
    async save(auth: Auth, type: TranslationEntityType, id: string, locale: string, fields: Fields, expected: number | undefined, meta: Meta): Promise<TranslationEntry> {
      const source = await authorize(auth, type, id, 'translate');
      await assertTargetLocale(locale);
      validate(source, fields);
      const wasPublic = await withLockedRow(db, clock, { type, id, locale }, async (tx, now, current) => {
        assertExpectedVersion(current, expected);
        // Corriger une proposition machine la rend « mixte » ; la ligne garde alors le fournisseur qui l'a produite.
        const origin: Row['origin'] = current && current.origin !== 'human' ? 'mixed' : 'human';
        const values: Values = { fields, reviewStatus: 'draft', origin, sourceHash: sourceHash(source.fields), isOutdated: false, approvedBy: null, approvedAt: null, updatedBy: auth.userId, updatedAt: now };
        await upsertTranslation(tx, { auth, meta, now }, { type, id, locale }, current, values, { fields: Object.keys(fields), origin });
        return current?.reviewStatus === 'approved';
      });
      // Modifier une traduction approuvée la retire du site : la landing doit le savoir.
      if (wasPublic) refresh(source, locale);
      return reload(type, id, locale);
    },

    /** Approuve : refusé tant qu'un champ rempli dans la source n'a pas sa traduction. */
    async approve(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<TranslationEntry> {
      const source = await authorize(auth, type, id, 'publish');
      const target = { type, id, locale };
      await withLockedRow(db, clock, target, async (tx, now, current) => {
        if (!current) throw new AppError('NOT_FOUND');
        assertComplete(source, current);
        if (current.reviewStatus === 'approved') return;
        const actor = { auth, meta, now };
        await setReview(tx, actor, current, { reviewStatus: 'approved', approvedBy: auth.userId, approvedAt: now });
        await auditTranslation(tx, actor, 'approve', current.id, target, { origin: current.origin });
      });
      refresh(source, locale);
      return reload(type, id, locale);
    },

    /** Retire l'approbation : la traduction redevient un brouillon et quitte le site. */
    async unapprove(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<TranslationEntry> {
      const source = await authorize(auth, type, id, 'publish');
      const target = { type, id, locale };
      await withLockedRow(db, clock, target, async (tx, now, current) => {
        if (!current) throw new AppError('NOT_FOUND');
        if (current.reviewStatus !== 'approved') return;
        const actor = { auth, meta, now };
        await setReview(tx, actor, current, { reviewStatus: 'draft', approvedBy: null, approvedAt: null });
        await auditTranslation(tx, actor, 'unapprove', current.id, target);
      });
      refresh(source, locale);
      return reload(type, id, locale);
    },

    /** Supprime la traduction ; la fiche source n'est pas touchée. */
    async remove(auth: Auth, type: TranslationEntityType, id: string, locale: string, meta: Meta): Promise<void> {
      const source = await authorize(auth, type, id, 'translate');
      const target = { type, id, locale };
      const wasPublic = await withLockedRow(db, clock, target, async (tx, now, current) => {
        if (!current) throw new AppError('NOT_FOUND');
        await deleteRow(tx, current);
        await auditTranslation(tx, { auth, meta, now }, 'delete', current.id, target);
        return current.reviewStatus === 'approved';
      });
      if (wasPublic) refresh(source, locale);
    },

    async providerStatus(): Promise<TranslationProviderStatus> {
      return { provider: config.translation.provider, enabled: provider !== undefined, dailyCharLimit: config.translation.dailyCharLimit, usedToday: await quota.usedToday(), lengthTolerance: tolerance };
    },

    /**
     * Propose une traduction automatique. Les noms propres du glossaire sont masqués avant l'envoi, les versets ne partent jamais,
     * le plafond quotidien est vérifié, puis chaque résultat est contrôlé (termes, nombres, longueur). Avec `save`, la proposition
     * est enregistrée à l'état « Machine » : elle n'est jamais publique avant l'approbation d'une personne.
     */
    async suggest(auth: Auth, type: TranslationEntityType, id: string, locale: string, input: TranslationSuggestInput, expected: number | undefined, meta: Meta): Promise<TranslationSuggestion> {
      if (!provider) throw new AppError('TRANSLATION_PROVIDER_DISABLED');
      const source = await authorize(auth, type, id, 'translate');
      await assertTargetLocale(locale);
      const { items, skipped } = collectItems(source, requestedFields(type, input));
      const draft: Draft = { locale, fields: {}, warnings: [], skipped, provider: { name: provider.name } };
      if (items.length === 0) return draft;
      const audit = { userId: auth.userId, ip: meta.ip, requestId: meta.requestId, changes: { entityType: type, entityId: id, locale } };
      await translateItems({ db, provider, quota, tolerance, sourceLocale }, items, source, draft, audit);
      if (!input.save) return draft;
      await saveSuggestion({ db, clock }, { auth, meta }, { type, id, locale }, source, draft, expected);
      return { ...draft, entry: await reload(type, id, locale) };
    },

    /** File de travail d'une langue : une ligne par fiche, avec l'état de sa traduction (« manque » compris). */
    async queue(query: TranslationQueueQuery) {
      await assertTargetLocale(query.locale);
      return translationQueue(db, query);
    },
  };
}
export type TranslationService = ReturnType<typeof createTranslationService>;

import {
  CONTENT_TAGS,
  TIMELINE_KEYS,
  categoryCreateSchema,
  categoryPatchSchema,
  idParamsSchema,
  timelinePatchSchema,
  type ModuleId,
  type TimelineKey,
} from '@fjkm/contracts';
import { and, count, eq } from 'drizzle-orm';
import { insertedId, type Database } from '../../db/client.js';
import { contentTranslations, timelineCategories, timelineEntries, timelines } from '../../db/schema/index.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { markOutdated } from '../translations/outdated.js';
import { timelineView } from './resources/timelines.js';
import type { ContentDependencies } from './service.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

const MODULES: Record<TimelineKey, ModuleId> = { 'town-church': 'fiainana', building: 'fiangonana' };
const SLUG_MAX = 40;
const FALLBACK_SLUG = 'sokajy';
const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });

/**
 * Titre d'une frise et catégories de ses événements : de simples textes de la page, modifiables avec le droit `edit` du module.
 * La structure (les deux frises) reste fixe. Une catégorie encore utilisée ne se supprime pas ; sa suppression emporte ses traductions.
 */
export function timelineAdminRoutes({ db, clock, logger, revalidator }: ContentDependencies): RouteDef[] {
  const tell = (key: TimelineKey) => void revalidator.revalidate([CONTENT_TAGS.timeline(key)]).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));

  return TIMELINE_KEYS.flatMap((key) => {
    const module = MODULES[key];
    const lockTimeline = async (tx: Tx) => {
      const [timeline] = await tx.select().from(timelines).where(eq(timelines.key, key)).for('update');
      if (!timeline) throw new AppError('NOT_FOUND');
      return timeline;
    };
    const categoryOf = async (tx: Tx, timelineId: string, id: string) => {
      const [category] = await tx.select().from(timelineCategories).where(and(eq(timelineCategories.id, id), eq(timelineCategories.timelineId, timelineId))).for('update');
      if (!category) throw new AppError('NOT_FOUND');
      return category;
    };
    return [
      route({
        method: 'patch',
        path: `/timelines/${key}`,
        access: { module, action: 'edit' },
        body: timelinePatchSchema,
        handler: async (context) => {
          await db.transaction(async (tx) => {
            const now = clock();
            const timeline = await lockTimeline(tx);
            const changes = diff(timeline, context.body, Object.keys(context.body));
            if (Object.keys(changes).length === 0) return;
            await tx.update(timelines).set(context.body).where(eq(timelines.id, timeline.id));
            await markOutdated(tx, 'timeline', timeline.id);
            await writeAudit(tx, { userId: context.auth.userId, action: 'update', entity: 'timelines', entityId: timeline.id, changes, ...metaOf(context) }, now);
          });
          tell(key);
          return { data: (await timelineView(db, [key]))[0] };
        },
      }),
      route({
        method: 'post',
        path: `/timelines/${key}/categories`,
        idempotent: true,
        access: { module, action: 'edit' },
        body: categoryCreateSchema,
        handler: async (context) => {
          const created = await db.transaction(async (tx) => {
            const now = clock();
            const timeline = await lockTimeline(tx);
            const existing = await tx.select({ slug: timelineCategories.slug, sortOrder: timelineCategories.sortOrder }).from(timelineCategories).where(eq(timelineCategories.timelineId, timeline.id));
            // L'adresse lisible vient du libellé ; deux catégories de même nom se distinguent par un numéro.
            const base = slugify(context.body.label, SLUG_MAX) || FALLBACK_SLUG;
            const taken = new Set(existing.map((row) => row.slug));
            let slug = base;
            for (let n = 2; taken.has(slug); n += 1) slug = `${base.slice(0, SLUG_MAX - String(n).length - 1)}-${n}`;
            const sortOrder = existing.reduce((max, row) => Math.max(max, row.sortOrder + 1), 0);
            const id = insertedId(await tx.insert(timelineCategories).values({ timelineId: timeline.id, slug, label: context.body.label, sortOrder }));
            await writeAudit(tx, { userId: context.auth.userId, action: 'create', entity: 'timeline_categories', entityId: id, changes: { label: [null, context.body.label] }, ...metaOf(context) }, now);
            return { id, slug, label: context.body.label };
          });
          tell(key);
          return { status: 201, data: created };
        },
      }),
      route({
        method: 'patch',
        path: `/timelines/${key}/categories/:id`,
        access: { module, action: 'edit' },
        params: idParamsSchema,
        body: categoryPatchSchema,
        handler: async (context) => {
          const updated = await db.transaction(async (tx) => {
            const now = clock();
            const timeline = await lockTimeline(tx);
            const category = await categoryOf(tx, timeline.id, context.params.id);
            const changes = diff(category, context.body, Object.keys(context.body));
            if (Object.keys(changes).length > 0) {
              await tx.update(timelineCategories).set(context.body).where(eq(timelineCategories.id, category.id));
              if (context.body.label !== undefined) await markOutdated(tx, 'timeline_category', category.id);
              await writeAudit(tx, { userId: context.auth.userId, action: 'update', entity: 'timeline_categories', entityId: category.id, changes, ...metaOf(context) }, now);
            }
            return { id: category.id, slug: category.slug, label: context.body.label ?? category.label };
          });
          tell(key);
          return { data: updated };
        },
      }),
      route({
        method: 'delete',
        path: `/timelines/${key}/categories/:id`,
        access: { module, action: 'edit' },
        params: idParamsSchema,
        handler: async (context) => {
          await db.transaction(async (tx) => {
            const now = clock();
            const timeline = await lockTimeline(tx);
            const category = await categoryOf(tx, timeline.id, context.params.id);
            const [{ used = 0 } = {}] = await tx.select({ used: count() }).from(timelineEntries).where(eq(timelineEntries.categoryId, category.id));
            if (used > 0) throw new AppError('CATEGORY_IN_USE', { details: { events: used } });
            // `content_translations` est polymorphe, sans clé étrangère : ses lignes partent avec la catégorie.
            await tx.delete(contentTranslations).where(and(eq(contentTranslations.entityType, 'timeline_category'), eq(contentTranslations.entityId, category.id)));
            await tx.delete(timelineCategories).where(eq(timelineCategories.id, category.id));
            await writeAudit(tx, { userId: context.auth.userId, action: 'delete', entity: 'timeline_categories', entityId: category.id, changes: { label: [category.label, null] }, ...metaOf(context) }, now);
          });
          tell(key);
          return undefined;
        },
      }),
    ];
  });
}

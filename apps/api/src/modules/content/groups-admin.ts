import { CONTENT_TAGS, groupCreateSchema, groupPatchSchema, idParamsSchema } from '@fjkm/contracts';
import { and, count, eq } from 'drizzle-orm';
import { insertedId, type Database } from '../../db/client.js';
import { contentTranslations, personGroups, persons } from '../../db/schema/index.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import { AppError } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { markOutdated } from '../translations/outdated.js';
import type { ContentDependencies } from './service.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

const SLUG_MAX = 60;
const FALLBACK_SLUG = 'vondrona';
const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });

/**
 * Groupes de personnes (mpitantara, komity…) : créer, renommer, réordonner, supprimer, avec le droit `edit` des olona.
 * L'adresse lisible (`slug`) est fixée à la création et ne change plus, pour que les liens de la landing restent valables.
 * Un groupe encore utilisé par des personnes (même supprimées, la clé étrangère les compte) ne se supprime pas.
 */
export function groupAdminRoutes({ db, clock, logger, revalidator }: ContentDependencies): RouteDef[] {
  const tell = () => void revalidator.revalidate([CONTENT_TAGS.persons]).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
  const lock = async (tx: Tx, id: string) => {
    const [group] = await tx.select().from(personGroups).where(eq(personGroups.id, id)).for('update');
    if (!group) throw new AppError('NOT_FOUND');
    return group;
  };

  return [
    route({
      method: 'post',
      path: '/groups',
      idempotent: true,
      access: { module: 'olona', action: 'edit' },
      body: groupCreateSchema,
      handler: async (context) => {
        const created = await db.transaction(async (tx) => {
          const now = clock();
          const existing = await tx.select({ slug: personGroups.slug, sortOrder: personGroups.sortOrder }).from(personGroups);
          // L'adresse lisible vient du titre ; deux groupes de même nom se distinguent par un numéro.
          const base = slugify(context.body.title, SLUG_MAX) || FALLBACK_SLUG;
          const taken = new Set(existing.map((row) => row.slug));
          let slug = base;
          for (let n = 2; taken.has(slug); n += 1) slug = `${base.slice(0, SLUG_MAX - String(n).length - 1)}-${n}`;
          const sortOrder = existing.reduce((max, row) => Math.max(max, row.sortOrder + 1), 0);
          const id = insertedId(await tx.insert(personGroups).values({ slug, title: context.body.title, sortOrder }));
          await writeAudit(tx, { userId: context.auth.userId, action: 'create', entity: 'person_groups', entityId: id, changes: { title: [null, context.body.title] }, ...metaOf(context) }, now);
          return { id, slug, title: context.body.title };
        });
        tell();
        return { status: 201, data: created };
      },
    }),
    route({
      method: 'patch',
      path: '/groups/:id',
      access: { module: 'olona', action: 'edit' },
      params: idParamsSchema,
      body: groupPatchSchema,
      handler: async (context) => {
        const updated = await db.transaction(async (tx) => {
          const now = clock();
          const group = await lock(tx, context.params.id);
          const changes = diff(group, context.body, Object.keys(context.body));
          if (Object.keys(changes).length > 0) {
            await tx.update(personGroups).set(context.body).where(eq(personGroups.id, group.id));
            if (context.body.title !== undefined) await markOutdated(tx, 'person_group', group.id);
            await writeAudit(tx, { userId: context.auth.userId, action: 'update', entity: 'person_groups', entityId: group.id, changes, ...metaOf(context) }, now);
          }
          return { id: group.id, slug: group.slug, title: context.body.title ?? group.title };
        });
        tell();
        return { data: updated };
      },
    }),
    route({
      method: 'delete',
      path: '/groups/:id',
      access: { module: 'olona', action: 'edit' },
      params: idParamsSchema,
      handler: async (context) => {
        await db.transaction(async (tx) => {
          const now = clock();
          const group = await lock(tx, context.params.id);
          const [{ used = 0 } = {}] = await tx.select({ used: count() }).from(persons).where(eq(persons.groupId, group.id));
          if (used > 0) throw new AppError('GROUP_IN_USE', { details: { people: used } });
          // `content_translations` est polymorphe, sans clé étrangère : ses lignes partent avec le groupe.
          await tx.delete(contentTranslations).where(and(eq(contentTranslations.entityType, 'person_group'), eq(contentTranslations.entityId, group.id)));
          await tx.delete(personGroups).where(eq(personGroups.id, group.id));
          await writeAudit(tx, { userId: context.auth.userId, action: 'delete', entity: 'person_groups', entityId: group.id, changes: { title: [group.title, null] }, ...metaOf(context) }, now);
        });
        tell();
        return undefined;
      },
    }),
  ];
}

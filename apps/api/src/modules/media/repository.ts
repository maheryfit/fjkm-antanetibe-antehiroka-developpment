import type { MediaOwnerType, ModuleId } from '@fjkm/contracts';
import { and, asc, eq, inArray, isNull, max } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { departments, jubilees, media, musicians, pastors, persons, timelineEntries, timelines } from '../../db/schema/index.js';

type Reader = Pick<Database, 'select'>;

const SIMPLE = {
  person: { table: persons, module: 'olona' },
  pastor: { table: pastors, module: 'mpitandrina' },
  musician: { table: musicians, module: 'olona' },
  department: { table: departments, module: 'sampana' },
  jubilee: { table: jubilees, module: 'jobily' },
} as const;

/** Module qui gouverne ce type, connu d'avance sauf pour une entrée de frise (selon sa frise). */
export const fixedModule = (type: MediaOwnerType): ModuleId | undefined => (type === 'timeline_entry' ? undefined : SIMPLE[type].module);

/** Propriétaire existant et non supprimé ; `lock` sérialise les ajouts de photos à une même fiche. */
export async function findOwner(db: Reader, type: MediaOwnerType, id: string, lock = false, includeDeleted = false): Promise<{ module: ModuleId; published: boolean } | undefined> {
  if (type === 'timeline_entry') {
    const query = db
      .select({ module: timelines.module, status: timelineEntries.status })
      .from(timelineEntries)
      .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
      .where(and(eq(timelineEntries.id, id), includeDeleted ? undefined : isNull(timelineEntries.deletedAt)));
    const [row] = await (lock ? query.for('update') : query);
    return row && { module: row.module as ModuleId, published: row.status === 'published' };
  }
  const { table, module } = SIMPLE[type];
  const query = db.select({ status: table.status }).from(table).where(and(eq(table.id, id), includeDeleted ? undefined : isNull(table.deletedAt)));
  const [row] = await (lock ? query.for('update') : query);
  return row && { module, published: row.status === 'published' };
}

export async function nextSortOrder(db: Reader, type: MediaOwnerType, id: string): Promise<number> {
  const [row] = await db.select({ last: max(media.sortOrder) }).from(media).where(and(eq(media.ownerType, type), eq(media.ownerId, id)));
  return (row?.last ?? -1) + 1;
}

export type MediaRow = typeof media.$inferSelect;

export async function findMedia(db: Reader, id: string, lock = false): Promise<MediaRow | undefined> {
  const query = db.select().from(media).where(eq(media.id, id));
  const [row] = await (lock ? query.for('update') : query);
  return row;
}

export async function photosOf(db: Reader, type: MediaOwnerType, id: string, lock = false): Promise<MediaRow[]> {
  const query = db.select().from(media).where(and(eq(media.ownerType, type), eq(media.ownerId, id))).orderBy(asc(media.sortOrder), asc(media.createdAt), asc(media.id));
  return lock ? query.for('update') : query;
}

/** Photos de plusieurs fiches en une requête, dans l'ordre d'affichage. */
export async function photosForMany(db: Reader, type: MediaOwnerType, ids: string[]): Promise<Map<string, MediaRow[]>> {
  const found = ids.length === 0 ? [] : await db.select().from(media).where(and(eq(media.ownerType, type), inArray(media.ownerId, ids))).orderBy(asc(media.sortOrder), asc(media.createdAt), asc(media.id));
  const byOwner = new Map<string, MediaRow[]>();
  for (const row of found) byOwner.set(row.ownerId, [...(byOwner.get(row.ownerId) ?? []), row]);
  return byOwner;
}

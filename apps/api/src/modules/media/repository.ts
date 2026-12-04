import type { MediaOwnerType, ModuleId } from '@fjkm/contracts';
import { and, eq, isNull, max } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { departments, jubilees, media, pastors, persons, timelineEntries, timelines } from '../../db/schema/index.js';

type Reader = Pick<Database, 'select'>;

const SIMPLE = {
  person: { table: persons, module: 'olona' },
  pastor: { table: pastors, module: 'mpitandrina' },
  department: { table: departments, module: 'sampana' },
  jubilee: { table: jubilees, module: 'jobily' },
} as const;

/** Module qui gouverne ce type, connu d'avance sauf pour une entrée de frise (selon sa frise). */
export const fixedModule = (type: MediaOwnerType): ModuleId | undefined => (type === 'timeline_entry' ? undefined : SIMPLE[type].module);

/** Propriétaire existant et non supprimé ; `lock` sérialise les ajouts de photos à une même fiche. */
export async function findOwner(db: Reader, type: MediaOwnerType, id: string, lock = false): Promise<{ module: ModuleId } | undefined> {
  if (type === 'timeline_entry') {
    const query = db
      .select({ module: timelines.module })
      .from(timelineEntries)
      .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
      .where(and(eq(timelineEntries.id, id), isNull(timelineEntries.deletedAt)));
    const [row] = await (lock ? query.for('update') : query);
    return row && { module: row.module as ModuleId };
  }
  const { table, module } = SIMPLE[type];
  const query = db.select({ id: table.id }).from(table).where(and(eq(table.id, id), isNull(table.deletedAt)));
  const [row] = await (lock ? query.for('update') : query);
  return row && { module };
}

export async function nextSortOrder(db: Reader, type: MediaOwnerType, id: string): Promise<number> {
  const [row] = await db.select({ last: max(media.sortOrder) }).from(media).where(and(eq(media.ownerType, type), eq(media.ownerId, id)));
  return (row?.last ?? -1) + 1;
}

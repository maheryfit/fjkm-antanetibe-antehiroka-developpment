import type { TranslatableEntity } from '@fjkm/contracts';
import { and, eq, inArray, isNotNull, lt } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { contentTranslations, media } from '../../db/schema/index.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { removeMediaFiles } from '../../lib/storage.js';
import { fileStem } from '../media/dto.js';
import { RESOURCES } from './resources/all.js';

export interface PurgeDependencies {
  config: Config;
  db: Database;
  ids: () => string;
  clock: Clock;
}

const DAY_MS = 86_400_000;
/** Type de traduction de chaque ressource ; les mpitandrina n'ont pas de champ traduisible. */
const TRANSLATION_TYPES: Record<string, TranslatableEntity> = {
  departments: 'department',
  jubilees: 'jubilee',
  persons: 'person',
  places: 'place',
  timeline_entries: 'timeline_entry',
};

/**
 * Supprime pour de bon les contenus supprimés depuis plus de `olderThanDays` jours, avec leurs photos.
 * Une transaction par ressource ; les fichiers ne partent qu'après sa validation.
 */
export async function purgeDeleted({ config, db, clock }: PurgeDependencies, olderThanDays: number): Promise<{ rows: number; files: number }> {
  const now = clock();
  const cutoff = new Date(now.getTime() - olderThanDays * DAY_MS);
  const total = { rows: 0, files: 0 };
  for (const def of RESOURCES) {
    const { table } = def;
    const purged = await db.transaction(async (tx) => {
      const found = await tx
        .select({ id: table.id })
        .from(table)
        .where(and(def.scope, isNotNull(table.deletedAt), lt(table.deletedAt, cutoff)))
        .for('update');
      const gone = found.map((row) => String(row.id));
      if (gone.length === 0) return { gone, photos: [] };
      const photos = def.ownerType
        ? await tx.select({ id: media.id, storageKey: media.storageKey }).from(media).where(and(inArray(media.ownerId, gone), inArray(media.ownerType, [def.ownerType]))).for('update')
        : [];
      if (photos.length > 0) await tx.delete(media).where(inArray(media.id, photos.map((photo) => photo.id)));
      // `content_translations` est polymorphe, sans clé étrangère : ses lignes partent avec la fiche et ses photos.
      const translated = (type: TranslatableEntity, ids: string[]) =>
        tx.delete(contentTranslations).where(and(eq(contentTranslations.entityType, type), inArray(contentTranslations.entityId, ids)));
      const type = TRANSLATION_TYPES[def.name];
      if (type) await translated(type, gone);
      if (photos.length > 0) await translated('media', photos.map((photo) => photo.id));
      await tx.delete(table).where(inArray(table.id, gone));
      await writeAudit(tx, { userId: null, action: 'purge', entity: def.name, entityId: null, changes: { purged: gone.length } }, now);
      return { gone, photos };
    });
    total.rows += purged.gone.length;
    for (const photo of purged.photos) total.files += await removeMediaFiles(config.storage.localDir, fileStem(photo.storageKey));
  }
  return total;
}

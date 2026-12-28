import { insertedId } from '../../db/client.js';
import { CONTENT_TAGS, canDo, type MediaDto, type MediaOwnerType, type ModuleId } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { media } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { diff, writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import type { Logger } from 'pino';
import type { Revalidator } from '../../lib/revalidate.js';
import { AppError } from '../../lib/errors.js';
import { reencode } from '../../lib/images.js';
import { removeFiles, removeMediaFiles, saveFiles } from '../../lib/storage.js';
import type { PermissionCache } from '../../middleware/authorize.js';
import type { Meta } from '../roles/service.js';
import { fileStem, mediaDto } from './dto.js';
import { findMedia, findOwner, fixedModule, nextSortOrder, photosOf } from './repository.js';

export interface MediaDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  ids: () => string;
  permissions: PermissionCache;
  logger: Logger;
  revalidator: Revalidator;
}

export interface Upload {
  ownerType: MediaOwnerType;
  ownerId: string;
  alt?: string | undefined;
  caption?: string | undefined;
  bytes: Buffer;
}

const unknownOwner = () =>
  new AppError('VALIDATION_ERROR', { errors: [{ field: 'ownerId', code: 'invalid', message: 'Unknown or deleted owner.' }] });

/** Pages de la landing qui montrent les photos d'un type de fiche (les deux frises partagent leurs entrées). */
const TAGS_OF: Record<MediaOwnerType, string[]> = {
  person: [CONTENT_TAGS.persons],
  pastor: [CONTENT_TAGS.pastors],
  musician: [CONTENT_TAGS.musicians],
  timeline_entry: [CONTENT_TAGS.timeline('town-church'), CONTENT_TAGS.timeline('building')],
  department: [CONTENT_TAGS.departments],
  jubilee: [CONTENT_TAGS.jubilees],
};

export function createMediaService({ config, db, clock, ids, permissions, logger, revalidator }: MediaDependencies) {
  /**
   * Après validation, pour une fiche publiée seulement : les photos d'un brouillon ne sont nulle part.
   * L'appel à la landing n'est pas attendu : la réponse ne dépend jamais d'elle.
   */
  const refresh = async (type: MediaOwnerType, ownerId: string) => {
    if (!(await findOwner(db, type, ownerId))?.published) return;
    void revalidator.revalidate(TAGS_OF[type]).catch((error: unknown) => logger.warn({ err: error }, 'revalidation en échec'));
  };

  async function requireEdit(auth: Auth, module: ModuleId): Promise<void> {
    if (!canDo(await permissions.forRole(auth.roleId), module, 'edit')) {
      throw new AppError('FORBIDDEN', { details: { required: `${module}:edit` } });
    }
  }

  /** Module du propriétaire, même supprimé : on peut encore ranger ses photos. */
  async function moduleOf(type: MediaOwnerType, id: string): Promise<ModuleId> {
    const module = fixedModule(type) ?? (await findOwner(db, type, id, false, true))?.module;
    if (!module) throw new AppError('NOT_FOUND');
    return module;
  }

  return {
    async upload(auth: Auth, input: Upload, meta: Meta): Promise<MediaDto> {
      const { ownerType, ownerId } = input;
      // Le droit d'abord quand le type suffit à le connaître : l'existence d'une fiche ne se devine pas.
      const expected = fixedModule(ownerType);
      if (expected) await requireEdit(auth, expected);
      const owner = await findOwner(db, ownerType, ownerId);
      if (!owner) throw unknownOwner();
      if (!expected) await requireEdit(auth, owner.module);

      const { main, variants } = await reencode(input.bytes, config.upload);
      // Le nom des fichiers est aléatoire : le numéro de la ligne permettrait de deviner les photos des brouillons.
      const name = ids();
      let id = '';
      const files = [
        { name: `${name}.webp`, data: main.data },
        ...variants.map((variant) => ({ name: `${name}-${variant.width}.webp`, data: variant.data })),
      ];
      const alt = input.alt || null;
      const caption = input.caption || null;
      await saveFiles(config.storage.localDir, files);
      let sortOrder = 0;
      try {
        await db.transaction(
          async (tx) => {
            const now = clock();
            if (!(await findOwner(tx, ownerType, ownerId, true))) throw unknownOwner();
            sortOrder = await nextSortOrder(tx, ownerType, ownerId);
            const inserted = await tx.insert(media).values({
              ownerType,
              ownerId,
              storageKey: `${name}.webp`,
              mime: 'image/webp',
              bytes: main.data.length,
              width: main.width,
              height: main.height,
              alt,
              caption,
              sortOrder,
              createdBy: auth.userId,
              createdAt: now,
            });
            id = insertedId(inserted);
            await writeAudit(
              tx,
              { userId: auth.userId, action: 'create', entity: 'media', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: { owner: [null, `${ownerType}:${ownerId}`] } },
              now,
            );
          },
          { isolationLevel: 'read committed' },
        );
      } catch (error) {
        await removeFiles(config.storage.localDir, files.map((file) => file.name));
        throw error;
      }

      await refresh(ownerType, ownerId);
      const base = config.storage.publicBaseUrl.replace(/[/]$/, '');
      return {
        id,
        url: `${base}/${name}.webp`,
        variants: variants.map((variant) => ({ width: variant.width, url: `${base}/${name}-${variant.width}.webp` })),
        width: main.width,
        height: main.height,
        alt,
        caption,
        sortOrder,
      };
    },

    async update(auth: Auth, id: string, patch: { alt?: string | null | undefined; caption?: string | null | undefined }, meta: Meta): Promise<MediaDto> {
      const row = await findMedia(db, id);
      if (!row) throw new AppError('NOT_FOUND');
      await requireEdit(auth, await moduleOf(row.ownerType, row.ownerId));
      const next = {
        ...(patch.alt !== undefined && { alt: patch.alt || null }),
        ...(patch.caption !== undefined && { caption: patch.caption || null }),
      };
      const updated = await db.transaction(async (tx) => {
        const current = await findMedia(tx, id, true);
        if (!current) throw new AppError('NOT_FOUND');
        const changed = diff(current, next, Object.keys(next));
        if (Object.keys(changed).length > 0) {
          await tx.update(media).set(next).where(eq(media.id, id));
          await writeAudit(tx, { userId: auth.userId, action: 'update', entity: 'media', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: changed }, clock());
        }
        return mediaDto(config, { ...current, ...next });
      });
      await refresh(row.ownerType, row.ownerId);
      return updated;
    },

    /** Le nouvel ordre doit contenir exactement les photos actuelles du propriétaire. */
    async reorder(auth: Auth, input: { ownerType: MediaOwnerType; ownerId: string; mediaIds: string[] }, meta: Meta): Promise<MediaDto[]> {
      const { ownerType, ownerId, mediaIds } = input;
      const expected = fixedModule(ownerType);
      if (expected) await requireEdit(auth, expected);
      const ordered = await db.transaction(async (tx) => {
        const owner = await findOwner(tx, ownerType, ownerId, true);
        if (!owner) throw unknownOwner();
        if (!expected) await requireEdit(auth, owner.module);
        const current = await photosOf(tx, ownerType, ownerId, true);
        const exact = mediaIds.length === current.length && new Set(mediaIds).size === mediaIds.length && current.every((row) => mediaIds.includes(row.id));
        if (!exact) throw new AppError('VALIDATION_ERROR', { errors: [{ field: 'mediaIds', code: 'invalid', message: 'Must list exactly the photos of this owner.' }] });
        for (const [sortOrder, id] of mediaIds.entries()) await tx.update(media).set({ sortOrder }).where(eq(media.id, id));
        await writeAudit(tx, { userId: auth.userId, action: 'reorder', entity: 'media', entityId: null, ip: meta.ip, requestId: meta.requestId, changes: { order: [current.map((row) => row.id), mediaIds] } }, clock());
        const byId = new Map(current.map((row) => [row.id, row]));
        return mediaIds.map((id, sortOrder) => mediaDto(config, { ...(byId.get(id) as NonNullable<ReturnType<typeof byId.get>>), sortOrder }));
      });
      await refresh(ownerType, ownerId);
      return ordered;
    },

    async remove(auth: Auth, id: string, meta: Meta): Promise<void> {
      const row = await findMedia(db, id);
      if (!row) throw new AppError('NOT_FOUND');
      await requireEdit(auth, await moduleOf(row.ownerType, row.ownerId));
      await db.transaction(async (tx) => {
        await tx.delete(media).where(eq(media.id, id));
        await writeAudit(tx, { userId: auth.userId, action: 'delete', entity: 'media', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: { owner: [`${row.ownerType}:${row.ownerId}`, null] } }, clock());
      });
      // Après la validation : un fichier en trop vaut mieux qu'une ligne sans fichier.
      await removeMediaFiles(config.storage.localDir, fileStem(row.storageKey));
      await refresh(row.ownerType, row.ownerId);
    },
  };
}
export type MediaService = ReturnType<typeof createMediaService>;

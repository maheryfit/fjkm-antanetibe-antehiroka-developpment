import { canDo, type MediaDto, type MediaOwnerType, type ModuleId } from '@fjkm/contracts';
import type { Config } from '../../config/env.js';
import type { Database } from '../../db/client.js';
import { media } from '../../db/schema/index.js';
import type { Auth } from '../../http/routes.js';
import { writeAudit } from '../../lib/audit.js';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import { reencode } from '../../lib/images.js';
import { removeFiles, saveFiles } from '../../lib/storage.js';
import type { PermissionCache } from '../../middleware/authorize.js';
import type { Meta } from '../roles/service.js';
import { findOwner, fixedModule, nextSortOrder } from './repository.js';

export interface MediaDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  ids: () => string;
  permissions: PermissionCache;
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

export function createMediaService({ config, db, clock, ids, permissions }: MediaDependencies) {
  async function requireEdit(auth: Auth, module: ModuleId): Promise<void> {
    if (!canDo(await permissions.forRole(auth.roleId), module, 'edit')) {
      throw new AppError('FORBIDDEN', { details: { required: `${module}:edit` } });
    }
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
      const id = ids();
      const files = [
        { name: `${id}.webp`, data: main.data },
        ...variants.map((variant) => ({ name: `${id}-${variant.width}.webp`, data: variant.data })),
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
            await tx.insert(media).values({
              id,
              ownerType,
              ownerId,
              storageKey: `${id}.webp`,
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
            await writeAudit(
              tx,
              { userId: auth.userId, action: 'create', entity: 'media', entityId: id, ip: meta.ip, requestId: meta.requestId, changes: { owner: [null, `${ownerType}:${ownerId}`] } },
              ids(),
              now,
            );
          },
          { isolationLevel: 'read committed' },
        );
      } catch (error) {
        await removeFiles(config.storage.localDir, files.map((file) => file.name));
        throw error;
      }

      const base = config.storage.publicBaseUrl.replace(/[/]$/, '');
      return {
        id,
        url: `${base}/${id}.webp`,
        variants: variants.map((variant) => ({ width: variant.width, url: `${base}/${id}-${variant.width}.webp` })),
        width: main.width,
        height: main.height,
        alt,
        caption,
        sortOrder,
      };
    },
  };
}
export type MediaService = ReturnType<typeof createMediaService>;

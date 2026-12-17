import { idParamsSchema, mediaFieldsSchema, mediaOrderSchema, mediaPatchSchema, MEDIA_OWNER_MODULES } from '@fjkm/contracts';
import { z } from 'zod';
import type { Config } from '../../config/env.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';
import { UPLOAD_PATH } from './paths.js';
import type { MediaService } from './service.js';

/** Noms produits par l'API : identifiant, largeur de variante éventuelle, WebP. Aucun autre fichier n'est servi. */
const STORED_NAME = /^[0-7][0-9A-HJKMNP-TV-Z]{25}(-[0-9]{2,4})?[.]webp$/;

export function mediaFileRoutes(config: Config): RouteDef[] {
  return [
    // Pas de limiteur : une page en charge des dizaines, et chaque fichier reste en cache un an.
    route({
      method: 'get',
      path: '/public/media/:file',
      access: 'public',
      params: z.strictObject({ file: z.string() }),
      handler: async ({ params }) => {
        if (!STORED_NAME.test(params.file)) throw new AppError('NOT_FOUND');
        return {
          file: {
            root: config.storage.localDir,
            name: params.file,
            headers: {
              // Un nom ne désigne jamais deux contenus.
              'Cache-Control': 'public, max-age=31536000, immutable',
              // La landing affiche ces images depuis une autre origine.
              'Cross-Origin-Resource-Policy': 'cross-origin',
            },
          },
        };
      },
    }),
  ];
}

const uploadSchema = mediaFieldsSchema.extend({ file: z.instanceof(File) });

const metaOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, requestId: context.requestId });
const writes = { anyModule: MEDIA_OWNER_MODULES, action: 'edit' } as const;

export function mediaUploadRoutes(service: MediaService): RouteDef[] {
  return [
    route({
      method: 'post',
      path: UPLOAD_PATH,
      idempotent: true,
      // Le formulaire n'est lu que pour qui peut modifier au moins un contenu ; le service vérifie le bon module.
      access: { anyModule: MEDIA_OWNER_MODULES, action: 'edit' },
      limit: 'upload',
      multipart: true,
      body: uploadSchema,
      handler: async ({ auth, body, ip, requestId }) => {
        const { file, ...fields } = body;
        const upload = { ...fields, bytes: Buffer.from(await file.arrayBuffer()) };
        return { status: 201, data: await service.upload(auth, upload, { ip, requestId }) };
      },
    }),
    route({
      method: 'patch',
      path: '/media/:id',
      access: writes,
      params: idParamsSchema,
      body: mediaPatchSchema,
      handler: async (context) => ({ data: await service.update(context.auth, context.params.id, context.body, metaOf(context)) }),
    }),
    route({
      method: 'put',
      path: '/media/order',
      access: writes,
      body: mediaOrderSchema,
      handler: async (context) => ({ data: await service.reorder(context.auth, context.body, metaOf(context)) }),
    }),
    route({
      method: 'delete',
      path: '/media/:id',
      access: writes,
      params: idParamsSchema,
      handler: async (context) => {
        await service.remove(context.auth, context.params.id, metaOf(context));
        return undefined;
      },
    }),
  ];
}
